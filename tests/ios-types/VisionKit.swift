@_exported import UIKit
open class VNDocumentCameraScan: NSObject { public var pageCount: Int { 0 }; public func imageOfPage(at index: Int) -> UIImage { UIImage() } }
public protocol VNDocumentCameraViewControllerDelegate: NSObjectProtocol {
  func documentCameraViewController(_ controller: VNDocumentCameraViewController, didFinishWith scan: VNDocumentCameraScan)
  func documentCameraViewControllerDidCancel(_ controller: VNDocumentCameraViewController)
  func documentCameraViewController(_ controller: VNDocumentCameraViewController, didFailWithError error: Error)
}
open class VNDocumentCameraViewController: UIViewController {
  public class var isSupported: Bool { true }
  public weak var delegate: VNDocumentCameraViewControllerDelegate?
}
