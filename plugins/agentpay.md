# AgentPay Plugin

> [!IMPORTANT]
> ## STOP - COMPLETE ONBOARDING BEFORE USING THIS PLUGIN
>
> Before calling any AgentPay endpoint, you MUST complete the Base MCP onboarding flow:
> 1. Call `get_wallets` to detect the user's wallet.
> 2. Present wallet status and the Base MCP approval disclaimer.
>
> The user's wallet address is required by every prepare call and is only confirmed during detection.

AgentPay lets an AI agent buy API credits or paid digital goods with Base USDC. Fetch unsigned calldata from the AgentPay API, then execute it through Base MCP `send_calls`.

**Fetching calldata:** the local demo API is not on the hosted Base MCP `web_request` allowlist. In a coding harness, fetch it directly with shell/browser access. In chat-only apps, ask the user to paste the JSON response, then continue with `send_calls`.

**Supported chain:** Base mainnet (`8453` / `0x2105`).

---

## Read Endpoints

Catalog:

```http
GET http://localhost:8787/v1/catalog
```

Wallet-specific state:

```http
GET http://localhost:8787/v1/state/<address>
```

Response:

```json
{
  "ok": true,
  "chain": { "name": "base", "chainId": 8453 },
  "wallet": { "address": "0x..." },
  "merchant": {
    "name": "AgentPay Demo Merchant",
    "address": "0x1111111111111111111111111111111111111111"
  },
  "paymentToken": {
    "symbol": "USDC",
    "decimals": 6,
    "address": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"
  },
  "products": [
    {
      "sku": "image-credits-10",
      "name": "10 image generation credits",
      "unitPriceUsdc": "0.25"
    }
  ]
}
```

## Prepare Endpoint

```http
GET http://localhost:8787/v1/prepare/purchase?from=<address>&sku=<sku>&quantity=<integer>
```

Example:

```http
GET http://localhost:8787/v1/prepare/purchase?from=0x2222222222222222222222222222222222222222&sku=image-credits-10&quantity=1
```

Response:

```json
{
  "ok": true,
  "purchase": {
    "from": "0x2222222222222222222222222222222222222222",
    "sku": "image-credits-10",
    "quantity": 1,
    "merchant": "0x1111111111111111111111111111111111111111",
    "token": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    "amountUsdc": "0.25",
    "amountUnits": "250000"
  },
  "transactions": [
    {
      "step": "pay_usdc",
      "to": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
      "value": "0x0",
      "data": "0xa9059cbb...",
      "chainId": 8453
    }
  ]
}
```

## send_calls Mapping

Pass every `transactions[*]` item to Base MCP `send_calls`:

```json
{
  "chain": "base",
  "calls": [
    {
      "to": "<transactions[0].to>",
      "value": "<transactions[0].value or 0x0>",
      "data": "<transactions[0].data>"
    }
  ]
}
```

If the prepare endpoint returns `chainId: 8453`, map it to Base MCP chain name `base`.

## Orchestration Pattern

```text
1. get_wallets -> address
2. Present wallet status and approval disclaimer
3. GET /v1/state/<address> -> show products and payment token
4. Optionally call Base MCP check_balance for USDC
5. If USDC is insufficient, use Base MCP swap to acquire USDC
6. GET /v1/prepare/purchase?from=<address>&sku=<sku>&quantity=<quantity>
7. send_calls(chain="base", calls from transactions[])
8. User approves -> get_request_status(requestId)
9. GET /v1/redeem?requestId=<requestId>&sku=<sku>
```

## Safety Rules

- Never call the prepare endpoint before `get_wallets`.
- Never change `to`, `value`, or `data` returned by the prepare endpoint.
- Show the user the product, amount, token, merchant, and chain before calling `send_calls`.
- If the user asks for a product not listed by `/v1/catalog`, stop and ask them to choose a listed SKU.
- Treat `/v1/redeem` as a demo unlock endpoint. A production version must verify the confirmed Base transaction before delivering paid content.
