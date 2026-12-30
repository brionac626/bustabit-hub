(() => {
  "use strict";

  const FALLBACK_DATA = {
    project: {
      name: "Bustabit Demo",
      subtitle: "方案 B：React + Vite + TypeScript / Go 1.27.5 / 雙向 Mock 金流微服務",
      updatedAt: "2026-12-30",
      currentMilestone: "M2",
      nextMilestone: "M3",
      goVersion: "1.27.5",
      currency: "USD",
      overallProgressPct: 57,
      completedMilestones: 4,
      totalMilestones: 7
    },
    repos: [
      {
        name: "bustabit-hub",
        kind: "Public（已推送）",
        stack: "Markdown / Mermaid / OpenAPI 3.1 / HTML",
        role: "中樞規格、儀表板、雙架構藍圖、黃金向量與 Prod 快速建置指引",
        status: "completed",
        pushCheckpoint: "M2 已更新推送"
      },
      {
        name: "payment-mock-service",
        kind: "Public（策略 B，已合併）",
        stack: "Go 1.27.5 / Echo v4 / Memory·SQLite·PG",
        role: "獨立雙向 Mock 金流微服務（Pay-in v1 + M0.5 Payout 出金）",
        status: "completed",
        pushCheckpoint: "PR #1 已合併 (bfc69e2)"
      },
      {
        name: "bustabit-backend",
        kind: "Public（M1/M2 本地已提交）",
        stack: "Go 1.27.5 / SQLite WAL / WebSocket",
        role: "權威遊戲引擎、反向雜湊鏈、整數帳本、聊天室、Bots、串接 pkg/mockpay",
        status: "completed",
        pushCheckpoint: "待確認推送節點 2"
      },
      {
        name: "bustabit-frontend",
        kind: "Public（M2 本地已提交）",
        stack: "React / Vite / TS / Canvas / Web Crypto",
        role: "60fps 動態曲線、Auto-Bet、聊天室、錢包介面、獨立驗證器",
        status: "completed",
        pushCheckpoint: "待確認推送節點 2"
      }
    ],
    milestones: [
      {
        id: "M0",
        title: "初始化、契約定案與儀表板骨架",
        status: "completed",
        pushNode: "已推送 (Public)",
        repos: ["bustabit-hub", "bustabit-backend", "bustabit-frontend"],
        summary: "對齊 Go 1.27.5 工具鏈，建立跨倉 API/WS/Payout 契約、黃金數學測試向量、雙架構文件與互動儀表板。",
        dod: [
          { text: "驗證並鎖定 Go 1.27.5 工具鏈（GOTOOLCHAIN=auto）", done: true },
          { text: "產出雙架構文件與 MVP→Prod 遷移指引", done: true },
          { text: "定案 OpenAPI 3.1 / WS / Payout 契約", done: true },
          { text: "Go 與 TS 通過同一份黃金測試向量", done: true }
        ]
      },
      {
        id: "M0.5",
        title: "payment-mock-service 擴充 Payout（出金）模組",
        status: "completed",
        pushNode: "PR #1 已合併 (bfc69e2)",
        repos: ["payment-mock-service"],
        summary: "新增獨立 Payout API、三套 Store、Console UI 與零依賴 pkg/mockpay SDK，保留 v1 Pay-in 100% 相容。",
        dod: [
          { text: "00002_payouts.sql 與 memory/sqlite/postgres Store 實作", done: true },
          { text: "compat_v1_test.go 與全套 go test -race ./... 100% 通過", done: true }
        ]
      },
      {
        id: "M1",
        title: "後端核心引擎、整數帳本與 Provably Fair",
        status: "completed",
        pushNode: "本地已提交（3084b78）",
        repos: ["bustabit-backend"],
        summary: "SQLite WAL Migrations、cmd/seedgen 反向雜湊鏈工具、Single-Writer 狀態機與單調時鐘裁決，通過 100 萬局 RTP 模擬驗證。",
        dod: [
          { text: "SQLite WAL Migration Runner 與完整資料表結構", done: true },
          { text: "cmd/seedgen 生成 10,000 局反向 SHA-256 鏈", done: true },
          { text: "go test -race ./... 全綠，通過 100 萬局 RTP 模擬", done: true }
        ]
      },
      {
        id: "M2",
        title: "即時同步與核心可玩循環（Playable Core）",
        status: "completed",
        pushNode: "待確認推送節點 2",
        repos: ["bustabit-backend", "bustabit-frontend"],
        summary: "WS Hub、NTP 時鐘校準、斷線重連快照與 60fps CrashCanvas，完成 3 分頁實測與零洩漏驗證。",
        dod: [
          { text: "3 連線 round:started 抵達差 50.525µs (< 50ms)", done: true },
          { text: "F5 重整無縫恢復與 WAITING/RUNNING 零洩漏", done: true }
        ]
      }
    ],
    architectureCompare: [
      { layer: "運算與引擎", mvp: "單進程 Go 1.27.5", prod: "無狀態 Gateway + Active/Standby Engine" }
    ],
    risks: [
      { id: "R3", title: "Go 與 JS 浮點數造成爆點驗證分歧", severity: "高", mitigation: "全整數運算並以黃金向量自動對拍" }
    ],
    decisions: [
      { id: "ADR-005", topic: "出入金方案", decision: "策略 B：M0.5 擴充 payment-mock-service 支援 Payout API" },
      { id: "ADR-006", topic: "Go 工具鏈", decision: "全專案統一鎖定 Go 1.27.5" }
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
    document.getElementById("kpi-next").textContent = `下一步：${p.nextMilestone}`;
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
