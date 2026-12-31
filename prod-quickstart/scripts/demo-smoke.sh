#!/usr/bin/env bash
set -euo pipefail

FRONTEND_URL="${FRONTEND_URL:-http://localhost:3000}"
BACKEND_URL="${BACKEND_URL:-http://localhost:8080}"
PAYMENT_MOCK_URL="${PAYMENT_MOCK_URL:-http://localhost:8081}"

FRONTEND_URL="${FRONTEND_URL%/}"
BACKEND_URL="${BACKEND_URL%/}"
PAYMENT_MOCK_URL="${PAYMENT_MOCK_URL%/}"

echo "==> Bustabit M5 containerized smoke test"
echo "    FRONTEND_URL=${FRONTEND_URL}"
echo "    BACKEND_URL=${BACKEND_URL}"
echo "    PAYMENT_MOCK_URL=${PAYMENT_MOCK_URL}"

node --input-type=module -e '
const frontendUrl = process.argv[1];
const backendUrl = process.argv[2];
const payMockUrl = process.argv[3];

async function mustOk(url, init) {
  const res = await fetch(url, init);
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`${init?.method || "GET"} ${url} -> HTTP ${res.status}: ${txt}`);
  }
  return res;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// 1. Health & metrics checks
await mustOk(`${payMockUrl}/healthz`);
console.log("[PASS] payment-mock /healthz OK");

const nginxHealth = await (await mustOk(`${frontendUrl}/nginx-health`)).text();
if (!nginxHealth.includes("ok")) throw new Error(`unexpected nginx-health: ${nginxHealth}`);
console.log("[PASS] frontend /nginx-health OK");

const health = await (await mustOk(`${frontendUrl}/healthz`)).json();
if (health.milestone !== "M5") throw new Error(`expected milestone M5, got ${health.milestone}`);
console.log(`[PASS] proxied /healthz OK (milestone=${health.milestone}, go=${health.goVersion})`);

const ready = await (await mustOk(`${frontendUrl}/readyz`)).json();
if (ready.status !== "ready") throw new Error(`expected readyz status=ready, got ${ready.status}`);
console.log("[PASS] proxied /readyz OK");

const metrics = await (await mustOk(`${backendUrl}/metrics`)).text();
for (const needle of ["bustabit_build_info", "milestone=\"M5\"", "bustabit_engine_started 1", "bustabit_ws_connected_clients"]) {
  if (!metrics.includes(needle)) throw new Error(`missing metric ${needle}`);
}
console.log("[PASS] backend /metrics exposition OK");

// 2. Guest login through Nginx proxy
const authRes = await (await mustOk(`${frontendUrl}/api/v1/auth/guest`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ username: `Smoke_${Date.now().toString(36)}` }),
})).json();
const token = authRes.token;
const headers = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${token}`,
};
console.log(`[PASS] guest auth via Nginx OK (${authRes.user.username}, balance=${authRes.user.balance.amountMinor})`);

// 3. Bidirectional payment loop (deposit + webhook -> withdrawal + webhook)
const depKey = `smoke-dep-${Date.now()}`;
const depTx = await (await mustOk(`${frontendUrl}/api/v1/wallet/deposits`, {
  method: "POST",
  headers: { ...headers, "Idempotency-Key": depKey },
  body: JSON.stringify({ amountMinor: 5000, currency: "USD", simulateMode: "instant_success" }),
})).json();
console.log(`[PASS] deposit created (${depTx.txId})`);

let balAfterDep = 0;
for (let i = 0; i < 40; i++) {
  const me = await (await mustOk(`${frontendUrl}/api/v1/me`, { headers })).json();
  balAfterDep = me.balance.amountMinor;
  if (balAfterDep === 105000) break;
  await sleep(250);
}
if (balAfterDep !== 105000) throw new Error(`deposit webhook did not credit balance (got ${balAfterDep}, want 105000)`);
console.log("[PASS] deposit webhook credited $50.00 -> $1,050.00");

const wdKey = `smoke-wd-${Date.now()}`;
const wdTx = await (await mustOk(`${frontendUrl}/api/v1/wallet/withdrawals`, {
  method: "POST",
  headers: { ...headers, "Idempotency-Key": wdKey },
  body: JSON.stringify({
    amountMinor: 2500,
    currency: "USD",
    destination: "mock-acct-smoke-01",
    faultConfig: { autoOutcome: "succeeded", autoOutcomeDelayMs: 200 },
  }),
})).json();
console.log(`[PASS] withdrawal created (${wdTx.txId})`);

let wdSettled = false;
for (let i = 0; i < 40; i++) {
  const txList = await (await mustOk(`${frontendUrl}/api/v1/wallet/transactions?limit=10`, { headers })).json();
  const match = txList.items.find((t) => t.txId === wdTx.txId);
  if (match && match.status === "SUCCEEDED") {
    wdSettled = true;
    break;
  }
  await sleep(250);
}
if (!wdSettled) throw new Error(`withdrawal ${wdTx.txId} did not settle to SUCCEEDED`);
const meAfterWd = await (await mustOk(`${frontendUrl}/api/v1/me`, { headers })).json();
if (meAfterWd.balance.amountMinor !== 102500) {
  throw new Error(`expected balance 102500 after withdrawal, got ${meAfterWd.balance.amountMinor}`);
}
console.log("[PASS] withdrawal webhook settled $25.00 -> $1,025.00");

// 4. Bots & Fairness zero-leak check
const botsCfg = await (await mustOk(`${frontendUrl}/api/v1/bots/config`)).json();
if (!botsCfg.enabled || botsCfg.count < 1) throw new Error(`expected active bots in demo, got ${JSON.stringify(botsCfg)}`);
console.log(`[PASS] bots config active (enabled=${botsCfg.enabled}, count=${botsCfg.count})`);

const chain = await (await mustOk(`${frontendUrl}/api/v1/fairness/chain`)).json();
if (chain.currentRoundId >= 1) {
  const cur = await (await mustOk(`${frontendUrl}/api/v1/rounds/${chain.currentRoundId}`)).json();
  if ((cur.state === "WAITING" || cur.state === "RUNNING") && (cur.gameHash || cur.crashPointX100)) {
    throw new Error(`ZERO-LEAK VIOLATION on round #${cur.roundId} (${cur.state})`);
  }
  console.log(`[PASS] active round #${cur.roundId} (${cur.state}) zero-leak verified`);
}

// 5. WebSocket smoke test through Nginx proxy
const wsUrl = frontendUrl.replace(/^http/, "ws") + `/ws?token=${encodeURIComponent(token)}`;
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => {
    try { ws.close(); } catch {}
    reject(new Error("WebSocket smoke test timed out"));
  }, 10000);
  const ws = new WebSocket(wsUrl);
  let gotSnapshot = false;
  let gotChat = false;
  const smokeBody = `smoke-ws-${Date.now()}`;

  ws.addEventListener("error", (err) => {
    clearTimeout(timer);
    reject(new Error(`WebSocket error: ${err?.message || "unknown"}`));
  });

  ws.addEventListener("message", (evt) => {
    const msg = JSON.parse(String(evt.data));
    if (msg.type === "round:snapshot" && !gotSnapshot) {
      gotSnapshot = true;
      ws.send(JSON.stringify({ type: "chat:send", reqId: "smoke-chat-1", ts: Date.now(), data: { body: smokeBody } }));
    }
    if (msg.type === "chat:message" && msg.data?.body === smokeBody) {
      gotChat = true;
    }
    if (gotSnapshot && gotChat) {
      clearTimeout(timer);
      ws.close();
      resolve();
    }
  });
});
console.log("[PASS] WebSocket round:snapshot + chat:send/message via Nginx proxy OK");
console.log("==> ALL CONTAINERIZED DEMO SMOKE CHECKS PASSED!");
' "$FRONTEND_URL" "$BACKEND_URL" "$PAYMENT_MOCK_URL"
