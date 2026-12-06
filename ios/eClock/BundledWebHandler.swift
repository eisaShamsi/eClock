import Foundation
import WebKit

final class BundledWebHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "eclock"
    static let host = "app"
    static let origin = "eclock://app"
    static let startURL = URL(string: "eclock://app/")!

    private let root: URL
    private let mimeTypes = [
        "html": "text/html; charset=utf-8",
        "css": "text/css; charset=utf-8",
        "js": "text/javascript; charset=utf-8",
        "json": "application/json; charset=utf-8",
        "webmanifest": "application/manifest+json; charset=utf-8",
        "txt": "text/plain; charset=utf-8",
        "svg": "image/svg+xml",
        "png": "image/png",
        "jpeg": "image/jpeg",
        "jpg": "image/jpeg",
        "ico": "image/x-icon",
        "woff": "font/woff",
        "woff2": "font/woff2",
        "ttf": "font/ttf",
        "mp3": "audio/mpeg",
        "wav": "audio/wav",
    ]

    private let policy = [
        "default-src 'none'",
        "base-uri 'none'",
        "object-src 'none'",
        "frame-src 'none'",
        "form-action 'none'",
        "script-src 'self' eclock://app",
        "style-src 'self' eclock://app 'unsafe-inline'",
        "img-src 'self' eclock://app data: blob:",
        "font-src 'self' eclock://app",
        "connect-src 'self' eclock://app",
        "media-src 'self' eclock://app blob: data:",
        "manifest-src 'self' eclock://app",
    ].joined(separator: "; ")

    init(root: URL) {
        self.root = root.resolvingSymlinksInPath().standardizedFileURL
        super.init()
    }

    static func owns(_ url: URL?) -> Bool {
        guard let url else { return false }
        return url.scheme?.lowercased() == scheme && url.host?.lowercased() == host
            && url.user == nil && url.password == nil && url.port == nil
    }

    private func bundledFile(for url: URL) -> URL? {
        guard let encodedPath = URLComponents(url: url, resolvingAgainstBaseURL: false)?.percentEncodedPath,
              let path = encodedPath.removingPercentEncoding,
              path.isEmpty || path.hasPrefix("/"),
              !path.contains("\\"),
              !path.unicodeScalars.contains(where: { CharacterSet.controlCharacters.contains($0) }) else {
            return nil
        }

        let components = path.split(separator: "/")
        guard !components.contains(".") && !components.contains("..") else { return nil }

        let resourcePath = components.isEmpty ? "index.html" : components.joined(separator: "/")
        let candidate = root.appendingPathComponent(resourcePath, isDirectory: false)
            .resolvingSymlinksInPath().standardizedFileURL
        guard candidate.path.hasPrefix(root.path + "/"),
              (try? candidate.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile) == true else { return nil }
        return candidate
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        let request = urlSchemeTask.request
        guard let url = request.url, Self.owns(url) else {
            urlSchemeTask.didFailWithError(URLError(.unsupportedURL))
            return
        }

        let origin = request.value(forHTTPHeaderField: "Origin")
        guard origin == nil || origin == Self.origin || origin == "null" else {
            send(urlSchemeTask, url: url, status: 403)
            return
        }
        let headers = [
            "Access-Control-Allow-Origin": origin ?? Self.origin,
            "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
            "Access-Control-Allow-Headers": "Range",
            "Access-Control-Expose-Headers": "Content-Range, Content-Length",
            "Cache-Control": "no-store",
            "Content-Security-Policy": policy,
            "X-Content-Type-Options": "nosniff",
        ]

        let method = request.httpMethod ?? "GET"
        if method == "OPTIONS" {
            send(urlSchemeTask, url: url, status: 204, headers: headers)
            return
        }
        guard method == "GET" || method == "HEAD" else {
            send(urlSchemeTask, url: url, status: 405, headers: headers)
            return
        }
        guard let file = bundledFile(for: url),
              let data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
            send(urlSchemeTask, url: url, status: 404, headers: headers)
            return
        }

        var responseHeaders = headers
        responseHeaders["Content-Type"] = mimeTypes[file.pathExtension.lowercased()] ?? "application/octet-stream"
        responseHeaders["Accept-Ranges"] = "bytes"
        if let header = request.value(forHTTPHeaderField: "Range") {
            guard let range = byteRange(header, length: data.count) else {
                responseHeaders["Content-Range"] = "bytes */\(data.count)"
                send(urlSchemeTask, url: url, status: 416, headers: responseHeaders)
                return
            }
            responseHeaders["Content-Range"] = "bytes \(range.lowerBound)-\(range.upperBound - 1)/\(data.count)"
            responseHeaders["Content-Length"] = String(range.count)
            send(urlSchemeTask, url: url, status: 206, headers: responseHeaders,
                 body: method == "GET" ? data.subdata(in: range) : nil)
            return
        }

        responseHeaders["Content-Length"] = String(data.count)
        send(urlSchemeTask, url: url, status: 200, headers: responseHeaders,
             body: method == "GET" ? data : nil)
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {
        // Responses complete synchronously within start, so there is no outstanding work to cancel.
    }

    private func byteRange(_ header: String, length: Int) -> Range<Int>? {
        guard length > 0, header.hasPrefix("bytes=") else { return nil }
        let bounds = header.dropFirst(6).split(separator: "-", omittingEmptySubsequences: false)
        guard bounds.count == 2 else { return nil }

        if bounds[0].isEmpty {
            guard let count = Int(bounds[1]), count > 0 else { return nil }
            return (length - min(length, count))..<length
        }

        guard let start = Int(bounds[0]), start >= 0, start < length else { return nil }
        if bounds[1].isEmpty { return start..<length }
        guard let end = Int(bounds[1]), end >= start else { return nil }
        return start..<(min(end, length - 1) + 1)
    }

    private func send(_ task: WKURLSchemeTask, url: URL, status: Int,
                      headers: [String: String] = [:], body: Data? = nil) {
        guard let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1",
                                             headerFields: headers) else {
            task.didFailWithError(URLError(.badServerResponse))
            return
        }

        task.didReceive(response)
        if let body { task.didReceive(body) }
        task.didFinish()
    }
}
