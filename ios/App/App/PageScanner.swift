import AVFoundation
import Capacitor
import UIKit
import VisionKit

/// The page scanner that iPhone and iPad bring along. It finds the edges of each page and lays it flat.
/// The pages stay in memory. They go to the page one at a time, and `done` gives them up. No file is written, and nothing is recognized here.
@objc(PageScannerPlugin)
public class PageScannerPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PageScannerPlugin"
    public let jsName = "PageScanner"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "scan", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "page", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "done", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clean", returnType: CAPPluginReturnPromise)
    ]
    private var waiting: CAPPluginCall?
    private var taken: VNDocumentCameraScan?

    /// → { count }: how many pages were taken. 0 when the person closed the scanner.
    @objc func scan(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self, self.waiting == nil else {
                return call.reject("The scanner is open.", "busy")
            }
            guard VNDocumentCameraViewController.isSupported else {
                return call.reject("This device has no page scanner.", "unsupported")
            }
            switch AVCaptureDevice.authorizationStatus(for: .video) {
            case .denied, .restricted:
                return call.reject("The camera is not allowed.", "denied")
            default:
                break
            }
            // The scanner asks for the camera itself, the first time it opens.
            self.taken = nil
            self.waiting = call
            let scanner = VNDocumentCameraViewController()
            scanner.delegate = self
            guard var front = self.bridge?.viewController else {
                self.waiting = nil
                return call.reject("There is no window.", "unsupported")
            }
            while let next = front.presentedViewController { front = next }
            front.present(scanner, animated: true)
        }
    }

    /// { index } → { data }: one page as a JPEG in Base64.
    @objc func page(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let scan = self?.taken, let index = call.getInt("index"), index >= 0, index < scan.pageCount else {
                return call.reject("There is no such page.", "gone")
            }
            let image = scan.imageOfPage(at: index)
            DispatchQueue.global(qos: .userInitiated).async {
                autoreleasepool {
                    guard let data = image.jpegData(compressionQuality: 0.92) else {
                        return call.reject("The page could not be written.", "failed")
                    }
                    call.resolve(["data": data.base64EncodedString()])
                }
            }
        }
    }

    /// Gives up every page.
    @objc func done(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            self?.taken = nil
            call.resolve()
        }
    }

    /// The web view copies a photo or a PDF that the person chose into the temporary folder of the app. This removes such copies.
    @objc func clean(_ call: CAPPluginCall) {
        DispatchQueue.global(qos: .utility).async {
            let files = FileManager.default
            let kinds: Set<String> = ["jpg", "jpeg", "png", "heic", "heif", "pdf"]
            var left = 0
            if let all = files.enumerator(at: files.temporaryDirectory, includingPropertiesForKeys: nil) {
                for case let file as URL in all where kinds.contains(file.pathExtension.lowercased()) {
                    do { try files.removeItem(at: file) } catch { left += 1 }
                }
            }
            call.resolve(["left": left])
        }
    }

    private func finish(_ scanner: VNDocumentCameraViewController, _ answer: @escaping (CAPPluginCall) -> Void) {
        DispatchQueue.main.async { [weak self] in
            scanner.dismiss(animated: true) {
                guard let call = self?.waiting else { return }
                self?.waiting = nil
                answer(call)
            }
        }
    }
}

extension PageScannerPlugin: VNDocumentCameraViewControllerDelegate {
    public func documentCameraViewController(
        _ controller: VNDocumentCameraViewController,
        didFinishWith scan: VNDocumentCameraScan
    ) {
        self.taken = scan
        finish(controller) { $0.resolve(["count": scan.pageCount]) }
    }

    public func documentCameraViewControllerDidCancel(_ controller: VNDocumentCameraViewController) {
        finish(controller) { $0.resolve(["count": 0]) }
    }

    public func documentCameraViewController(
        _ controller: VNDocumentCameraViewController,
        didFailWithError error: Error
    ) {
        finish(controller) { $0.reject("The scanner stopped.", "failed") }
    }
}
