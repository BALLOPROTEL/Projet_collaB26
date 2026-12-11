import "dotenv/config";
import cors from "cors";
import express from "express";
import crypto from "node:crypto";
import { noStore } from "../../shared/http-cache.js";

const app = express();
app.disable("x-powered-by");
app.set("json escape", true);
const port = Number(process.env.PORT ?? 3000);
const catalogUrl = process.env.CATALOG_SERVICE_URL ?? "http://localhost:3001";
const listingUrl = process.env.LISTING_SERVICE_URL ?? "http://localhost:3002";
const corsOrigin = process.env.CORS_ORIGIN ?? "http://localhost:5173";

app.use(cors({ origin: corsOrigin }));
app.get(["/api/me", "/api/admin/stats"], noStore);
app.post("/api/listings", noStore);
app.use(express.json());

function headersFor(req) {
  const headers = { "x-correlation-id": req.headers["x-correlation-id"] ?? crypto.randomUUID() };
  if (req.headers.authorization) headers.authorization = req.headers.authorization;
  if (req.headers["content-type"]) headers["content-type"] = req.headers["content-type"];
  return headers;
}

async function proxy(req, res, target, { photo = false } = {}) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    const response = await fetch(target, {
      method: req.method,
      headers: headersFor(req),
      body: ["GET", "HEAD"].includes(req.method) ? undefined : JSON.stringify(req.body ?? {})
    });
    if (photo && response.ok) {
      if (response.headers.get("content-type") !== "image/webp") {
        await response.body?.cancel();
        return res.status(502).json({ error: "Unexpected photo format" });
      }
      const bytes = Buffer.from(await response.arrayBuffer());
      res.setHeader("Content-Type", "image/webp");
      res.setHeader("Cache-Control", "public, max-age=3600");
      return res.status(response.status).send(bytes);
    }
    // The photo endpoint returns a plain-text 404 when no image exists.
    if (photo && response.status === 404) {
      await response.body?.cancel();
      return res.status(404).json({ error: "Photo not found" });
    }
    if ([204, 205, 304].includes(response.status)) {
      return res.status(response.status).end();
    }
    const contentType = response.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
    if (contentType !== "application/json") {
      await response.body?.cancel();
      return res.status(502).json({ error: "Unexpected upstream content type" });
    }
    if (req.method === "HEAD") {
      return res.status(response.status).type("application/json").end();
    }
    const body = await response.json().catch(() => undefined);
    if (body === undefined) {
      return res.status(502).json({ error: "Invalid upstream JSON" });
    }
    return res.status(response.status).json(body);
  } catch (error) {
    console.error("Gateway proxy error:", error.message);
    res.status(502).json({ error: "Upstream service unavailable" });
  }
}

async function serviceHealth(name, url) {
  try {
    const response = await fetch(url);
    return { name, ok: response.ok, status: response.status };
  } catch {
    return { name, ok: false, status: 0 };
  }
}

app.get("/api/health", async (_req, res) => {
  const services = await Promise.all([
    serviceHealth("catalog-service", `${catalogUrl}/health`),
    serviceHealth("listing-service", `${listingUrl}/health`)
  ]);
  const ok = services.every((service) => service.ok);
  res.status(ok ? 200 : 503).json({
    status: ok ? "ok" : "degraded",
    service: "api-gateway",
    services
  });
});

app.get("/api/catalog", (req, res) => proxy(req, res, `${catalogUrl}/catalog`));
app.get("/api/listings", (req, res) => proxy(req, res, `${listingUrl}/listings`));
app.post("/api/listings", (req, res) => proxy(req, res, `${listingUrl}/listings`));
app.get("/api/listings/:id/photo", (req, res) => {
  const { id } = req.params;
  if (!/^[1-9][0-9]{0,9}$/.test(id)) return res.sendStatus(404);
  return proxy(req, res, listingUrl + "/listings/" + id + "/photo", { photo: true });
});
app.get("/api/me", (req, res) => proxy(req, res, `${listingUrl}/me`));
app.get("/api/admin/stats", (req, res) => proxy(req, res, `${listingUrl}/admin/stats`));

app.use((_req, res) => res.status(404).json({ error: "Gateway route not found" }));

export const server = app.listen(port, () => {
  console.log(`Collector API Gateway listening on http://localhost:${port}`);
});
