# 島嶼交通學院

和阿路一起開火車接朋友、開車送蛋糕，再搭小飛機穿過星星圈。

![阿路在島上的車站前等你](docs/images/island.webp)

## 下載

[iPhone 與 iPad 版](https://apps.apple.com/tw/app/id6819605203)　·　[Android 安裝檔 3.0.0](https://github.com/mars-tw/taiwan-island-drive/releases/download/v3.0.0/taiwan-island-drive-3.0.0.apk)　·　[遊戲介紹](https://mars-tw.github.io/taiwan-island-drive/)

不用註冊，離線也能玩。沒有廣告、內購或訂閱。進度存在裝置上。

Android 安裝檔使用測試簽章，無法覆蓋簽章不同的版本。移除原本的 App 會清除進度，請保留舊版。開源版保留遊戲音效、環境聲和朗讀，未收錄商店版配樂。

## 手機畫面

![看著海岸，把火車停在月台旁](docs/images/train.webp)
![沿著海邊開車](docs/images/drive.webp)
![駕著小飛機穿過星星圈](docs/images/flight.webp)
![照著數字把貨物裝上車](docs/images/count.webp)
![轉彎時別讓蛋糕倒下來](docs/images/cake.webp)

## 來島上玩什麼？

- 點車站、停車場或機場，換你開火車、汽車或飛機。
- 走進數學小火車，左右滑動換車廂。幫乘客排隊、數箱子，再把貨物裝上車。
- 到車庫看 59 張列車插圖。放大看看車窗和輪子，點亮星星收藏喜歡的車。
- 按住銅鎖三秒，再算出答案，就能替孩子選年齡、調整駕駛台，或切換繁體中文和英文。

## 自己編譯

先安裝 Node.js 24 與 npm。在專案根目錄執行以下指令，建立 App 使用的離線內容。

```sh
npm ci
npm run native:build
npm run native:check
```

### iPhone 和 iPad

1. 在 Mac 安裝 Xcode 26。部署目標為 iOS 16.4 以上。
2. 執行 `npx cap sync ios`，再以 Xcode 開啟 `ios/App/App.xcodeproj`，等候 Swift 套件載入。
3. 選擇 App 和模擬器後按 Run。安裝到自己的裝置時，在 Signing & Capabilities 選擇自己的團隊和可用的 Bundle Identifier。

### Android

1. 安裝 JDK 21、Android SDK 36 和對應的 Build Tools，設定 `JAVA_HOME` 和 `ANDROID_HOME`。支援 Android 7.0 以上。
2. 執行 `npx cap sync android`，再切換到 `android` 資料夾。
3. 執行 `./gradlew assembleDebug`，Windows 使用 `gradlew.bat assembleDebug`。安裝檔在 `app/build/outputs/apk/debug/app-debug.apk`。製作發行包時，使用 `assembleRelease`，並以自己的金鑰簽署。

修改內容後，重新執行 `npm run native:build` 和對應平台的同步指令。專案未附簽章檔。

## 舊進度

曾在原來的網址玩過，請在原裝置打開[介紹頁](https://mars-tw.github.io/taiwan-island-drive/)。找到紀錄時，可以複製進度碼自行保存。3.0.0 尚不能匯入這段碼。家長設定裡的「小小列車長的舊紀錄」只接受該作的備份檔。

## 授權和聯絡

原創程式採 [MIT](LICENSE)。移植程式、教材、插圖和錄音的來源與授權請見[製作名單](CREDITS.md)及[第三方聲明](public/THIRD_PARTY_NOTICES.txt)。

[更新內容](CHANGELOG.md)　·　[隱私政策](https://mars-tw.github.io/taiwan-island-drive/privacy.html)　·　[支援與聯絡](https://mars-tw.github.io/taiwan-island-drive/support.html)
