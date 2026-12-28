@_exported import Foundation
public typealias CGFloat = Foundation.CGFloat
public func autoreleasepool<R>(invoking body: () throws -> R) rethrows -> R { try body() }
@MainActor open class UIResponder: NSObject {}
open class UIColor: NSObject {
  public init(red: CGFloat, green: CGFloat, blue: CGFloat, alpha: CGFloat) {}
  public init(dynamicProvider: @escaping (UITraitCollection) -> UIColor) {}
}
public enum UIUserInterfaceStyle: Int { case unspecified, light, dark }
open class UITraitCollection: NSObject { public var userInterfaceStyle: UIUserInterfaceStyle { .dark } }
open class UIView: UIResponder { public var backgroundColor: UIColor?; public var tintColor: UIColor!; public var isHidden: Bool = false }
open class UIScrollView: UIView {}
open class UIViewController: UIResponder {
  nonisolated public override init() {}
  public var view: UIView! ; open var presentedViewController: UIViewController? { nil }
  open func present(_ v: UIViewController, animated flag: Bool, completion: (() -> Void)? = nil) {}
  open func dismiss(animated flag: Bool, completion: (() -> Void)? = nil) {}
}
open class UIImage: NSObject { public func jpegData(compressionQuality: CGFloat) -> Data? { nil } }
@MainActor open class UIScene: UIResponder {
  public class ConnectionOptions {}
  public class Session {}
}
open class UIWindowScene: UIScene {}
open class UISceneSession: NSObject { public struct Role {}; public var role: Role { Role() } }
open class UISceneConfiguration: NSObject { public init(name: String?, sessionRole: UISceneSession.Role) {}; public var delegateClass: AnyClass? }
public struct UIInterfaceOrientationMask: OptionSet { public let rawValue: UInt; public init(rawValue: UInt) { self.rawValue = rawValue } }
open class UIWindow: UIView {
  public struct Level { public init(rawValue: CGFloat) {}; public static let alert = Level(rawValue: 2000); public static func + (a: Level, b: CGFloat) -> Level { a } }
  public init(windowScene: UIWindowScene) {}
  public var rootViewController: UIViewController?; public var windowLevel: Level = .alert
}
@MainActor public protocol UISceneDelegate: NSObjectProtocol {
  func sceneWillResignActive(_ scene: UIScene); func sceneDidBecomeActive(_ scene: UIScene)
}
@MainActor public protocol UIWindowSceneDelegate: UISceneDelegate {}
open class UIApplication: UIResponder { public struct LaunchOptionsKey: Hashable { let x: Int } }
@MainActor public protocol UIApplicationDelegate: NSObjectProtocol {
  func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool
  func application(_ application: UIApplication, configurationForConnecting connectingSceneSession: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration
  func application(_ application: UIApplication, supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask
}
