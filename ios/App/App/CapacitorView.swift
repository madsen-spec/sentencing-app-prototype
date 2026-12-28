import SwiftUI
import UIKit
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        PageViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// The page paints its own light and dark colors. This sets what shows around the page.
final class PageViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(PageScannerPlugin())
        webView?.backgroundColor = .shade(light: 0xF1F4F4, dark: 0x0B0F10)
        // With no color of its own, the area behind a list pulled past its end takes the page's color,
        // so it also follows a choice of light or dark made inside the app.
        webView?.scrollView.backgroundColor = nil
        // The caret and the handles around selected text.
        webView?.tintColor = .shade(light: 0x0E5C54, dark: 0x7BD0C1)
    }
}

extension UIColor {
    static func shade(light: Int, dark: Int) -> UIColor {
        UIColor { traits in
            let hex = traits.userInterfaceStyle == .dark ? dark : light
            return UIColor(
                red: CGFloat((hex >> 16) & 0xFF) / 255,
                green: CGFloat((hex >> 8) & 0xFF) / 255,
                blue: CGFloat(hex & 0xFF) / 255,
                alpha: 1
            )
        }
    }
}
