# 01 — 產品功能規格（MVP Product Spec）

## 1. 產品定位與目標

本專案為 **Bustabit（Crash 類型即時多人遊戲）技術展示 Demo**，採用**方案 B（輕量全端即時架構，Server Authoritative）**，完整呈現此類遊戲的五大工程核心：
1. 毫秒級權威回合狀態機與時間函數同步（無逐幀廣播卡頓）。
2. 密碼學 **Provably Fair**（反向 SHA-256 雜湊鏈 + 公開鹽值 + 瀏覽器獨立 Web Crypto 驗證）。
3. 整數化帳本與雙向金流狀態機（透過既有 `payment-mock-service` 進行入金與出金）。
4. 即時多人互動體驗（虛擬玩家 Bots + 即時聊天室）。
5. 預留未來升級 Production 之 Hexagonal Ports & Adapters 架構。

---

## 2. 貨幣與數值單位規格

| 項目 | 規格 | 說明 |
| :--- | :--- | :--- |
| 幣別代碼 | `USD` | 3 碼大寫 ISO-4217，與 `payment-mock-service` 驗證規則對齊 |
| 金額儲存單位 | `int64` minor units（美分 cents） | `100` = `$1.00`；核心計算禁止使用浮點數 |
| 倍率儲存單位 | `int64` basis-100（`MultiplierX100`） | `100` = `1.00x`，`250` = `2.50x`，上限 `10000000`（`100,000.00x`） |
| 莊家優勢（House Edge） | `1%`（RTP `99%`） | 約 `1%` 機率發生 `1.00x` Instant Bust |
| 成長係數 `k` | `0.00006` / ms | `M(t) = e^(0.00006 * t)`，約 `11.553s` 達到 `2.00x` |
| 賠付捨去規則 | 向下取整（Integer Floor） | `payoutMinor = (betMinor * cashoutX100) / 100` |

---

## 3. 核心功能範圍

### 3.1 回合循環與下注／跳車
- **回合階段**：
  - `WAITING`（預設 5 秒倒數）：開放下注與取消下注。
  - `RUNNING`：指數曲線攀升；玩家可隨時手動跳車（Cashout），Server 依單調時鐘原子裁決。
  - `CRASHED`（預設 3 秒結算展示）：揭露當局 `gameHash` 與 `crashPointX100`，更新歷史膠囊列。
- **預約下一局（Queue Bet）**：若在 `RUNNING` 或倒數臨界瞬間送出下注，可預約排入下一局 `WAITING` 自動進場。
- **Auto Cashout（自動跳車）**：玩家可指定目標倍率（`>= 1.01x`），由 Server 於 `RUNNING` 期間於精確時刻自動結算，不受前端延遲或斷線影響。
- **斷線重連**：前端重新連線或重整（F5）後，由 Server 推送完整快照 `round:snapshot`，恢復目前階段、個人有效注單與即時玩家列表。

### 3.2 Auto-Bet 自動下注策略（前端驅動策略機）
- 設定欄位：基礎下注金額（Base Bet）、目標自動跳車倍率（Auto Cashout）。
- 連贏調整（On Win）：重設為基礎金額，或按百分比增加（例如 `+0%` / `+50%`）。
- 連輸調整（On Loss）：重設為基礎金額，或按百分比增加（例如 Martingale `+100%`）。
- 安全護欄：最大連注局數、止盈門檻（Stop Profit）、止損門檻（Stop Loss）、單局最大下注上限。
- 觸發任一停止條件或餘額不足時立即自動停止並顯示明確提示。

### 3.3 Provably Fair 可驗證公平
- 系統預先生成長度 `10,000` 局的反向 SHA-256 雜湊鏈（`H[i-1] = SHA256(H[i])`）。
- 開局前公開末端雜湊 `terminatingHash` 與 `saltHex`。
- **零洩漏原則**：`RUNNING` 狀態期間，任何 API 或 WebSocket 封包嚴禁攜帶當局 `gameHash`、`crashPointX100` 或 `crashTimeMs`。
- 局後揭露 `gameHash`，前端提供獨立驗證弹窗（**Web Crypto API**），支援：
  - 單局重算 `crashPointX100`（與後端零誤差）。
  - 連續往回驗證 `N` 局雜湊鏈連結完整性。

### 3.4 即時聊天室（Real-time Chat）
- 支援進入／重連載入最近 **50 則** 歷史訊息（SQLite 持久化）。
- 單一用戶發話頻率限制（Token Bucket：預設 1 則 / 2 秒，突發上限 3 則）。
- 訊息長度上限（240 字元）與純文字 XSS 淨化（前端禁止 `dangerouslySetInnerHTML`，後端去除控制字元）。
- 系統自動播報：當玩家或 Bot 於高倍率（預設 `>= 10.00x`）成功跳車時，發布系統賀喜訊息。

### 3.5 虛擬玩家模擬器（Bots）
- 可透過後端 API／環境設定動態開關與調整數量（預設 0–20 名，建議 Demo 預設 12 名）。
- Bot 下注金額與目標跳車倍率採符合常態體感的重尾分布，不寫入真實金流外部服務，但與真人玩家共用同一套即時列表與跳車廣播。
- UI 清楚標記 Bot 身分徽章，方便 Demo 展示區分。

### 3.6 雙向 Mock 出入金（策略 B：`payment-mock-service`）
- **入金（Deposit）**：建立 `payment-mock-service` 收款 Session，支援兩種操作路徑：
  - 開啟 Mock 品牌結帳模擬頁 `/checkout/:sessionId`（體驗信用卡 / 3DS / ATM 模擬流程）。
  - 在遊戲錢包面板直接呼叫後端轉送一鍵模擬（支援即時成功、延遲 3 秒、失敗情境）。
  - 皆透過 HMAC-SHA256 驗章 Webhook（`/api/v1/webhooks/payment`）+ `eventId` 冪等去重後原子入帳。
- **出金（Withdraw / Payout）**：依賴 **M0.5** 擴充之 `POST /api/v1/payouts`：
  - 申請當下立即凍結（扣除可用）餘額並建立 `PENDING` 交易單。
  - 若 `payment-mock-service` 回呼 `payout.succeeded`，標記交易完成。
  - 若回呼 `payout.failed`，後端自動執行**補償退款（Refund）**回滾餘額並留下完整帳本流水。
- **測試故障開關**：前端錢包面板提供模擬選項（延遲 Webhook、重複派送 `duplicateDeliveryCount`、假簽章 `corruptSignature`），用以現場演示系統冪等性與安全攔截能力。

---

## 4. 非功能需求（MVP 驗收目標）

- 曲線渲染：開啟 20 名 Bots 且聊天室活躍時，Canvas 穩定維持 60fps（高頻值隔離在 mutable ref，不每幀觸發 React 全頁重繪）。
- 同步誤差：多瀏覽器分頁同時連線時，倍率顯示時間差 `< 50ms`。
- 背景分頁容錯：切換瀏覽器分頁再切回，依 `now + clockOffset - roundStartTime` 重算曲線，不得脫節。
- 併發正確性：`go test -race ./...` 通過，連點跳車、手動撞自動、爆點臨界競爭均不得產生雙重賠付。
