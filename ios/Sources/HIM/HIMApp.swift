import SwiftUI

@main
struct HIMApp: App {
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            ContentView()
                .ignoresSafeArea()
                .background(Color.black)
                .preferredColorScheme(.dark)
        }
        .onChange(of: phase) { _, p in
            // iOS may kill the loopback listener while suspended; bring it back.
            if p == .active { LocalServer.shared.start() }
        }
    }
}
