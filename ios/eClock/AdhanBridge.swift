import AVFoundation
import CoreFoundation
import Foundation
import UIKit
import WebKit

private final class AdhanDownloadDelegate: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
                    completionHandler: @escaping @Sendable (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

@MainActor
enum ForegroundAudioSession {
    enum Owner: Hashable { case adhan, alarm }

    private static var owners = Set<Owner>()
    private static var needsActivation = true

    static var isInUse: Bool { !owners.isEmpty }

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

    private static let fajrRecording = "adhan-fajr.mp3"
    private static let regularRecording = "adhan-makkah.mp3"
    private static let bundledRecordings: Set<String> = [fajrRecording, regularRecording, "adhan-islamhouse-035.mp3"]
    private static let onlineRecordings = Dictionary(uniqueKeysWithValues: [
        "008", "010", "017", "019", "024", "031", "033", "034", "038",
    ].map { ("adhan-islamhouse-\($0).mp3", $0) })
    private nonisolated static let onlineByteLimit = 4 * 1024 * 1024
    private nonisolated static let onlineSession: URLSession = {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.requestCachePolicy = .reloadIgnoringLocalCacheData
        configuration.urlCache = nil
        configuration.httpShouldSetCookies = false
        configuration.httpCookieStorage = nil
        configuration.urlCredentialStorage = nil
        configuration.timeoutIntervalForRequest = 3
        configuration.timeoutIntervalForResource = 4
        return URLSession(configuration: configuration, delegate: AdhanDownloadDelegate(), delegateQueue: nil)
    }()
    private nonisolated static let minuteMs = 60_000
    private static let scheduleLimit = 15
    private static let scheduleHorizonMs = 73 * 60 * 60 * 1_000

    private enum Recording: Equatable {
        case bundled(String)
        case online(filename: String, id: String)

        @MainActor init?(filename: String) {
            if AdhanBridge.bundledRecordings.contains(filename) {
                self = .bundled(filename)
            } else if let id = AdhanBridge.onlineRecordings[filename] {
                self = .online(filename: filename, id: id)
            } else {
                return nil
            }
        }
    }

    private enum AudioSource {
        case recording(Recording)
        case imported(String)

        @MainActor init?(_ body: [String: Any]) {
            if body["audio"] == nil, let filename = body["recording"] as? String,
               let recording = Recording(filename: filename) {
                self = .recording(recording)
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

    private enum StartResult: Equatable {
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
        let token: Int?
        let recording: String?
        let deadline: Int?
    }

    private struct ScheduledCall: Equatable {
        let instantMs: Int
        let recording: Recording
        let simulateOnlineUnavailable: Bool

        var minute: Int { instantMs / AdhanBridge.minuteMs }
    }

    private struct PreparedRecording {
        let player: AVAudioPlayer
        let filename: String
    }

    private struct ScheduledPreparation {
        let call: ScheduledCall
        var task: Task<Void, Never>?
        var recording: PreparedRecording?
    }

    private var pending: Request?
    private var onlinePlaybackTask: Task<Void, Never>?
    private var playback: Playback?
    private weak var playbackOwner: WKWebView?
    private var playbackInterrupted = false
    private var interruptionTimer: Task<Void, Never>?
    private weak var scheduledOwner: WKWebView?
    private weak var scheduledScene: UIWindowScene?
    private var scheduledWasAway = false
    private var scheduledVisibleSince: Int?
    private var scheduledCalls: [ScheduledCall] = []
    private var submittedCalls: [ScheduledCall] = []
    private var scheduledTimer: Task<Void, Never>?
    private var scheduledPreparation: ScheduledPreparation?
    private var scheduledFailed = false
    private var scheduledRevision = 0
    private var handledMinutes: Set<Int> = []
    private var handledOrder: [Int] = []

    private override init() {
        super.init()
        NotificationCenter.default.addObserver(self, selector: #selector(audioInterrupted(_:)),
                                               name: AVAudioSession.interruptionNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(mediaServicesReset(_:)),
                                               name: AVAudioSession.mediaServicesWereResetNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(clockChanged(_:)),
                                               name: UIApplication.significantTimeChangeNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(sceneChanged(_:)),
                                               name: UIScene.didActivateNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(sceneChanged(_:)),
                                               name: UIScene.didEnterBackgroundNotification, object: nil)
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
        case "schedule":
            replyHandler(schedule(body, in: webView), nil)
        case "stopScheduled":
            stopScheduled(in: webView)
            replyHandler(scheduledState(in: webView), nil)
        #if DEBUG
        case "scheduledStatus" where Self.isSmoke(body):
            replyHandler(scheduledSmokeState(in: webView), nil)
        case "simulateScheduledInterruption" where Self.isSmoke(body):
            guard playbackOwner === webView, scheduledPlaying, let began = body["began"] as? Bool else {
                replyHandler(scheduledState(in: webView, ok: false), nil)
                return
            }
            if began { beginAudioInterruption() }
            else { endAudioInterruption(shouldResume: true) }
            replyHandler(scheduledSmokeState(in: webView), nil)
        #endif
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
        BundledWebHandler.owns(webView.url) && isSceneVisible(webView)
    }

    private func isSceneVisible(_ webView: WKWebView) -> Bool {
        guard let scene = webView.window?.windowScene else { return false }
        return scene.activationState == .foregroundActive || scene.activationState == .foregroundInactive
    }

    private func isClockPage(_ webView: WKWebView) -> Bool {
        // A temporary loss of the WebKit document does not invalidate the native plan.
        guard let url = webView.url else { return true }
        return BundledWebHandler.owns(url) && ["", "/", "/index.html"].contains(url.path)
    }

    private var scheduledPlaying: Bool { playback != nil && playback?.token == nil }

    private func scheduledActive(in webView: WKWebView) -> Bool {
        (playbackOwner === webView && scheduledPlaying) || (scheduledOwner === webView && scheduledPreparation != nil)
    }

    private func scheduledState(in webView: WKWebView, ok: Bool = true) -> [String: Any] {
        ["ok": ok, "playing": scheduledActive(in: webView),
         "failed": scheduledOwner === webView && scheduledFailed, "revision": scheduledRevision]
    }

    private func publishScheduled(in webView: WKWebView) {
        scheduledRevision += 1
        guard BundledWebHandler.owns(webView.url), isClockPage(webView) else { return }
        webView.callAsyncJavaScript("""
        window.dispatchEvent(new CustomEvent('eclockadhanscheduledchange', { detail: { playing, failed, revision } }));
        """, arguments: ["playing": scheduledActive(in: webView),
                         "failed": scheduledOwner === webView && scheduledFailed, "revision": scheduledRevision],
        in: nil, in: .page, completionHandler: nil)
    }

    private var nowMs: Int { Int(Date().timeIntervalSince1970 * 1_000) }

    #if DEBUG
    private static func isSmoke(_ body: [String: Any]) -> Bool {
        ProcessInfo.processInfo.arguments.contains("--eclock-ci-smoke") && body["smoke"] as? Bool == true
    }

    private func scheduledSmokeState(in webView: WKWebView) -> [String: Any] {
        var state = scheduledState(in: webView)
        let ownsPlayback = playbackOwner === webView && scheduledPlaying
        state["pendingCount"] = scheduledOwner === webView ? scheduledCalls.count : 0
        state["audioSeconds"] = ownsPlayback ? playback?.player.currentTime ?? 0 : 0
        state["interrupted"] = ownsPlayback && playbackInterrupted
        if ownsPlayback, let recording = playback?.recording { state["recording"] = recording }
        return state
    }
    #endif

    private func schedule(_ body: [String: Any], in webView: WKWebView) -> [String: Any] {
        let clock = nowMs
        #if DEBUG
        let smoke = Self.isSmoke(body)
        let simulateOnlineUnavailable = smoke && body["simulateOnlineUnavailable"] as? Bool == true
        #else
        let smoke = false
        let simulateOnlineUnavailable = false
        #endif
        let retrySince = Self.positiveInteger(from: body["retrySinceMs"])
        guard isClockPage(webView), let records = body["calls"] as? [[String: Any]], records.count <= Self.scheduleLimit,
              body["retrySinceMs"] == nil || retrySince != nil else {
            return scheduledState(in: webView, ok: false)
        }
        var calls: [ScheduledCall] = []
        var submittedMinutes = Set<Int>()
        for record in records {
            guard let instant = Self.positiveInteger(from: record["instantMs"]),
                  (smoke || instant % Self.minuteMs == 0),
                  (clock - Self.scheduleHorizonMs...clock + Self.scheduleHorizonMs).contains(instant),
                  let filename = record["recording"] as? String, let recording = Recording(filename: filename) else {
                return scheduledState(in: webView, ok: false)
            }
            let call = ScheduledCall(instantMs: instant, recording: recording,
                                     simulateOnlineUnavailable: simulateOnlineUnavailable)
            if submittedMinutes.insert(call.minute).inserted { calls.append(call) }
        }

        if scheduledOwner !== webView { adoptScheduledOwner(webView) }
        updateScheduledAvailability(in: webView)
        calls.sort { $0.instantMs < $1.instantMs }
        let previous = scheduledCalls
        let hadError = scheduledFailed
        if submittedCalls != calls || calls.isEmpty { scheduledFailed = false }
        submittedCalls = calls
        // A retried request can catch the live minute only if its original attempt preceded the call
        // while this scene was already continuously visible. Never catch up after an away gap.
        let foregroundRetry: Int? = retrySince.flatMap { submitted in
            scheduledVisibleSince.map { submitted >= $0 } == true ? submitted : nil
        }
        scheduledCalls = calls.filter { call in
            let retryOfLiveCall = foregroundRetry.map { $0 < call.instantMs && clock < call.instantMs + Self.minuteMs } == true
            return !handledMinutes.contains(call.minute)
                && (call.instantMs > clock || !scheduledWasAway && (previous.contains(call) || retryOfLiveCall))
        }

        let cancelled = scheduledPreparation?.call != scheduledCalls.first && cancelScheduledPreparation()
        if calls.isEmpty, scheduledPlaying, playbackOwner === webView {
            finishPlayback()
        } else if cancelled || hadError && !scheduledFailed {
            publishScheduled(in: webView)
        }
        evaluateScheduledCalls()
        return scheduledState(in: webView)
    }

    func updateScheduledScene(in webView: WKWebView) {
        if scheduledOwner !== webView { adoptScheduledOwner(webView) }
        updateScheduledAvailability(in: webView)
        evaluateScheduledCalls()
    }

    private func updateScheduledAvailability(in webView: WKWebView) {
        if let scene = webView.window?.windowScene { scheduledScene = scene }
        if scheduledScene?.activationState == .background || !isClockPage(webView) {
            markScheduledAway(in: webView)
        } else if isSceneVisible(webView) {
            if scheduledVisibleSince == nil { scheduledVisibleSince = nowMs }
            if scheduledWasAway {
                scheduledWasAway = false
                discardMissedCalls(endingBy: nowMs + Self.minuteMs)
            }
        }
    }

    private func markScheduledAway(in webView: WKWebView) {
        scheduledWasAway = true
        scheduledVisibleSince = nil
        let cancelled = cancelScheduledPreparation()
        if scheduledPlaying, playbackOwner === webView { finishPlayback() }
        else if cancelled { publishScheduled(in: webView) }
    }

    func clearScheduled(in webView: WKWebView) {
        guard scheduledOwner === webView else { return }
        resetScheduledPlan()
        scheduledOwner = nil
    }

    private func adoptScheduledOwner(_ webView: WKWebView) {
        resetScheduledPlan()
        scheduledOwner = webView
    }

    private func resetScheduledPlan() {
        scheduledCalls.removeAll()
        submittedCalls.removeAll()
        scheduledTimer?.cancel()
        scheduledTimer = nil
        let cancelled = cancelScheduledPreparation()
        scheduledFailed = false
        scheduledWasAway = false
        scheduledVisibleSince = nil
        scheduledScene = nil
        if scheduledPlaying { finishPlayback() }
        else if cancelled, let owner = scheduledOwner { publishScheduled(in: owner) }
    }

    private func stopScheduled(in webView: WKWebView) {
        guard scheduledOwner === webView else { return }
        let minute = scheduledPreparation?.call.minute ?? nowMs / Self.minuteMs
        rememberScheduled(minute)
        scheduledCalls.removeAll { $0.minute == minute }
        cancelScheduledPreparation()
        scheduledFailed = false
        if scheduledPlaying, playbackOwner === webView { finishPlayback() }
        else { publishScheduled(in: webView) }
        evaluateScheduledCalls()
    }

    private func rememberScheduled(_ minute: Int) {
        guard handledMinutes.insert(minute).inserted else { return }
        handledOrder.append(minute)
        if handledOrder.count > 64 { handledMinutes.remove(handledOrder.removeFirst()) }
    }

    private func discardMissedCalls(endingBy instantMs: Int) {
        let missed = scheduledCalls.prefix { $0.instantMs + Self.minuteMs <= instantMs }
        for call in missed { rememberScheduled(call.minute) }
        scheduledCalls.removeFirst(missed.count)
    }

    private func armScheduledTimer(at instantMs: Int) {
        let delay = max(1, instantMs - nowMs)
        scheduledTimer = Task { @MainActor [weak self] in
            try? await Task.sleep(for: .milliseconds(Int64(delay)))
            guard !Task.isCancelled else { return }
            self?.evaluateScheduledCalls()
        }
    }

    private func evaluateScheduledCalls() {
        scheduledTimer?.cancel()
        scheduledTimer = nil
        guard let owner = scheduledOwner else {
            cancelScheduledPreparation()
            return
        }
        guard !scheduledWasAway, isClockPage(owner), isSceneVisible(owner) else {
            if cancelScheduledPreparation() { publishScheduled(in: owner) }
            return
        }
        let clock = nowMs
        discardMissedCalls(endingBy: clock)
        if scheduledCalls.first != scheduledPreparation?.call, cancelScheduledPreparation() { publishScheduled(in: owner) }
        guard let call = scheduledCalls.first else { return }
        if call.instantMs > clock {
            armScheduledTimer(at: call.instantMs)
            return
        }

        let recording: PreparedRecording?
        switch call.recording {
        case .bundled(let filename):
            recording = Self.bundledRecording(filename)
        case .online(let filename, let id):
            guard let preparation = scheduledPreparation else {
                prepareScheduledRecording(call, filename: filename, id: id, in: owner)
                return
            }
            guard preparation.task == nil else { return }
            recording = preparation.recording
        }

        let wasFailed = scheduledFailed
        let result = startScheduled(call, recording: recording, in: owner)
        scheduledFailed = result != .started
        if result == .temporaryFailure {
            if !wasFailed { publishScheduled(in: owner) }
            armScheduledTimer(at: min(nowMs + 500, call.instantMs + Self.minuteMs))
            return
        }
        scheduledCalls.removeFirst()
        let cancelled = cancelScheduledPreparation()
        if result == .started { rememberScheduled(call.minute) }
        if result == .started || scheduledFailed != wasFailed || cancelled { publishScheduled(in: owner) }
        if let next = scheduledCalls.first { armScheduledTimer(at: next.instantMs) }
    }

    private func prepareScheduledRecording(_ call: ScheduledCall, filename: String, id: String, in webView: WKWebView) {
        clearPendingPlayback()
        if !scheduledPlaying { finishPlayback() }
        let task = Task { @MainActor [weak webView] in
            let data: Data?
            if call.simulateOnlineUnavailable { data = nil }
            else { data = await Self.downloadOnlineRecording(id) }
            guard !Task.isCancelled, scheduledPreparation?.call == call, let webView, scheduledOwner === webView else { return }
            scheduledPreparation?.task = nil
            scheduledPreparation?.recording = Self.preparedOnlineRecording(filename: filename, id: id, data: data)
            evaluateScheduledCalls()
        }
        scheduledPreparation = ScheduledPreparation(call: call, task: task, recording: nil)
        publishScheduled(in: webView)
    }

    @discardableResult
    private func cancelScheduledPreparation() -> Bool {
        guard let preparation = scheduledPreparation else { return false }
        scheduledPreparation = nil
        preparation.task?.cancel()
        return true
    }

    private func startScheduled(_ call: ScheduledCall, recording: PreparedRecording?, in webView: WKWebView) -> StartResult {
        guard let recording else { return .unavailable }
        let player = recording.player
        let deadline = call.instantMs + Self.minuteMs
        guard nowMs < deadline else { return .unavailable }
        guard !scheduledWasAway, isSceneVisible(webView) else { return .temporaryFailure }
        clearPendingPlayback()
        finishPlayback()
        guard ForegroundAudioSession.begin(.adhan) else { return .temporaryFailure }
        player.delegate = self
        guard player.play() else {
            ForegroundAudioSession.end(.adhan)
            return .temporaryFailure
        }
        playback = Playback(player: player, token: nil, recording: recording.filename, deadline: deadline)
        playbackOwner = webView
        return .started
    }

    private nonisolated static func validPlayer(_ player: AVAudioPlayer?) -> Bool {
        guard let player else { return false }
        return player.duration.isFinite && player.duration > 0
    }

    private static func bundledRecording(_ filename: String) -> PreparedRecording? {
        guard let url = Bundle.main.url(forResource: filename, withExtension: nil, subdirectory: "app/assets/audio"),
              let player = try? AVAudioPlayer(contentsOf: url), validPlayer(player) else { return nil }
        return PreparedRecording(player: player, filename: filename)
    }

    private static func preparedOnlineRecording(filename: String, id: String, data: Data?) -> PreparedRecording? {
        if let data, let player = try? AVAudioPlayer(data: data), validPlayer(player) {
            return PreparedRecording(player: player, filename: filename)
        }
        return bundledRecording(id == "019" ? fajrRecording : regularRecording)
    }

    private nonisolated static func downloadOnlineRecording(_ id: String) async -> Data? {
        guard let url = URL(string: "https://d1.islamhouse.com/data/ar/ih_sounds/chain/Athan/ar_\(id)_Athan.mp3") else { return nil }
        do {
            let (bytes, response) = try await onlineSession.bytes(from: url)
            defer { bytes.task.cancel() }
            guard let response = response as? HTTPURLResponse, response.statusCode == 200, response.url == url,
                  response.expectedContentLength <= Int64(onlineByteLimit) else { return nil }
            var data = Data()
            if response.expectedContentLength > 0 { data.reserveCapacity(Int(response.expectedContentLength)) }
            for try await byte in bytes {
                guard data.count < onlineByteLimit else { return nil }
                data.append(byte)
            }
            return data.isEmpty ? nil : data
        } catch {
            return nil
        }
    }

    private func play(_ source: AudioSource, request: Request, in webView: WKWebView,
                      replyHandler: @escaping (Any?, String?) -> Void) {
        guard !scheduledPlaying, scheduledPreparation == nil else {
            replyHandler(StartResult.temporaryFailure.reply, nil)
            return
        }
        clearPendingPlayback()
        pending = request
        switch source {
        case .recording(.bundled(let filename)):
            replyHandler(start(Self.bundledRecording(filename)?.player, request: request, in: webView).reply, nil)
        case .recording(.online(let filename, let id)):
            onlinePlaybackTask = Task { @MainActor [weak webView] in
                let data = await Self.downloadOnlineRecording(id)
                guard !Task.isCancelled, pending == request else {
                    replyHandler(["ok": false], nil)
                    return
                }
                onlinePlaybackTask = nil
                let player = Self.preparedOnlineRecording(filename: filename, id: id, data: data)?.player
                replyHandler(start(player, request: request, in: webView).reply, nil)
            }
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
        clearPendingPlayback()
        guard let webView, request.isInTime, let player, Self.validPlayer(player) else { return .unavailable }
        guard isForeground(webView) else { return .temporaryFailure }
        guard !scheduledPlaying, scheduledPreparation == nil else { return .temporaryFailure }

        finishPlayback()
        guard ForegroundAudioSession.begin(.adhan) else { return .temporaryFailure }
        player.delegate = self
        guard player.play() else {
            ForegroundAudioSession.end(.adhan)
            return .temporaryFailure
        }
        playback = Playback(player: player, token: request.token, recording: nil, deadline: request.deadline)
        playbackOwner = webView
        return .started
    }

    func stopPlayback(in webView: WKWebView, token: Int? = nil) {
        if let pending, pending.owner == ObjectIdentifier(webView), token == nil || token == pending.token {
            clearPendingPlayback()
        }
        if playbackOwner === webView, !scheduledPlaying, token == nil || token == playback?.token {
            finishPlayback()
        }
    }

    private func clearPendingPlayback() {
        pending = nil
        onlinePlaybackTask?.cancel()
        onlinePlaybackTask = nil
    }

    private func finishPlayback(failed: Bool = false) {
        guard let playback else { return }
        let webView = playbackOwner
        if scheduledPlaying, failed { scheduledFailed = true }
        self.playback = nil
        playbackOwner = nil
        playbackInterrupted = false
        interruptionTimer?.cancel()
        interruptionTimer = nil
        playback.player.delegate = nil
        playback.player.stop()
        ForegroundAudioSession.end(.adhan)

        if let webView, let token = playback.token, BundledWebHandler.owns(webView.url) {
            webView.callAsyncJavaScript("window.dispatchEvent(new CustomEvent('eclockadhanended', { detail: { token, failed } }));",
                                        arguments: ["token": token, "failed": failed], in: nil, in: .page, completionHandler: nil)
        } else if let webView, playback.token == nil {
            publishScheduled(in: webView)
        }
    }

    nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        playerEnded(ObjectIdentifier(player), failed: !flag)
    }

    nonisolated func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: Error?) {
        playerEnded(ObjectIdentifier(player), failed: true)
    }

    private nonisolated func playerEnded(_ identity: ObjectIdentifier, failed: Bool) {
        Task { @MainActor in
            guard let playback, ObjectIdentifier(playback.player) == identity else { return }
            finishPlayback(failed: failed)
        }
    }

    @objc private nonisolated func clockChanged(_ notification: Notification) {
        Task { @MainActor in
            if let owner = scheduledOwner { updateScheduledScene(in: owner) }
        }
    }

    @objc private func sceneChanged(_ notification: Notification) {
        guard let owner = scheduledOwner, let scene = notification.object as? UIScene,
              scene === scheduledScene else { return }
        if notification.name == UIScene.didEnterBackgroundNotification {
            stopPlayback(in: owner)
            markScheduledAway(in: owner)
        }
        updateScheduledScene(in: owner)
    }

    @objc private nonisolated func audioInterrupted(_ notification: Notification) {
        guard let rawType = notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
              let type = AVAudioSession.InterruptionType(rawValue: rawType) else { return }
        let options = notification.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt ?? 0
        let shouldResume = AVAudioSession.InterruptionOptions(rawValue: options).contains(.shouldResume)
        Task { @MainActor in
            switch type {
            case .began:
                beginAudioInterruption()
            case .ended:
                endAudioInterruption(shouldResume: shouldResume)
            @unknown default:
                break
            }
        }
    }

    @objc private nonisolated func mediaServicesReset(_ notification: Notification) {
        Task { @MainActor in
            ForegroundAudioSession.invalidate()
            finishPlayback(failed: true)
            evaluateScheduledCalls()
        }
    }

    private func beginAudioInterruption() {
        ForegroundAudioSession.invalidate()
        guard let playback else { return }
        guard let deadline = playback.deadline, nowMs < deadline else {
            finishPlayback(failed: playback.deadline != nil)
            return
        }
        playback.player.pause()
        playbackInterrupted = true
        armInterruptionTimer(at: deadline, resume: false)
    }

    private func endAudioInterruption(shouldResume: Bool) {
        if playbackInterrupted {
            if shouldResume { resumeInterruptedPlayback() }
            else { finishPlayback() }
        }
        evaluateScheduledCalls()
    }

    private func resumeInterruptedPlayback() {
        guard let playback, let deadline = playback.deadline, let owner = playbackOwner,
              nowMs < deadline, isSceneVisible(owner), isClockPage(owner) else {
            finishPlayback(failed: true)
            return
        }
        if ForegroundAudioSession.begin(.adhan), playback.player.play() {
            playbackInterrupted = false
            interruptionTimer?.cancel()
            interruptionTimer = nil
        } else {
            ForegroundAudioSession.end(.adhan)
            armInterruptionTimer(at: min(nowMs + 500, deadline), resume: true)
        }
    }

    private func armInterruptionTimer(at instantMs: Int, resume: Bool) {
        let delay = max(1, instantMs - nowMs)
        interruptionTimer?.cancel()
        interruptionTimer = Task { @MainActor [weak self] in
            try? await Task.sleep(for: .milliseconds(Int64(delay)))
            guard !Task.isCancelled, let self else { return }
            if resume { self.resumeInterruptedPlayback() }
            else { self.finishPlayback(failed: true) }
        }
    }
}
