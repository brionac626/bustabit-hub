# Production 快速建置指引（`prod-quickstart`）

本目錄用於放置可在 **10 分鐘內** 於單機或 VPS 上拉起完整環境的部署範本（**Docker Compose + Caddy 自動 HTTPS + PostgreSQL + Redis**）。

> **狀態**：目前為 **M0** 階段，已完成目錄規劃與規格定案；完整可執行檔案將於 **M5（Prod 藍圖、快速上線指引與總驗收）** 產出並完成端到端冒煙驗證。

## M5 預計交付檔案清單

| 檔案 | 用途 |
| :--- | :--- |
| `docker-compose.demo.yml` | 完整 Demo 編排：`bustabit-frontend` + `bustabit-backend`（SQLite WAL）+ `payment-mock-service`（`bustabit` 商戶） |
| `docker-compose.prod.yml` | 準生產編排：`caddy`（自動 TLS）+ `frontend` + `api/engine` + `postgres:16-alpine` + `redis:7-alpine` + `prometheus` + `grafana` |
| `Caddyfile` | 自動 HTTPS 憑證、WebSocket 反向代理、安全標頭（HSTS / CSP）與基礎限流 |
| `.env.prod.example` | 環境變數範本（資料庫連線、Redis、JWT/Session 金鑰、Webhook HMAC Secret、最大賠付上限） |
| `scripts/prod-preflight.sh` | 上線前自動檢核腳本（檢查必填變數、DB/Redis 連通、雜湊鏈長度與 `/readyz`） |
| `SEEDING-EVENT-SOP.md` | 正式環境反向雜湊鏈離線生成、承諾雜湊公開與未來區塊雜湊綁定流程 |

## 目標啟動流程（M5 完成後適用）

1. 複製 `.env.prod.example` 為 `.env.prod` 並填入網域、資料庫密碼與金鑰。
2. 執行離線 `seedgen` 產生反向雜湊鏈並公告末端雜湊 `H0`。
3. 執行 `./scripts/prod-preflight.sh .env.prod` 通過檢核。
4. 執行 `docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build`。
5. 驗證 `https://<domain>/healthz`、`https://<domain>/readyz` 與 WebSocket 連線。

更多架構細節與水平擴展方式，請參閱：
- [`../docs/04-architecture-prod.md`](../docs/04-architecture-prod.md)
- [`../docs/05-mvp-to-prod-guide.md`](../docs/05-mvp-to-prod-guide.md)
