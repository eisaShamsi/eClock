import CoreLocation
import UIKit
import WebKit

@MainActor
final class LocationBridge: NSObject, WKScriptMessageHandlerWithReply, @preconcurrency CLLocationManagerDelegate {
    static let name = "eClockLocation"

    private lazy var manager: CLLocationManager = {
        let manager = CLLocationManager()
        manager.desiredAccuracy = kCLLocationAccuracyKilometer
        manager.delegate = self
        return manager
    }()
    private var pendingReply: ((Any?, String?) -> Void)?
    private var timeout: Task<Void, Never>?
    private var locating = false

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.name == Self.name, message.frameInfo.isMainFrame,
              BundledWebHandler.owns(message.frameInfo.request.url),
              let body = message.body as? [String: Any], let action = body["action"] as? String else {
            replyHandler(["code": 2], nil)
            return
        }
        switch action {
        case "status":
            replyHandler(["state": permissionState], nil)
        case "request", "restore":
            let allowPrompt = action == "request"
            let sceneState = message.webView?.window?.windowScene?.activationState
            let mayLocate = allowPrompt
                ? UIApplication.shared.applicationState == .active
                : (sceneState == .foregroundActive || sceneState == .foregroundInactive) && permissionState == "granted"
            guard pendingReply == nil, mayLocate else {
                replyHandler(["code": 2], nil)
                return
            }
            pendingReply = replyHandler
            advanceAuthorization(manager, allowPrompt: allowPrompt)
        default:
            replyHandler(["code": 2], nil)
        }
    }

    private var permissionState: String {
        switch manager.authorizationStatus {
        case .authorizedAlways, .authorizedWhenInUse: "granted"
        case .notDetermined: "prompt"
        case .restricted, .denied: "denied"
        @unknown default: "denied"
        }
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard pendingReply != nil, manager.authorizationStatus != .notDetermined else { return }
        advanceAuthorization(manager)
    }

    private func advanceAuthorization(_ manager: CLLocationManager, allowPrompt: Bool = false) {
        switch manager.authorizationStatus {
        case .notDetermined:
            if allowPrompt { manager.requestWhenInUseAuthorization() }
            else { finish(["code": 1]) }
        case .authorizedAlways, .authorizedWhenInUse:
            guard !locating else { return }
            locating = true
            timeout = Task { @MainActor [weak self] in
                try? await Task.sleep(for: .seconds(15))
                guard !Task.isCancelled else { return }
                self?.finish(["code": 3])
            }
            manager.requestLocation()
        case .restricted, .denied:
            finish(["code": 1])
        @unknown default:
            finish(["code": 2])
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let location = locations.last(where: {
            $0.horizontalAccuracy >= 0 && CLLocationCoordinate2DIsValid($0.coordinate)
        }) else {
            finish(["code": 2])
            return
        }

        var coords: [String: Any] = [
            "latitude": location.coordinate.latitude,
            "longitude": location.coordinate.longitude,
        ]
        if location.verticalAccuracy >= 0, location.altitude.isFinite {
            coords["altitude"] = location.altitude
        }
        finish(["coords": coords])
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        let code = (error as? CLError)?.code == .denied ? 1 : 2
        finish(["code": code])
    }

    func cancel() {
        finish(["code": 2])
    }

    private func finish(_ result: [String: Any]) {
        guard let reply = pendingReply else { return }
        pendingReply = nil
        timeout?.cancel()
        timeout = nil
        if locating {
            locating = false
            manager.stopUpdatingLocation()
        }
        reply(result, nil)
    }
}
