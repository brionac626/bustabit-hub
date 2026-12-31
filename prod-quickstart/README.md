# Production 快速建置指引（`prod-quickstart`）

本目錄提供兩套可立即執行的容器編排方案：
1. **Demo 全棧一鍵啟動**（`docker-compose.demo.yml`）：`bustabit-frontend`（Nginx）+ `bustabit-backend`（Go `1.27.5` / SQLite WAL）+ `payment-mock-service`（雙向 Mock 金流微服務）。
2. **VPS 10 分鐘準生產啟動**（`docker-compose.prod.yml`）：`caddy`（自動 HTTPS + 安全標頭）+ `frontend` + `backend` + `postgres:16-alpine` + `redis:7-alpine` + `prometheus` + `grafana`。

> **狀態**：**M5 已完成**，所有編排檔、監控設定、上線前檢核腳本與 Seeding SOP 均已就緒並通過驗證。

---

## 交付檔案清單

| 檔案 | 用途 |
| :--- | :--- |
| [`demo/merchants.demo.yaml`](demo/merchants.demo.yaml) | 容器化 `payment-mock-service` 唯讀商戶設定（`bustabit` / `USD`） |
| [`docker-compose.demo.yml`](docker-compose.demo.yml) | 完整三服務 Demo 編排與健康檢查 |
| [`docker-compose.prod.yml`](docker-compose.prod.yml) | 準生產編排（Caddy + Frontend + Backend + PG16 + Redis7 + Prometheus + Grafana） |
| [`Caddyfile`](Caddyfile) | 自動 TLS、HSTS/CSP 安全標頭、阻斷外網 `/metrics`、`/ws` 與 `/api/*` 反向代理 |
| [`monitoring/prometheus.yml`](monitoring/prometheus.yml) | Prometheus 抓取 `bustabit-backend:8080/metrics` 設定 |
| [`monitoring/grafana/provisioning/datasources/prometheus.yml`](monitoring/grafana/provisioning/datasources/prometheus.yml) | Grafana 自動掛載 Prometheus 資料來源 |
| [`.env.prod.example`](.env.prod.example) | 準生產環境變數範本（含 `CHANGE_ME_*` 占位檢查） |
| [`scripts/prod-preflight.sh`](scripts/prod-preflight.sh) | 上線前靜態設定與線上 `/healthz` / `/readyz` / 雜湊鏈 / 零洩漏檢核腳本 |
| [`scripts/demo-smoke.sh`](scripts/demo-smoke.sh) | Demo 容器堆疊端到端冒煙測試（Nginx 代理、雙向出入金 Webhook、`/metrics`、WS 聊天） |
| [`SEEDING-EVENT-SOP.md`](SEEDING-EVENT-SOP.md) | 正式環境反向 `SHA-256` 雜湊鏈離線播種、承諾公開與輪替 SOP |

---

## A. 本地 Demo 容器一鍵啟動

預設會從 sibling 目錄 `../../payment-mock-service`、`../../bustabit-backend`、`../../bustabit-frontend` 建置映像；若 `payment-mock-service` 位於其他路徑，可透過環境變數覆寫（例如 `PAYMENT_MOCK_CONTEXT=/path/to/payment-mock-service`、`BACKEND_CONTEXT`、`FRONTEND_CONTEXT`）：

```bash
cd prod-quickstart

# 1. 建置並啟動三服務
docker compose -f docker-compose.demo.yml up -d --build

# 2. 執行端到端冒煙測試（健康檢查、/metrics、入金/出金 Webhook、Bots、零洩漏、WS 聊天）
./scripts/demo-smoke.sh

# 3. 開啟瀏覽器體驗（Nginx 統一入口）
# http://localhost:3000

# 4. 停止並清除暫存資料卷
docker compose -f docker-compose.demo.yml down -v
```

---

## B. VPS 10 分鐘準生產上線流程

1. 複製範本並填入正式網域、ACME 信箱與強隨機密碼／金鑰（**嚴禁提交 `.env.prod` 至 Git**）：
   ```bash
   cp .env.prod.example .env.prod
   ```
2. 執行靜態與 Compose 預檢（確認無 `CHANGE_ME` / `bustabit-demo-`、`PAYMENT_MODE=live`、`AUTO_SEED_CHAIN=false`、`BOTS_ENABLED=false`）：
   ```bash
   ./scripts/prod-preflight.sh .env.prod
   ```
3. 依 [`SEEDING-EVENT-SOP.md`](SEEDING-EVENT-SOP.md) 生成並匯入反向雜湊鏈至正式資料卷，公開承諾雜湊 `H_0`。
4. 啟動準生產堆疊：
   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
   ```
5. 執行線上健康、雜湊鏈餘量與零洩漏驗證：
   ```bash
   ./scripts/prod-preflight.sh --live-only --live-url "https://<your-domain>" --min-chain 1000
   ```
6. 監控面板預設僅綁定本機迴環介面，請透過 SSH 隧道安全存取：
   - Prometheus：`http://127.0.0.1:9090`
   - Grafana：`http://127.0.0.1:3001`

> ⚠️ **注意**：目前 `bustabit-backend` 仍預設使用 SQLite WAL 作為單節點儲存；`docker-compose.prod.yml` 中的 `DATABASE_URL` 與 `REDIS_URL` 已預留供正式版 Hexagonal Adapters（PostgreSQL 16 + Redis 7）無縫切換。

更多架構細節與遷移對照請參閱：
- [`../docs/04-architecture-prod.md`](../docs/04-architecture-prod.md)
- [`../docs/05-mvp-to-prod-guide.md`](../docs/05-mvp-to-prod-guide.md)
