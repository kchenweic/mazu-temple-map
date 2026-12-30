# 全台媽祖廟地圖

全台一千多座媽祖廟的互動古輿圖。網頁放在 GitHub Pages，訪客數與「上香」（按讚）由 Cloudflare Worker 計數。

- `site/`：網頁，純靜態檔
- `worker/`：計數 API 與測試
- `scripts/set-api.mjs`：把 API 網址寫進網頁

## 一、先讓網站上線

1. 在 GitHub 建一個**公開**的空專案，例如 `mazu-temple-map`，不要勾選自動建立 README。
2. 到專案的 Settings → Pages，把 Source 選成 **GitHub Actions**。
3. 在這個資料夾執行（換成你的帳號）：

```bash
git init -b main
git add .
git commit -m "全台媽祖廟地圖"
git remote add origin https://github.com/你的帳號/mazu-temple-map.git
git push -u origin main
```

完成後網址是 `https://你的帳號.github.io/mazu-temple-map/`。這時還看不到香爐與訪客數，設定好計數後才會出現。

## 二、開啟訪客數與上香

需要免費的 Cloudflare 帳號，以及 Node.js 22.13 以上。

```bash
cd worker
npm ci
npx wrangler login
npx wrangler d1 create mazu-temple-map
```

打開 `wrangler.toml`，改兩個地方：

- `database_id`：貼上剛才顯示的值
- `ALLOWED_ORIGINS`：`https://你的帳號.github.io`（結尾不要斜線，也不要專案名稱）

接著建立資料表、部署、設定密鑰：

```bash
npx wrangler d1 execute mazu-temple-map --remote --file=schema.sql
npx wrangler deploy
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
npx wrangler secret put HASH_KEY
```

最後一行會請你貼上密鑰，貼上一行產生的那串亂碼。**不要把它寫進任何檔案，也不要傳給別人。**換掉密鑰後，訪客收回舊的上香紀錄會失效，所以設好就不要再改。

部署完會顯示 API 網址，回到專案最上層執行：

```bash
cd ..
node scripts/set-api.mjs https://mazu-temple-map-api.你的子網域.workers.dev
git add site && git commit -m "開啟計數" && git push
```

## 在自己電腦測試

```bash
cd worker && node --test
```

資安設計見 [SECURITY.md](SECURITY.md)，資料來源見 [DATA.md](DATA.md)。
