import { openaiImageAdapter } from "./openai-image.mjs";

const adapters = new Map([
  [openaiImageAdapter.id, openaiImageAdapter],
  [`${openaiImageAdapter.provider}.${openaiImageAdapter.action}`, openaiImageAdapter]
]);

export function getAdapter(provider, action) {
  return adapters.get(`${provider}.${action}`) || null;
}

export function getAdapterById(id) {
  return adapters.get(id) || null;
}

export function listAdapters() {
  return [...new Set(adapters.values())].map((adapter) => ({
    id: adapter.id,
    title: adapter.title,
    description: adapter.description,
    provider: adapter.provider,
    action: adapter.action,
    method: adapter.method,
    quotePath: adapter.path,
    executePathTemplate: adapter.executePathTemplate,
    priceUsdc: adapter.priceUsdc,
    inputJsonSchema: adapter.inputJsonSchema
  }));
}
