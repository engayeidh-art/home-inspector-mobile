// swift-tools-version: 6.0

import PackageDescription

let package = Package(
    name: "HIM",
    platforms: [
        .iOS(.v17),
        .macOS(.v14),
    ],
    products: [
        // An xtool project should contain exactly one library product,
        // representing the main app.
        .library(
            name: "HIM",
            targets: ["HIM"]
        ),
    ],
    targets: [
        .target(
            name: "HIM",
            // Web/ is a copy of ../public made by sync-web.sh (not committed)
            resources: [.copy("Web")],
            swiftSettings: [.swiftLanguageMode(.v5)]
        ),
    ]
)
