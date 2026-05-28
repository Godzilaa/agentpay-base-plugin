import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { Buffer } from "node:buffer";
import OpenAI from "openai";
import { z } from "zod";
import { config } from "../config.mjs";

const inputSchema = z.object({
  prompt: z.string().trim().min(3).max(2000),
  size: z.enum(["1024x1024", "1024x1536", "1536x1024"]).optional(),
  quality: z.enum(["low", "medium", "high", "auto"]).optional()
});

export const openaiImageAdapter = {
  id: "openai.image",
  provider: "openai",
  action: "image",
  title: "OpenAI GPT Image Generation",
  description: "Generate one image through OpenAI after an x402 payment.",
  method: "POST",
  path: "/quote/openai/image",
  executePathTemplate: "/x402/jobs/:jobId/execute",
  priceUsdc: "0.05",
  quoteTtlSeconds: 10 * 60,
  maxRetries: 1,
  inputJsonSchema: {
    type: "object",
    required: ["prompt"],
    properties: {
      prompt: {
        type: "string",
        minLength: 3,
        maxLength: 2000
      },
      size: {
        type: "string",
        enum: ["1024x1024", "1024x1536", "1536x1024"]
      },
      quality: {
        type: "string",
        enum: ["low", "medium", "high", "auto"]
      }
    },
    additionalProperties: false
  },
  parse(input) {
    return inputSchema.parse(input);
  },
  async health() {
    return {
      ok: Boolean(config.openaiApiKey || config.mockProviders),
      provider: "openai",
      mock: config.mockProviders,
      reason: config.openaiApiKey || config.mockProviders ? null : "OPENAI_API_KEY is not configured"
    };
  },
  async run({ input, jobId, dataDir }) {
    if (config.mockProviders) {
      const resultDir = path.join(dataDir, "results");
      await mkdir(resultDir, { recursive: true });
      const fileName = `${jobId}.svg`;
      const filePath = path.join(resultDir, fileName);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <rect width="1024" height="1024" fill="#0052ff"/>
  <rect x="92" y="96" width="840" height="832" rx="48" fill="#ffffff" opacity="0.94"/>
  <text x="512" y="382" text-anchor="middle" font-family="Arial, sans-serif" font-size="54" font-weight="700" fill="#111827">AgentPay Mock Image</text>
  <text x="512" y="470" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" fill="#374151">Paid job: ${jobId}</text>
  <text x="512" y="548" text-anchor="middle" font-family="Arial, sans-serif" font-size="25" fill="#4b5563">${escapeXml(input.prompt.slice(0, 72))}</text>
  <text x="512" y="846" text-anchor="middle" font-family="Arial, sans-serif" font-size="28" fill="#0052ff">x402 wrapper demo</text>
</svg>`;
      await writeFile(filePath, svg);

      return {
        type: "image",
        provider: "openai",
        model: "mock",
        file: `/results/${fileName}`,
        prompt: input.prompt,
        mock: true
      };
    }

    if (!config.openaiApiKey) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const client = new OpenAI({ apiKey: config.openaiApiKey });
    const response = await client.images.generate({
      model: config.openaiImageModel,
      prompt: input.prompt,
      size: input.size || config.openaiImageSize,
      quality: input.quality || config.openaiImageQuality,
      n: 1
    });

    const image = response.data?.[0];
    if (!image) {
      throw new Error("OpenAI returned no image data");
    }

    if (image.b64_json) {
      const resultDir = path.join(dataDir, "results");
      await mkdir(resultDir, { recursive: true });
      const fileName = `${jobId}.png`;
      const filePath = path.join(resultDir, fileName);
      await writeFile(filePath, Buffer.from(image.b64_json, "base64"));

      return {
        type: "image",
        provider: "openai",
        model: config.openaiImageModel,
        file: `/results/${fileName}`,
        revisedPrompt: image.revised_prompt || null,
        usage: response.usage || null
      };
    }

    if (image.url) {
      return {
        type: "image",
        provider: "openai",
        model: config.openaiImageModel,
        url: image.url,
        revisedPrompt: image.revised_prompt || null,
        usage: response.usage || null
      };
    }

    throw new Error("OpenAI response did not include b64_json or url");
  }
};

function escapeXml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
