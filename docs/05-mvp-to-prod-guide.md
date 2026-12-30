# 05 — MVP 到 Production 遷移指引

本文件提供從 **MVP（方案 B）** 平滑升級至 **Production 正式架構** 的元件替換對照表、資料遷移路徑與上線前檢核清單。

---

## 1. Hexagonal Adapter 替換矩陣

`bustabit-backend` 的核心遊戲引擎（`internal/engine`）僅依賴 Port Interface，升級時只需新增 Prod Adapter 並透過環境變數切換接線（Wire-up）：

| 抽象介面（Port） | MVP Adapter | Production Adapter | 主要差異與注意事項 |
| :--- | :--- | :--- | :--- |
| `ledger.LedgerRepository` | SQLite（`modernc.org/sqlite`, WAL） | PostgreSQL 16（`pgx/v5`） | 新增雙式記帳 `journal_transactions`、行級鎖 `SELECT ... FOR UPDATE`、背景對帳 Job |
| `payment.PaymentProvider` | `MockPayServiceAdapter`（`payment-mock-service`） | 真實 PSP / 加密貨幣金流 Adapter | **Webhook 驗簽與 `eventId` 冪等層完全複用**；出金新增大額人工審核與熱錢包限額 |
| `realtime.EventBus` | In-Memory Channel + 單機 WS Hub | Redis Pub/Sub + Streams | 分離 Engine 與多台 WS Gateway；訊息加入單調 `seq` 供重連補齊 |
| `fairness.SeedStore` | SQLite `hash_chain`（10,000 局） | Encrypted Postgres / KMS Vault（10,000,000 局） | 離線產生鏈、執行公開 Seeding Event、耗盡前 10 萬局告警 |
| `auth.Authenticator` | 遊客快速登入 + 輕量帳號 Session | OAuth2 / Passkey / MFA + Refresh Token | 增加風險設備偵測與提領 2FA 強制驗證 |
| `chat.Moderation` | 基礎 Token Bucket + 長度/字元過濾 | 分散式 Redis 限流 + 關鍵字/風控審核 | 支援禁言、舉報與管理員後台 |

---

## 2. 資料庫遷移步驟（SQLite → PostgreSQL）

1. **Schema 對齊**：
   - `int64` minor units 對應 PostgreSQL `BIGINT`（禁止使用 `NUMERIC` 以外的 `FLOAT`/`DOUBLE PRECISION`）。
   - 時間戳統一使用 `TIMESTAMPTZ`（UTC）。
   - 冪等鍵與 Webhook Event ID 建立明確 `UNIQUE` 索引。
2. **離線工具遷移（僅需保留正式資料時）**：
   - 停機切換至維護頁 → 匯出 `users`、`ledger_entries`、`rounds`、`bets` → 匯入 PostgreSQL → 執行序列（Sequence）重置 → 驗證餘額加總一致。
3. **建議原則**：Demo 的虛擬測試帳本與正式營運環境建議**從零初始化乾淨帳本**，重新執行正式 Seeding Event。

---

## 3. 正式環境 Seeding Event 標準流程摘要

1. 選定一個**未來尚未開採**的公開隨機數來源（例如 100 個區塊後的比特幣區塊雜湊）並公告目標高度。
2. 在離線電腦執行 `seedgen --length 10000000` 生成反向雜湊鏈，妥善備份末端種子 `H_N` 至離線加密介質，並公開公布鏈頭 `H_0`。
3. 目標區塊開採後，公告該區塊雜湊作為公開 `saltHex`。
4. 啟動前將未揭露鏈安全匯入生產資料庫，確認第 1 局起可正常驗證 `SHA256(H_1) == H_0`。

---

## 4. 上線前風控與安全檢核清單

- [ ] **環境隔離**：關閉所有 Mock / Simulate 路由與故障注入端點（`PAYMENT_MODE=live`）。
- [ ] **秘密管理**：更換所有預設 `API_KEY`、`WEBHOOK_SECRET`、`JWT_SECRET`，禁止提交 `.env.prod` 至 Git。
- [ ] **零洩漏測試**：抓包驗證 `WAITING` / `RUNNING` 階段 WS 與 REST 回應不含 `gameHash` 或 `crashPointX100`。
- [ ] **最大賠付上限**：設定 `MAX_BET_MINOR`、`MAX_PROFIT_PER_ROUND_MINOR` 與 `BANKROLL_EXPOSURE_RATIO`。
- [ ] **對帳與備份**：確認 PostgreSQL 每日自動備份與異地還原演練通過，且對帳差異告警已接通通知渠道。
- [ ] **TLS 與標頭**：透過 Caddy 啟用 HTTPS、HSTS、CSP 與嚴格 CORS 白名單。
