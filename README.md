# 福爾摩沙空戰 Formosa Strike

飛越台灣街道的縱向捲軸射擊網頁遊戲，手機和電腦都能玩。

- 企畫書：[docs/GDD.md](docs/GDD.md)
- 素材授權：[CREDITS.md](CREDITS.md)

## 開發環境

需要 [Node.js](https://nodejs.org/)（建議 22 版以上）。

```bash
npm install        # 第一次：安裝套件
npm run dev        # 啟動開發伺服器，改程式會自動更新
npm test           # 執行測試
npm run build      # 打包到 dist/
npm run preview    # 在本機預覽打包後的版本（可測試 PWA）
```

### 用手機測試

`npm run dev` 會顯示兩個網址，其中 `Network:` 那行（例如 `http://192.168.x.x:5173/`）
可以讓同一個 Wi-Fi 下的手機直接開啟。
如果手機連不上，請確認 Windows 防火牆允許 Node.js 的連線。

## 專案結構

```
src/
├─ main.ts          進入點：建立畫面、迴圈、輸入、PWA
├─ config.ts        解析度、更新頻率、配色等全域設定
├─ core/            遊戲迴圈、畫面縮放、直橫向偵測、存檔
├─ scenes/          場景（標題、遊戲中、結算……）
├─ entities/        玩家、敵人、子彈、道具、Boss（M1 起）
├─ systems/         碰撞、計分、武器、特效（M1 起）
├─ data/            數值與關卡資料：調整平衡改這裡就好
├─ render/          繪圖與素材清單（M1 起）
├─ i18n/            語系文字（繁中／英文）
└─ services/        排行榜等外部服務介面
tests/              單元測試（Vitest）
scripts/            工具腳本（例如產生圖示）
```

### 幾個重要觀念

- **邏輯解析度固定 360×640**：所有座標都用這個尺寸，畫面會自動等比縮放。
- **固定步長更新**：遊戲邏輯每秒更新 60 次，不管螢幕是 60Hz 還是 120Hz，遊戲速度都一樣。
- **切到背景或手機轉橫向時自動暫停**。

## 部署到 GitHub Pages

1. 在 GitHub 建立一個 repo，把程式推上去（`main` 分支）。
2. 到 repo 的 **Settings → Pages**，**Source** 選 **GitHub Actions**。
3. 之後每次推送到 `main`，就會自動測試、打包並部署。
4. 網址：`https://<你的帳號>.github.io/<repo 名稱>/`

## 重新產生圖示

```bash
node scripts/gen-icons.mjs
```
