import SwiftUI
import WebKit
import AVFoundation
import UIKit

// MARK: - Home Inspector Mobile (HIM v3.5.0) Native iOS App (SwiftUI + WKWebView)
// Drop this file + Info.plist permissions + the `public` folder (as a Folder Reference) into an Xcode iOS App target.

@main
struct HomeInspectorApp: App {
    var body: some Scene {
        WindowGroup {
            HIMRootView()
                .ignoresSafeArea()
                .preferredColorScheme(.dark)
        }
    }
}

struct HIMRootView: View {
    var body: some View {
        HIMWebViewContainer()
            .background(Color.black)
            .statusBar(hidden: false)
    }
}

// MARK: - Local Bundle Scheme Handler (100% Offline, Full IndexedDB + Camera + JSZip Support)
final class HIMBundleSchemeHandler: NSObject, WKURLSchemeHandler {
    private let rootFolderName = "public"

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(URLError(.badURL))
            return
        }

        var path = url.path
        if path.isEmpty || path == "/" {
            path = "/index.html"
        }

        let cleanPath = path.hasPrefix("/") ? String(path.dropFirst()) : path
        guard let bundleRoot = Bundle.main.resourceURL?.appendingPathComponent(rootFolderName) else {
            urlSchemeTask.didFailWithError(URLError(.fileDoesNotExist))
            return
        }

        let fileURL = bundleRoot.appendingPathComponent(cleanPath)
        guard FileManager.default.fileExists(atPath: fileURL.path),
              let data = try? Data(contentsOf: fileURL) else {
            let notFound = HTTPURLResponse(
                url: url,
                statusCode: 404,
                httpVersion: "HTTP/1.1",
                headerFields: ["Content-Type": "text/plain; charset=utf-8"]
            )!
            urlSchemeTask.didReceive(notFound)
            urlSchemeTask.didReceive(Data("Not Found".utf8))
            urlSchemeTask.didFinish()
            return
        }

        let mime = mimeType(for: fileURL.pathExtension.lowercased())
        let response = HTTPURLResponse(
            url: url,
            statusCode: 200,
            httpVersion: "HTTP/1.1",
            headerFields: [
                "Content-Type": mime,
                "Content-Length": "\(data.count)",
                "Cache-Control": "no-cache"
            ]
        )!

        urlSchemeTask.didReceive(response)
        urlSchemeTask.didReceive(data)
        urlSchemeTask.didFinish()
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}

    private func mimeType(for ext: String) -> String {
        switch ext {
        case "html": return "text/html; charset=utf-8"
        case "js", "mjs": return "application/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "svg": return "image/svg+xml"
        case "pdf": return "application/pdf"
        case "woff2": return "font/woff2"
        default: return "application/octet-stream"
        }
    }
}

// MARK: - Native WKWebView Container with Taptic Engine Haptics, Camera Grant & Share Sheet
struct HIMWebViewContainer: UIViewRepresentable {
    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.websiteDataStore = .default()
        config.setURLSchemeHandler(HIMBundleSchemeHandler(), forURLScheme: "him")

        let contentController = config.userContentController
        contentController.add(context.coordinator, name: "himNative")

        // Expose native flag before page scripts run
        let flagScript = WKUserScript(
            source: "window.__HIM_IOS_NATIVE__ = true;",
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        )
        contentController.addUserScript(flagScript)

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.uiDelegate = context.coordinator
        webView.navigationDelegate = context.coordinator
        webView.isOpaque = false
        webView.backgroundColor = .black
        webView.scrollView.backgroundColor = .black
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsBackForwardNavigationGestures = false

        context.coordinator.webView = webView

        if let startURL = URL(string: "him://app/index.html") {
            webView.load(URLRequest(url: startURL))
        }

        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKScriptMessageHandler, WKUIDelegate, WKNavigationDelegate {
        weak var webView: WKWebView?

        // Automatically grant camera & microphone permission to the bundled app on iOS 15+
        @available(iOS 15.0, *)
        func webView(
            _ webView: WKWebView,
            requestMediaCapturePermissionFor origin: WKSecurityOrigin,
            initiatedByFrame frame: WKFrameInfo,
            type: WKMediaCaptureType,
            decisionHandler: @escaping (WKPermissionDecision) -> Void
        ) {
            if origin.protocol == "him" {
                decisionHandler(.grant)
            } else {
                decisionHandler(.prompt)
            }
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.name == "himNative",
                  let body = message.body as? [String: Any],
                  let type = body["type"] as? String else { return }

            switch type {
            case "haptic":
                let style = body["style"] as? String ?? "light"
                triggerHaptic(style: style)

            case "shareFile":
                if let filename = body["filename"] as? String,
                   let base64 = body["base64"] as? String,
                   let data = Data(base64Encoded: base64) {
                    presentNativeShareSheet(filename: filename, data: data)
                }

            case "print":
                presentNativePrint()

            default:
                break
            }
        }

        private func triggerHaptic(style: String) {
            DispatchQueue.main.async {
                switch style {
                case "success":
                    let gen = UINotificationFeedbackGenerator()
                    gen.prepare()
                    gen.notificationOccurred(.success)
                case "warning":
                    let gen = UINotificationFeedbackGenerator()
                    gen.prepare()
                    gen.notificationOccurred(.warning)
                case "medium":
                    let gen = UIImpactFeedbackGenerator(style: .medium)
                    gen.prepare()
                    gen.impactOccurred()
                case "heavy":
                    let gen = UIImpactFeedbackGenerator(style: .heavy)
                    gen.prepare()
                    gen.impactOccurred()
                default:
                    let gen = UIImpactFeedbackGenerator(style: .light)
                    gen.prepare()
                    gen.impactOccurred()
                }
            }
        }

        private func presentNativeShareSheet(filename: String, data: Data) {
            DispatchQueue.main.async {
                let tmpURL = FileManager.default.temporaryDirectory.appendingPathComponent(filename)
                do {
                    try data.write(to: tmpURL, options: .atomic)
                    let activityVC = UIActivityViewController(activityItems: [tmpURL], applicationActivities: nil)
                    if let scene = UIApplication.shared.connectedScenes.first as? UIWindowScene,
                       let rootVC = scene.windows.first?.rootViewController {
                        activityVC.popoverPresentationController?.sourceView = rootVC.view
                        rootVC.present(activityVC, animated: true)
                    }
                } catch {
                    print("[HIM Native] Share write failed:", error)
                }
            }
        }

        private func presentNativePrint() {
            DispatchQueue.main.async {
                guard let webView = self.webView else { return }
                let printController = UIPrintInteractionController.shared
                let printInfo = UIPrintInfo(dictionary: nil)
                printInfo.jobName = "Home Inspector Mobile Report"
                printInfo.outputType = .general
                printController.printInfo = printInfo
                printController.printFormatter = webView.viewPrintFormatter()
                printController.present(animated: true, completionHandler: nil)
            }
        }
    }
}
