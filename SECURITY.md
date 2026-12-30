# 資安與隱私

## 訪客隱私

- 不使用 Cookie，不用第三方統計工具。
- 資料庫不存 IP 或瀏覽器資訊。計算「今天來過沒有」時，把日期、IP、瀏覽器資訊用密鑰做 HMAC-SHA256，只存結果。日期會變，所以無法跨日追蹤；代碼每天凌晨刪除，只留下每日人數。
- 上香只送出瀏覽器產生的隨機代碼，資料庫存的是它的 HMAC。
- 網頁字型來自 Google Fonts，Google 會收到訪客的 IP。介意的話，移除 `index.html` 的兩個字型連結和 CSP 裡的兩個 Google 網址，會改用電腦內建字型。

## 防護

| 風險 | 做法 |
|---|---|
| 密鑰外洩 | 密鑰只存在 Cloudflare Secrets；`.gitignore` 排除本機密鑰檔，CI 會再檢查一次 |
| 網頁被插入惡意程式（XSS） | CSP 只允許執行本站的程式檔，禁止行內程式，只能連到設定好的 API；資料寫進頁面前都會跳脫 |
| SQL 注入 | 全部使用參數綁定；輸入先驗證格式，內容上限 200 bytes |
| 別的網站盜用 API | 只接受 `ALLOWED_ORIGINS` 裡的來源 |
| 灌票 | 同一來源每分鐘最多 12 次、每天最多新增 30 炷香；訪客每天只算一次；略過常見機器人 |
| 供應鏈 | 網頁沒有第三方程式；GitHub Actions 鎖定到特定 commit，權限最小化；Dependabot 每月檢查 |
| 錯誤訊息洩漏 | 只回傳代碼，細節留在後台 |

## 已知限制

- `Origin` 標頭可以用程式偽造，換大量 IP 也能灌票，所以數字只適合當參考。被灌票時，可在 Cloudflare 後台加上防護規則或 Turnstile。
- 學校或公司共用 IP 且瀏覽器相同的人，同一天會算成一位訪客。
- GitHub Pages 不能設定 HTTP 標頭，無法用 `frame-ancestors` 阻止別的網站嵌入這個頁面。

## 建議的帳號設定

- GitHub 與 Cloudflare 都開啟兩步驟驗證。
- GitHub 專案 Settings → Code security 開啟 Secret scanning、Push protection 與 Private vulnerability reporting。

## 回報問題

請用專案的 Security → Report a vulnerability 私下回報，不要開公開的 issue。
