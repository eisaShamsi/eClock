import AVFoundation
import CoreFoundation
import UIKit
import UserNotifications
import WebKit

private let alarmNotificationIdentifier = "ae.eisashamsi.eclock.daily-alarm"

@MainActor
final class AlarmBridge: NSObject, WKScriptMessageHandlerWithReply, UNUserNotificationCenterDelegate, AVAudioPlayerDelegate {
    static let name = "eClockAlarm"
    static let shared = AlarmBridge()

    private enum Status: String, Sendable {
        case authorized, denied, notDetermined, unavailable

        var reply: [String: String] { ["status": rawValue] }
    }

    private enum Tone: String {
        case twinBell = "twin-bell"
        case digitalBeep = "digital-beep"
        case risingChime = "rising-chime"

        var fileName: String { rawValue + ".wav" }
        var fileURL: URL? { Bundle.main.url(forResource: rawValue, withExtension: "wav") }
    }

    private struct Configuration {
        let dateComponents: DateComponents
        let tone: Tone
        let title: String
        let body: String

        init?(_ message: [String: Any]) {
            guard let time = message["time"] as? String, let toneName = message["tone"] as? String,
                  let tone = Tone(rawValue: toneName), let timeZoneChoice = message["timeZone"] as? String,
                  let title = message["title"] as? String, let body = message["body"] as? String else { return nil }

            let bytes = Array(time.utf8)
            guard bytes.count == 5, bytes[2] == 58,
                  [bytes[0], bytes[1], bytes[3], bytes[4]].allSatisfy({ (48...57).contains($0) }),
                  let hour = Int(time.prefix(2)), let minute = Int(time.suffix(2)),
                  hour < 24, minute < 60 else { return nil }

            var components = DateComponents(hour: hour, minute: minute)
            // Without a fixed zone, match the clock's wall time in the device's current zone.
            if timeZoneChoice != "device" {
                guard let zone = TimeZone(identifier: timeZoneChoice) else { return nil }
                components.timeZone = zone
            }
            self.dateComponents = components
            self.tone = tone
            self.title = String(title.prefix(120))
            self.body = String(body.prefix(240))
        }
    }

    private let notifications = UNUserNotificationCenter.current()
    private var latestRevision = 0
    private var alarmEnabled = false
    private var authorizationTask: Task<Status, Never>?
    private var schedulingTask: Task<Status, Never>?
    private var audioPlayer: AVAudioPlayer?
    private weak var audioWebView: WKWebView?
    private var isRinging = false

    private override init() {
        super.init()
        NotificationCenter.default.addObserver(self, selector: #selector(audioInterrupted(_:)),
                                               name: AVAudioSession.interruptionNotification, object: nil)
    }

    func installNotificationDelegate() {
        notifications.delegate = self
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter,
                                            willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        // The live clock presents and plays its own alarm when it is in the foreground.
        notification.request.identifier == alarmNotificationIdentifier ? [] : [.banner, .list, .sound]
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.name == Self.name, message.frameInfo.isMainFrame,
              BundledWebHandler.owns(message.frameInfo.request.url),
              let body = message.body as? [String: Any], let action = body["action"] as? String else {
            replyHandler(nil, "Invalid alarm request")
            return
        }

        switch action {
        case "configure":
            guard let enabled = Self.boolean(body["enabled"]) else {
                replyHandler(Status.unavailable.reply, nil)
                return
            }
            let configuration = enabled ? Configuration(body) : nil
            guard !enabled || configuration != nil else {
                replyHandler(Status.unavailable.reply, nil)
                return
            }
            configure(configuration, requestPermission: Self.boolean(body["requestPermission"]) == true, replyHandler)
        case "status":
            Task { @MainActor in
                replyHandler((await notificationStatus()).reply, nil)
            }
        case "ring", "preview":
            guard let webView = message.webView, let toneName = body["tone"] as? String,
                  let tone = Tone(rawValue: toneName) else {
                replyHandler(["ok": false], nil)
                return
            }
            replyHandler(["ok": play(tone, looping: action == "ring", in: webView)], nil)
        case "stop":
            if Self.boolean(body["ownerOnly"]) == true {
                if let webView = message.webView {
                    stopPlayback(in: webView)
                }
            } else {
                stopPlayback()
            }
            replyHandler(["ok": true], nil)
        default:
            replyHandler(nil, "Unknown alarm action")
        }
    }

    private static func boolean(_ value: Any?) -> Bool? {
        guard let number = value as? NSNumber, CFGetTypeID(number) == CFBooleanGetTypeID() else { return nil }
        return number.boolValue
    }

    private func configure(_ configuration: Configuration?, requestPermission: Bool,
                           _ replyHandler: @escaping (Any?, String?) -> Void) {
        latestRevision += 1
        let revision = latestRevision
        alarmEnabled = configuration != nil

        guard let configuration else {
            if isRinging {
                stopPlayback()
            }
            let removal = queueSchedule(nil, status: .notDetermined, revision: revision)
            Task { @MainActor in
                _ = await removal.value
                replyHandler((await notificationStatus()).reply, nil)
            }
            return
        }

        if requestPermission, authorizationTask == nil {
            let task = Task<Status, Never> { @MainActor in
                let status = await notificationStatus()
                guard alarmEnabled, status == .notDetermined else { return status }
                do {
                    _ = try await notifications.requestAuthorization(options: [.alert, .sound])
                    return await notificationStatus()
                } catch {
                    return .unavailable
                }
            }
            authorizationTask = task
            Task { @MainActor in
                _ = await task.value
                authorizationTask = nil
            }
        }
        let pendingAuthorization = authorizationTask

        Task { @MainActor in
            let status: Status
            if let pendingAuthorization {
                status = await pendingAuthorization.value
            } else {
                status = await notificationStatus()
            }
            guard revision == latestRevision else {
                replyHandler(status.reply, nil)
                return
            }
            let scheduling = queueSchedule(configuration, status: status, revision: revision)
            replyHandler((await scheduling.value).reply, nil)
        }
    }

    private func notificationStatus() async -> Status {
        let settings = await notifications.notificationSettings()
        switch settings.authorizationStatus {
        case .authorized, .provisional, .ephemeral: return .authorized
        case .denied: return .denied
        case .notDetermined: return .notDetermined
        @unknown default: return .unavailable
        }
    }

    private func queueSchedule(_ configuration: Configuration?, status: Status, revision: Int) -> Task<Status, Never> {
        let previous = schedulingTask
        let task = Task<Status, Never> { @MainActor in
            // Serialize mutations so an earlier add cannot arrive after a newer removal.
            _ = await previous?.value
            guard revision == latestRevision else { return status }
            guard let configuration, status == .authorized else {
                notifications.removePendingNotificationRequests(withIdentifiers: [alarmNotificationIdentifier])
                return status
            }

            let content = UNMutableNotificationContent()
            content.title = configuration.title
            content.body = configuration.body
            content.sound = UNNotificationSound(named: UNNotificationSoundName(rawValue: configuration.tone.fileName))
            let trigger = UNCalendarNotificationTrigger(dateMatching: configuration.dateComponents, repeats: true)
            let request = UNNotificationRequest(identifier: alarmNotificationIdentifier, content: content, trigger: trigger)
            do {
                try await notifications.add(request)
                return .authorized
            } catch {
                notifications.removePendingNotificationRequests(withIdentifiers: [alarmNotificationIdentifier])
                return .unavailable
            }
        }
        schedulingTask = task
        return task
    }

    private func play(_ tone: Tone, looping: Bool, in webView: WKWebView) -> Bool {
        guard let scene = webView.window?.windowScene,
              scene.activationState == .foregroundActive || scene.activationState == .foregroundInactive,
              let file = tone.fileURL, let player = try? AVAudioPlayer(contentsOf: file),
              player.duration >= 1, player.duration < 30 else { return false }
        if isRinging, audioPlayer?.isPlaying == true {
            return looping
        }
        stopPlayback()
        // The cap follows the playback clock even if the app's timers are delayed.
        player.numberOfLoops = looping ? max(0, Int(60 / player.duration) - 1) : 0
        guard ForegroundAudioSession.begin(.alarm) else { return false }
        player.delegate = self
        guard player.play() else {
            ForegroundAudioSession.end(.alarm)
            return false
        }
        audioPlayer = player
        audioWebView = webView
        isRinging = looping
        return true
    }

    func stopPlayback(in webView: WKWebView) {
        if audioWebView === webView {
            stopPlayback()
        }
    }

    private func stopPlayback() {
        audioPlayer?.delegate = nil
        audioPlayer?.stop()
        audioPlayer = nil
        audioWebView = nil
        isRinging = false
        ForegroundAudioSession.end(.alarm)
    }

    nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        playerEnded(ObjectIdentifier(player))
    }

    nonisolated func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: Error?) {
        playerEnded(ObjectIdentifier(player))
    }

    private nonisolated func playerEnded(_ identity: ObjectIdentifier) {
        Task { @MainActor in
            if let audioPlayer, ObjectIdentifier(audioPlayer) == identity { stopPlayback() }
        }
    }

    @objc private nonisolated func audioInterrupted(_ notification: Notification) {
        guard let rawType = notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
              AVAudioSession.InterruptionType(rawValue: rawType) == .began else { return }
        Task { @MainActor in stopPlayback() }
    }
}
