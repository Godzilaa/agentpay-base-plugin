import { createBrokerApp } from "./broker-server.mjs";

const { app } = await createBrokerApp();
const server = app.listen(0, "127.0.0.1");

await new Promise((resolve) => server.once("listening", resolve));
const { port } = server.address();
const base = `http://127.0.0.1:${port}`;

async function request(path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: { "content-type": "application/json", ...(options.headers || {}) }
  });
  const json = await response.json();
  return { status: response.status, json };
}

console.log("USER: Wrap OpenAI image generation as an x402-paid agent tool.");
console.log("");

const catalog = await request("/catalog");
console.log("1. Tool catalog");
console.log(JSON.stringify(catalog.json, null, 2));
console.log("");

const quote = await request("/quote/openai/image", {
  method: "POST",
  body: JSON.stringify({
    prompt: "A Base-blue robot buying an image-generation API call with USDC"
  }),
  headers: {
    "Idempotency-Key": `demo-openai-image-${Date.now()}`
  }
});

console.log("2. Quote creates a payable job");
console.log(JSON.stringify(quote.json, null, 2));
console.log("");

console.log("3. Agent would call Base MCP");
console.log(JSON.stringify({
  tool: "initiate_x402_request",
  args: quote.json.x402
}, null, 2));
console.log("");

console.log("4. Local demo execution without real x402/OpenAI credentials");
console.log("   In real mode, Base MCP complete_x402_request replays the paid request.");
const execute = await request(`/x402/jobs/${quote.json.job.id}/execute`, {
  method: "POST",
  body: JSON.stringify({
    jobId: quote.json.job.id
  })
});
console.log(JSON.stringify(execute.json, null, 2));
console.log("");

console.log("5. Poll the job receipt");
const receipt = await request(`/jobs/${quote.json.job.id}`);
console.log(JSON.stringify(receipt.json, null, 2));
console.log("");

server.close();
