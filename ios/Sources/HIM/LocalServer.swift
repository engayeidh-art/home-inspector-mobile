import Foundation
import Network

/// Tiny HTTP server on 127.0.0.1 that serves the bundled PWA (Web/) and proxies
/// /api/* to the Cloudflare Worker. Serving from http://127.0.0.1 (not file://)
/// gives the page a secure context, so getUserMedia (live camera), IndexedDB and
/// localStorage behave exactly like the website. The port is fixed so the
/// storage origin — and therefore saved inspections — stays the same across launches.
final class LocalServer {
    static let shared = LocalServer()
    static let port: UInt16 = 8765
    static let apiBase = URL(string: "https://home-inspector-v3.eng-ayeidh.workers.dev")!
    static var pageURL: URL { URL(string: "http://127.0.0.1:\(port)/index.html")! }

    private let queue = DispatchQueue(label: "him.server")
    private var listener: NWListener?
    #if SWIFT_PACKAGE
    private let root: URL = Bundle.module.resourceURL!.appendingPathComponent("Web", isDirectory: true)   // xtool
    #else
    private let root: URL = Bundle.main.resourceURL!.appendingPathComponent("Web", isDirectory: true)     // Xcode (CI)
    #endif
    private var readyWaiters: [() -> Void] = []
    private var isReady = false

    /// Starts the listener if it is not running; calls `onReady` on the main queue once it accepts connections.
    func start(onReady: (() -> Void)? = nil) {
        queue.async {
            if let onReady { self.readyWaiters.append(onReady) }
            if self.listener != nil { self.flushIfReady(); return }
            do {
                let params = NWParameters.tcp
                params.allowLocalEndpointReuse = true
                params.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: NWEndpoint.Port(rawValue: Self.port)!)
                let l = try NWListener(using: params)
                l.newConnectionHandler = { [weak self] c in self?.accept(c) }
                l.stateUpdateHandler = { [weak self] st in
                    guard let self else { return }
                    switch st {
                    case .ready: self.isReady = true; self.flushIfReady()
                    case .failed, .cancelled:
                        self.isReady = false; self.listener = nil
                        // retry shortly (e.g. port still held after resume)
                        self.queue.asyncAfter(deadline: .now() + 0.5) { self.start() }
                    default: break
                    }
                }
                self.listener = l
                l.start(queue: self.queue)
            } catch {
                self.queue.asyncAfter(deadline: .now() + 0.5) { self.start() }
            }
        }
    }

    private func flushIfReady() {
        guard isReady, !readyWaiters.isEmpty else { return }
        let w = readyWaiters; readyWaiters = []
        DispatchQueue.main.async { w.forEach { $0() } }
    }

    // MARK: - Connection handling

    private func accept(_ c: NWConnection) {
        c.start(queue: queue)
        receive(c, buffer: Data())
    }

    private func receive(_ c: NWConnection, buffer: Data) {
        c.receive(minimumIncompleteLength: 1, maximumLength: 1 << 20) { [weak self] data, _, done, err in
            guard let self else { return }
            var buf = buffer
            if let data { buf.append(data) }
            if let req = Request.parse(buf) {
                self.handle(req, on: c)
            } else if done || err != nil {
                c.cancel()
            } else {
                self.receive(c, buffer: buf)
            }
        }
    }

    private func handle(_ r: Request, on c: NWConnection) {
        let path = r.path.components(separatedBy: "?")[0]
        if path.hasPrefix("/api/") { proxy(r, on: c); return }
        guard r.method == "GET" || r.method == "HEAD" else {
            send(c, status: 405, headers: [:], body: Data()); return
        }
        var rel = (path.removingPercentEncoding ?? path)
        if rel == "/" || rel.isEmpty { rel = "/index.html" }
        let file = root.appendingPathComponent(String(rel.dropFirst())).standardizedFileURL
        guard file.path.hasPrefix(root.standardizedFileURL.path),
              let body = try? Data(contentsOf: file) else {
            send(c, status: 404, headers: ["Content-Type": "text/plain"], body: Data("not found".utf8)); return
        }
        send(c, status: 200,
             headers: ["Content-Type": Self.mime(file.pathExtension), "Cache-Control": "no-cache"],
             body: r.method == "HEAD" ? Data() : body)
    }

    private func proxy(_ r: Request, on c: NWConnection) {
        guard let url = URL(string: r.path, relativeTo: Self.apiBase) else {
            send(c, status: 400, headers: [:], body: Data()); return
        }
        var u = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 60)
        u.httpMethod = r.method
        for (k, v) in r.headers where ["content-type", "x-handoff-token", "accept"].contains(k) {
            u.setValue(v, forHTTPHeaderField: k)
        }
        if !r.body.isEmpty { u.httpBody = r.body }
        URLSession.shared.dataTask(with: u) { [weak self] data, resp, _ in
            guard let self else { return }
            self.queue.async {
                guard let h = resp as? HTTPURLResponse else {
                    self.send(c, status: 502, headers: ["Content-Type": "application/json"],
                              body: Data(#"{"ok":false,"error":"offline"}"#.utf8)); return
                }
                var hs: [String: String] = [:]
                if let ct = h.value(forHTTPHeaderField: "Content-Type") { hs["Content-Type"] = ct }
                hs["Cache-Control"] = "no-store"
                self.send(c, status: h.statusCode, headers: hs, body: data ?? Data())
            }
        }.resume()
    }

    private func send(_ c: NWConnection, status: Int, headers: [String: String], body: Data) {
        var head = "HTTP/1.1 \(status) \(HTTPURLResponse.localizedString(forStatusCode: status))\r\n"
        var hs = headers
        hs["Content-Length"] = String(body.count)
        hs["Connection"] = "close"
        for (k, v) in hs { head += "\(k): \(v)\r\n" }
        head += "\r\n"
        var out = Data(head.utf8); out.append(body)
        c.send(content: out, completion: .contentProcessed { _ in c.cancel() })
    }

    static func mime(_ ext: String) -> String {
        switch ext.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "webmanifest": return "application/manifest+json"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "svg": return "image/svg+xml"
        case "webp": return "image/webp"
        case "ico": return "image/x-icon"
        case "pdf": return "application/pdf"
        case "woff2": return "font/woff2"
        case "mp3": return "audio/mpeg"
        case "wav": return "audio/wav"
        default: return "application/octet-stream"
        }
    }
}

private struct Request {
    let method: String
    let path: String
    let headers: [String: String]   // lower-cased keys
    let body: Data

    /// Returns nil until the full request (headers + Content-Length body) is in `buf`.
    static func parse(_ buf: Data) -> Request? {
        guard let sep = buf.range(of: Data("\r\n\r\n".utf8)),
              let head = String(data: buf[..<sep.lowerBound], encoding: .utf8) else { return nil }
        let lines = head.components(separatedBy: "\r\n")
        let first = lines[0].split(separator: " ")
        guard first.count >= 2 else { return nil }
        var hs: [String: String] = [:]
        for l in lines.dropFirst() {
            guard let i = l.firstIndex(of: ":") else { continue }
            hs[l[..<i].trimmingCharacters(in: .whitespaces).lowercased()] =
                l[l.index(after: i)...].trimmingCharacters(in: .whitespaces)
        }
        let len = Int(hs["content-length"] ?? "0") ?? 0
        let bodyStart = sep.upperBound
        guard buf.count - bodyStart >= len else { return nil }
        return Request(method: String(first[0]), path: String(first[1]), headers: hs,
                       body: Data(buf[bodyStart..<(bodyStart + len)]))
    }
}
