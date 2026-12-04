#!/usr/bin/env bash
set -euo pipefail

echo "=== Home Inspector Mobile (HIM v3.5.0) — Native iOS Xcode Builder ==="

if ! command -v npx >/dev/null 2>&1; then
  echo "Error: Node.js / npx is required."
  exit 1
fi

npm install @capacitor/core @capacitor/cli @capacitor/ios

if [ ! -d "ios" ]; then
  npx cap add ios
fi

npx cap sync ios

echo ""
echo "✓ Native iOS Xcode project is ready in ./ios/"
echo "→ Opening Xcode... Remember to paste permissions from ios-native/Info.plist.xml into ios/App/App/Info.plist"
npx cap open ios
