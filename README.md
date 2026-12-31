# Bustabit Demo — 專案總覽與架構儀表板 (`bustabit-hub`)

本倉庫是 **Bustabit（Crash 類型即時多人遊戲）Demo** 的中樞倉庫（Single Source of Truth），統一管理產品規格、技術選型決策（ADR）、跨倉 API / WebSocket 契約、黃金數學測試向量、MVP 與 Production 雙架構藍圖、進度儀表板與快速上線指引。

> **當前進度**：**全里程碑（M0、M0.5、M1–M5）已完成並全數推送至 GitHub `main`**（進度 **100%，7/7**；四倉庫 GitHub Actions 皆已升級至原生 Node 24 的 **`v7`** 且 CI 全綠零警告）

---

## 四倉庫協作拓撲

| 倉庫名稱 | 性質 | 核心技術棧 / 版本 | 職責 |
| :--- | :--- | :--- | :--- |
| **[`bustabit-hub`](https://github.com/brionac626/bustabit-hub)**（本倉） | Public（GitHub Pages 已整合） | Astro 7, Starlight, Mermaid, OpenAPI 3.1, Compose | 專案儀表板、完整文件站、規格契約、數學向量、`prod-quickstart/` |
| **[`payment-mock-service`](https://github.com/brionac626/payment-mock-service)** | Public（策略 B，已推送 `bc4ee01`） | **Go `1.27.5`**, Echo v4, SQLite/Postgres/Memory | 獨立雙向 Mock 金流微服務（既有 Pay-in + M0.5 Payouts 出金，Actions `v7` CI 綠） |
| **[`bustabit-backend`](https://github.com/brionac626/bustabit-backend)** | Public（已推送 `ef8b30d`） | **Go `1.27.5`**, 純 Go SQLite WAL, WebSocket, Docker | 權威遊戲引擎、反向雜湊鏈、整數帳本、聊天、Bots、`/metrics`（Actions `v7` CI 綠） |
| **[`bustabit-frontend`](https://github.com/brionac626/bustabit-frontend)** | Public（已推送 `1bdcf11`） | Node 22, React, Vite, TS, Canvas, Web Crypto, Nginx | 60fps 動態曲線、Auto-Bet、聊天室、錢包介面、獨立驗證器（Actions `v7` CI 綠） |

---

## Milestones 進度總表

| Milestone | 狀態 | 名稱與目標 | 推送節點 | 涵蓋倉庫 |
| :--- | :---: | :--- | :---: | :--- |
| **M0** | ✅ 已完成 | 初始化、契約定案與儀表板骨架 | ✅ 已推送 (Public) | `hub`, `backend`, `frontend` |
| **M0.5** | ✅ 已完成 | `payment-mock-service` 擴充 Payout 出金模組（策略 B） | ✅ [PR #1](https://github.com/brionac626/payment-mock-service/pull/1) 已合併 (`bfc69e2`) | `payment-mock-service` |
| **M1** | ✅ 已完成 | 後端核心引擎、整數帳本與 Provably Fair | ✅ 已隨節點 2 推送 (`3084b78`) | `backend` |
| **M2** | ✅ 已完成 | 即時同步與核心可玩循環（Playable Core） | ✅ 推送節點 2 (`59498a4` / `17160f6`) | `backend`, `frontend` |
| **M3** | ✅ 已完成 | 雙向出入金整合與帳務閉環 | ✅ 已推送且 CI 全綠 (`ba2ad55` / `ce1b44c`) | `backend`, `frontend` |
| **M4** | ✅ 已完成 | 亮點功能全量整合（聊天室、Bots、Auto-Bet、驗證器） | ✅ 已推送且 CI 全綠 (`5f69605` / `3b879cd`) | `backend`, `frontend` |
| **M5** | ✅ 已完成 | Prod 藍圖、快速上線指引與總驗收（含 Actions `v7` 升級） | ✅ 已推送且 CI 全綠 (`ef8b30d` / `1bdcf11` / `bc4ee01`) | `hub`, `backend`, `frontend`, `payment-mock-service` |

---

## 互動式進度儀表板與文件站（Astro 7 + Starlight）

儀表板已升級為 **Astro 7 + Starlight + `astro-mermaid`** 靜態網站（位於 [`site/`](site/)），以 [`dashboard/progress.json`](dashboard/progress.json) 與既有 `docs/`、`specs/`、`prod-quickstart/` Markdown 為單一資料來源，內建 **Mermaid 圖表渲染**、**深淺色主題** 與 **Pagefind 全文搜尋**，並於每次建置自動改寫與稽核全部站內／站外連結：

- **線上查看（GitHub Pages）**：[https://brionac626.github.io/bustabit-hub/](https://brionac626.github.io/bustabit-hub/)（推送至 `main` 自動驗證、建置並部署）
- **本地查看（Astro 開發／預覽伺服器）**：
  ```bash
  npm --prefix site ci
  make serve-dashboard
  # 開啟 http://localhost:4173/bustabit-hub/
  ```
- **自動化依賴更新**：四個專案倉庫皆已配置 `.github/dependabot.yml`，每週一 `09:00`（`Asia/Taipei`）自動檢查 **`github-actions`** 版本更新（合併為單一 PR）。

---

## 文件導覽

### 產品與架構文件（`docs/`）
- [`docs/01-product-spec.md`](docs/01-product-spec.md) — 產品功能規格（核心玩法、Auto-Bet、即時聊天、Bots、雙向出入金）
- [`docs/02-tech-stack-adr.md`](docs/02-tech-stack-adr.md) — 技術選型矩陣（Go `1.27.5` 統一版本）與 ADR 決策記錄
- [`docs/03-architecture-mvp.md`](docs/03-architecture-mvp.md) — 目前 MVP 架構、狀態機與關鍵序列圖
- [`docs/04-architecture-prod.md`](docs/04-architecture-prod.md) — 未來 Production 正式上線架構藍圖
- [`docs/05-mvp-to-prod-guide.md`](docs/05-mvp-to-prod-guide.md) — MVP → Prod 元件替換與遷移指引
- [`docs/06-milestones.md`](docs/06-milestones.md) — 完整 Milestones、驗收標準（DoD）與風險追蹤表

### 跨倉共享契約（`specs/`）
- [`specs/game-math-and-vectors.json`](specs/game-math-and-vectors.json) — 成長公式、Provably Fair 公式與跨語言黃金測試向量
- [`specs/api-openapi.yaml`](specs/api-openapi.yaml) — `bustabit-backend` REST OpenAPI 3.1.0 規格
- [`specs/ws-protocol.md`](specs/ws-protocol.md) — WebSocket `/ws` 即時通訊協議與零洩漏規範
- [`specs/mock-payment-spec.md`](specs/mock-payment-spec.md) — `payment-mock-service` 整合與 M0.5 Payout API 擴充契約

### 上線快速建置指引（`prod-quickstart/`）
- [`prod-quickstart/README.md`](prod-quickstart/README.md) — VPS Docker Compose + Caddy + PostgreSQL + Redis 快速建置指引（M5 補齊完整可執行編排檔與檢核腳本）

---

## 契約驗證

```bash
make validate
```

驗證內容包含：`game-math-and-vectors.json` 與 `progress.json` 格式檢查、`dashboard/app.js` 語法檢查、`api-openapi.yaml` OpenAPI 3.1 驗證，以及跨三倉（`hub` / `backend` / `frontend`）測試向量 SHA-256 一致性比對。
