

import pg from "pg";
import {
  createDatabasePool,
  initializeDatabase
} from "../../shared/database.js";

export const pool = createDatabasePool(pg.Pool);

export async function initDb() {
  await initializeDatabase(pool, "Listing", async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS listings (
        id SERIAL PRIMARY KEY,
        title VARCHAR(120) NOT NULL,
        description TEXT NOT NULL,
        price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
        seller VARCHAR(80) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await pool.query(
      "ALTER TABLE listings ADD COLUMN IF NOT EXISTS photo BYTEA"
    );
  });
}
