import AVFoundation
import CoreFoundation
import UIKit
import UserNotifications
import WebKit

private let legacyAlarmNotificationIdentifier = "ae.eisashamsi.eclock.daily-alarm"
private let alarmNotificationPrefix = legacyAlarmNotificationIdentifier + "."

private func isAlarmNotification(_ identifier: String) -> Bool {
    identifier == legacyAlarmNotificationIdentifier || identifier.hasPrefix(alarmNotificationPrefix)
}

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
        case classicBell = "classic-bell"
        case westminster
        case radioBuzzer = "radio-buzzer"

        var fileName: String { rawValue + ".wav" }
        var fileURL: URL? { Bundle.main.url(forResource: rawValue, withExtension: "wav") }
    }

    private struct Configuration {
        let id: String
        let enabled: Bool
        let dateComponents: DateComponents
        let tone: Tone
        let title: String
        let body: String

        var identifier: String { alarmNotificationPrefix + id }

        init?(_ message: [String: Any], timeZone: TimeZone?) {
            guard let id = message["id"] as? String, Self.validID(id),
                  let enabled = AlarmBridge.boolean(message["enabled"]), message["name"] is String,
                  let time = message["time"] as? String, let toneName = message["tone"] as? String,
                  let tone = Tone(rawValue: toneName),
                  let title = message["title"] as? String, let body = message["body"] as? String else { return nil }

            let bytes = Array(time.utf8)
            guard bytes.count == 5, bytes[2] == 58,
                  [bytes[0], bytes[1], bytes[3], bytes[4]].allSatisfy({ (48...57).contains($0) }),
                  let hour = Int(time.prefix(2)), let minute = Int(time.suffix(2)),
                  hour < 24, minute < 60 else { return nil }

            // Without a fixed zone, match the clock's wall time in the device's current zone.
            self.id = id
            self.enabled = enabled
            self.dateComponents = DateComponents(timeZone: timeZone, hour: hour, minute: minute)
            self.tone = tone
            self.title = String(title.prefix(120))
            self.body = String(body.prefix(240))
        }

        private static func validID(_ id: String) -> Bool {
            (1...48).contains(id.utf8.count)
                && id.utf8.allSatisfy { $0 == 45 || (48...57).contains($0) || (97...122).contains($0) }
        }

        func matches(_ request: UNNotificationRequest) -> Bool {
            guard let trigger = request.trigger as? UNCalendarNotificationTrigger, trigger.repeats else { return false }
            return trigger.dateComponents.hour == dateComponents.hour
                && trigger.dateComponents.minute == dateComponents.minute
                && trigger.dateComponents.timeZone?.identifier == dateComponents.timeZone?.identifier
                && request.content.title == title
                && request.content.body == body
                && request.content.userInfo["eClockAlarmTone"] as? String == tone.rawValue
        }

        func notificationRequest() -> UNNotificationRequest {
            let content = UNMutableNotificationContent()
            content.title = title
            content.body = body
            content.sound = UNNotificationSound(named: UNNotificationSoundName(rawValue: tone.fileName))
            content.userInfo = ["eClockAlarmTone": tone.rawValue]
            let trigger = UNCalendarNotificationTrigger(dateMatching: dateComponents, repeats: true)
            return UNNotificationRequest(identifier: identifier, content: content, trigger: trigger)
        }
    }

    private let notifications = UNUserNotificationCenter.current()
    private var latestRevision = 0
    private var hasEnabledAlarms = false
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
        isAlarmNotification(notification.request.identifier) ? [] : [.banner, .list, .sound]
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
            guard let configurations = Self.configurations(body) else {
                replyHandler(Status.unavailable.reply, nil)
                return
            }
            configure(configurations, requestPermission: Self.boolean(body["requestPermission"]) == true, replyHandler)
        case "status":
            Task { @MainActor in
                replyHandler((await notificationStatus()).reply, nil)
            }
        #if DEBUG
        case "pending":
            Task { @MainActor in
                replyHandler(["alarms": await pendingAlarms()], nil)
            }
        #endif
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

    private nonisolated static func boolean(_ value: Any?) -> Bool? {
        guard let number = value as? NSNumber, CFGetTypeID(number) == CFBooleanGetTypeID() else { return nil }
        return number.boolValue
    }

    private static func configurations(_ message: [String: Any]) -> [Configuration]? {
        guard let records = message["alarms"] as? [[String: Any]], records.count <= 4,
              let choice = message["timeZone"] as? String else { return nil }
        let timeZone = choice == "device" ? nil : TimeZone(identifier: choice)
        guard choice == "device" || timeZone != nil else { return nil }

        var ids = Set<String>()
        var enabled: [Configuration] = []
        for record in records {
            guard let configuration = Configuration(record, timeZone: timeZone),
                  ids.insert(configuration.id).inserted else { return nil }
            if configuration.enabled { enabled.append(configuration) }
        }
        return enabled
    }

    #if DEBUG
    private func pendingAlarms() async -> [[String: String]] {
        let pending = await notifications.pendingNotificationRequests()
        return pending.sorted { $0.identifier < $1.identifier }.compactMap { request in
            guard request.identifier.hasPrefix(alarmNotificationPrefix),
                  let trigger = request.trigger as? UNCalendarNotificationTrigger,
                  let hour = trigger.dateComponents.hour, let minute = trigger.dateComponents.minute,
                  let tone = request.content.userInfo["eClockAlarmTone"] as? String else { return nil }
            return [
                "id": String(request.identifier.dropFirst(alarmNotificationPrefix.count)),
                "time": String(format: "%02d:%02d", hour, minute),
                "timeZone": trigger.dateComponents.timeZone?.identifier ?? "device",
                "tone": tone,
            ]
        }
    }
    #endif

    private func configure(_ configurations: [Configuration], requestPermission: Bool,
                           _ replyHandler: @escaping (Any?, String?) -> Void) {
        latestRevision += 1
        let revision = latestRevision
        hasEnabledAlarms = !configurations.isEmpty
        if !hasEnabledAlarms && isRinging { stopPlayback() }

        if requestPermission, hasEnabledAlarms, authorizationTask == nil {
            let task = Task<Status, Never> { @MainActor in
                let status = await notificationStatus()
                guard hasEnabledAlarms, status == .notDetermined else { return status }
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
        let pendingAuthorization = hasEnabledAlarms ? authorizationTask : nil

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
            let scheduling = queueSchedule(configurations, status: status, revision: revision)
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

    private func removeRequests(_ identifiers: [String]) async -> Bool {
        let removing = Set(identifiers)
        notifications.removePendingNotificationRequests(withIdentifiers: identifiers)
        // Removal is asynchronous even though its API has no completion callback.
        for attempt in 0..<4 {
            if attempt > 0 { try? await Task.sleep(nanoseconds: 50_000_000) }
            let pending = await notifications.pendingNotificationRequests()
            if !pending.contains(where: { removing.contains($0.identifier) }) { return true }
        }
        return false
    }

    private func queueSchedule(_ configurations: [Configuration], status: Status, revision: Int) -> Task<Status, Never> {
        let previous = schedulingTask
        let task = Task<Status, Never> { @MainActor in
            // Serialize mutations so an earlier add cannot arrive after a newer removal.
            _ = await previous?.value
            guard revision == latestRevision else { return status }
            let pending = await notifications.pendingNotificationRequests().filter { isAlarmNotification($0.identifier) }
            guard revision == latestRevision else { return status }
            let desired = status == .authorized ? configurations : []
            let desiredIdentifiers = Set(desired.map(\.identifier))
            let obsolete = pending.map(\.identifier).filter { !desiredIdentifiers.contains($0) }
            var result = status
            if !obsolete.isEmpty, !(await removeRequests(obsolete)) { result = .unavailable }

            for configuration in desired {
                guard revision == latestRevision else { return result }
                if let previous = pending.first(where: { $0.identifier == configuration.identifier }),
                   configuration.matches(previous) { continue }
                do {
                    try await notifications.add(configuration.notificationRequest())
                } catch {
                    guard revision == latestRevision else { return result }
                    _ = await removeRequests([configuration.identifier])
                    result = .unavailable
                }
            }
            return result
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
