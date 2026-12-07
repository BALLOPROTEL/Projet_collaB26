
import "dotenv/config";
import express from "express";
import { initDb, pool } from "./db.js";
import { rabbitConnected, startCatalogConsumer } from "./messaging.js";
import { redisClient, connectRedis } from "./redis.js";

const app = express();
app.disable("x-powered-by");
const port = Number(process.env.PORT ?? 3001);

const CACHE_KEY = "catalog:items";
const CACHE_TTL = 60;

app.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({
      status: "ok",
      service: "catalog-service",
      database: "up",
      rabbitmq: rabbitConnected() ? "up" : "down",
      redis: redisClient.isReady ? "up" : "down"
    });
  } catch {
    res.status(503).json({
      status: "degraded",
      service: "catalog-service",
      database: "down"
    });
  }
});

app.get("/catalog", async (_req, res, next) => {
  try {
    // Check Redis cache
    if (redisClient.isReady) {
      try {
        const cachedCatalog = await redisClient.get(CACHE_KEY);

        if (cachedCatalog) {
          const catalog = JSON.parse(cachedCatalog);
          console.log("CACHE HIT");
          res.setHeader("X-Cache", "HIT");
          return res.json(catalog);
        }
      } catch (error) {
        console.warn("Redis read error:", error.message);
      }
    }

    console.log("CACHE MISS");

    // Retrieve catalog from PostgreSQL
    const { rows } = await pool.query(
      `SELECT id, source, source_id, title, description, price_cents, seller, created_at, has_photo
       FROM catalog_items ORDER BY created_at DESC, id DESC`
    );

    const catalog = rows.map(({ has_photo: hasPhoto, ...item }) => ({
      ...item,
      price: item.price_cents / 100,
      ...(item.source === "listing" && hasPhoto ? { photoUrl: "/api/listings/" + item.source_id + "/photo" } : {})
    }));

    // Store catalog in Redis
    if (redisClient.isReady) {
      try {
        await redisClient.setEx(
          CACHE_KEY,
          CACHE_TTL,
          JSON.stringify(catalog)
        );
      } catch (error) {
        console.warn("Redis write error:", error.message);
      }
    }

    res.setHeader("X-Cache", "MISS");
    res.json(catalog);

  } catch (error) {
    next(error);
  }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({
    error: "Catalog service internal error"
  });
});

await initDb();
await connectRedis();
await startCatalogConsumer();

app.listen(port, () => {
  console.log(`Catalog Service listening on http://localhost:${port}`);
});
