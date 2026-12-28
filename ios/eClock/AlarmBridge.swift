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

    private enum Recurrence: String {
        case once, daily, weekly, prayer
    }

    private struct Configuration {
        let id: String
        let enabled: Bool
        let dateComponents: DateComponents
        let recurrence: Recurrence
        let weekdays: [Int]
        let prayerInstants: [Int]
        let tone: Tone
        let title: String
        let body: String

        init?(_ message: [String: Any], timeZone: TimeZone?) {
            guard let id = message["id"] as? String, Self.validID(id),
                  let enabled = AlarmBridge.boolean(message["enabled"]), message["name"] is String,
                  let time = message["time"] as? String, let toneName = message["tone"] as? String,
                  let tone = Tone(rawValue: toneName),
                  let recurrenceName = (message["repeat"] ?? "daily") as? String,
                  let recurrence = Recurrence(rawValue: recurrenceName),
                  let weekdays = Self.weekdays(message["weekdays"] ?? [NSNumber]()),
                  let title = message["title"] as? String, let body = message["body"] as? String else { return nil }

            let bytes = Array(time.utf8)
            guard bytes.count == 5, bytes[2] == 58,
                  [bytes[0], bytes[1], bytes[3], bytes[4]].allSatisfy({ (48...57).contains($0) }),
                  let hour = Int(time.prefix(2)), let minute = Int(time.suffix(2)),
                  hour < 24, minute < 60 else { return nil }

            var components = DateComponents(timeZone: timeZone, hour: hour, minute: minute)
            if recurrence == .once {
                if let input = message["date"], !(input is NSNull) {
                    guard let date = input as? String, let civil = Self.gregorianDate(date) else { return nil }
                    components.year = civil.year
                    components.month = civil.month
                    components.day = civil.day
                    components.second = 0
                } else if enabled {
                    return nil
                }
            }
            if recurrence == .weekly && enabled && weekdays.isEmpty { return nil }
            let prayerInstants: [Int]
            if recurrence == .prayer {
                guard let instants = Self.prayerInstants(message["prayerInstants"]) else { return nil }
                prayerInstants = instants
            } else {
                prayerInstants = []
            }
            if recurrence != .daily {
                var calendar = Calendar(identifier: .gregorian)
                calendar.timeZone = timeZone ?? .autoupdatingCurrent
                components.calendar = calendar
            }
            // Without a fixed zone, match the clock's wall time in the device's current zone.
            self.id = id
            self.enabled = enabled
            self.dateComponents = components
            self.recurrence = recurrence
            self.weekdays = weekdays
            self.prayerInstants = prayerInstants
            self.tone = tone
            self.title = String(title.prefix(120))
            self.body = String(body.prefix(240))
        }

        private static func validID(_ id: String) -> Bool {
            (1...48).contains(id.utf8.count)
                && id.utf8.allSatisfy { $0 == 45 || (48...57).contains($0) || (97...122).contains($0) }
        }

        private static func weekdays(_ value: Any) -> [Int]? {
            guard let values = value as? [NSNumber], values.count <= 7 else { return nil }
            var weekdays = Set<Int>()
            for number in values {
                let day = number.intValue
                guard CFGetTypeID(number) != CFBooleanGetTypeID(), (0...6).contains(day),
                      number.doubleValue == Double(day), weekdays.insert(day).inserted else { return nil }
            }
            return weekdays.sorted()
        }

        private static func prayerInstants(_ value: Any?) -> [Int]? {
            guard let values = value as? [NSNumber], values.count <= 3 else { return nil }
            // Bound the timestamp to Gregorian years 1970–9999.
            let latest = 253_402_300_740_000
            var instants: [Int] = []
            for number in values {
                guard CFGetTypeID(number) != CFBooleanGetTypeID(), let instant = Int(exactly: number.doubleValue),
                      (0...latest).contains(instant), instant % 60_000 == 0,
                      instants.last.map({ instant > $0 }) ?? true else { return nil }
                instants.append(instant)
            }
            return instants
        }

        private static func gregorianDate(_ value: String) -> DateComponents? {
            let bytes = Array(value.utf8)
            guard bytes.count == 10, bytes[4] == 45, bytes[7] == 45,
                  bytes.enumerated().allSatisfy({ $0.offset == 4 || $0.offset == 7 || (48...57).contains($0.element) }),
                  let year = Int(value.prefix(4)), year > 0,
                  let month = Int(value.dropFirst(5).prefix(2)), let day = Int(value.suffix(2)) else { return nil }
            var calendar = Calendar(identifier: .gregorian)
            calendar.timeZone = .gmt
            let date = DateComponents(year: year, month: month, day: day)
            return date.isValidDate(in: calendar) ? date : nil
        }

        private func onceIsUpcoming(at now: Date) -> Bool {
            guard let calendar = dateComponents.calendar,
                  dateComponents.isValidDate(in: calendar), let date = calendar.date(from: dateComponents),
                  let first = calendar.nextDate(after: calendar.startOfDay(for: date).addingTimeInterval(-1),
                                                matching: dateComponents, matchingPolicy: .strict,
                                                repeatedTimePolicy: .first) else { return false }
            return first > now
        }

        func notificationRequests(at now: Date) -> [UNNotificationRequest] {
            let content = UNMutableNotificationContent()
            content.title = title
            content.body = body
            content.sound = UNNotificationSound(named: UNNotificationSoundName(rawValue: tone.fileName))
            content.userInfo = ["eClockAlarmTone": tone.rawValue]
            let identifier = alarmNotificationPrefix + id

            func request(_ components: DateComponents, suffix: String = "", repeats: Bool = true) -> UNNotificationRequest {
                let trigger = UNCalendarNotificationTrigger(dateMatching: components, repeats: repeats)
                return UNNotificationRequest(identifier: identifier + suffix, content: content, trigger: trigger)
            }

            switch recurrence {
            case .daily:
                return [request(dateComponents)]
            case .weekly:
                return weekdays.map { day in
                    var components = dateComponents
                    components.weekday = day + 1
                    return request(components, suffix: ".weekday-\(day)")
                }
            case .once:
                return onceIsUpcoming(at: now) ? [request(dateComponents, suffix: ".once", repeats: false)] : []
            case .prayer:
                var calendar = Calendar(identifier: .gregorian)
                calendar.timeZone = .gmt
                return prayerInstants.compactMap { instant in
                    let date = Date(timeIntervalSince1970: Double(instant) / 1_000)
                    guard date > now else { return nil }
                    var components = calendar.dateComponents([.year, .month, .day, .hour, .minute, .second], from: date)
                    components.calendar = calendar
                    components.timeZone = .gmt
                    return request(components, suffix: ".prayer-\(instant)", repeats: false)
                }
            }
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

    private static func notificationPrayerInstant(_ identifier: String) -> Int? {
        let parts = identifier.dropFirst(alarmNotificationPrefix.count).split(separator: ".", maxSplits: 1)
        let prefix = "prayer-"
        guard parts.count == 2, parts[1].hasPrefix(prefix) else { return nil }
        return Int(parts[1].dropFirst(prefix.count))
    }

    #if DEBUG
    private func pendingAlarms() async -> [[String: Any]] {
        let pending = await notifications.pendingNotificationRequests()
        let alarms: [(id: String, order: Int, row: [String: Any])] = pending.compactMap { request in
            guard request.identifier.hasPrefix(alarmNotificationPrefix),
                  let id = request.identifier.dropFirst(alarmNotificationPrefix.count).split(separator: ".").first,
                  let trigger = request.trigger as? UNCalendarNotificationTrigger,
                  let hour = trigger.dateComponents.hour, let minute = trigger.dateComponents.minute,
                  let tone = request.content.userInfo["eClockAlarmTone"] as? String else { return nil }
            let components = trigger.dateComponents
            let weekday = components.weekday.map { $0 - 1 }
            let instant = Self.notificationPrayerInstant(request.identifier)
            let recurrence: Recurrence = trigger.repeats ? (weekday == nil ? .daily : .weekly)
                : (instant == nil ? .once : .prayer)
            var date: String?
            if !trigger.repeats, let year = components.year, let month = components.month, let day = components.day {
                date = String(format: "%04d-%02d-%02d", year, month, day)
            }
            var row: [String: Any] = [
                "id": String(id),
                "time": String(format: "%02d:%02d", hour, minute),
                "timeZone": components.timeZone?.identifier ?? "device",
                "tone": tone,
                "repeat": recurrence.rawValue,
                "weekday": weekday.map { $0 as Any } ?? NSNull(),
                "date": date.map { $0 as Any } ?? NSNull(),
            ]
            if let instant { row["instantMs"] = instant }
            return (String(id), instant ?? weekday ?? -1, row)
        }
        return alarms.sorted { ($0.id, $0.order) < ($1.id, $1.order) }.map { $0.row }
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

    private func matches(_ current: UNNotificationRequest, _ desired: UNNotificationRequest) -> Bool {
        guard let old = current.trigger as? UNCalendarNotificationTrigger,
              let new = desired.trigger as? UNCalendarNotificationTrigger, old.repeats == new.repeats else { return false }
        let before = old.dateComponents
        let after = new.dateComponents
        let sameCalendar = before.calendar?.identifier == after.calendar?.identifier
            && before.calendar?.timeZone.identifier == after.calendar?.timeZone.identifier
            && before.timeZone?.identifier == after.timeZone?.identifier
        let sameDay = before.year == after.year && before.month == after.month
            && before.day == after.day && before.weekday == after.weekday
        let sameTime = before.hour == after.hour && before.minute == after.minute
            && before.second == after.second
        let oldTone = current.content.userInfo["eClockAlarmTone"] as? String
        let newTone = desired.content.userInfo["eClockAlarmTone"] as? String
        return sameCalendar && sameDay && sameTime && oldTone == newTone
            && current.content.title == desired.content.title && current.content.body == desired.content.body
    }

    private func queueSchedule(_ configurations: [Configuration], status: Status, revision: Int) -> Task<Status, Never> {
        let previous = schedulingTask
        let task = Task<Status, Never> { @MainActor in
            // Serialize mutations so an earlier add cannot arrive after a newer removal.
            _ = await previous?.value
            guard revision == latestRevision else { return status }
            let pending = await notifications.pendingNotificationRequests().filter { isAlarmNotification($0.identifier) }
            guard revision == latestRevision else { return status }
            let now = Date()
            let desired = status == .authorized ? configurations.flatMap { $0.notificationRequests(at: now) } : []
            let desiredIdentifiers = Set(desired.map(\.identifier))
            let obsolete = pending.map(\.identifier).filter { !desiredIdentifiers.contains($0) }
            var result = status
            if !obsolete.isEmpty, !(await removeRequests(obsolete)) { result = .unavailable }

            for request in desired {
                guard revision == latestRevision else { return result }
                if let previous = pending.first(where: { $0.identifier == request.identifier }),
                   matches(previous, request) { continue }
                let prayerDate = Self.notificationPrayerInstant(request.identifier).map {
                    Date(timeIntervalSince1970: Double($0) / 1_000)
                }
                if let prayerDate, prayerDate <= Date() { continue }
                do {
                    try await notifications.add(request)
                } catch {
                    guard revision == latestRevision else { return result }
                    if let prayerDate, prayerDate <= Date() { continue }
                    _ = await removeRequests([request.identifier])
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
