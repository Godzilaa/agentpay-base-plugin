import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";

export const JOB_STATUSES = Object.freeze({
  QUOTED: "quoted",
  AWAITING_PAYMENT: "awaiting_payment",
  PAID: "paid",
  RUNNING: "running",
  SUCCEEDED: "succeeded",
  FAILED: "failed",
  REFUNDABLE: "refundable",
  REFUNDED: "refunded"
});

export class JobStore {
  constructor({ dataDir, publicBaseUrl }) {
    this.dataDir = dataDir;
    this.publicBaseUrl = publicBaseUrl.replace(/\/$/, "");
    this.filePath = path.join(dataDir, "jobs.json");
    this.jobs = new Map();
  }

  async load() {
    await mkdir(this.dataDir, { recursive: true });

    try {
      const raw = await readFile(this.filePath, "utf8");
      const parsed = JSON.parse(raw);
      this.jobs = new Map(Object.entries(parsed.jobs || {}));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      await this.persist();
    }
  }

  async persist() {
    await mkdir(this.dataDir, { recursive: true });
    const payload = {
      jobs: Object.fromEntries(this.jobs)
    };
    await writeFile(this.filePath, JSON.stringify(payload, null, 2));
  }

  async createQuote({ adapter, input, idempotencyKey }) {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + adapter.quoteTtlSeconds * 1000);
    const inputHash = createHash("sha256").update(JSON.stringify(input)).digest("hex");

    if (idempotencyKey) {
      const existing = [...this.jobs.values()].find((job) => (
        job.adapterId === adapter.id &&
        job.idempotencyKey === idempotencyKey &&
        job.inputHash === inputHash &&
        !["failed", "refunded"].includes(job.status)
      ));

      if (existing) return existing;
    }

    const job = {
      id: `job_${randomUUID().replaceAll("-", "").slice(0, 18)}`,
      adapterId: adapter.id,
      provider: adapter.provider,
      action: adapter.action,
      status: JOB_STATUSES.AWAITING_PAYMENT,
      priceUsdc: adapter.priceUsdc,
      maxPaymentUsdc: adapter.priceUsdc,
      input,
      inputHash,
      idempotencyKey: idempotencyKey || null,
      payUrl: `${this.publicBaseUrl}/x402/jobs/:jobId/execute`,
      concretePayUrl: "",
      result: null,
      error: null,
      retryCount: 0,
      maxRetries: adapter.maxRetries,
      payment: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      expiresAt: expiresAt.toISOString()
    };

    job.concretePayUrl = `${this.publicBaseUrl}/x402/jobs/${job.id}/execute`;
    this.jobs.set(job.id, job);
    await this.persist();
    return job;
  }

  get(id) {
    return this.jobs.get(id) || null;
  }

  async update(id, patch) {
    const job = this.get(id);
    if (!job) return null;

    const updated = {
      ...job,
      ...patch,
      updatedAt: new Date().toISOString()
    };

    this.jobs.set(id, updated);
    await this.persist();
    return updated;
  }

  list() {
    return [...this.jobs.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
}
