import { buildPurchase, getState } from "./calldata.mjs";

const demoWallet = "0x2222222222222222222222222222222222222222";
const sku = "image-credits-10";

console.log("USER: Buy me 10 image-generation credits on Base.");
console.log("");

console.log("1. Base MCP onboarding");
console.log("   get_wallets ->", demoWallet);
console.log("");

console.log("2. Plugin read endpoint");
console.log(JSON.stringify(getState(demoWallet), null, 2));
console.log("");

console.log("3. Plugin prepare endpoint");
const prepared = buildPurchase({ from: demoWallet, sku, quantity: 1 });
console.log(JSON.stringify(prepared, null, 2));
console.log("");

console.log("4. Base MCP send_calls payload");
console.log(JSON.stringify(prepared.sendCalls, null, 2));
console.log("");

console.log("5. After approval");
console.log(JSON.stringify({
  get_request_status: {
    requestId: "demo-request-id",
    status: "confirmed"
  },
  redeem: {
    endpoint: `/v1/redeem?requestId=demo-request-id&sku=${sku}`,
    unlocked: true
  }
}, null, 2));
