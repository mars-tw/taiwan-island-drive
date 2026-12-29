# 島嶼交通學院

選一輛車，和阿路到島上出任務。開地勤車送點心，搭救護車送毛毯，還能自己鋪鐵軌、幫小火車塗色。

![小小車隊的六種車輛和自由玩工坊](docs/images/team.webp)

## 下載

[iPhone 與 iPad 版](https://apps.apple.com/tw/app/id6819605203)　·　[Android 安裝檔 3.1.3](https://github.com/mars-tw/taiwan-island-drive/releases/download/v3.1.3/taiwan-island-drive-3.1.3.apk)　·　[遊戲介紹](https://mars-tw.github.io/taiwan-island-drive/)

支援繁體中文、簡體中文、英文、日文和韓文，能跟隨裝置或在家長區手動選擇。算術教室可以用點心練習平均分配。

不用註冊，離線也能玩。沒有廣告、內購或訂閱。進度存在裝置上。

本站 3.1.0 與 3.1.3 的 APK 使用相同的測試簽章，請直接更新。若原本的 App 簽章不同，請保留原來的 App。移除後會遺失進度。

開源版保留音效、環境聲和語音，未收錄商店版配樂。小小車隊跑完五站後，由裝置朗讀數字。

## 手機畫面

![三節藍色車廂上貼著花朵、小鴨和星星](docs/images/studio.webp)
![地勤車在停機坪的紅燈前等候](docs/images/airport.webp)
![海邊的綠色垃圾車和向左轉的提示](docs/images/recycle.webp)
![雨中慢行的救護車和候車亭](docs/images/medic.webp)
![夜裡的小島上，阿路站在背包旁邊](docs/images/night.webp)

## 來島上玩什麼？

- 開捷運和公車接乘客，或是跟消防車、地勤車、垃圾車和救護車出任務。每輛車都有五站，跑完挑一張貼紙貼在車上。
- 在「自由玩」鋪鐵軌、接車廂、選顏色。作品簿可以存三列小火車。
- 到車站開火車，去停車場開車送蛋糕，或是搭小飛機穿過星星圈。
- 走進數學小火車，幫乘客排隊、數箱子，把貨物裝上車。
- 家長按住銅鎖三秒，算出答案後就能查看孩子這星期的練習和作品，也能依年齡調整駕駛台。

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

曾在原來的網址玩過，請在原裝置打開[介紹頁](https://mars-tw.github.io/taiwan-island-drive/)。找到紀錄時，可以複製進度碼自行保存。3.1.3 尚不能匯入這段碼。家長設定裡的「小小列車長的舊紀錄」只接受該作的備份檔。

## 授權和聯絡

原創程式採 [MIT](LICENSE)。移植程式、教材、插圖和錄音的來源與授權請見[製作名單](CREDITS.md)及[第三方聲明](public/THIRD_PARTY_NOTICES.txt)。

[更新內容](CHANGELOG.md)　·　[隱私政策](https://mars-tw.github.io/taiwan-island-drive/privacy.html)　·　[支援與聯絡](https://mars-tw.github.io/taiwan-island-drive/support.html)
