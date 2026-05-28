# AgentPay Universal x402 Wrapper - 3-Minute Video Script

## 0:00-0:20 - Hook

"Most APIs do not support x402 yet. AgentPay wraps normal APIs as paid x402 jobs, so an AI agent can buy the tool it needs with Base USDC."

Show the repo and plugin file.

## 0:20-0:50 - Plugin Shape

Open `plugins/agentpay.md`.

Point out:

- Onboarding gate: `get_wallets` first.
- Catalog endpoint: lists paid adapters.
- Quote endpoint: creates a payable job.
- x402 mapping: quote becomes Base MCP `initiate_x402_request`.
- Receipt endpoint: job status, result, retry, or refund state.

## 0:50-1:30 - Demo Request

Run:

```bash
npm run demo:broker
```

Narrate:

"The user asks the agent to generate an image. AgentPay quotes an OpenAI image job at 0.05 USDC and returns the exact x402 request Base MCP should initiate."

## 1:30-2:10 - API Server And Quote

Run:

```bash
npm start
```

Create a quote:

```bash
curl -sS http://127.0.0.1:8787/quote/openai/image \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: video-demo' \
  -d '{"prompt":"A Base-blue robot buying image generation with USDC"}'
```

Show the JSON response with `job.id`, `priceUsdc`, `x402.url`, `x402.maxPayment`, and `x402.body`.

## 2:10-2:40 - Base MCP x402 Execution

Show the `initiate_x402_request` object.

Narration:

"The wrapper does not ask the model to manage private keys. Base MCP handles the x402 payment approval, then replays the request after the user signs."

## 2:40-3:00 - Close

Poll the job:

```text
http://127.0.0.1:8787/jobs/<jobId>
```

Narration:

"If OpenAI succeeds, the job contains the generated image. If OpenAI fails after payment, the job is marked retryable or refundable. The product is not just a proxy; it is a reliable paid job broker for APIs that do not support x402 yet."
