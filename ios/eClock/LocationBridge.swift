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
    private var timeout: DispatchWorkItem?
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
        case "request":
            guard pendingReply == nil, UIApplication.shared.applicationState == .active else {
                replyHandler(["code": 2], nil)
                return
            }
            // This action is called by the bundled location button or after a prior grant.
            pendingReply = replyHandler
            advanceAuthorization(manager)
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

    private func advanceAuthorization(_ manager: CLLocationManager) {
        switch manager.authorizationStatus {
        case .notDetermined:
            manager.requestWhenInUseAuthorization()
        case .authorizedAlways, .authorizedWhenInUse:
            guard !locating else { return }
            locating = true
            let deadline = DispatchWorkItem { [weak self] in self?.finish(["code": 3]) }
            timeout = deadline
            DispatchQueue.main.asyncAfter(deadline: .now() + 15, execute: deadline)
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
