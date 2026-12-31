(() => {
  "use strict";

  const FALLBACK_DATA = {
    "project": {
      "name": "Bustabit Demo",
      "subtitle": "方案 B：React + Vite + TypeScript / Go 1.27.5 / 雙向 Mock 金流微服務",
      "updatedAt": "2026-12-31",
      "currentMilestone": "M5",
      "nextMilestone": null,
      "goVersion": "1.27.5",
      "currency": "USD",
      "overallProgressPct": 100,
      "completedMilestones": 7,
      "totalMilestones": 7
    },
    "repos": [
      {
        "name": "bustabit-hub",
        "kind": "Public（已同步最新）",
        "stack": "Markdown / Mermaid / OpenAPI 3.1 / Compose / HTML",
        "role": "中樞規格、儀表板、雙架構藍圖、黃金向量與 Prod 快速建置指引",
        "status": "completed",
        "branch": "main",
        "pushCheckpoint": "M5 已推送（含最終 CI 狀態同步）"
      },
      {
        "name": "payment-mock-service",
        "kind": "Public（策略 B，已合併）",
        "stack": "Go 1.27.5 / Echo v4 / Memory·SQLite·PG",
        "role": "獨立雙向 Mock 金流微服務（Pay-in v1 + M0.5 Payout 出金）",
        "status": "completed",
        "branch": "main",
        "pushCheckpoint": "已推送 bc4ee01（Actions v7 CI 綠）"
      },
      {
        "name": "bustabit-backend",
        "kind": "Public（已推送 M5）",
        "stack": "Go 1.27.5 / SQLite WAL / WebSocket / Docker",
        "role": "權威遊戲引擎、反向雜湊鏈、整數帳本、聊天室、Bots、/metrics、pkg/mockpay",
        "status": "completed",
        "branch": "main",
        "pushCheckpoint": "已推送 ef8b30d（Actions v7 CI 綠）"
      },
      {
        "name": "bustabit-frontend",
        "kind": "Public（已推送 M5）",
        "stack": "React / Vite / TS / Canvas / Web Crypto / Nginx",
        "role": "60fps 動態曲線、Auto-Bet、聊天室、錢包介面、獨立驗證器、Nginx 容器",
        "status": "completed",
        "branch": "main",
        "pushCheckpoint": "已推送 1bdcf11（Actions v7 CI 綠）"
      }
    ],
    "milestones": [
      {
        "id": "M0",
        "title": "初始化、契約定案與儀表板骨架",
        "status": "completed",
        "pushNode": "已推送 (Public)",
        "repos": [
          "bustabit-hub",
          "bustabit-backend",
          "bustabit-frontend"
        ],
        "summary": "對齊 Go 1.27.5 工具鏈，建立跨倉 API/WS/Payout 契約、黃金數學測試向量、雙架構文件與互動儀表板，並完成前後端核心數學對拍測試。",
        "dod": [
          {
            "text": "驗證並鎖定 Go 1.27.5 工具鏈（GOTOOLCHAIN=auto）",
            "done": true
          },
          {
            "text": "產出 product spec、ADRs、MVP 與 Prod 雙架構圖、MVP→Prod 遷移指引",
            "done": true
          },
          {
            "text": "定案 api-openapi.yaml、ws-protocol.md、mock-payment-spec.md（含 Payout 規格）",
            "done": true
          },
          {
            "text": "建立 MD + 靜態 HTML 互動儀表板（讀取 progress.json）",
            "done": true
          },
          {
            "text": "Go 與 TS 雙邊通過同一份 game-math-and-vectors.json 黃金測試向量",
            "done": true
          }
        ]
      },
      {
        "id": "M0.5",
        "title": "payment-mock-service 擴充 Payout（出金）模組",
        "status": "completed",
        "pushNode": "PR #1 已合併 (bfc69e2)",
        "repos": [
          "payment-mock-service"
        ],
        "summary": "採策略 B 擴充既有金流微服務新增獨立 Payout API（PENDING → PROCESSING → SUCCEEDED / FAILED）、三套 Store、Console UI 與零依賴 pkg/mockpay SDK，保留 v1 Pay-in 100% 相容。",
        "dod": [
          {
            "text": "新增 00002_payouts.sql（SQLite & Postgres）與 memory/sqlite/postgres Store 實作",
            "done": true
          },
          {
            "text": "實作 POST/GET /api/v1/payouts、simulate 與 console 列表端點",
            "done": true
          },
          {
            "text": "擴充 pkg/mockpay（維持零外部依賴）與 Payout Webhook 驗章解析",
            "done": true
          },
          {
            "text": "既有 compat_v1_test.go 與全套 go test -race ./... 100% 通過",
            "done": true
          },
          {
            "text": "新增 bustabit 商戶範例設定（USD）",
            "done": true
          }
        ]
      },
      {
        "id": "M1",
        "title": "後端核心引擎、整數帳本與 Provably Fair",
        "status": "completed",
        "pushNode": "已隨節點 2 推送 (3084b78)",
        "repos": [
          "bustabit-backend"
        ],
        "summary": "建置 SQLite WAL Migrations、cmd/seedgen 反向雜湊鏈工具、Single-Writer 回合狀態機與單調時鐘原子裁決，並通過 100 萬局 RTP 模擬驗證。",
        "dod": [
          {
            "text": "SQLite WAL Migration Runner 與完整資料表結構",
            "done": true
          },
          {
            "text": "cmd/seedgen 生成 10,000 局反向 SHA-256 鏈並匯入 DB",
            "done": true
          },
          {
            "text": "Single-Writer 狀態機（WAITING → RUNNING → CRASHED）與單調時鐘跳車判定",
            "done": true
          },
          {
            "text": "go test -race ./... 全綠，攔截雙重跳車與爆點後請求",
            "done": true
          },
          {
            "text": "離線模擬 100 萬局驗證實測 RTP 貼近 99%（2.00x: 99.009%）",
            "done": true
          }
        ]
      },
      {
        "id": "M2",
        "title": "即時同步與核心可玩循環（Playable Core）",
        "status": "completed",
        "pushNode": "節點 2 已推送 (59498a4 / 17160f6)",
        "repos": [
          "bustabit-backend",
          "bustabit-frontend"
        ],
        "summary": "串接 WebSocket 即時同步、NTP 時鐘偏移校準、斷線重連快照與 60fps Canvas 動態座標軸曲線，完成 3 分頁實測與零洩漏驗證。",
        "dod": [
          {
            "text": "WS Hub、clock:ping/pong、round:snapshot 與簡易遊客/帳號 Auth",
            "done": true
          },
          {
            "text": "60fps CrashCanvas（DPR、Nice Numbers 動態軸、背景分頁補算）",
            "done": true
          },
          {
            "text": "開 3+ 分頁曲線同步誤差 < 50ms（實測 50.525µs），F5 重整無縫恢復",
            "done": true
          },
          {
            "text": "WAITING / RUNNING 封包零洩漏爆點與當局 gameHash",
            "done": true
          }
        ]
      },
      {
        "id": "M3",
        "title": "雙向出入金整合與帳務閉環",
        "status": "completed",
        "pushNode": "已推送且 CI 全綠 (ba2ad55 / ce1b44c)",
        "repos": [
          "bustabit-backend",
          "bustabit-frontend"
        ],
        "summary": "透過 pkg/mockpay 全面串接 payment-mock-service 入金與出金，完成 HMAC Webhook 驗章、單一交易冪等去重、出金凍結與失敗自動補償退款、WalletModal UI 及三服務即時 E2E 與帳本 100% 對帳。",
        "dod": [
          {
            "text": "MockPayAdapter 串接 Deposit Session 與 Payout 出金",
            "done": true
          },
          {
            "text": "/api/v1/webhooks/payment 驗章、時間窗與 eventId 冪等表",
            "done": true
          },
          {
            "text": "WalletModal 支援一鍵模擬、開啟 Mock Checkout、故障注入與流水表",
            "done": true
          },
          {
            "text": "驗證重複派送與假簽章攔截（401），且帳本流水加總 100% 吻合餘額（10/10 帳號）",
            "done": true
          }
        ]
      },
      {
        "id": "M4",
        "title": "亮點功能全量整合",
        "status": "completed",
        "pushNode": "已推送且 CI 全綠 (5f69605 / 3b879cd)",
        "repos": [
          "bustabit-backend",
          "bustabit-frontend"
        ],
        "summary": "完成即時聊天室、帳本化虛擬玩家 Bots（0–50 可調）、Auto-Bet 策略狀態機與純前端 Web Crypto Provably Fair 獨立驗證器；並修正 engine 計時器競態（5f69605），通過 20x race 壓測與 GitHub Actions CI。",
        "dod": [
          {
            "text": "即時聊天室：近 50 則存檔、Token Bucket 限流、XSS 淨化、>=10x 大獎播報",
            "done": true
          },
          {
            "text": "可開關與調數量的虛擬玩家 Bots，與 20 名 Bots 同場維持流暢渲染與帳本一致（22 帳號 mismatches=0）",
            "done": true
          },
          {
            "text": "Auto-Bet 策略（贏/輸調整百分比、止盈止損、最大局數）通過單測與實局停手驗證",
            "done": true
          },
          {
            "text": "ProvablyFairModal 獨立驗證 12 局爆點、11 組連續鏈結與 terminatingHash 100% 吻合",
            "done": true
          }
        ]
      },
      {
        "id": "M5",
        "title": "Prod 藍圖、快速上線指引與總驗收",
        "status": "completed",
        "pushNode": "已推送且 Actions v7 CI 全綠 (ef8b30d / 1bdcf11 / bc4ee01)",
        "repos": [
          "bustabit-hub",
          "bustabit-backend",
          "bustabit-frontend",
          "payment-mock-service"
        ],
        "summary": "交付 prod-quickstart/ 全套 Demo 與 VPS 準生產 Compose、Caddyfile、Prometheus/Grafana 監控、preflight/smoke 腳本、Seeding Event SOP 與前後端多階段 Dockerfile（Go 1.27.5 / Nginx 1.27）；全倉庫 GitHub Actions 升級至原生 Node 24 v7 且 CI 全綠零警告。",
        "dod": [
          {
            "text": "docker-compose.demo.yml 與 docker-compose.prod.yml + Caddyfile（Valid configuration）",
            "done": true
          },
          {
            "text": "prod-preflight.sh 自動檢核腳本（正反向 27/0）與 SEEDING-EVENT-SOP.md",
            "done": true
          },
          {
            "text": "backend（Go 1.27.5 + /metrics）/ frontend（Nginx 1.27 代理）多階段 Dockerfile",
            "done": true
          },
          {
            "text": "容器化 demo-smoke.sh、seedgen CLI、瀏覽器 QA 與三倉 Actions v7 CI 全綠，進度 100%",
            "done": true
          }
        ]
      }
    ],
    "architectureCompare": [
      {
        "layer": "運算與引擎",
        "mvp": "單進程 Go 1.27.5（API + Single-Writer Engine + WS Hub）",
        "prod": "無狀態 WS Gateway / API 水平擴展 + 單寫者 Active/Standby Engine（Lease Lock）"
      },
      {
        "layer": "事件同步",
        "mvp": "In-Memory Go Channel 廣播",
        "prod": "Redis Pub/Sub + Redis Streams 可靠指令流"
      },
      {
        "layer": "帳本與資料庫",
        "mvp": "SQLite WAL（modernc.org/sqlite，免 CGO）",
        "prod": "PostgreSQL 16 Primary/Replica + ACID 雙式記帳 + 分鐘級自動對帳"
      },
      {
        "layer": "金流整合",
        "mvp": "payment-mock-service（策略 B：Pay-in + M0.5 Payout）",
        "prod": "真實 PSP / 區塊鏈熱冷錢包隔離 + 大額多簽人工審核"
      },
      {
        "layer": "隨機數種子",
        "mvp": "本地 SQLite 儲存 10,000 局反向 SHA-256 鏈",
        "prod": "離線 HSM/KMS 生成 1,000 萬局鏈 + 公開 Seeding Event 區塊雜湊"
      },
      {
        "layer": "入口與安全",
        "mvp": "本機 HTTP / WS（Vite proxy / localhost）",
        "prod": "Edge WAF/CDN + Caddy 自動 TLS、HSTS、CSP、限流"
      },
      {
        "layer": "觀測與告警",
        "mvp": "log/slog 結構化日誌 + /healthz /readyz",
        "prod": "Prometheus + Grafana + Loki + 帳本差異 P0 告警"
      }
    ],
    "risks": [
      {
        "id": "R1",
        "title": "M0.5 Payout 擴充破壞 v1 Pay-in 相容性",
        "severity": "中",
        "mitigation": "獨立 payouts 表與路由，強制通過既有 compat_v1_test.go"
      },
      {
        "id": "R2",
        "title": "跨環境 Go 版本不一致",
        "severity": "低",
        "mitigation": "go.mod / CI / Dockerfile 全部鎖定 Go 1.27.5，搭配 GOTOOLCHAIN=auto"
      },
      {
        "id": "R3",
        "title": "Go 與 JS 浮點數造成爆點驗證分歧",
        "severity": "高",
        "mitigation": "全整數運算（Go uint64/int64、TS BigInt），以黃金向量自動對拍"
      },
      {
        "id": "R4",
        "title": "RUNNING 階段意外洩漏爆點資訊",
        "severity": "高",
        "mitigation": "白名單 DTO 序列化，M2 加入自動化封包零洩漏測試"
      },
      {
        "id": "R5",
        "title": "重複或亂序 Webhook 造成重複入帳/退款",
        "severity": "高",
        "mitigation": "webhook_events.event_id 唯一約束 + 單一 DB Tx 冪等處理"
      },
      {
        "id": "R6",
        "title": "高頻倍率更新造成 React 掉幀",
        "severity": "中",
        "mitigation": "獨立 Canvas + mutable ref 繪圖，玩家榜節流更新"
      }
    ],
    "decisions": [
      {
        "id": "ADR-001",
        "topic": "實作層級",
        "decision": "採用方案 B（Server Authoritative 輕量全端即時架構）"
      },
      {
        "id": "ADR-002",
        "topic": "併發裁決",
        "decision": "Single-Writer Goroutine 狀態機 + 單調時鐘比對爆點時間"
      },
      {
        "id": "ADR-003",
        "topic": "即時同步",
        "decision": "確定性時間函數 M(t)=e^(0.00006t) + NTP 偏移校準替代逐幀推播"
      },
      {
        "id": "ADR-004",
        "topic": "數值精度",
        "decision": "金額 int64 minor units（USD cents）與 52-bit 整數爆點計算"
      },
      {
        "id": "ADR-005",
        "topic": "出入金方案",
        "decision": "策略 B：M0.5 擴充 payment-mock-service 支援 Payout API"
      },
      {
        "id": "ADR-006",
        "topic": "Go 工具鏈",
        "decision": "全專案統一鎖定 Go 1.27.5"
      }
    ]
  };

  const STATUS_LABEL = {
    completed: "已完成",
    next: "下一步",
    in_progress: "骨架就緒",
    planned: "規劃中"
  };

  const SEVERITY_CLASS = {
    "高": "badge-high",
    "中": "badge-medium",
    "低": "badge-low"
  };

  let appData = null;
  let currentStatusFilter = "all";
  let currentRepoFilter = "all";

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function initTheme() {
    const select = document.getElementById("theme-select");
    const saved = localStorage.getItem("bustabit-hub-theme") || "system";
    applyTheme(saved);
    select.value = saved;
    select.addEventListener("change", () => {
      const value = select.value;
      localStorage.setItem("bustabit-hub-theme", value);
      applyTheme(value);
    });
  }

  function applyTheme(mode) {
    const root = document.documentElement;
    if (mode === "light" || mode === "dark") {
      root.setAttribute("data-theme", mode);
    } else {
      root.removeAttribute("data-theme");
    }
  }

  function initTabs() {
    const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => activateTab(tab, tabs));
      tab.addEventListener("keydown", (event) => {
        const idx = tabs.indexOf(tab);
        let nextIdx = -1;
        if (event.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
        if (event.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
        if (nextIdx >= 0) {
          event.preventDefault();
          tabs[nextIdx].focus();
          activateTab(tabs[nextIdx], tabs);
        }
      });
    });
  }

  function activateTab(activeTab, allTabs) {
    allTabs.forEach((t) => {
      const selected = t === activeTab;
      t.setAttribute("aria-selected", String(selected));
      const panelId = t.getAttribute("aria-controls");
      const panel = document.getElementById(panelId);
      if (panel) panel.hidden = !selected;
    });
  }

  function renderHeaderAndKpis(data) {
    const p = data.project;
    document.getElementById("project-title").textContent = `${p.name} 儀表板`;
    document.getElementById("project-subtitle").textContent = p.subtitle;
    document.getElementById("updated-at").textContent = `更新：${p.updatedAt}`;
    document.getElementById("kpi-progress").textContent = `${p.overallProgressPct}%`;
    document.getElementById("progress-fill").style.width = `${p.overallProgressPct}%`;
    document.getElementById("kpi-milestones-count").textContent = `${p.completedMilestones} / ${p.totalMilestones} 里程碑完成`;
    document.getElementById("kpi-current").textContent = `${p.currentMilestone} 完成`;
    document.getElementById("kpi-next").textContent = p.nextMilestone ? `下一步：${p.nextMilestone}` : "全里程碑已達標 🎉";
    document.getElementById("kpi-go").textContent = p.goVersion;
    document.getElementById("kpi-currency").textContent = p.currency;
  }

  function initFilters(data) {
    const repoSelect = document.getElementById("repo-filter-select");
    data.repos.forEach((r) => {
      const opt = el("option", "", r.name);
      opt.value = r.name;
      repoSelect.appendChild(opt);
    });
    repoSelect.addEventListener("change", () => {
      currentRepoFilter = repoSelect.value;
      renderMilestones(appData);
    });

    const buttons = Array.from(document.querySelectorAll("[data-status-filter]"));
    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        currentStatusFilter = btn.dataset.statusFilter;
        buttons.forEach((b) => b.classList.toggle("active", b === btn));
        renderMilestones(appData);
      });
    });
  }

  function renderMilestones(data) {
    const container = document.getElementById("milestones-list");
    container.textContent = "";

    const filtered = data.milestones.filter((m) => {
      const matchStatus = currentStatusFilter === "all" || m.status === currentStatusFilter;
      const matchRepo = currentRepoFilter === "all" || m.repos.includes(currentRepoFilter);
      return matchStatus && matchRepo;
    });

    if (filtered.length === 0) {
      container.appendChild(el("div", "empty-state", "沒有符合目前篩選條件的里程碑。"));
      return;
    }

    filtered.forEach((m) => {
      const card = el("article", "milestone-card");
      const head = el("div", "milestone-head");
      const titleRow = el("div", "milestone-title-row");
      titleRow.appendChild(el("span", "milestone-id", m.id));
      titleRow.appendChild(el("h3", "milestone-title", m.title));
      head.appendChild(titleRow);

      const statusWrap = el("div", "milestone-title-row");
      if (m.pushNode) statusWrap.appendChild(el("span", "push-tag", m.pushNode));
      statusWrap.appendChild(el("span", `badge badge-${m.status}`, STATUS_LABEL[m.status] || m.status));
      head.appendChild(statusWrap);
      card.appendChild(head);

      card.appendChild(el("p", "milestone-summary", m.summary));

      const meta = el("div", "milestone-meta");
      m.repos.forEach((repo) => meta.appendChild(el("span", "repo-chip", repo)));
      card.appendChild(meta);

      const doneCount = m.dod.filter((item) => item.done).length;
      const details = el("details", "dod-details");
      if (m.status === "completed" || m.status === "next") details.open = true;
      details.appendChild(el("summary", "", `驗收標準（DoD）：${doneCount} / ${m.dod.length} 完成`));

      const list = el("ul", "dod-list");
      m.dod.forEach((item) => {
        const li = el("li", item.done ? "dod-item done" : "dod-item");
        li.appendChild(el("span", "dod-mark", item.done ? "[x]" : "[ ]"));
        li.appendChild(el("span", "", item.text));
        list.appendChild(li);
      });
      details.appendChild(list);
      card.appendChild(details);
      container.appendChild(card);
    });
  }

  function renderReposTable(data) {
    const tbody = document.getElementById("repos-tbody");
    tbody.textContent = "";
    data.repos.forEach((r) => {
      const tr = document.createElement("tr");
      tr.appendChild(el("th", "", r.name));

      const tdKind = el("td", "", r.kind);
      tdKind.dataset.label = "性質";
      tr.appendChild(tdKind);

      const tdStack = el("td", "", r.stack);
      tdStack.dataset.label = "技術棧";
      tr.appendChild(tdStack);

      const tdRole = el("td", "", r.role);
      tdRole.dataset.label = "核心職責";
      tr.appendChild(tdRole);

      const tdStatus = el("td");
      tdStatus.dataset.label = "狀態";
      tdStatus.appendChild(el("span", `badge badge-${r.status}`, STATUS_LABEL[r.status] || r.status));
      tr.appendChild(tdStatus);

      const tdPush = el("td", "", r.pushCheckpoint);
      tdPush.dataset.label = "推送節點";
      tr.appendChild(tdPush);

      tbody.appendChild(tr);
    });
  }

  function renderArchTable(data) {
    const tbody = document.getElementById("arch-tbody");
    tbody.textContent = "";
    data.architectureCompare.forEach((row) => {
      const tr = document.createElement("tr");
      tr.appendChild(el("th", "", row.layer));

      const tdMvp = el("td", "", row.mvp);
      tdMvp.dataset.label = "MVP（方案 B）";
      tr.appendChild(tdMvp);

      const tdProd = el("td", "", row.prod);
      tdProd.dataset.label = "Production 目標架構";
      tr.appendChild(tdProd);

      tbody.appendChild(tr);
    });
  }

  function renderDecisionsAndRisks(data) {
    const adrBody = document.getElementById("adr-tbody");
    adrBody.textContent = "";
    data.decisions.forEach((d) => {
      const tr = document.createElement("tr");
      tr.appendChild(el("th", "tabular-nums", d.id));

      const tdTopic = el("td", "", d.topic);
      tdTopic.dataset.label = "主題";
      tr.appendChild(tdTopic);

      const tdDecision = el("td", "", d.decision);
      tdDecision.dataset.label = "定案決策";
      tr.appendChild(tdDecision);

      adrBody.appendChild(tr);
    });

    const riskBody = document.getElementById("risk-tbody");
    riskBody.textContent = "";
    data.risks.forEach((r) => {
      const tr = document.createElement("tr");
      tr.appendChild(el("th", "tabular-nums", r.id));

      const tdTitle = el("td", "", r.title);
      tdTitle.dataset.label = "風險項目";
      tr.appendChild(tdTitle);

      const tdSev = el("td");
      tdSev.dataset.label = "等級";
      tdSev.appendChild(el("span", `badge ${SEVERITY_CLASS[r.severity] || "badge-low"}`, r.severity));
      tr.appendChild(tdSev);

      const tdMit = el("td", "", r.mitigation);
      tdMit.dataset.label = "緩解措施";
      tr.appendChild(tdMit);

      riskBody.appendChild(tr);
    });
  }

  async function loadData() {
    try {
      const res = await fetch("./progress.json", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { data: await res.json(), fallback: false };
    } catch {
      return { data: FALLBACK_DATA, fallback: true };
    }
  }

  async function main() {
    initTheme();
    initTabs();
    const { data, fallback } = await loadData();
    appData = data;
    if (fallback) {
      document.getElementById("data-source-note").textContent = "（目前使用內建 file:// 離線快照；建議執行 make serve-dashboard 載入最新 progress.json）";
    }
    renderHeaderAndKpis(data);
    initFilters(data);
    renderMilestones(data);
    renderReposTable(data);
    renderArchTable(data);
    renderDecisionsAndRisks(data);
  }

  document.addEventListener("DOMContentLoaded", main);
})();
