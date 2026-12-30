# 04 — Production 正式上線架構藍圖

本文件描述將 Bustabit Demo 升級至**可承受真實高併發、真實金流與外部稽核**的目標上線架構。實際可於單機 / VPS 10 分鐘拉起的簡化版編排檔將於 **M5** 交付於 [`../prod-quickstart/`](../prod-quickstart/README.md)；下方同時涵蓋**多節點雲端水平擴展架構**（K8s / Cloud Run + Managed DB）。

---

## 1. 多節點目標架構圖

```mermaid
flowchart TB
    Users["Players / Browsers / Mobile"]
    Edge["Edge / CDN / WAF / DDoS Protection"]
    Caddy["Ingress / Caddy / Cloud LB\n(Auto TLS, Rate Limit)"]

    subgraph Compute["Stateless Tier (Auto-Scaling)"]
        GW1["WS Gateway #1"]
        GW2["WS Gateway #2"]
        API["REST API Fleet\n(Auth, Wallet, History, Webhooks)"]
    end

    subgraph Core["Stateful Authoritative Tier"]
        EngineA["Game Engine (Active)\nSingle-Writer + Lease Lock"]
        EngineS["Game Engine (Standby)\nFailover Recovery"]
    end

    subgraph Data["Data & Messaging Tier"]
        Redis[("Redis Cluster / Sentinel\nPub/Sub + Streams + Rate Limit")]
        PG[("PostgreSQL 16 (Primary + Replica)\nACID Double-Entry Ledger")]
    end

    subgraph External["External & Security"]
        PSP["Payment Provider / Crypto Wallet\n(Hot/Cold Separation + Webhook Sig)"]
        KMS["Offline HSM / KMS\n(Hash Chain Generation & Seeding)"]
    end

    subgraph Obs["Observability"]
        Prom["Prometheus + Alertmanager"]
        Graf["Grafana Dashboards"]
        Logs["Structured Logs (Loki / Cloud Logging)"]
    end

    Users --> Edge --> Caddy
    Caddy --> GW1 & GW2 & API
    GW1 & GW2 <--> Redis
    API <--> Redis
    EngineA <--> Redis
    EngineA --> PG
    EngineS -.->|"Lease Takeover"| Redis
    API --> PG
    API <--> PSP
    KMS -.->|"Sealed Seed Import"| EngineA
    Compute & Core --> Prom --> Graf
    Compute & Core --> Logs
```

---

## 2. 四大核心升級設計

### 2.1 計算層拆分（Engine 與 WS Gateway 解耦）
- **單寫者權威維持不變**：Crash 回合狀態機本質為單寫者（Single-Writer），不應讓多台伺服器同時推進同一回合。
- **水平擴展方式**：
  - 拆離無狀態 **WS Gateway**（每台撐 20k–50k 連線，支援自動擴縮容）。
  - **Game Engine** 透過 Redis Distributed Lease（如 Redlock 或 DB Advisory Lock）保持單一 Active 實例；Standby 實例即時消費 checkpoint，異常時可安全接手或強制觸發當局保護性退款（Safe Void）。
  - 透過 **Redis Pub/Sub** 廣播即時事件（`round:*`、`bet:*`、`chat:*`），透過 **Redis Streams** 傳遞可靠下注／跳車命令。

### 2.2 金融帳本升級（Double-Entry Ledger）
- 由 SQLite 單檔升級為 **PostgreSQL 16 Primary + Synchronous/Streaming Replica**。
- 導入標準**雙式記帳（Double-Entry Accounting）**：
  - 每個帳戶與系統資金池（`user_available`、`user_locked`、`house_bankroll`、`payment_clearing`、`fee_revenue`）皆透過不可變的 `journal_transactions` + `ledger_entries` 記錄，保證每筆交易借貸平衡 $\sum \text{Debit} = \sum \text{Credit}$。
- **對帳任務（Reconciliation Cron）**：每分鐘自動驗證 `accounts.balance_minor == SUM(ledger_entries.delta)`；若出現任何 1 分錢差異立即觸發 PagerDuty / Slack 高危告警並熔斷出金。

### 2.3 安全、合規與風控
- **雜湊鏈與公開 Seeding Event**：
  - 生產環境建議生成 **10,000,000 局** 反向 SHA-256 鏈，於離線空氣隔離環境（或 KMS/HSM）生成，僅加密匯入 Engine。
  - 綁定未來尚未開採的公開隨機源（如比特幣未來某區塊高度 Hash）作為 `saltHex`，事前於公開論壇／頁面公告末端雜湊 `H0`。
- **資金池曝險風控（Max Profit / Bankroll Exposure Cap）**：
  - 單局玩家總淨利上限（例如 Bankroll 的 `1%`），當目前仍在場的總潛在賠付達上限時自動觸發強制保護性跳車（Max Win Auto-Cashout）。
- **金流隔離**：
  - 入金與出金經由 Webhook HMAC 驗簽 + 時間窗重放保護（`±5 min`）+ `eventId` 唯一約束。
  - 真實加密貨幣或法幣環境實施熱/溫/冷錢包分層與大額人工多簽審核閾值。
- **抗濫用與防護**：
  - Edge WAF + DDoS 防護、WS 連線數/頻率限制、聊天室敏感詞與跨帳號洗版檢測、嚴格 CORS / CSP / HSTS。

### 2.4 可觀測性與 SLO 指標
| 指標名稱 | 型態 | 告警閾值建議 |
| :--- | :--- | :--- |
| `bustabit_ws_connected_clients` | Gauge | 突降 > 40% / min（疑似網路異常） |
| `bustabit_engine_tick_drift_ms` | Histogram | P99 > 25ms |
| `bustabit_cashout_latency_ms` | Histogram | P99 > 50ms |
| `bustabit_ledger_reconcile_diff_minor` | Gauge | **!= 0（P0 立即告警）** |
| `bustabit_webhook_verify_failures_total` | Counter | 持續增長（疑似簽章錯配或攻擊） |
| `bustabit_payment_pending_stale_total` | Gauge | > 5 筆逾期未結 |

---

## 3. 兩階段落地策略

1. **單機 / VPS 快速上線（`prod-quickstart/docker-compose.prod.yml`，M5 交付）**：
   - Caddy（自動 HTTPS）+ Frontend（Nginx）+ Go Server（整合 API/Engine/WS）+ PostgreSQL 16 + Redis 7 + Prometheus/Grafana。
   - 單台 4 vCPU / 8 GB RAM VPS 即可穩定承載數千人同時在線與即時對戰。
2. **雲端多節點水平擴展（萬人以上併發）**：
   - 將 Go Server 以啟動模式參數拆分為 `--role=engine`、`--role=gateway`、`--role=api`，部署於 Kubernetes / Managed Container 服務，資料庫切換為託管 RDS PostgreSQL / Cloud SQL 與 ElastiCache / Memorystore Redis。
