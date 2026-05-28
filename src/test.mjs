import assert from "node:assert/strict";
import { buildPurchase, encodeErc20Transfer, parseUnits } from "./calldata.mjs";
import { createBrokerApp } from "./broker-server.mjs";

assert.equal(parseUnits("0.25").toString(), "250000");
assert.equal(parseUnits("1.50").toString(), "1500000");

const encoded = encodeErc20Transfer(
  "0x1111111111111111111111111111111111111111",
  250000n
);

assert.equal(
  encoded,
  "0xa9059cbb0000000000000000000000001111111111111111111111111111111111111111000000000000000000000000000000000000000000000000000000000003d090"
);

const prepared = buildPurchase({
  from: "0x2222222222222222222222222222222222222222",
  sku: "image-credits-10",
  quantity: 2
});

assert.equal(prepared.ok, true);
assert.equal(prepared.purchase.amountUsdc, "0.5");
assert.equal(prepared.transactions.length, 1);
assert.equal(prepared.transactions[0].chainId, 8453);
assert.equal(prepared.sendCalls.chain, "base");
assert.equal(prepared.sendCalls.calls[0].value, "0x0");

const { app } = await createBrokerApp();
const server = app.listen(0, "127.0.0.1");
await new Promise((resolve) => server.once("listening", resolve));
const { port } = server.address();
const base = `http://127.0.0.1:${port}`;

async function api(path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...(options.headers || {})
    }
  });
  return {
    status: response.status,
    body: await response.json()
  };
}

const health = await api("/health");
assert.equal(health.status, 200);
assert.equal(health.body.ok, true);

const catalog = await api("/catalog");
assert.equal(catalog.status, 200);
assert.equal(catalog.body.tools[0].id, "openai.image");

const idempotencyKey = `test-job-${Date.now()}`;
const quote = await api("/quote/openai/image", {
  method: "POST",
  body: JSON.stringify({
    prompt: "A Base-blue robot buying a generated image with x402"
  }),
  headers: {
    "Idempotency-Key": idempotencyKey
  }
});
assert.equal(quote.status, 201);
assert.equal(quote.body.ok, true);
assert.match(quote.body.job.id, /^job_/);
assert.equal(quote.body.job.status, "awaiting_payment");
assert.equal(quote.body.x402.maxPayment, "0.05");

const duplicateQuote = await api("/quote/openai/image", {
  method: "POST",
  body: JSON.stringify({
    prompt: "A Base-blue robot buying a generated image with x402"
  }),
  headers: {
    "Idempotency-Key": idempotencyKey
  }
});
assert.equal(duplicateQuote.body.job.id, quote.body.job.id);

const execute = await api(`/x402/jobs/${quote.body.job.id}/execute`, {
  method: "POST",
  body: JSON.stringify({ jobId: quote.body.job.id })
});
assert.equal(execute.status, 200);
assert.equal(execute.body.ok, true);
assert.equal(execute.body.job.status, "succeeded");
assert.equal(execute.body.result.mock, true);

const job = await api(`/jobs/${quote.body.job.id}`);
assert.equal(job.status, 200);
assert.equal(job.body.job.status, "succeeded");

await new Promise((resolve) => server.close(resolve));

console.log("All tests passed.");
