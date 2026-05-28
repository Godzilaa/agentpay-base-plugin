import assert from "node:assert/strict";
import { buildPurchase, encodeErc20Transfer, parseUnits } from "./calldata.mjs";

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

console.log("All tests passed.");
