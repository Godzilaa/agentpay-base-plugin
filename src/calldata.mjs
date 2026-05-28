export const BASE_CHAIN_ID = 8453;
export const BASE_CHAIN_NAME = "base";
export const BASE_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

const TRANSFER_SELECTOR = "a9059cbb";

export const merchant = {
  name: "AgentPay Demo Merchant",
  address: "0x1111111111111111111111111111111111111111"
};

export const products = {
  "image-credits-10": {
    sku: "image-credits-10",
    name: "10 image generation credits",
    unitPriceUsdc: "0.25",
    description: "Demo API credits unlocked after Base USDC payment."
  },
  "research-report": {
    sku: "research-report",
    name: "Onchain research report",
    unitPriceUsdc: "1.50",
    description: "Demo paid data product for agent workflows."
  }
};

export function normalizeAddress(address) {
  if (typeof address !== "string" || !/^0x[a-fA-F0-9]{40}$/.test(address)) {
    throw new Error(`Invalid EVM address: ${address}`);
  }

  return address.toLowerCase();
}

export function parseUnits(decimal, decimals = 6) {
  if (typeof decimal !== "string" || !/^\d+(\.\d+)?$/.test(decimal)) {
    throw new Error(`Invalid decimal amount: ${decimal}`);
  }

  const [whole, fraction = ""] = decimal.split(".");
  if (fraction.length > decimals) {
    throw new Error(`Too many decimal places for ${decimals}-decimal token: ${decimal}`);
  }

  const paddedFraction = fraction.padEnd(decimals, "0");
  return BigInt(whole + paddedFraction);
}

export function multiplyDecimal(decimal, quantity, decimals = 6) {
  const units = parseUnits(decimal, decimals);
  return units * BigInt(quantity);
}

export function formatUnits(units, decimals = 6) {
  const base = 10n ** BigInt(decimals);
  const whole = units / base;
  const fraction = (units % base).toString().padStart(decimals, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

export function encodeErc20Transfer(to, amountUnits) {
  const normalizedTo = normalizeAddress(to).slice(2);
  const toWord = normalizedTo.padStart(64, "0");
  const amountWord = amountUnits.toString(16).padStart(64, "0");
  return `0x${TRANSFER_SELECTOR}${toWord}${amountWord}`;
}

export function buildPurchase({ from, sku, quantity = 1 }) {
  const buyer = normalizeAddress(from);
  const product = products[sku];
  const count = Number(quantity);

  if (!product) {
    throw new Error(`Unknown sku: ${sku}`);
  }

  if (!Number.isSafeInteger(count) || count < 1 || count > 100) {
    throw new Error("Quantity must be an integer from 1 to 100");
  }

  const amountUnits = multiplyDecimal(product.unitPriceUsdc, count);
  const data = encodeErc20Transfer(merchant.address, amountUnits);

  return {
    ok: true,
    purchase: {
      from: buyer,
      sku: product.sku,
      quantity: count,
      productName: product.name,
      merchant: merchant.address,
      token: BASE_USDC,
      amountUsdc: formatUnits(amountUnits),
      amountUnits: amountUnits.toString()
    },
    transactions: [
      {
        step: "pay_usdc",
        to: BASE_USDC,
        value: "0x0",
        data,
        chainId: BASE_CHAIN_ID,
        description: `Pay ${formatUnits(amountUnits)} USDC to ${merchant.name}`
      }
    ],
    sendCalls: {
      chain: BASE_CHAIN_NAME,
      calls: [
        {
          to: BASE_USDC,
          value: "0x0",
          data
        }
      ]
    }
  };
}

export function getState(address) {
  const normalized = normalizeAddress(address);

  return {
    ok: true,
    chain: {
      name: BASE_CHAIN_NAME,
      chainId: BASE_CHAIN_ID
    },
    wallet: {
      address: normalized,
      note: "Use Base MCP check_balance before preparing a purchase if the agent needs live token balances."
    },
    merchant,
    paymentToken: {
      symbol: "USDC",
      decimals: 6,
      address: BASE_USDC
    },
    products: Object.values(products)
  };
}
