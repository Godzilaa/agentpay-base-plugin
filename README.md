# AgentPay Base MCP Plugin Demo

AgentPay is a custom Base MCP plugin demo for the X challenge: an AI agent buys API credits or a paid digital good with Base USDC, using unsigned calldata from a plugin API and executing through Base MCP `send_calls`.

The repo contains:

- `plugins/agentpay.md` - the custom plugin spec for Base MCP.
- `src/server.mjs` - local GET-only tx-builder API.
- `src/calldata.mjs` - Base USDC transfer calldata builder.
- `src/demo.mjs` - terminal demo script for recording.
- `docs/video-script.md` - a 3-minute video outline.

## Quick Start

```bash
npm test
npm run demo
npm start
```

The API starts on `http://localhost:8787`.

## Demo Endpoints

```http
GET /health
GET /v1/catalog
GET /v1/state/<address>
GET /v1/prepare/purchase?from=<address>&sku=image-credits-10&quantity=1
GET /v1/redeem?requestId=<requestId>&sku=image-credits-10
```

## Example Prepare Response

```bash
npm run prepare -- --from=0x2222222222222222222222222222222222222222 --sku=image-credits-10 --quantity=1
```

The response includes:

```json
{
  "transactions": [
    {
      "step": "pay_usdc",
      "to": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
      "value": "0x0",
      "data": "0xa9059cbb...",
      "chainId": 8453
    }
  ],
  "sendCalls": {
    "chain": "base",
    "calls": [
      {
        "to": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
        "value": "0x0",
        "data": "0xa9059cbb..."
      }
    ]
  }
}
```

## Video Story

The strongest demo line is:

> "AI agents can already call tools. AgentPay lets them buy the tools they need with a Base wallet."

Record:

1. The plugin spec in `plugins/agentpay.md`.
2. `npm run demo`.
3. The local API running with `npm start`.
4. A prepare request returning Base USDC calldata.
5. The `send_calls` payload that Base MCP would ask the user to approve.

## Production Notes

This is intentionally small for a challenge video. A production AgentPay should:

- Verify the confirmed Base transaction before unlocking paid content.
- Use a real merchant wallet instead of the demo address.
- Add product inventory and order IDs.
- Add webhook or polling for `get_request_status`.
- Consider spend permissions for recurring agent subscriptions.
