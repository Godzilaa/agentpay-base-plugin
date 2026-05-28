# AgentPay 3-Minute Video Script

## 0:00-0:20 - Hook

"AI agents can already call tools. But if the next tool costs money, the workflow usually breaks. AgentPay is a custom Base MCP plugin that lets an agent buy API credits with a Base wallet."

Show the repo and plugin file.

## 0:20-0:50 - Plugin Shape

Open `plugins/agentpay.md`.

Point out:

- Onboarding gate: `get_wallets` first.
- Read endpoint: product catalog and merchant details.
- Prepare endpoint: returns unsigned calldata.
- Mapping: returned transactions become Base MCP `send_calls`.

## 0:50-1:30 - Demo Request

Run:

```bash
npm run demo
```

Narrate:

"The user asks the agent to buy image generation credits. The agent detects the wallet, reads the catalog, prepares the purchase, and gets a Base USDC transfer call."

## 1:30-2:10 - API Server

Run:

```bash
npm start
```

Open:

```text
http://localhost:8787/v1/prepare/purchase?from=0x2222222222222222222222222222222222222222&sku=image-credits-10&quantity=1
```

Show the JSON response with `transactions[0].to`, `value`, `data`, and `chainId`.

## 2:10-2:40 - Base MCP Execution

Show the `sendCalls` object.

Narration:

"The plugin never signs. It only prepares calldata. Base MCP owns the approval step: one user approval, one atomic batch, then the agent checks request status."

## 2:40-3:00 - Close

Open:

```text
http://localhost:8787/v1/redeem?requestId=demo-request-id&sku=image-credits-10
```

Narration:

"After confirmation, the paid API unlocks. This is the basic primitive for agent commerce on Base: discover a paid tool, prepare calldata, approve with Base MCP, and continue the workflow."
