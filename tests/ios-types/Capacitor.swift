@_exported import Foundation
import UIKit
import WebKit
public let CAPPluginReturnPromise = "promise"
public protocol CAPBridgeProtocol: NSObjectProtocol { var viewController: UIViewController? { get }; func registerPluginInstance(_ pluginInstance: CAPPlugin) }
open class CAPPlugin: NSObject { public weak var webView: WKWebView?; public weak var bridge: CAPBridgeProtocol? }
public class CAPPluginMethod: NSObject { public init!(name: String!, returnType: String!) {} }
public protocol CAPBridgedPlugin: NSObjectProtocol { var identifier: String { get }; var jsName: String { get }; var pluginMethods: [CAPPluginMethod] { get } }
public typealias PluginCallResultData = [String: Any]
public class CAPPluginCall: NSObject {
  public func resolve() {}
  public func resolve(_ data: PluginCallResultData = [:]) {}
  public func reject(_ message: String, _ code: String? = nil, _ error: Error? = nil, _ data: PluginCallResultData? = nil) {}
  public func getInt(_ key: String) -> Int? { nil }
}
open class CAPBridgeViewController: UIViewController {
  public final var bridge: CAPBridgeProtocol? { nil }
  public fileprivate(set) var webView: WKWebView?
  open func capacitorDidLoad() {}
}
@MainActor public class ApplicationDelegateProxy: NSObject { public static let shared = ApplicationDelegateProxy(); public func application(_ application: UIApplication, supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask { [] } }
