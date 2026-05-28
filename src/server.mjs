import http from "node:http";
import { buildPurchase, getState, products } from "./calldata.mjs";

const port = Number(process.env.PORT || 8787);
const host = process.env.HOST || "127.0.0.1";

function json(res, status, body) {
  const payload = JSON.stringify(body, null, 2);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": "*"
  });
  res.end(payload);
}

function route(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);

  try {
    if (req.method !== "GET") {
      json(res, 405, { ok: false, error: "Only GET endpoints are exposed for plugin compatibility." });
      return;
    }

    if (url.pathname === "/health") {
      json(res, 200, { ok: true, service: "agentpay-base-plugin" });
      return;
    }

    if (url.pathname === "/v1/catalog") {
      json(res, 200, { ok: true, products: Object.values(products) });
      return;
    }

    const stateMatch = url.pathname.match(/^\/v1\/state\/(0x[a-fA-F0-9]{40})$/);
    if (stateMatch) {
      json(res, 200, getState(stateMatch[1]));
      return;
    }

    if (url.pathname === "/v1/prepare/purchase") {
      const from = url.searchParams.get("from");
      const sku = url.searchParams.get("sku");
      const quantity = url.searchParams.get("quantity") || "1";
      json(res, 200, buildPurchase({ from, sku, quantity }));
      return;
    }

    if (url.pathname === "/v1/redeem") {
      const requestId = url.searchParams.get("requestId");
      const sku = url.searchParams.get("sku");
      if (!requestId || !sku) {
        json(res, 400, { ok: false, error: "requestId and sku are required" });
        return;
      }

      json(res, 200, {
        ok: true,
        requestId,
        sku,
        unlocked: true,
        result: "Demo credits unlocked. In production, verify the Base transaction before returning paid content."
      });
      return;
    }

    json(res, 404, { ok: false, error: "Not found" });
  } catch (error) {
    json(res, 400, { ok: false, error: error.message });
  }
}

const server = http.createServer(route);

server.listen(port, host, () => {
  console.log(`AgentPay API listening on http://${host}:${port}`);
  console.log(`Catalog: http://${host}:${port}/v1/catalog`);
});
