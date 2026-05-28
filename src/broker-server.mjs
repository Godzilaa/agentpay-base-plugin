import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { paymentMiddleware, x402ResourceServer } from "@x402/express";
import { HTTPFacilitatorClient } from "@x402/core/server";
import { ExactEvmScheme } from "@x402/evm/exact/server";
import { config, isRealX402Enabled } from "./config.mjs";
import { JobStore, JOB_STATUSES } from "./job-store.mjs";
import { getAdapter, getAdapterById, listAdapters } from "./providers/index.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

function publicJob(job) {
  if (!job) return null;
  const { input, ...safe } = job;
  return {
    ...safe,
    inputPreview: {
      prompt: typeof input?.prompt === "string" ? input.prompt.slice(0, 160) : undefined
    }
  };
}

function jsonError(res, status, message, extra = {}) {
  res.status(status).json({
    ok: false,
    error: message,
    ...extra
  });
}

export async function createBrokerApp() {
  const app = express();
  const store = new JobStore({
    dataDir: path.resolve(projectRoot, config.dataDir),
    publicBaseUrl: config.publicBaseUrl
  });

  await store.load();

  app.use(express.json({ limit: "1mb" }));
  app.use("/results", express.static(path.resolve(projectRoot, config.dataDir, "results")));

  app.get("/health", async (_req, res) => {
    const adapters = await Promise.all(listAdapters().map(async (adapterInfo) => {
      const adapter = getAdapterById(adapterInfo.id);
      const health = await adapter.health();
      return {
        ...adapterInfo,
        health
      };
    }));

    res.json({
      ok: true,
      service: "agentpay-x402-broker",
      x402: {
        enabled: isRealX402Enabled(),
        network: config.x402Network,
        facilitatorUrl: config.x402FacilitatorUrl
      },
      adapters
    });
  });

  app.get("/catalog", (_req, res) => {
    res.json({
      ok: true,
      tools: listAdapters().map((adapter) => ({
        ...adapter,
        quoteUrl: `${config.publicBaseUrl}${adapter.quotePath}`,
        executeUrlTemplate: `${config.publicBaseUrl}${adapter.executePathTemplate}`
      }))
    });
  });

  app.post("/quote/:provider/:action", async (req, res) => {
    const adapter = getAdapter(req.params.provider, req.params.action);
    if (!adapter) {
      jsonError(res, 404, "Unknown provider/action");
      return;
    }

    const health = await adapter.health();
    if (!health.ok) {
      jsonError(res, 503, "Provider unavailable before payment", { health });
      return;
    }

    let input;
    try {
      input = adapter.parse(req.body || {});
    } catch (error) {
      jsonError(res, 400, "Invalid input", { details: error.issues || error.message });
      return;
    }

    const job = await store.createQuote({
      adapter,
      input,
      idempotencyKey: req.header("Idempotency-Key") || req.body?.idempotencyKey
    });

    res.status(201).json({
      ok: true,
      job: publicJob(job),
      x402: {
        url: job.concretePayUrl,
        method: "POST",
        maxPayment: job.maxPaymentUsdc,
        body: {
          jobId: job.id
        },
        note: "Call Base MCP initiate_x402_request with this URL, POST body, and maxPayment. Then call complete_x402_request after approval."
      }
    });
  });

  app.get("/jobs", (_req, res) => {
    res.json({
      ok: true,
      jobs: store.list().map(publicJob)
    });
  });

  app.get("/jobs/:jobId", (req, res) => {
    const job = store.get(req.params.jobId);
    if (!job) {
      jsonError(res, 404, "Job not found");
      return;
    }

    res.json({
      ok: true,
      job: publicJob(job)
    });
  });

  if (isRealX402Enabled()) {
    const facilitatorClient = new HTTPFacilitatorClient({ url: config.x402FacilitatorUrl });
    const resourceServer = new x402ResourceServer(facilitatorClient)
      .register(config.x402Network, new ExactEvmScheme());

    app.use(
      paymentMiddleware(
        {
          "POST /x402/jobs/*": {
            accepts: {
              scheme: "exact",
              price: async (context) => {
                const jobId = context.path.split("/").at(-2);
                const job = store.get(jobId);
                return job ? `$${job.priceUsdc}` : "$999999";
              },
              network: config.x402Network,
              payTo: config.merchantAddress,
              maxTimeoutSeconds: 120
            },
            description: "Execute a paid AgentPay API job"
          }
        },
        resourceServer,
        {
          appName: "AgentPay Universal x402 Wrapper",
          testnet: config.x402Network !== "eip155:8453"
        },
        undefined,
        false
      )
    );
  }

  app.post("/x402/jobs/:jobId/execute", async (req, res) => {
    const job = store.get(req.params.jobId);
    if (!job) {
      jsonError(res, 404, "Job not found");
      return;
    }

    if (new Date(job.expiresAt).getTime() < Date.now()) {
      const expired = await store.update(job.id, {
        status: JOB_STATUSES.FAILED,
        error: "Quote expired before payment"
      });
      res.status(409).json({ ok: false, job: publicJob(expired), error: "Quote expired" });
      return;
    }

    if (job.status === JOB_STATUSES.SUCCEEDED) {
      res.json({ ok: true, job: publicJob(job), result: job.result });
      return;
    }

    if (![JOB_STATUSES.AWAITING_PAYMENT, JOB_STATUSES.PAID, JOB_STATUSES.REFUNDABLE].includes(job.status)) {
      jsonError(res, 409, `Job is not executable from status ${job.status}`, { job: publicJob(job) });
      return;
    }

    const adapter = getAdapterById(job.adapterId);
    if (!adapter) {
      jsonError(res, 500, "Adapter missing");
      return;
    }

    const markedPaid = await store.update(job.id, {
      status: JOB_STATUSES.PAID,
      payment: {
        mode: isRealX402Enabled() ? "x402" : "local-demo",
        paidAt: new Date().toISOString()
      }
    });

    await store.update(job.id, { status: JOB_STATUSES.RUNNING });

    try {
      const result = await adapter.run({
        input: job.input,
        jobId: job.id,
        dataDir: path.resolve(projectRoot, config.dataDir)
      });

      const succeeded = await store.update(job.id, {
        status: JOB_STATUSES.SUCCEEDED,
        result,
        error: null
      });

      res.json({
        ok: true,
        job: publicJob(succeeded),
        result
      });
    } catch (error) {
      const failedStatus = markedPaid.retryCount < job.maxRetries
        ? JOB_STATUSES.REFUNDABLE
        : JOB_STATUSES.FAILED;

      const failed = await store.update(job.id, {
        status: failedStatus,
        retryCount: job.retryCount + 1,
        error: error.message,
        refund: {
          amountUsdc: job.priceUsdc,
          reason: "Upstream provider failed after payment",
          policy: "Retry the same job or issue an offchain credit/refund."
        }
      });

      res.status(502).json({
        ok: false,
        job: publicJob(failed),
        error: "Provider failed after payment",
        retryUrl: `${config.publicBaseUrl}/x402/jobs/${job.id}/execute`
      });
    }
  });

  return { app, store };
}

export async function startBrokerServer() {
  const { app } = await createBrokerApp();
  return new Promise((resolve, reject) => {
    const server = app.listen(config.port, config.host, () => {
      console.log(`AgentPay x402 broker listening on http://${config.host}:${config.port}`);
      console.log(`Catalog: http://${config.host}:${config.port}/catalog`);
      console.log(`x402 mode: ${isRealX402Enabled() ? "real" : "local-demo"}`);
      resolve(server);
    });
    server.on("error", reject);
  });
}
