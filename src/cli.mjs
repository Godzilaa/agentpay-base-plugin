import { buildPurchase, getState } from "./calldata.mjs";

const [, , command, ...args] = process.argv;

function getArg(name, fallback) {
  const prefix = `--${name}=`;
  const found = args.find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

const exampleAddress = "0x2222222222222222222222222222222222222222";

try {
  if (command === "state") {
    const address = getArg("address", exampleAddress);
    console.log(JSON.stringify(getState(address), null, 2));
  } else if (command === "prepare") {
    const from = getArg("from", exampleAddress);
    const sku = getArg("sku", "image-credits-10");
    const quantity = getArg("quantity", "1");
    console.log(JSON.stringify(buildPurchase({ from, sku, quantity }), null, 2));
  } else {
    console.error("Usage:");
    console.error("  npm run state -- --address=0x...");
    console.error("  npm run prepare -- --from=0x... --sku=image-credits-10 --quantity=1");
    process.exit(1);
  }
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
