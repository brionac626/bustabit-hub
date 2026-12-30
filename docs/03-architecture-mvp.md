# 03 — MVP 系統架構（目前階段）

## 1. 整體拓撲圖

MVP 階段採用「單寫者 Go 後端 + 獨立 Mock 金流微服務 + 靜態 React SPA」架構，所有狀態集中於單一進程記憶體狀態機並以 SQLite WAL 持久化，兼顧低複雜度與真實網路同步行為。

```mermaid
flowchart LR
    Browser["bustabit-frontend\nReact + Vite + TS\n60fps Canvas / Web Crypto"]
    Backend["bustabit-backend\nGo 1.27.5\nSingle-Writer Engine + WS Hub"]
    SQLite[("SQLite (WAL)\nusers / rounds / bets\nledger / chat / hash_chain")]
    MockPay["payment-mock-service\nGo 1.27.5 + Echo v4 (:8081)\nSessions + Payouts (M0.5)"]

    Browser -- "REST /api/v1/*" --> Backend
    Browser <-- "WebSocket /ws\n(clock sync, snapshot, chat)" --> Backend
    Browser -- "Checkout UI\n/checkout/:sessionId" --> MockPay

    Backend -- "Read / Atomic Tx" --> SQLite
    Backend -- "pkg/mockpay SDK\n(Pay-in & Payout)" --> MockPay
    MockPay -- "Outbox Webhook\nHMAC-SHA256 Signed" --> Backend
```

---

## 2. 回合狀態機（Round State Machine）

```mermaid
stateDiagram-v2
    [*] --> WAITING: 開新局（讀取鏈上 H_k，內部計算爆點）
    WAITING --> RUNNING: 倒數結束（鎖定注單、記錄 roundStartMonotonic）
    RUNNING --> CRASHED: elapsedMs >= t_crash（爆破、未跳車注單 BUSTED、揭露 H_k）
    CRASHED --> WAITING: 結算展示結束（3s）
```

### 零洩漏原則（Zero-Leak Contract）
- **`WAITING` 與 `RUNNING` 期間**：Server 內部雖已算出 `crashPointX100` 與 `t_crash`（供精確排程與自動跳車裁決），但對外序列化 DTO（`round:snapshot`、`round:waiting`、`round:started`、`GET /api/v1/rounds`）**嚴禁包含**：
  - 當局 `gameHash`（僅公開前局已揭露 hash 與 `terminatingHash`）
  - `crashPointX100`
  - `crashTimeMs`
- 僅在轉入 **`CRASHED`** 後，才於 `round:crashed` 事件與歷史 API 中揭露 `gameHash` 與 `crashPointX100`。

---

## 3. 關鍵互動序列圖

### 3.1 下注與毫秒級跳車裁決（單調時鐘）

```mermaid
sequenceDiagram
    participant C as Client (Canvas + rAF)
    participant WS as WS Hub
    participant E as Game Engine (Single Goroutine)
    participant DB as SQLite Ledger

    C->>WS: clock:ping (clientSentMs)
    WS-->>C: clock:pong (clientSentMs, serverNowMs)
    Note over C: 滑動視窗中位數更新 clockOffsetMs

    E-->>WS: round:started (roundId, serverStartMs)
    WS-->>C: 廣播開局（不含爆點！）
    loop 60fps 本地計算
        C->>C: t = now + clockOffsetMs - serverStartMs<br/>M = exp(0.00006 * t)
    end

    C->>WS: bet:cashout (roundId)
    WS->>E: Command{type: Cashout, recvMonotonic: time.Now()}
    Note over E: 單一 Goroutine 序列判定：<br/>1. bet.status == ACTIVE?<br/>2. elapsed = recvMonotonic - roundStart<br/>3. elapsed < t_crash?
    alt 早於爆點
        E->>DB: 原子寫入 CASHED_OUT + Ledger 入帳
        E-->>WS: bet:cashed_out (multX100, payoutMinor)
        WS-->>C: 即時更新餘額與玩家清單
    else 晚於爆點或已結算
        E-->>WS: error (ROUND_ALREADY_CRASHED / ALREADY_CASHED_OUT)
    end
```

### 3.2 雙向 Mock 出入金（策略 B：`payment-mock-service`）

```mermaid
sequenceDiagram
    participant U as User / Frontend
    participant B as bustabit-backend
    participant P as payment-mock-service (:8081)
    participant L as SQLite Ledger

    Note over U,P: 入金流程（Deposit）
    U->>B: POST /api/v1/wallet/deposits (amountMinor, faultOptions)
    B->>L: 建立 wallet_tx (DEPOSIT, PENDING)
    B->>P: pkg/mockpay CreateSession (Idempotency-Key)
    P-->>B: sessionId + checkoutUrl
    B-->>U: 回傳 checkoutUrl 與 txId
    U->>P: 於 /checkout/:sessionId 完成模擬付款（或一鍵 Simulate）
    P->>B: Webhook payment.succeeded (HMAC-SHA256 + Event-Id)
    B->>B: 驗章 + 檢查 webhook_events 冪等表
    B->>L: 原子更新 tx=SUCCEEDED + Ledger CREDIT
    B-->>U: WS 推送 wallet:balance_updated

    Note over U,P: 出金流程（Withdraw / Payout — M0.5 擴充）
    U->>B: POST /api/v1/wallet/withdrawals (amountMinor, faultOptions)
    B->>L: 原子凍結扣款 (DEBIT) + 建立 wallet_tx (WITHDRAW, PENDING)
    B->>P: pkg/mockpay CreatePayout (Idempotency-Key)
    P-->>B: payoutId (PENDING)
    alt 出金成功
        P->>B: Webhook payout.succeeded
        B->>L: 更新 tx=SUCCEEDED
    else 出金失敗（觸發故障注入或退匯）
        P->>B: Webhook payout.failed
        B->>L: 原子更新 tx=FAILED + 寫入 REFUND 補償入帳
    end
    B-->>U: WS 推送 wallet:balance_updated
```

---

## 4. 後端分層設計（Hexagonal Ports & Adapters）

MVP 階段雖然接 SQLite 與 In-Memory EventBus，但核心遊戲引擎僅依賴以下介面（已於 M0 建立 stub）：
- `internal/ledger.LedgerRepository` — 未來可替換為 PostgreSQL 雙式記帳實作。
- `internal/payment.PaymentProvider` — MVP 接 `MockPayServiceAdapter`（`pkg/mockpay`），未來替換為真實 PSP 或區塊鏈熱冷錢包。
- `internal/realtime.EventBus` — MVP 為單機 Channel/WS Hub，未來替換為 Redis Pub/Sub + Streams。
