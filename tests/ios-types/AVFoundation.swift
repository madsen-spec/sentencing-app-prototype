@_exported import Foundation
public struct AVMediaType { public static let video = AVMediaType() }
public enum AVAuthorizationStatus: Int { case notDetermined, restricted, denied, authorized }
open class AVCaptureDevice: NSObject { public class func authorizationStatus(for t: AVMediaType) -> AVAuthorizationStatus { .denied } }
