import "dotenv/config";

export const config = {
  port: Number(process.env.PORT || 8787),
  host: process.env.HOST || "127.0.0.1",
  publicBaseUrl: process.env.PUBLIC_BASE_URL || `http://127.0.0.1:${process.env.PORT || 8787}`,
  dataDir: process.env.DATA_DIR || ".data",
  merchantAddress: process.env.MERCHANT_ADDRESS || "",
  x402Network: process.env.X402_NETWORK || "eip155:8453",
  x402FacilitatorUrl: process.env.X402_FACILITATOR_URL || "https://facilitator.x402.org",
  openaiApiKey: process.env.OPENAI_API_KEY || "",
  openaiImageModel: process.env.OPENAI_IMAGE_MODEL || "gpt-image-1",
  openaiImageSize: process.env.OPENAI_IMAGE_SIZE || "1024x1024",
  openaiImageQuality: process.env.OPENAI_IMAGE_QUALITY || "low",
  mockProviders: process.env.MOCK_PROVIDERS === "true" || (!process.env.OPENAI_API_KEY && !process.env.MERCHANT_ADDRESS)
};

export function isRealX402Enabled() {
  return /^0x[a-fA-F0-9]{40}$/.test(config.merchantAddress);
}
