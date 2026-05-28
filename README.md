# AgentPay Universal x402 Wrapper

AgentPay turns non-x402 APIs into paid x402 agent jobs. The first real adapter wraps OpenAI image generation: an AI agent pays the AgentPay endpoint with Base USDC through Base MCP x402 tools, then AgentPay calls OpenAI and returns the image.

The repo contains:

- `plugins/agentpay.md` - the Base MCP plugin instructions for the x402 broker flow.
- `src/broker-server.mjs` - Express server with quote, job, and x402 execution routes.
- `src/providers/openai-image.mjs` - provider adapter for OpenAI image generation.
- `src/job-store.mjs` - durable job receipts, idempotency, retry/refund state.
- `src/broker-demo.mjs` - terminal demo script for recording.
- `docs/video-script.md` - a 3-minute video outline.

## Quick Start

```bash
cp .env.example .env
npm test
npm run demo:broker
npm start
```

The API starts on `http://127.0.0.1:8787`.

Without `MERCHANT_ADDRESS` and `OPENAI_API_KEY`, the server runs in local demo mode and produces a mock image receipt. With both configured, it runs as a real x402-protected OpenAI image wrapper.

## Real Mode

Set:

```bash
MERCHANT_ADDRESS=0xYourBaseReceivingWallet
OPENAI_API_KEY=sk-your-key
PUBLIC_BASE_URL=https://your-public-domain.example
X402_NETWORK=eip155:8453
```

Then start:

```bash
npm start
```

Base MCP can then pay:

```json
{
  "url": "https://your-public-domain.example/x402/jobs/job_abc/execute",
  "method": "POST",
  "maxPayment": "0.05",
  "body": {
    "jobId": "job_abc"
  }
}
```

## Broker Endpoints

```http
GET  /health
GET  /catalog
GET  /jobs
GET  /jobs/<jobId>
POST /quote/openai/image
POST /x402/jobs/<jobId>/execute
```

## Reliable Workflow

AgentPay is a broker, not a blind proxy:

```text
quote -> pay -> execute -> deliver/retry/refund
```

Example quote:

```bash
curl -sS http://127.0.0.1:8787/quote/openai/image \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: demo-1' \
  -d '{"prompt":"A Base-blue robot buying image generation with USDC"}'
```

Response:

```json
{
  "ok": true,
  "job": {
    "id": "job_abc",
    "status": "awaiting_payment",
    "priceUsdc": "0.05"
  },
  "x402": {
    "url": "http://127.0.0.1:8787/x402/jobs/job_abc/execute",
    "method": "POST",
    "maxPayment": "0.05",
    "body": { "jobId": "job_abc" }
  }
}
```

## Video Story

The strongest demo line is:

> "AI agents can already call tools. AgentPay lets them buy the tools they need with a Base wallet."

Record:

1. The plugin spec in `plugins/agentpay.md`.
2. `npm run demo:broker`.
3. The local API running with `npm start`.
4. A quote request returning a payable x402 job.
5. The `initiate_x402_request` payload that Base MCP asks the user to approve.
6. The job receipt after the image is delivered.

## Production Notes

This is intentionally small for a challenge video. A production AgentPay should:

- Use a public HTTPS URL. Base MCP x402 calls must reach the endpoint.
- Keep `MOCK_PROVIDERS=false`.
- Configure real `MERCHANT_ADDRESS` and `OPENAI_API_KEY`.
- Add automated refund settlement or onchain credit balances.
- Add per-provider rate limits, allowlisted target domains, and response-size caps.
