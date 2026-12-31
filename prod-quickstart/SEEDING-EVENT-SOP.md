# Production Seeding Event SOP（反向雜湊鏈正式播種標準作業程序）

本文件說明如何在正式上線前，以**公開、可獨立稽核、無法事前竄改**的方式生成並匯入 Bustabit 反向 `SHA-256` 雜湊鏈。

---

## 1. 事前公開承諾（Pre-Announcement）

1. 選定一個**尚未開採**的公開隨機數來源作為未來的 `saltHex`，例如目前比特幣區塊高度 `+ 100`（約 16 小時後開採）。
2. 於官方網站、GitHub Release 或社群頻道公開公告：
   - 目標區塊高度（例如 `Bitcoin Block #920,000`）
   - 雜湊鏈長度（正式環境建議 **`10,000,000` 局**）
   - 遊戲規則常數（`houseEdgePct = 1`、`maxCapX100 = 10000000`、`growthRatePerMs = 0.00006`）

---

## 2. 離線空氣隔離環境生成雜湊鏈

1. 準備一台離線（Air-gapped）安全工作站，使用與正式環境相同版本的 Go `1.27.5` 編譯 `seedgen`：
   ```bash
   cd bustabit-backend
   CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o seedgen ./cmd/seedgen
   ```
2. 待目標比特幣區塊開採完成後，記錄該區塊的 64 位小寫 Hex 雜湊作為 `PUBLIC_SALT_HEX`。
3. 執行 `seedgen` 產生完整反向雜湊鏈（以下示範以 `10000000` 局為例；首次測試可先用 `1000` 驗證流程）：
   ```bash
   ./seedgen \
     --db ./prod-chain.db \
     --length 10000000 \
     --salt "${PUBLIC_SALT_HEX}" \
     --out-meta ./chain-commitment.json
   ```
4. **保密與備份要求**：
   - 絕不可將包含未使用 `gameHash` 的資料庫提交至 Git 或透過未加密管道傳輸。
   - `chain-commitment.json` **不含 `terminalSeed`**，可直接公開公告其中的 `terminatingHash`（`H_0`）與 `chainId`。
   - 建議將初始種子備份至離線加密硬體（HSM / 離線冷儲存），供事後法規或爭議稽核。

---

## 3. 匯入正式容器環境

將生成的 SQLite 資料庫或（升級為 Postgres Adapter 後的）種子匯入正式資料卷，或直接透過容器內的 `/app/seedgen` 執行：

```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod \
  run --rm --entrypoint /app/seedgen bustabit-backend \
  --db /data/bustabit.db \
  --length 10000000 \
  --salt "${PUBLIC_SALT_HEX}" \
  --out-meta /data/chain-commitment.json
```

> 若需更換既有活躍鏈，需明確加上 `--force`（系統會將舊鏈設為非活躍並啟用新鏈）。

啟動服務時**務必**確認 `.env.prod` 設定：
- `AUTO_SEED_CHAIN=false`
- `AUTO_SEED_SALT_HEX=${PUBLIC_SALT_HEX}`

---

## 4. 公開驗證步驟

1. 透過公開 API 取得承諾資訊：
   ```bash
   curl -sf "https://${DOMAIN}/api/v1/fairness/chain" | jq .
   ```
2. 比對回傳的 `terminatingHash` 與事前公告的 `chain-commitment.json` 完全一致。
3. 首局開獎後，於前端點擊歷史爆點膠囊開啟 **`ProvablyFairModal`**（或自行執行 Web Crypto `SHA-256`）：
   - 驗證 `SHA256(round[1].gameHash) === terminatingHash`
   - 驗證 `HMAC-SHA256(key=saltHex, msg=round[n].gameHash)` 計算所得爆點與開獎紀錄完全吻合
   - 驗證連續回溯 `SHA256(round[n].gameHash) === round[n-1].gameHash`

---

## 5. 鏈耗盡告警與輪替（Chain Rotation）

- 透過 Prometheus 持續監控 `bustabit_hash_chain_remaining`：
  - **Warning**：`< 500,000` 局（提前啟動下一場 Seeding Event 規劃）
  - **Critical**：`< 100,000` 局（立即安排維護視窗切換新鏈）
- 切換新鏈前先執行 `./scripts/prod-preflight.sh --live-url "https://${DOMAIN}" --min-chain 100000` 確認剩餘容量充足。
