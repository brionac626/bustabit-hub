# 06 — Milestones、驗收標準（DoD）與風險追蹤

本專案採用 **M0 → M0.5 → M1–M5** 七階段推進，並於 **M0** 與 **M2** 設立明確的 Git 遠端推送檢查點。

---

## 1. Milestone 詳細清單

### M0 — 初始化、契約定案與儀表板骨架（✅ 已完成｜📌 推送節點 1 已推送）
- **涵蓋倉庫**：`bustabit-hub`、`bustabit-backend`、`bustabit-frontend`
- **交付物**：
  - [x] 環境確認與鎖定 **Go `1.27.5`** 工具鏈（`GOTOOLCHAIN=auto`）。
  - [x] `bustabit-hub`：產品規格、技術棧 ADR（ADR-001 ~ ADR-006）、MVP 與 Prod 雙架構圖、MVP→Prod 遷移指引、`prod-quickstart/README.md`。
  - [x] `bustabit-hub`：跨倉契約（`api-openapi.yaml`、`ws-protocol.md`、`mock-payment-spec.md`、`game-math-and-vectors.json`）。
  - [x] `bustabit-hub`：Markdown 總表 + 零依賴靜態 HTML 互動儀表板（`dashboard/`，讀取 `progress.json`）。
  - [x] `bustabit-backend`：Go `1.27.5` 骨架、Hexagonal Port Stubs、`/healthz` 可啟動服務、數學與公平性核心通過黃金向量測試。
  - [x] `bustabit-frontend`：React + Vite + TS 骨架、Web Crypto 公平性驗證模組與數學核心通過黃金向量測試。
- **驗收標準（DoD）**：
  - `bustabit-backend`：`go vet ./...`、`go test -race ./...`、`go build` 全綠。
  - `bustabit-frontend`：`npm run typecheck`、`npm test`、`npm run build` 全綠。
  - `bustabit-hub`：`make validate` 確認 JSON/YAML/JS 語法與三倉測試向量 SHA-256 完全一致。

---

### M0.5 — `payment-mock-service` 擴充 Payout（出金）模組（✅ 已完成｜[PR #1](https://github.com/brionac626/payment-mock-service/pull/1) 已合併 `bfc69e2`）
- **涵蓋倉庫**：[`payment-mock-service`](https://github.com/brionac626/payment-mock-service)（Go `1.27.5`）
- **交付物**：
  - [x] 新增 `00002_payouts.sql`（SQLite 與 PostgreSQL）並擴充 `memory` / `sqlite` / `postgres` 三套 Store 與 `storetest` 一致性測試。
  - [x] 新增商戶端點：`POST /api/v1/payouts`、`GET /api/v1/payouts`、`GET /api/v1/payouts/:payoutId`、`POST /api/v1/payouts/:payoutId/simulate`。
  - [x] 支援狀態機 `PENDING → PROCESSING → SUCCEEDED | FAILED`、冪等鍵、持久化 Outbox Webhook（`payout.processing` / `payout.succeeded` / `payout.failed`）與故障注入。
  - [x] 擴充零依賴 Go SDK `pkg/mockpay`（Payout 方法與 Webhook 解析）與 `/console` UI 列表。
  - [x] 新增 `bustabit` 商戶設定範例（`USD`）。
- **驗收標準（DoD）**：
  - [x] 既有 `compat_v1_test.go` 與全套 `go test -race ./...` 100% 通過（零破壞 v1 相容性）。
  - [x] 三種 Storage Driver（`memory` / `sqlite` / `postgres`）皆通過 Payout 狀態機與 Outbox 重簽/重試測試（本機通過 `memory`/`sqlite` 與 `postgres` 編譯；GitHub Actions CI 於 `postgres:16-alpine` 實測通過，且 `docker` 建置通過）。
  - [x] `pkg/mockpay` 維持零外部依賴（僅使用 Go 標準庫）。

---

### M1 — 後端核心引擎、整數帳本與 Provably Fair（✅ 已完成｜已隨節點 2 推送）
- **涵蓋倉庫**：`bustabit-backend`（`3084b78`）
- **交付物**：
  - [x] SQLite WAL Migration Runner 與完整表結構（`users`, `rounds`, `bets`, `ledger_entries`, `wallet_txs`, `webhook_events`, `chat_messages`, `hash_chain`, `hash_chain_meta`）。
  - [x] `cmd/seedgen` CLI（產生 10,000 局反向 SHA-256 鏈並匯入 DB，輸出公開承諾 JSON 不洩漏 `terminalSeed`）。
  - [x] `internal/engine` Single-Writer 狀態機（`WAITING → RUNNING → CRASHED`）、單調時鐘裁決手動與自動跳車、預約下一局下注與零洩漏 DTO。
  - [x] 整數化 `SQLiteLedgerRepository`（冪等 `ref_id`、溢位與餘額不足防護、帳本對帳 `ReconcileUserBalance`）。
- **驗收標準（DoD）**：
  - [x] `go test -race ./...` 全數通過，無併發競態（`cmd/seedgen`, `internal/engine`, `internal/fairness`, `internal/store/sqlite` 全綠）。
  - [x] 雙重跳車、手動撞自動、爆點後跳車、即時爆點（`1.00x`）與邊界自動跳車（`1.43x`）均通過確定性與併發驗證。
  - [x] 離線模擬 **1,000,000 局**驗證實測 RTP 貼近 `99%`（皆落於 `4 * SE` 內）：
    - Instant Bust (`1.00x`): `20,005 / 1,000,000` (`2.0005%` vs 理論 `1.9802%`, `SE=0.000139`)
    - `1.50x`: RTP `98.8997%` (`659,331` wins, `SE=0.000711`)
    - `2.00x`: RTP `99.0090%` (`495,045` wins, `SE=0.001000`)
    - `5.00x`: RTP `98.9730%` (`197,946` wins, `SE=0.001992`)
    - `10.00x`: RTP `99.1010%` (`99,101` wins, `SE=0.002987`)

---

### M2 — 即時同步與核心可玩循環（✅ 已完成｜✅ 推送節點 2 已推送）
- **涵蓋倉庫**：`bustabit-backend`（`2a0574b`, `59498a4`）、`bustabit-frontend`（`17160f6`）
- **交付物**：
  - [x] 後端：`internal/auth`（遊客／帳號登入、SHA-256 Token 雜湊與歡迎金帳本入帳）、`internal/ws`（`coder/websocket` Hub、`clock:ping/pong`、重連 `round:snapshot`、慢連線隔離）、`internal/httpapi`（CORS 與 REST/WS 路由）。
  - [x] 前端：WS 自動重連客戶端、最小 RTT `ClockSync`、60fps `CrashCanvas`（Retina DPR、1-2-5 Nice Numbers 動態軸、背景分頁補算）、`BetPanel`（下注／預約／手動與自動跳車）、`PlayersTable`、`HistoryBar`、原生 `<dialog>` `AuthDialog`。
- **驗收標準（DoD）**：
  - [x] 同時開啟 3 個 WebSocket 連線／瀏覽器分頁，實測 `round:started` 抵達時間差 **`50.525µs`**（遠小於 `< 50ms` 門檻），3 分頁皆同步顯示 `線上 3 人` 與相同回合狀態。
  - [x] 按下 F5 重整或短暫斷網重連後，透過 `round:snapshot` 無縫恢復帳號、餘額、當局進行中狀態與個人注單。
  - [x] `WAITING` / `RUNNING` 期間 WS 與 REST（`GET /api/v1/rounds`、`GET /api/v1/rounds/{id}`）封包零洩漏爆點與當局 `gameHash`，且瀏覽器實測 `0` console error。

---

### M3 — 雙向出入金整合與帳務閉環（⏭️ 下一步）
- **涵蓋倉庫**：`bustabit-backend`、`bustabit-frontend`
- **交付物**：
  - 後端：`MockPayServiceAdapter` 透過 `pkg/mockpay` 全面串接 `payment-mock-service`（Deposit + Payout）、`/api/v1/webhooks/payment` HMAC-SHA256 驗章與 `eventId` 冪等去重、出金凍結與失敗自動補償退款。
  - 前端：`WalletModal`（一鍵模擬或開啟 Mock Checkout 頁面、出金申請、故障注入開關、WS 即時餘額推播、帳本流水表）。
- **驗收標準（DoD）**：
  - 端到端跑通：「入金 Webhook 入帳 → 下注贏錢 → 出金失敗自動補償退款 → 出金成功」。
  - `duplicateDeliveryCount` 重複派送不會重複入帳/退款，`corruptSignature` 假簽章正確回傳 401/拒絕。
  - Ledger 流水加總與帳戶餘額 100% 吻合。

---

### M4 — 亮點功能全量整合（⏳ 規劃中）
- **涵蓋倉庫**：`bustabit-backend`、`bustabit-frontend`
- **交付物**：
  - 後端：即時聊天室（SQLite 持久化近 50 則、Token Bucket 限流、XSS 淨化、`>= 10x` 大獎系統賀喜播報）、可配置虛擬玩家 Bots。
  - 前端：聊天室面板、Auto-Bet 策略面板（贏/輸倍率調整、止盈止損、最大局數）、純前端 Web Crypto Provably Fair 驗證弹窗（單局 + 雜湊鏈連續回溯）。
- **驗收標準（DoD）**：
  - 點擊任一歷史爆點可於前端獨立算出完全一致的爆點並通過雜湊鏈回溯。
  - 開啟 20 名 Bots 且聊天室活躍發言時，Canvas 穩定維持 60fps。
  - Auto-Bet 觸發止盈或止損時精確停手。

---

### M5 — Prod 藍圖、快速上線指引與總驗收（⏳ 規劃中）
- **涵蓋倉庫**：`bustabit-hub`、`bustabit-backend`、`bustabit-frontend`
- **交付物**：
  - `bustabit-hub/prod-quickstart/`：`docker-compose.demo.yml`、`docker-compose.prod.yml`、`Caddyfile`、`.env.prod.example`、`scripts/prod-preflight.sh`、`SEEDING-EVENT-SOP.md`。
  - `bustabit-backend` / `bustabit-frontend` 正式 Multi-stage Dockerfile（Go `1.27.5` / Nginx）。
  - 儀表板更新至 100%。
- **驗收標準（DoD）**：
  - 依 `prod-quickstart/README.md` 可一鍵拉起完整容器堆疊並通過健康檢查與 E2E 冒煙測試。
  - 所有倉庫測試、靜態分析與映像建置全綠。

---

## 2. 風險追蹤表（Risk Register）

| ID | 風險項目 | 等級 | 緩解措施 |
| :--- | :--- | :---: | :--- |
| R1 | M0.5 擴充 `payment-mock-service` 時意外破壞既有 `commerce-backend` v1 相容性 | 中 | 獨立資料表 `payouts` 與路由 `/api/v1/payouts`，嚴格要求 `compat_v1_test.go` 零修改通過 |
| R2 | 開發機/CI Go 版本與 `1.27.5` 不一致 | 低 | 全倉庫 `go.mod` / CI / Dockerfile 統一鎖定 `1.27.5`，搭配 `GOTOOLCHAIN=auto` |
| R3 | 跨語言（Go vs JS）浮點數計算造成爆點驗證分歧 | 高 | 爆點與賠付全改用整數（Go `uint64`/`int64`、TS `BigInt`），以 `game-math-and-vectors.json` 自動對拍 |
| R4 | `RUNNING` 期間不慎透過 API 或 WS 洩漏爆點資訊 | 高 | 獨立設計對外 DTO（白名單欄位），禁止直接序列化內部 Round struct，M2 加入自動化零洩漏測試 |
| R5 | 重複或亂序 Webhook 導致重複入帳／重複退款 | 高 | `webhook_events.event_id` 唯一約束 + 單一 DB Transaction 檢查與寫入 Ledger |
| R6 | 高頻倍率更新塞進 React State 造成 60fps 掉幀 | 中 | 曲線繪圖隔離於獨立 Canvas + mutable ref，玩家列表採低頻節流更新 |
