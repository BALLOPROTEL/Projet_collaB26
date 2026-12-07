
import test from "node:test";
import assert from "node:assert/strict";

import {
  createDatabasePool,
  initializeDatabase
} from "./database.js";

process.env.DATABASE_URL = "postgresql://localhost/test";

test("Database pool uses DATABASE_URL", () => {
  class FakePool {
    constructor(options) {
      this.options = options;
    }
  }

  const pool = createDatabasePool(FakePool);

  assert.equal(
    pool.options.connectionString,
    process.env.DATABASE_URL
  );
});

test("Database pool rejects missing DATABASE_URL", () => {
  const previous = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;

  try {
    assert.throws(
      () => createDatabasePool(class {}),
      /DATABASE_URL/
    );
  } finally {
    process.env.DATABASE_URL = previous;
  }
});

test("Database initialization succeeds", async () => {
  const queries = [];
  let initialized = false;

  const pool = {
    query: async (sql) => {
      queries.push(sql);
    }
  };

  await initializeDatabase(pool, "Test", async () => {
    initialized = true;
  });

  assert.deepEqual(queries, ["SELECT 1"]);
  assert.equal(initialized, true);
});

test("Database initialization retries", async (t) => {
  let attempts = 0;

  t.mock.method(globalThis, "setTimeout", (callback) => {
    callback();
  });

  const pool = {
    query: async () => {
      attempts += 1;

      if (attempts === 1) {
        throw new Error("Database unavailable");
      }
    }
  };

  await initializeDatabase(pool, "Test", async () => {});

  assert.equal(attempts, 2);
});

test("Database initialization fails after 30 attempts", async (t) => {
  let attempts = 0;

  t.mock.method(globalThis, "setTimeout", (callback) => {
    callback();
  });

  const pool = {
    query: async () => {
      attempts += 1;
      throw new Error("Database unavailable");
    }
  };

  await assert.rejects(
    initializeDatabase(pool, "Test", async () => {}),
    /Database unavailable/
  );

  assert.equal(attempts, 30);
});

test("Listing database initialization", async (t) => {
  const { pool, initDb } = await import(
    "../listing-service/src/db.js"
  );

  const query = t.mock.method(pool, "query", async () => ({
    rows: []
  }));

  await initDb();

  assert.equal(query.mock.callCount(), 3);
});

test("Catalog database initialization and seed", async (t) => {
  const { pool, initDb } = await import(
    "../catalog-service/src/db.js"
  );

  const query = t.mock.method(pool, "query", async () => ({
    rows: [{ count: 0 }]
  }));

  await initDb();

  assert.equal(query.mock.callCount(), 7);
});

test("Legacy API database initialization", async (t) => {
  const { pool, initDb } = await import(
    "../../apps/api/src/db.js"
  );

  const query = t.mock.method(pool, "query", async () => ({
    rows: [{ count: 0 }]
  }));

  await initDb();

  assert.equal(query.mock.callCount(), 4);
});
