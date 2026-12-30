# Mock 金流服務整合與 M0.5 Payout 擴充規格（策略 B）

本規格定義 `bustabit-backend` 如何透過策略 B 複用既有倉庫 [`brionac626/payment-mock-service`](https://github.com/brionac626/payment-mock-service)（**Go `1.27.5`** + Echo v4），並規範將於 **M0.5** 實作的 **Payout（出金）模組** 契約，確保 `commerce-backend` v1 維持 100% 向後相容。

---

## 1. 商戶設定範例（`bustabit` tenant）

新增至 `payment-mock-service/configs/merchants.example.yaml`：

```yaml
  - id: bustabit
    displayName: "Bustabit Demo Casino"
    apiKey: "bustabit-demo-api-key"
    webhookSecret: "bustabit-demo-webhook-secret"
    defaultWebhookUrl: "http://localhost:8080/api/v1/webhooks/payment"
    defaultReturnUrl: "http://localhost:5173/?wallet=return"
    defaultCurrency: "USD"
    providerProfile: "standard"
    isActive: true
    branding:
      displayName: "Bustabit Demo"
      accentColor: "#10b981"
      logoUrl: ""
      footerNote: "虛擬代幣模擬環境，僅供技術展示使用"
    faultConfig:
      webhookDelayMs: 0
      corruptSignature: false
      duplicateDeliveryCount: 1
```

---

## 2. 入金整合（沿用既有 Pay-in v1 API）

無須修改既有收款 API，直接使用 `pkg/mockpay`：
- 建立入金單：`client.CreateSession(ctx, mockpay.CreateSessionRequest{...}, mockpay.WithIdempotencyKey(txID))`
  - `Amount`: `Money{AmountMinor: <cents>, Currency: "USD"}`
  - `Metadata`: `{ "userId": "...", "txId": "...", "direction": "deposit" }`
- 模擬完成：玩家開啟 `CheckoutURL`（`/checkout/:sessionId`）或呼叫 `client.Simulate(...)`
- 接收 Webhook：`POST /api/v1/webhooks/payment`
  - 必驗 Headers：`X-Payment-Event-Id`、`X-Payment-Signature`（`t=<unix>,v1=<hex>`）
  - 處理事件：`payment.succeeded`（原子入帳）、`payment.failed` / `payment.expired`（標記失敗，不入帳）

---

## 3. M0.5 新增：Payout（出金）模組規格

### 3.1 狀態機（State Machine）

```mermaid
stateDiagram-v2
    [*] --> PENDING: POST /api/v1/payouts
    PENDING --> PROCESSING: simulate(action=process) 或 autoOutcome=processing
    PENDING --> SUCCEEDED: simulate(action=succeed) 或 autoOutcome=succeeded
    PENDING --> FAILED: simulate(action=fail) 或 autoOutcome=failed
    PROCESSING --> SUCCEEDED: simulate(action=succeed)
    PROCESSING --> FAILED: simulate(action=fail)
```

- 終態：`SUCCEEDED`、`FAILED`（不可逆）。
- 不得複用 `POST /api/v1/refunds`：出金不綁定既有入金 `sessionId`，可大於單筆入金金額。

### 3.2 新增 REST 端點

| Method | Path | Auth | 說明 |
| :--- | :--- | :---: | :--- |
| `POST` | `/api/v1/payouts` | `X-Merchant-Api-Key` | 建立出金單（支援 `Idempotency-Key`），回傳 `201 Created` |
| `GET` | `/api/v1/payouts` | `X-Merchant-Api-Key` | 分頁查詢商戶出金單（支援 `status`, `referenceQuery`, `page`, `pageSize`） |
| `GET` | `/api/v1/payouts/:payoutId` | `X-Merchant-Api-Key` | 查詢單筆出金單與 `webhookAttempts` |
| `POST` | `/api/v1/payouts/:payoutId/simulate` | 無（模擬端點，與 session simulate 一致） | 觸發 `process` / `succeed` / `fail` 與故障注入 |
| `GET` | `/api/v1/console/payouts` | `X-Console-Admin-Key` | 開發者控制台列出出金單 |

### 3.3 Request / Response Schema（核心欄位）

#### `POST /api/v1/payouts`
```json
{
  "referenceId": "wd_01J...",
  "orderNumber": "WD-20261230-0001",
  "amount": { "amountMinor": 5000, "currency": "USD" },
  "destination": { "type": "bank_account", "label": "Demo Bank ****1234" },
  "webhookUrl": "http://localhost:8080/api/v1/webhooks/payment",
  "metadata": { "userId": "usr_123", "txId": "tx_456", "direction": "withdraw" },
  "faultConfig": {
    "webhookDelayMs": 0,
    "corruptSignature": false,
    "duplicateDeliveryCount": 1,
    "autoOutcome": "succeeded",
    "autoOutcomeDelayMs": 1500
  }
}
```

#### `Payout` Response
```json
{
  "payoutId": "po_01J...",
  "merchantId": "bustabit",
  "referenceId": "wd_01J...",
  "orderNumber": "WD-20261230-0001",
  "status": "PENDING",
  "amount": { "amountMinor": 5000, "currency": "USD" },
  "destination": { "type": "bank_account", "label": "Demo Bank ****1234" },
  "failureCode": null,
  "failureReason": null,
  "metadata": { "userId": "usr_123", "txId": "tx_456", "direction": "withdraw" },
  "webhookAttempts": [],
  "createdAt": "2026-12-30T11:30:00Z",
  "updatedAt": "2026-12-30T11:30:00Z"
}
```

#### Payout Webhook Events（沿用既有 Outbox 與重簽機制）
- Headers：`X-Payment-Event-Id`、`X-Payment-Signature: t=<unix>,v1=<hex>`
- Event Types：
  - `payout.processing`
  - `payout.succeeded`
  - `payout.failed`（含 `failureCode`, `failureReason`）
- Payload 與既有 `WebhookEvent` 共享 HMAC 驗章規則，新增 `payoutId`、`referenceId`、`destination` 欄位；同時 `bustabit-backend` 的 webhook handler 需對 `eventId` 做嚴格冪等去重。

### 3.4 `pkg/mockpay` 零依賴 SDK 擴充清單
保持僅依賴 Go 標準庫，於 `pkg/mockpay` 新增：
- 型別：`PayoutDestination`、`CreatePayoutRequest`、`Payout`、`ListPayoutsResponse`、`SimulatePayoutRequest`、`SimulatePayoutResponse`、`PayoutWebhookEvent`
- Client 方法：
  - `CreatePayout(ctx, req, opts...) (Payout, error)`
  - `GetPayout(ctx, payoutID) (Payout, error)`
  - `ListPayouts(ctx, status, referenceQuery, page, pageSize) (ListPayoutsResponse, error)`
  - `SimulatePayout(ctx, payoutID, req) (SimulatePayoutResponse, error)`
  - `VerifyAndParsePayoutWebhook(rawBody, headers) (PayoutWebhookEvent, error)`

### 3.5 `00002_payouts.sql` 資料表規劃（SQLite & PostgreSQL）

```sql
CREATE TABLE IF NOT EXISTS payouts (
    payout_id TEXT PRIMARY KEY,
    merchant_id TEXT NOT NULL,
    idempotency_key TEXT,
    reference_id TEXT NOT NULL,
    order_number TEXT NOT NULL,
    status TEXT NOT NULL,
    amount_minor BIGINT NOT NULL,
    currency TEXT NOT NULL,
    destination_json TEXT NOT NULL,
    webhook_url TEXT NOT NULL,
    metadata_json TEXT NOT NULL,
    fault_config_json TEXT NOT NULL,
    failure_code TEXT,
    failure_reason TEXT,
    created_at TEXT NOT NULL, -- Postgres 使用 TIMESTAMPTZ
    updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_payouts_merchant_idem
    ON payouts (merchant_id, idempotency_key)
    WHERE idempotency_key IS NOT NULL AND idempotency_key <> '';
CREATE INDEX IF NOT EXISTS idx_payouts_merchant_status
    ON payouts (merchant_id, status, created_at);
```
> 註：Outbox `webhook_deliveries` 表同步以可選 `payout_id`（或共用 `resource_type`/`resource_id`）關聯出金事件，保留原有 `session_id` 欄位確保既有查詢 100% 相容。
