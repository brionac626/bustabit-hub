# 02 — 技術棧矩陣與架構決策記錄（ADR）

## 1. 統一技術棧版本矩陣

| 層級 / 倉庫 | 技術 | 鎖定版本 | 說明 |
| :--- | :--- | :--- | :--- |
| 後端執行環境 | **Go** | **`1.27.5`** | `bustabit-backend` 與 `payment-mock-service` 完全統一，CI 與 Dockerfile 同步鎖定 |
| HTTP 路由（Backend） | `net/http` / `chi` | Go stdlib（M0）/ `chi` v5（M1+） | M0 零外部依賴啟動，M1+ 導入輕量路由與中介層 |
| WebSocket（Backend） | `coder/websocket` | M2 引入 | 支援 Context 取消、併發安全與標準 RFC 6455 |
| MVP 資料庫 | SQLite（WAL 模式） | `modernc.org/sqlite` | 純 Go 實作、免 CGO、`CGO_ENABLED=0` 可靜態編譯 |
| Prod 資料庫 | PostgreSQL | `16-alpine` | ACID 雙式記帳、行級鎖（`SELECT ... FOR UPDATE`） |
| Prod 訊息匯流排 | Redis | `7-alpine` | Pub/Sub + Streams 銜接 Game Engine 與多台 WS Gateway |
| 前端框架 | React + Vite + TypeScript | React 19 / Vite / TS 5.x | 型別安全、快速建置 |
| 前端狀態與樣式 | Vanilla CSS Design Tokens / Zustand（M2+） | CSS custom properties | 深淺色支援（`light-dark()`）、零不必要依賴 |
| 前端繪圖 | HTML5 `<canvas>` + `requestAnimationFrame` | 原生 API | 支援 DPR 縮放、動態 Nice Numbers 座標軸 |
| 前端密碼學驗證 | Web Crypto API (`crypto.subtle`) | 原生 API | 零依賴在瀏覽器獨立重算 SHA-256 與 HMAC-SHA256 |
| 金流模擬服務 | `payment-mock-service` | Go `1.27.5` + Echo v4 | 策略 B 雙向複用，零外部依賴 SDK `pkg/mockpay` |
| 反向代理（Prod） | Caddy | v2 | 自動 HTTPS / TLS、WS 代理、安全標頭 |

> **Go `1.27.5` 本地工具鏈說明**：`bustabit-backend/go.mod` 與 CI/Dockerfile 均鎖定 `go 1.27.5`。若開發機預裝舊版 Go，啟用 `GOTOOLCHAIN=auto`（Go 1.21+ 預設）即可自動下載並切換至 `go1.27.5`。

---

## 2. 架構決策記錄（ADR）

### ADR-001：採用方案 B（Server Authoritative 輕量全端架構）
- **背景**：純前端單機原型無法驗證延遲同步、防作弊與真實出入金 Webhook；直接建置分散式叢集對 Demo 屬過度設計。
- **決策**：採用單進程 Go 權威伺服器 + React/Vite/TS 前端 + SQLite WAL。核心模組以 Go Interface 抽象（`LedgerRepository`、`EventBus`、`PaymentProvider`）。
- **後果**：1–2 個工作階段即可交付具真實網路行為的 Demo，同時保留升級 Production 的清晰介面。

### ADR-002：Single-Writer 遊戲引擎 + 單調時鐘裁決
- **背景**：手動跳車、自動跳車、爆點計時器與雙擊請求同時發生時，鎖競爭與 `setTimeout` 漂移容易造成雙重賠付或誤判。
- **決策**：所有回合狀態轉換、下注與跳車請求統一送入單一 Engine Goroutine（Command Channel 序列化處理），並以開局單調時鐘經過時間 `elapsedMs <= t_crash` 做原子裁決。
- **後果**：邏輯易推理、零競態、配合 `go test -race` 易於全面覆蓋驗證。

### ADR-003：時間函數同步替代逐幀倍率廣播
- **背景**：若後端每 50ms 廣播一次倍率，網路抖動會造成前端曲線頓挫並耗費頻寬。
- **決策**：前後端共用確定性公式 `M(t) = e^(0.00006 * t)`。開局時只廣播 `roundStartTime`，前端搭配 NTP 風格 `clockSync` 偏移校準，在 `requestAnimationFrame` 本地計算曲線；Server 僅每 250–500ms 送低頻 heartbeat 校偏。
- **後果**：畫面穩定 60fps、大幅降低 WS 流量，且背景分頁恢復時不脫節。

### ADR-004：全整數化帳務與 52-bit 整數爆點計算
- **背景**：浮點數金額運算會累積誤差；JS `number` 精準整數上限為 $2^{53}-1$；跨語言浮點除法可能出現捨入不一致。
- **決策**：金額一律以 `int64` minor units（USD cents）運算，倍率以 `MultiplierX100` 表示；爆點計算取 HMAC-SHA256 前 52 bits（13 個 hex 字元），在 Go 使用 `uint64`、在 TS 使用 `BigInt` 進行精確整數除法，並以 [`specs/game-math-and-vectors.json`](../specs/game-math-and-vectors.json) 黃金向量跨倉對拍。
- **後果**：杜絕雙重抽水、精度流失與前後端驗證結果分歧。

### ADR-005：策略 B — 複用並擴充 `payment-mock-service` 作為雙向金流微服務
- **背景**：`brionac626/payment-mock-service` 已具備多商戶隔離、Idempotency-Key、Outbox Webhook、HMAC-SHA256 簽章、故障注入與零依賴 Go SDK，但原生僅支援 Pay-in（`sessions` + `refunds`），缺少博弈/錢包場景需要的淨出金（Payout）。
- **決策**：不在 `bustabit-backend` 自刻簡陋 Mock 出金，而是在 **M0.5** 擴充 `payment-mock-service` 新增獨立 `/api/v1/payouts` 模組（保持既有 v1 Pay-in 100% 相容），使 `bustabit-backend` 出入金全面走真實微服務與驗章 Webhook 流程。
- **後果**：`payment-mock-service` 升級為通用雙向金流基礎設施，可在未來其他 Demo 專案重用；同一 Console 可統一檢視出入金與重放 Webhook。

### ADR-006：全專案統一 Go 版本為 `1.27.5`
- **背景**：`payment-mock-service/go.mod` 已宣告 `go 1.27.5`。
- **決策**：將 `bustabit-backend` 的 `go.mod`、Makefile、CI workflow 與 Dockerfile 全部統一鎖定在 `go 1.27.5`，確保直接引入 `pkg/mockpay` SDK 時零版本衝突。
- **後果**：團隊與 CI 工具鏈行為一致，無跨版本相容性風險。
