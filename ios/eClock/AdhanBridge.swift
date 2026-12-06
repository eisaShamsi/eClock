import AVFoundation
import CoreFoundation
import UIKit
import WebKit

@MainActor
enum ForegroundAudioSession {
    enum Owner: Hashable { case adhan, alarm }

    private static var owners = Set<Owner>()
    private static var needsActivation = true

    static func begin(_ owner: Owner) -> Bool {
        if needsActivation {
            let session = AVAudioSession.sharedInstance()
            do {
                try session.setCategory(.playback, mode: .default, options: [.mixWithOthers])
                try session.setActive(true)
                needsActivation = false
            } catch {
                return false
            }
        }
        owners.insert(owner)
        return true
    }

    static func end(_ owner: Owner) {
        guard owners.remove(owner) != nil, owners.isEmpty else { return }
        guard !needsActivation else { return }
        needsActivation = true
        try? AVAudioSession.sharedInstance().setActive(false, options: [.notifyOthersOnDeactivation])
    }

    static func invalidate() {
        needsActivation = true
    }
}

@MainActor
final class AdhanBridge: NSObject, WKScriptMessageHandlerWithReply, AVAudioPlayerDelegate {
    static let name = "eClockAdhan"
    static let shared = AdhanBridge()

    private static let recordings: Set<String> = ["adhan.mp3", "adhan-fajr.mp3", "adhan-makkah.mp3", "adhan-madinah.mp3"]

    private enum AudioSource {
        case bundled(URL)
        case imported(String)

        @MainActor init?(_ body: [String: Any]) {
            if body["audio"] == nil, let recording = body["recording"] as? String,
               AdhanBridge.recordings.contains(recording),
               let url = Bundle.main.url(forResource: recording, withExtension: nil, subdirectory: "app/assets/audio") {
                self = .bundled(url)
            } else if body["recording"] == nil, let encoded = body["audio"] as? String, !encoded.isEmpty {
                self = .imported(encoded)
            } else {
                return nil
            }
        }
    }

    private struct Request: Equatable {
        let id = UUID()
        let owner: ObjectIdentifier
        let token: Int
        let deadline: Int?

        var isInTime: Bool {
            guard let deadline else { return true }
            let now = Date().timeIntervalSince1970 * 1_000
            return now >= Double(deadline) - 60_000 && now < Double(deadline)
        }
    }

    private enum StartResult {
        case started, temporaryFailure, unavailable

        var reply: [String: Bool] {
            switch self {
            case .started: ["ok": true]
            case .temporaryFailure: ["ok": false, "retry": true]
            case .unavailable: ["ok": false]
            }
        }
    }

    private struct Playback {
        let player: AVAudioPlayer
        let token: Int
    }

    private var pending: Request?
    private var playback: Playback?
    private weak var playbackOwner: WKWebView?

    private override init() {
        super.init()
        NotificationCenter.default.addObserver(self, selector: #selector(audioInterrupted(_:)),
                                               name: AVAudioSession.interruptionNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(mediaServicesReset(_:)),
                                               name: AVAudioSession.mediaServicesWereResetNotification, object: nil)
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.name == Self.name, message.frameInfo.isMainFrame,
              BundledWebHandler.owns(message.frameInfo.request.url), let webView = message.webView,
              let body = message.body as? [String: Any], let action = body["action"] as? String else {
            replyHandler(["ok": false], nil)
            return
        }

        switch action {
        case "play":
            let deadline = Self.positiveInteger(from: body["deadline"])
            guard let token = Self.positiveInteger(from: body["token"]),
                  body["deadline"] == nil || deadline != nil,
                  let source = AudioSource(body) else {
                replyHandler(["ok": false], nil)
                return
            }
            let request = Request(owner: ObjectIdentifier(webView), token: token, deadline: deadline)
            guard request.isInTime else {
                replyHandler(StartResult.unavailable.reply, nil)
                return
            }
            guard isForeground(webView) else {
                replyHandler(StartResult.temporaryFailure.reply, nil)
                return
            }
            play(source, request: request, in: webView, replyHandler: replyHandler)
        case "validate":
            guard let encoded = body["audio"] as? String, !encoded.isEmpty else {
                replyHandler(["ok": false], nil)
                return
            }
            let validation = Task.detached(priority: .userInitiated) {
                guard let data = Data(base64Encoded: encoded) else { return false }
                return Self.validPlayer(try? AVAudioPlayer(data: data))
            }
            Task { @MainActor in replyHandler(["ok": await validation.value], nil) }
        case "stop":
            let token = Self.positiveInteger(from: body["token"])
            guard body["token"] == nil || token != nil else {
                replyHandler(["ok": false], nil)
                return
            }
            stopPlayback(in: webView, token: token)
            replyHandler(["ok": true], nil)
        default:
            replyHandler(["ok": false], nil)
        }
    }

    private static func positiveInteger(from value: Any?) -> Int? {
        guard let number = value as? NSNumber, CFGetTypeID(number) != CFBooleanGetTypeID(),
              let token = Int(exactly: number.doubleValue), (1...9_007_199_254_740_991).contains(token) else { return nil }
        return token
    }

    private func isForeground(_ webView: WKWebView) -> Bool {
        guard let scene = webView.window?.windowScene, BundledWebHandler.owns(webView.url) else { return false }
        return scene.activationState == .foregroundActive || scene.activationState == .foregroundInactive
    }

    private nonisolated static func validPlayer(_ player: AVAudioPlayer?) -> Bool {
        guard let player else { return false }
        return player.duration.isFinite && player.duration > 0
    }

    private func play(_ source: AudioSource, request: Request, in webView: WKWebView,
                      replyHandler: @escaping (Any?, String?) -> Void) {
        pending = request
        switch source {
        case .bundled(let url):
            let player = try? AVAudioPlayer(contentsOf: url)
            replyHandler(start(player, request: request, in: webView).reply, nil)
        case .imported(let encoded):
            // Decode potentially large imported files off the UI thread.
            let decoding = Task.detached(priority: .userInitiated) { Data(base64Encoded: encoded) }
            Task { @MainActor [weak webView] in
                let data = await decoding.value
                guard pending == request else {
                    replyHandler(["ok": false], nil)
                    return
                }
                let player = data.flatMap { try? AVAudioPlayer(data: $0) }
                replyHandler(start(player, request: request, in: webView).reply, nil)
            }
        }
    }

    private func start(_ player: AVAudioPlayer?, request: Request, in webView: WKWebView?) -> StartResult {
        guard pending == request else { return .unavailable }
        pending = nil
        guard let webView, request.isInTime, let player, Self.validPlayer(player) else { return .unavailable }
        guard isForeground(webView) else { return .temporaryFailure }

        finishPlayback()
        guard ForegroundAudioSession.begin(.adhan) else { return .temporaryFailure }
        player.delegate = self
        guard player.play() else {
            ForegroundAudioSession.end(.adhan)
            return .temporaryFailure
        }
        playback = Playback(player: player, token: request.token)
        playbackOwner = webView
        return .started
    }

    func stopPlayback(in webView: WKWebView, token: Int? = nil) {
        if let pending, pending.owner == ObjectIdentifier(webView), token == nil || token == pending.token {
            self.pending = nil
        }
        if playbackOwner === webView, token == nil || token == playback?.token {
            finishPlayback()
        }
    }

    private func finishPlayback() {
        guard let playback else { return }
        let webView = playbackOwner
        self.playback = nil
        playbackOwner = nil
        playback.player.delegate = nil
        playback.player.stop()
        ForegroundAudioSession.end(.adhan)

        if let webView, BundledWebHandler.owns(webView.url) {
            webView.callAsyncJavaScript("window.dispatchEvent(new CustomEvent('eclockadhanended', { detail: { token } }));",
                                        arguments: ["token": playback.token], in: nil, in: .page, completionHandler: nil)
        }
    }

    nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        playerEnded(ObjectIdentifier(player))
    }

    nonisolated func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: Error?) {
        playerEnded(ObjectIdentifier(player))
    }

    private nonisolated func playerEnded(_ identity: ObjectIdentifier) {
        Task { @MainActor in
            if let playback, ObjectIdentifier(playback.player) == identity { finishPlayback() }
        }
    }

    @objc private nonisolated func audioInterrupted(_ notification: Notification) {
        guard let rawType = notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
              AVAudioSession.InterruptionType(rawValue: rawType) == .began else { return }
        stopInterruptedPlayback()
    }

    @objc private nonisolated func mediaServicesReset(_ notification: Notification) {
        stopInterruptedPlayback()
    }

    private nonisolated func stopInterruptedPlayback() {
        Task { @MainActor in
            ForegroundAudioSession.invalidate()
            finishPlayback()
        }
    }
}
