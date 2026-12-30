# WebSocket 通訊協議規格（`/ws`）

## 1. 連線與驗證

- **端點**：`ws://<host>:8080/ws?token=<accessToken>`
- **允許匿名觀戰**：未帶 `token` 時以唯讀觀戰者連線（可接收 `round:*`、`bet:*` 公開動態與 `chat:message`，送出下注/跳車/發言將回傳 `UNAUTHORIZED`）。
- **訊息格式**：統一 UTF-8 JSON envelope：

```json
{
  "type": "event.name",
  "reqId": "optional-client-correlation-id",
  "ts": 1798630000000,
  "data": {}
}
```

> **時間基準**：所有時間戳皆為 Server UTC Unix milliseconds。前端需先透過 `clock:ping` / `clock:pong` 估算 `clockOffsetMs = serverNowMs - (t0 + t1) / 2`（取近 7 次 RTT 最小之樣本或中位數抗抖動）。

---

## 2. 零洩漏規範（強制）

在 `state` 為 `WAITING` 或 `RUNNING` 時，下列欄位**嚴禁**出現於任何 `S→C` 訊息：
- `gameHash`
- `crashPointX100`
- `crashTimeMs`

只有轉入 `CRASHED` 時，`round:crashed` 才可揭露當局 `gameHash` 與 `crashPointX100`。

---

## 3. Client → Server 事件（C→S）

| `type` | 需要 Auth | `data` Payload | 說明 |
| :--- | :---: | :--- | :--- |
| `clock:ping` | 否 | `{ "clientSentMs": 1798630000123 }` | NTP 風格時鐘校準請求 |
| `bet:place` | 是 | `{ "roundId": 1024, "amountMinor": 1000, "autoCashoutX100": 250, "queueIfRunning": true }` | 下注（`autoCashoutX100` 可選，若填則須 `>= 101`） |
| `bet:cancel` | 是 | `{ "roundId": 1024 }` | 僅限 `WAITING` 或已預約之 `QUEUED` 注單 |
| `bet:cashout` | 是 | `{ "roundId": 1024 }` | 手動跳車（**不接受**前端傳入倍率或時間戳） |
| `chat:send` | 是 | `{ "body": "nice 10x!" }` | 傳送聊天訊息（上限 240 字元，Token Bucket 限流） |

---

## 4. Server → Client 事件（S→C）

### 4.1 連線同步與快照

#### `clock:pong`
```json
{
  "type": "clock:pong",
  "reqId": "c1",
  "ts": 1798630000140,
  "data": {
    "clientSentMs": 1798630000123,
    "serverNowMs": 1798630000140
  }
}
```

#### `round:snapshot`（連線成功與斷線重連立即推送）
```json
{
  "type": "round:snapshot",
  "ts": 1798630000500,
  "data": {
    "serverNowMs": 1798630000500,
    "onlineCount": 14,
    "round": {
      "roundId": 1024,
      "state": "RUNNING",
      "bettingEndsAtMs": 1798629998000,
      "startedAtMs": 1798629998000,
      "previousGameHash": "8f12...abcd",
      "terminatingHash": "12ab...9901"
    },
    "activeBets": [
      {
        "betId": "bet_01...",
        "userId": "usr_bot_01",
        "username": "NovaBot",
        "isBot": true,
        "amountMinor": 500,
        "status": "ACTIVE"
      }
    ],
    "myBet": {
      "betId": "bet_02...",
      "roundId": 1024,
      "amountMinor": 1000,
      "autoCashoutX100": 250,
      "status": "ACTIVE"
    },
    "myBalanceMinor": 25000,
    "recentHistory": [
      { "roundId": 1023, "crashPointX100": 280, "gameHash": "7a31...ef02" }
    ]
  }
}
```

### 4.2 回合生命週期

| `type` | `data` 關鍵欄位 | 說明 |
| :--- | :--- | :--- |
| `round:waiting` | `roundId`, `bettingStartsAtMs`, `bettingEndsAtMs`, `previousGameHash` | 進入下注倒數（預設 5 秒） |
| `round:started` | `roundId`, `startedAtMs`, `betCount`, `totalWageredMinor` | 開始攀升（不含爆點） |
| `round:heartbeat` | `roundId`, `serverNowMs`, `elapsedMs` | 每 300ms 低頻校偏，防止前端漂移 |
| `round:crashed` | `roundId`, `crashPointX100`, `gameHash`, `crashedAtMs` | 爆破並**揭露** `gameHash` 與爆點 |

### 4.3 注單與錢包事件

| `type` | `data` 關鍵欄位 | 說明 |
| :--- | :--- | :--- |
| `bet:placed` | `betId`, `roundId`, `userId`, `username`, `isBot`, `amountMinor`, `status` | 玩家下注或排入 `QUEUED` |
| `bet:cancelled` | `betId`, `roundId`, `userId`, `refundedMinor` | 注單取消成功 |
| `bet:cashed_out` | `betId`, `roundId`, `userId`, `username`, `isBot`, `cashoutX100`, `payoutMinor`, `profitMinor`, `auto` | 手動或自動跳車成功 |
| `wallet:balance_updated` | `balanceMinor`, `currency`, `reason`, `txId` | 單播給該用戶（入金/出金/退款/結算） |

### 4.4 聊天室與錯誤事件

| `type` | `data` 關鍵欄位 | 說明 |
| :--- | :--- | :--- |
| `chat:message` | `id`, `kind` (`user` / `system`), `userId`, `username`, `body`, `createdAtMs`, `meta` | 聊天訊息與 `>= 10.00x` 大獎賀喜播報 |
| `presence:count` | `onlineCount` | 線上連線人數異動 |
| `error` | `code`, `message`, `reqId` | 業務拒絕或格式錯誤 |

---

## 5. 標準錯誤代碼（`error.code`）

| Code | 說明 |
| :--- | :--- |
| `UNAUTHORIZED` | 未登入或 token 無效 |
| `VALIDATION_ERROR` | 金額、倍率或訊息格式不合法 |
| `INSUFFICIENT_BALANCE` | 可用餘額不足 |
| `BETTING_CLOSED` | 非 `WAITING` 階段且未勾選 `queueIfRunning` |
| `BET_ALREADY_EXISTS` | 當局已有進行中注單 |
| `ROUND_ALREADY_CRASHED` | 跳車請求抵達時單調時鐘已達/超過 `t_crash` |
| `ALREADY_CASHED_OUT` | 冪等拒絕重複跳車 |
| `RATE_LIMITED` | 聊天室或請求超過頻率限制 |
