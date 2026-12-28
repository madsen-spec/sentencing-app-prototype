import UIKit

// SwiftUI owns the window, and a scene delegate that implements
// scene(_:openURLContexts:) would take URL delivery away from App.swift's .onOpenURL. So it does only what follows.
//
// A page of a complaint or a case can be on the screen when the person leaves the app, and iOS keeps a picture of that screen for the app switcher.
// A plain window covers everything, the page scanner too, from the moment the app is no longer in front.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    private var cover: UIWindow?

    func sceneWillResignActive(_ scene: UIScene) {
        guard cover == nil, let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        let plain = UIViewController()
        plain.view.backgroundColor = .shade(light: 0xF1F4F4, dark: 0x0B0F10)
        window.rootViewController = plain
        window.windowLevel = .alert + 1
        // Shown without becoming the key window, so the field that was being typed in keeps its keyboard.
        window.isHidden = false
        cover = window
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        cover?.isHidden = true
        cover = nil
    }
}
