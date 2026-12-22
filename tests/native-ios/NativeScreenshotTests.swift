import XCTest
import UIKit

final class NativeScreenshotTests: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "tw.mars.islandtransport")
    var captures: [[String: Any]] = []
    var output: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("NativeScreens", isDirectory: true)
    }

    override func setUpWithError() throws {
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .portrait
        try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
        app.launchArguments = ["-AppleLanguages", "(zh-Hant)", "-AppleLocale", "zh_TW"]
        app.launch()
        XCTAssertTrue(app.webViews.firstMatch.waitForExistence(timeout: 45), "Actual WKWebView must be present")
        XCTAssertTrue(element("車票加一加").waitForExistence(timeout: 120), "Lobby must load")
    }

    // Labels come from the production HTML / DOM. No JavaScript injection or altered app UI.
    func element(_ label: String, exact: Bool = false) -> XCUIElement {
        let predicate = NSPredicate(format: exact ? "label == %@" : "label CONTAINS %@", label)
        for query in [app.buttons, app.links, app.staticTexts] {
            let hit = query.matching(predicate).firstMatch
            if hit.exists { return hit }
        }
        return app.descendants(matching: .any).matching(predicate).firstMatch
    }

    func tap(_ label: String, exact: Bool = false, control: XCUIElement? = nil) {
        var target = control ?? element(label, exact: exact)
        XCTAssertTrue(target.waitForExistence(timeout: 45), "Missing accessibility label: \(label)")
        for attempt in 0..<4 {
            if target.isHittable { break }
            let viewport = app.webViews.firstMatch
            // A header above the viewport needs a downward gesture. Repeated upward
            // gestures would move it farther away after a dialog restores scroll/focus.
            if target.frame.minY < viewport.frame.minY ||
                (target.frame.maxY <= viewport.frame.maxY && attempt % 2 == 0) {
                viewport.swipeDown()
            } else {
                viewport.swipeUp()
            }
            target = control ?? element(label, exact: exact)
        }
        if !target.isHittable {
            let screen = XCUIScreen.main.screenshot()
            let shot = XCTAttachment(screenshot: screen)
            shot.name = "failure-untappable-original"
            shot.lifetime = .keepAlways
            add(shot)
            try? screen.pngRepresentation.write(to: output.appendingPathComponent("failure-untappable-original.png"), options: .atomic)
            let description = "Requested label: \(label)\nTarget frame: \(target.frame)\nWebView frame: \(app.webViews.firstMatch.frame)\n" + app.debugDescription
            let hierarchy = XCTAttachment(string: description)
            hierarchy.name = "failure-untappable-accessibility"
            hierarchy.lifetime = .keepAlways
            add(hierarchy)
            try? Data(description.utf8).write(to: output.appendingPathComponent("failure-untappable-accessibility.txt"), options: .atomic)
        }
        XCTAssertTrue(target.isHittable, "Label must be tappable: \(label)")
        target.tap()
    }

    func settle(_ seconds: Double = 3) {
        let done = expectation(description: "Let native rendering finish")
        DispatchQueue.main.asyncAfter(deadline: .now() + seconds) { done.fulfill() }
        wait(for: [done], timeout: seconds + 5)
    }

    func capture(_ name: String, publish: Bool = true) throws {
        settle()
        let shot = XCUIScreen.main.screenshot()
        let attachment = XCTAttachment(screenshot: shot)
        attachment.name = "native-original-" + name
        attachment.lifetime = .keepAlways
        add(attachment)
        try shot.pngRepresentation.write(to: output.appendingPathComponent(name + "-original.png"), options: .atomic)
        if !publish { return }
        guard let cg = shot.image.cgImage else { XCTFail("Screenshot has no pixels"); return }
        // Exact pixel dimensions; only flatten the opaque screen to remove the alpha channel.
        let size = CGSize(width: CGFloat(cg.width), height: CGFloat(cg.height))
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = true
        format.preferredRange = .standard
        let image = UIGraphicsImageRenderer(size: size, format: format).image { _ in
            UIColor.white.setFill()
            UIRectFill(CGRect(origin: .zero, size: size))
            UIImage(cgImage: cg).draw(in: CGRect(origin: .zero, size: size))
        }
        guard let data = image.pngData() else { XCTFail("PNG conversion failed"); return }
        try data.write(to: output.appendingPathComponent(name + ".png"), options: .atomic)
        captures.append(["name": name, "original": name + "-original.png", "publication": name + ".png",
                         "width": cg.width, "height": cg.height,
                         "source": "XCUIScreen.main.screenshot", "capturedAt": ISO8601DateFormatter().string(from: Date())])
        try JSONSerialization.data(withJSONObject: captures, options: [.prettyPrinted, .sortedKeys])
            .write(to: output.appendingPathComponent("capture-records.json"), options: .atomic)
    }

    func home() {
        tap("回到交通學院", exact: true)
        let arrived = element("車票加一加").waitForExistence(timeout: 90)
        if !arrived {
            // Diagnostic originals only: do not append to successful capture records.
            let screen = XCUIScreen.main.screenshot()
            let shot = XCTAttachment(screenshot: screen)
            shot.name = "failure-after-home-original"
            shot.lifetime = .keepAlways
            add(shot)
            try? screen.pngRepresentation.write(to: output.appendingPathComponent("failure-after-home-original.png"), options: .atomic)
            let description = app.debugDescription
            let hierarchy = XCTAttachment(string: description)
            hierarchy.name = "failure-after-home-accessibility"
            hierarchy.lifetime = .keepAlways
            add(hierarchy)
            try? Data(description.utf8).write(to: output.appendingPathComponent("failure-after-home-accessibility.txt"), options: .atomic)
        }
        XCTAssertTrue(arrived)
        app.webViews.firstMatch.swipeDown()
    }

    func testCaptureNavigation() throws {
        try capture("01-lobby")
        // The catalogue is new on the home screen; open and close it before driving.
        tap("火車圖鑑", exact: true)
        XCTAssertTrue(element("台灣高鐵 700T").waitForExistence(timeout: 240), "Catalogue must list trains")
        try capture("catalogue", publish: false)
        tap("回家")
        XCTAssertTrue(element("車票加一加").waitForExistence(timeout: 240))

        // The vehicle page starts driving directly; there is no second start button.
        tap("交通工具", exact: true)
        tap("開汽車", exact: true)
        let playing = element("暫停遊戲", exact: true).waitForExistence(timeout: 240)
        if !playing {
            let screen = XCUIScreen.main.screenshot()
            let shot = XCTAttachment(screenshot: screen)
            shot.name = "failure-after-car-start-original"
            shot.lifetime = .keepAlways
            add(shot)
            try? screen.pngRepresentation.write(to: output.appendingPathComponent("failure-after-car-start-original.png"), options: .atomic)
            let description = app.debugDescription
            let hierarchy = XCTAttachment(string: description)
            hierarchy.name = "failure-after-car-start-accessibility"
            hierarchy.lifetime = .keepAlways
            add(hierarchy)
            try? Data(description.utf8).write(to: output.appendingPathComponent("failure-after-car-start-accessibility.txt"), options: .atomic)
        }
        XCTAssertTrue(playing)
        try capture("02-car")
        home()

        tap("交通工具", exact: true)
        tap("開火車", exact: true)
        let trainControl = app.buttons.matching(NSPredicate(format: "label == %@", "暫停課程")).firstMatch
        XCTAssertTrue(trainControl.waitForExistence(timeout: 240), "Train-owned controls must be ready")
        XCTAssertTrue(element("準備出發").waitForExistence(timeout: 240))
        let assetsReady = NSPredicate { _, _ in !self.element("正在準備駕駛艙", exact: true).exists }
        XCTAssertEqual(XCTWaiter.wait(for: [XCTNSPredicateExpectation(predicate: assetsReady, object: app)], timeout: 240), .completed)
        XCTAssertFalse(element("模型載入未完成").exists, "Train assets must not show an error")
        XCTAssertFalse(element("這台瀏覽器無法啟動 3D 畫面").exists, "Native WebGL must start")
        tap("準備出發")
        tap("開始前進")
        try capture("03-train")
        home()

        tap("開飛機", exact: true)
        XCTAssertTrue(element("向左轉", exact: true).waitForExistence(timeout: 240))
        try capture("04-flight")
    }

    func testDirectSettings() throws {
        tap("遊戲設定")
        XCTAssertTrue(element("設定好了", exact: true).waitForExistence(timeout: 15))
        XCTAssertFalse(element("家長確認", exact: true).exists)
        try capture("direct-settings")
        tap("設定好了", exact: true)
        XCTAssertFalse(element("設定好了", exact: true).exists)
        tap("遊戲設定")
        XCTAssertTrue(element("設定好了", exact: true).waitForExistence(timeout: 15))
        try JSONSerialization.data(withJSONObject: ["settingsOpened": true, "settingsClosed": true,
                                                  "reopenedDirectly": true, "hardwareTest": false], options: .prettyPrinted)
            .write(to: output.appendingPathComponent("direct-settings-result.json"), options: .atomic)
    }
}
