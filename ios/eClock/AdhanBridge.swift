import AVFoundation
import CoreFoundation
import UIKit
import WebKit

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

    private static let recordings: Set<String> = [
        "adhan-ali-mulla-regular.mp3", "adhan-abdulmajeed-yahya-fajr.mp3",
        "adhan-mishary-alafasy-regular.mp3", "adhan-mishary-alafasy-fajr.mp3",
    ]
    private nonisolated static let minuteMs = 60_000
    private nonisolated static let startWindowMs = 1_000
    private static let scheduleLimit = 15
    private static let scheduleHorizonMs = 73 * 60 * 60 * 1_000
    private static let preparationLeadMs = 3_000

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
        let startsAt: Int?
        let deadline: Int?

        var isInTime: Bool {
            guard let deadline else { return true }
            let now = Date().timeIntervalSince1970 * 1_000
            let start = startsAt ?? deadline - AdhanBridge.minuteMs
            return now >= Double(start) && now < Double(min(deadline, start + AdhanBridge.startWindowMs))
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
        let recording: String

        var minute: Int { instantMs / AdhanBridge.minuteMs }
    }

    private struct ArmedCall {
        let call: ScheduledCall
        let player: AVAudioPlayer
    }

    private var pending: Request?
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
    private var armedCall: ArmedCall?
    private var importRequest: UUID?
    private var importedRecordings: [String: Data] = [:]
    private var scheduledFailed = false
    private var scheduledRevision = 0
    private var handledMinutes: Set<Int> = []
    private var handledOrder: [Int] = []
    private var audioSessionInterrupted = false

    private override init() {
        super.init()
        NotificationCenter.default.addObserver(self, selector: #selector(audioInterrupted(_:)),
                                               name: AVAudioSession.interruptionNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(mediaServicesReset(_:)),
                                               name: AVAudioSession.mediaServicesWereResetNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(clockChanged(_:)),
                                               name: UIApplication.significantTimeChangeNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(routeChanged(_:)),
                                               name: AVAudioSession.routeChangeNotification, object: nil)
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
            let startsAt = Self.positiveInteger(from: body["startsAt"])
            let validStart = startsAt.flatMap { start in deadline.map { $0 > start } } == true
            guard let token = Self.positiveInteger(from: body["token"]),
                  body["deadline"] == nil || deadline != nil,
                  body["startsAt"] == nil || validStart,
                  let source = AudioSource(body) else {
                replyHandler(["ok": false], nil)
                return
            }
            let request = Request(owner: ObjectIdentifier(webView), token: token, startsAt: startsAt, deadline: deadline)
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
        case "prepareScheduledAudio":
            prepareScheduledAudio(body, in: webView, replyHandler: replyHandler)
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
        case "resetScheduledSmokeState" where Self.isSmoke(body):
            guard scheduledOwner === webView else {
                replyHandler(["ok": false], nil)
                return
            }
            resetScheduledPlan()
            handledMinutes.removeAll()
            handledOrder.removeAll()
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

    private func scheduledState(in webView: WKWebView, ok: Bool = true) -> [String: Any] {
        ["ok": ok, "playing": playbackOwner === webView && scheduledPlaying,
         "failed": scheduledOwner === webView && scheduledFailed, "revision": scheduledRevision]
    }

    private func publishScheduled(in webView: WKWebView) {
        scheduledRevision += 1
        guard BundledWebHandler.owns(webView.url), isClockPage(webView) else { return }
        webView.callAsyncJavaScript("""
        window.dispatchEvent(new CustomEvent('eclockadhanscheduledchange', { detail: { playing, failed, revision } }));
        """, arguments: ["playing": playbackOwner === webView && scheduledPlaying,
                         "failed": scheduledOwner === webView && scheduledFailed, "revision": scheduledRevision],
        in: nil, in: .page, completionHandler: nil)
    }

    private var nowMs: Int { Int(Date().timeIntervalSince1970 * 1_000) }

    private func prepareScheduledAudio(_ body: [String: Any], in webView: WKWebView,
                                       replyHandler: @escaping (Any?, String?) -> Void) {
        guard isClockPage(webView), let files = body["files"] as? [String: String], !files.isEmpty,
              files.allSatisfy({ ["regular", "fajr"].contains($0.key) && !$0.value.isEmpty }) else {
            replyHandler(["ok": false], nil)
            return
        }
        if scheduledOwner !== webView { adoptScheduledOwner(webView) }
        let request = UUID()
        importRequest = request
        let decoding = Task.detached(priority: .userInitiated) { () -> [String: Data]? in
            var recordings: [String: Data] = [:]
            for (kind, encoded) in files {
                guard let data = Data(base64Encoded: encoded), Self.validPlayer(try? AVAudioPlayer(data: data)) else {
                    return nil
                }
                recordings[kind] = data
            }
            return recordings
        }
        Task { @MainActor [weak webView] in
            let decoded = await decoding.value
            guard importRequest == request, let webView, scheduledOwner === webView, isClockPage(webView),
                  let decoded else {
                replyHandler(["ok": false], nil)
                return
            }
            let identifiers = decoded.mapValues { _ in UUID().uuidString }
            importedRecordings = Dictionary(uniqueKeysWithValues: decoded.compactMap { kind, data in
                identifiers[kind].map { ($0, data) }
            })
            replyHandler(["ok": true, "recordings": identifiers], nil)
        }
    }

    #if DEBUG
    private static func isSmoke(_ body: [String: Any]) -> Bool {
        ProcessInfo.processInfo.arguments.contains("--eclock-ci-smoke") && body["smoke"] as? Bool == true
    }

    private func scheduledSmokeState(in webView: WKWebView) -> [String: Any] {
        var state = scheduledState(in: webView)
        let ownsPlayback = playbackOwner === webView && scheduledPlaying
        state["pendingCount"] = scheduledOwner === webView ? scheduledCalls.count : 0
        let armed = scheduledOwner === webView ? armedCall : nil
        state["armed"] = armed != nil
        state["audioSeconds"] = ownsPlayback ? playback?.player.currentTime ?? 0 : armed?.player.currentTime ?? 0
        state["sampledAtMs"] = Date().timeIntervalSince1970 * 1_000
        state["interrupted"] = ownsPlayback && playbackInterrupted
        if ownsPlayback, let recording = playback?.recording { state["recording"] = recording }
        return state
    }
    #endif

    private func schedule(_ body: [String: Any], in webView: WKWebView) -> [String: Any] {
        let clock = nowMs
        #if DEBUG
        let smoke = Self.isSmoke(body)
        #else
        let smoke = false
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
                  let recording = record["recording"] as? String,
                  Self.recordings.contains(recording) || (scheduledOwner === webView && importedRecordings[recording] != nil) else {
                return scheduledState(in: webView, ok: false)
            }
            let call = ScheduledCall(instantMs: instant, recording: recording)
            if submittedMinutes.insert(call.minute).inserted { calls.append(call) }
        }

        if scheduledOwner !== webView { adoptScheduledOwner(webView) }
        updateScheduledAvailability(in: webView)
        calls.sort { $0.instantMs < $1.instantMs }
        let previous = scheduledCalls
        let hadError = scheduledFailed
        if submittedCalls != calls || calls.isEmpty { scheduledFailed = false }
        submittedCalls = calls
        // A retried request can catch the first second only if its original attempt preceded the call
        // while this scene was already continuously visible. Never catch up after an away gap.
        let foregroundRetry: Int? = retrySince.flatMap { submitted in
            scheduledVisibleSince.map { submitted >= $0 } == true ? submitted : nil
        }
        scheduledCalls = calls.filter { call in
            let retryOfLiveCall = foregroundRetry.map { $0 < call.instantMs && clock < call.instantMs + Self.startWindowMs } == true
            return !handledMinutes.contains(call.minute)
                && (call.instantMs > clock || !scheduledWasAway && (previous.contains(call) || retryOfLiveCall))
        }

        if calls.isEmpty, scheduledPlaying, playbackOwner === webView {
            finishPlayback()
        } else if hadError && !scheduledFailed {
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
            scheduledWasAway = true
            scheduledVisibleSince = nil
            cancelArmedCall()
            if scheduledPlaying, playbackOwner === webView { finishPlayback() }
        } else if isSceneVisible(webView) {
            if scheduledVisibleSince == nil { scheduledVisibleSince = nowMs }
            if scheduledWasAway {
                scheduledWasAway = false
                discardMissedCalls(endingBy: nowMs + Self.startWindowMs)
            }
        }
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
        cancelArmedCall()
        importRequest = nil
        importedRecordings.removeAll()
        scheduledFailed = false
        scheduledWasAway = false
        scheduledVisibleSince = nil
        scheduledScene = nil
        if scheduledPlaying { finishPlayback() }
    }

    private func stopScheduled(in webView: WKWebView) {
        guard scheduledOwner === webView else { return }
        let minute = armedCall?.call.minute ?? nowMs / Self.minuteMs
        rememberScheduled(minute)
        scheduledCalls.removeAll { $0.minute == minute }
        cancelArmedCall()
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
        let missed = scheduledCalls.prefix { $0.instantMs + Self.startWindowMs <= instantMs }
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
        guard let owner = scheduledOwner, !scheduledWasAway, isClockPage(owner), isSceneVisible(owner),
              !audioSessionInterrupted else {
            cancelArmedCall()
            return
        }
        if let armedCall, armedCall.call != scheduledCalls.first { cancelArmedCall() }
        scheduledCalls.removeAll { handledMinutes.contains($0.minute) }
        let clock = nowMs
        if let armedCall {
            if clock < armedCall.call.instantMs {
                armScheduledTimer(at: armedCall.call.instantMs)
                return
            }
            if clock >= armedCall.call.instantMs + Self.startWindowMs && armedCall.player.currentTime <= 0 {
                cancelArmedCall()
                completeScheduledCall(armedCall.call, started: false, in: owner)
            } else {
                self.armedCall = nil
                adoptStartedPlayer(armedCall.player, call: armedCall.call, in: owner)
                completeScheduledCall(armedCall.call, started: true, in: owner)
            }
            return
        }

        discardMissedCalls(endingBy: clock)
        guard let call = scheduledCalls.first else { return }
        let preparationInstant = call.instantMs - Self.preparationLeadMs
        if preparationInstant > clock {
            armScheduledTimer(at: preparationInstant)
            return
        }

        let result = armOrStartScheduledCall(call, in: owner)
        if armedCall != nil {
            armScheduledTimer(at: call.instantMs)
        } else if result == .temporaryFailure && nowMs < call.instantMs + Self.startWindowMs {
            armScheduledTimer(at: min(nowMs + 150, call.instantMs + Self.startWindowMs))
        } else {
            completeScheduledCall(call, started: result == .started, in: owner)
        }
    }

    private func completeScheduledCall(_ call: ScheduledCall, started: Bool, in webView: WKWebView) {
        scheduledCalls.removeFirst()
        rememberScheduled(call.minute)
        scheduledFailed = !started
        publishScheduled(in: webView)
        if let next = scheduledCalls.first { armScheduledTimer(at: next.instantMs - Self.preparationLeadMs) }
    }

    private func scheduledPlayer(for recording: String) -> AVAudioPlayer? {
        if let data = importedRecordings[recording] { return try? AVAudioPlayer(data: data) }
        guard let url = Bundle.main.url(forResource: recording, withExtension: nil, subdirectory: "app/assets/audio") else {
            return nil
        }
        return try? AVAudioPlayer(contentsOf: url)
    }

    private func armOrStartScheduledCall(_ call: ScheduledCall, in webView: WKWebView) -> StartResult {
        let expiresAt = call.instantMs + Self.startWindowMs
        guard nowMs < expiresAt, let player = scheduledPlayer(for: call.recording), Self.validPlayer(player) else {
            return .unavailable
        }
        pending = nil
        finishPlayback()
        guard ForegroundAudioSession.begin(.adhan) else { return .temporaryFailure }
        guard player.prepareToPlay(), nowMs < expiresAt, !scheduledWasAway,
              isSceneVisible(webView), isClockPage(webView) else {
            ForegroundAudioSession.end(.adhan)
            return nowMs < expiresAt ? .temporaryFailure : .unavailable
        }

        player.delegate = self
        // Sample wall time first so reading the audio clock cannot move the target earlier.
        let remaining = Double(call.instantMs) / 1_000 - Date().timeIntervalSince1970
        let deviceTime = player.deviceCurrentTime
        let accepted = remaining > 0 ? player.play(atTime: deviceTime + remaining) : player.play()
        guard accepted else {
            player.delegate = nil
            ForegroundAudioSession.end(.adhan)
            return .temporaryFailure
        }
        if remaining > 0 {
            armedCall = ArmedCall(call: call, player: player)
        } else {
            adoptStartedPlayer(player, call: call, in: webView)
        }
        return .started
    }

    private func adoptStartedPlayer(_ player: AVAudioPlayer, call: ScheduledCall, in webView: WKWebView) {
        playback = Playback(player: player, token: nil, recording: call.recording,
                            deadline: call.instantMs + Self.minuteMs)
        playbackOwner = webView
    }

    private func cancelArmedCall() {
        guard let armedCall else { return }
        self.armedCall = nil
        if armedCall.player.currentTime > 0 { rememberScheduled(armedCall.call.minute) }
        armedCall.player.delegate = nil
        armedCall.player.stop()
        ForegroundAudioSession.end(.adhan)
    }

    private nonisolated static func validPlayer(_ player: AVAudioPlayer?) -> Bool {
        guard let player else { return false }
        return player.duration.isFinite && player.duration > 0
    }

    private func play(_ source: AudioSource, request: Request, in webView: WKWebView,
                      replyHandler: @escaping (Any?, String?) -> Void) {
        guard !scheduledPlaying, armedCall == nil else {
            replyHandler(StartResult.temporaryFailure.reply, nil)
            return
        }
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
        guard !scheduledPlaying, armedCall == nil else { return .temporaryFailure }

        finishPlayback()
        let result = startAudio(player, isInTime: { request.isInTime }, isVisible: { self.isForeground(webView) })
        guard result == .started else { return result }
        playback = Playback(player: player, token: request.token, recording: nil, deadline: request.deadline)
        playbackOwner = webView
        return .started
    }

    private func startAudio(_ player: AVAudioPlayer, isInTime: () -> Bool, isVisible: () -> Bool) -> StartResult {
        guard ForegroundAudioSession.begin(.adhan) else { return .temporaryFailure }
        let result: StartResult
        if !isInTime() {
            result = .unavailable
        } else if !isVisible() {
            result = .temporaryFailure
        } else {
            player.delegate = self
            result = player.play() ? .started : .temporaryFailure
        }
        if result != .started {
            player.delegate = nil
            ForegroundAudioSession.end(.adhan)
        }
        return result
    }

    func stopPlayback(in webView: WKWebView, token: Int? = nil) {
        if let pending, pending.owner == ObjectIdentifier(webView), token == nil || token == pending.token {
            self.pending = nil
        }
        if playbackOwner === webView, !scheduledPlaying, token == nil || token == playback?.token {
            finishPlayback()
        }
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
            if let armedCall, ObjectIdentifier(armedCall.player) == identity,
               let owner = scheduledOwner, scheduledCalls.first == armedCall.call {
                cancelArmedCall()
                completeScheduledCall(armedCall.call, started: !failed, in: owner)
                return
            }
            guard let playback, ObjectIdentifier(playback.player) == identity else { return }
            finishPlayback(failed: failed)
        }
    }

    @objc private nonisolated func clockChanged(_ notification: Notification) {
        Task { @MainActor in
            cancelArmedCall()
            if let owner = scheduledOwner { updateScheduledScene(in: owner) }
        }
    }

    @objc private nonisolated func routeChanged(_ notification: Notification) {
        guard let value = notification.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt,
              let reason = AVAudioSession.RouteChangeReason(rawValue: value),
              [.newDeviceAvailable, .oldDeviceUnavailable, .override].contains(reason) else { return }
        Task { @MainActor in
            guard armedCall != nil else { return }
            cancelArmedCall()
            evaluateScheduledCalls()
        }
    }

    @objc private func sceneChanged(_ notification: Notification) {
        guard let owner = scheduledOwner, let scene = notification.object as? UIScene,
              scene === scheduledScene else { return }
        if notification.name == UIScene.didEnterBackgroundNotification {
            scheduledWasAway = true
            scheduledVisibleSince = nil
            stopPlayback(in: owner)
            if playbackOwner === owner, scheduledPlaying { finishPlayback() }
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
            audioSessionInterrupted = false
            cancelArmedCall()
            finishPlayback(failed: true)
            evaluateScheduledCalls()
        }
    }

    private func beginAudioInterruption() {
        audioSessionInterrupted = true
        ForegroundAudioSession.invalidate()
        cancelArmedCall()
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
        audioSessionInterrupted = false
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
