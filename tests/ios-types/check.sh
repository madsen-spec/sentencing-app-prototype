#!/bin/sh
# Checks the grammar, the names and the types of the four Swift files of the app without a Mac.
# usage: SWIFTC=<path of swiftc> sh tests/ios-types/check.sh
# The files beside this one stand in for Apple's and Capacitor's declarations, only as far as the app uses them.
# This is no build. Whether Apple's own headers agree, and whether the app runs, only Xcode and a device can tell.
set -e
cd "$(dirname "$0")"
B="${SWIFTC:-swiftc}"
T="$(mktemp -d)"
for m in UIKit WebKit AVFoundation VisionKit SwiftUI Capacitor; do
  "$B" -swift-version 5 -parse-as-library -emit-module -module-name $m -I "$T" $m.swift -o "$T/$m.swiftmodule"
done
for f in PageScanner CapacitorView SceneDelegate AppDelegate; do
  # @objc exists on Apple's systems only.
  sed -E 's/@objc(\([A-Za-z]+\))? ?//' "../../ios/App/App/$f.swift" > "$T/$f.swift"
done
"$B" -swift-version 5 -parse-as-library -typecheck -module-name App -I "$T" "$T"/*.swift
echo "Names and types fit."
