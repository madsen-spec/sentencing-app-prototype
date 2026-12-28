@_exported import UIKit
public protocol View {}
@MainActor public struct UIViewControllerRepresentableContext<R> {}
@MainActor public protocol UIViewControllerRepresentable: View {
  associatedtype UIViewControllerType: UIViewController
  typealias Context = UIViewControllerRepresentableContext<Self>
  func makeUIViewController(context: Context) -> UIViewControllerType
  func updateUIViewController(_ vc: UIViewControllerType, context: Context)
}
