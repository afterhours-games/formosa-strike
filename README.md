# 福爾摩沙空戰 Formosa Strike

飛越台灣街道的縱向捲軸射擊網頁遊戲，手機和電腦都能玩。

**▶ 立即遊玩：https://jason820407-tech.github.io/formosa-strike/**

- 手機用瀏覽器打開，選「加到主畫面」就能像 App 一樣全螢幕玩，之後沒有網路也能玩。
- 有新版本時畫面會出現「更新」按鈕，按下去就會換成新版。

## 怎麼玩

閃避敵彈、擊落機械軍團，撐到最後打倒 Boss 就過關。

| 動作 | 手機 | 電腦 |
|---|---|---|
| 移動 | 在畫面任意位置拖曳 | 方向鍵／WASD，或滑鼠 |
| 慢速移動 | — | 按住 Shift |
| 射擊 | 自動 | 自動 |
| 炸彈（清掉畫面上的敵彈） | 右下角炸彈按鈕 | X、空白鍵或滑鼠右鍵 |
| 暫停 | 右上角暫停按鈕 | Esc 或 P |
| 音效開關 | 暫停選單 | M |

- **道具**：武器道具會輪流變換顏色，撿到同色可以升級，撿到不同色就換武器；另外還有炸彈、修復。
- **血量**：被打中扣血，扣完可以接關（分數歸零重新計算）。
- **設定**：暫停選單可以開關音效、音樂，切換畫質（自動／高／中／低）。

## 其他文件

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

## 調整關卡

第 1 關的出怪表在 [src/data/stages/stage1.ts](src/data/stages/stage1.ts)：

- `timeline`：固定時間軸，`at` 是關卡時間（秒），`wave` 是要出的編隊（編隊在 `src/data/waves.ts`）。
- `boss: 'foodCart'`：出 Boss，關卡時間暫停到 Boss 被擊破或撤退。Boss 的血量、階段、攻擊在 [src/data/bosses.ts](src/data/bosses.ts)。
- `hold: true`：Boss 用，出場後關卡時間暫停，等大型敵人都不在了才繼續。
- `random`：在 `from`–`to` 這段時間內，每隔 `every` 秒從隨機池抽一組小編隊。
- `end`：關卡時間到這裡、場上敵人清空就過關。

開發模式下按 `N` 可以直接跳到下一個 Boss。

## 測試與發佈

- **自動部署**：推送到 `main` 分支時，GitHub Actions（[.github/workflows/deploy.yml](.github/workflows/deploy.yml)）
  會先跑測試，通過才建置並部署到 GitHub Pages。測試沒過就不會部署，線上版本維持原樣。
- 第一次使用前：到 GitHub repo 的 **Settings → Pages**，把 **Source** 設成 **GitHub Actions**。
- 部署進度可以在 repo 的 **Actions** 分頁看到，通常 1–2 分鐘完成。
- GitHub Pages 的網址有子路徑 `/formosa-strike/`，打包時用環境變數 `BASE_PATH` 指定（Actions 會自動帶入 repo 名稱）。
  要在本機用同樣的路徑測試打包後的版本（包含離線、加到主畫面）：

  ```powershell
  $env:BASE_PATH='/formosa-strike/'; npm run build
  npx vite preview --base /formosa-strike/
  ```

  然後打開 http://localhost:4173/formosa-strike/

## 重新產生圖示

```bash
node scripts/gen-icons.mjs
```
