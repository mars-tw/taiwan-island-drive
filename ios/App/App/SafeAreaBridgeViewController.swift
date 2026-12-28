import UIKit
import WebKit
import Capacitor

/// 整個畫面都是遊戲：網頁鋪滿到螢幕邊，瀏海和底部橫條由網頁用 env(safe-area-inset-*) 自己避開。
final class SafeAreaBridgeViewController: CAPBridgeViewController, WKScriptMessageHandler {
    /// 網頁還沒畫好之前蓋在上面的圖，跟啟動畫面同一張，中間才不會閃白。
    private var cover: UIImageView?

    override var prefersStatusBarHidden: Bool { true }

    /// 手指在邊緣滑第一下算遊戲的，第二下才是系統的，孩子不會一滑就跳出去。
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }

    override func webViewConfiguration(for instanceConfiguration: InstanceConfiguration) -> WKWebViewConfiguration {
        let configuration = super.webViewConfiguration(for: instanceConfiguration)
        configuration.preferences.isTextInteractionEnabled = false // 長按不會選字、不會跳放大鏡
        return configuration
    }

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        guard let webView = webView else { return }
        webView.configuration.userContentController.add(self, name: "firstFrame")

        let container = UIView()
        container.backgroundColor = webView.backgroundColor ?? .systemBackground
        webView.removeFromSuperview()
        view = container
        container.addSubview(webView)

        webView.translatesAutoresizingMaskIntoConstraints = false
        webView.allowsLinkPreview = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.contentInset = .zero
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.pinchGestureRecognizer?.isEnabled = false

        let picture = UIImageView(image: UIImage(named: "Splash"))
        picture.contentMode = .scaleAspectFill
        picture.clipsToBounds = true
        picture.translatesAutoresizingMaskIntoConstraints = false
        container.addSubview(picture)
        cover = picture

        NSLayoutConstraint.activate([webView, picture].flatMap { child in
            [
                child.topAnchor.constraint(equalTo: container.topAnchor),
                child.bottomAnchor.constraint(equalTo: container.bottomAnchor),
                child.leadingAnchor.constraint(equalTo: container.leadingAnchor),
                child.trailingAnchor.constraint(equalTo: container.trailingAnchor)
            ]
        })
        // 網頁沒回報也不能一直蓋著，最多等 4 秒。
        DispatchQueue.main.asyncAfter(deadline: .now() + 4) { [weak self] in self?.uncover() }
    }

    /// 網頁說第一格畫好了。
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.name == "firstFrame" { uncover() }
    }

    private func uncover() {
        guard let picture = cover else { return }
        cover = nil
        UIView.animate(withDuration: 0.18, animations: { picture.alpha = 0 }, completion: { _ in picture.removeFromSuperview() })
    }
}
