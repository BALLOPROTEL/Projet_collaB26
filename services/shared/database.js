export function createDatabasePool(Pool) {
  const { DATABASE_URL, PGHOST, PGDATABASE, PGUSER, PGPASSWORD, PGPORT = "5432" } = process.env;
  if (DATABASE_URL) return new Pool({ connectionString: DATABASE_URL });

  if (!PGHOST || !PGDATABASE || !PGUSER || !PGPASSWORD) {
    throw new Error("DATABASE_URL or complete PGHOST, PGDATABASE, PGUSER and PGPASSWORD configuration is required");
  }
  const port = Number(PGPORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PGPORT must be a valid TCP port");
  }
  return new Pool({ host: PGHOST, database: PGDATABASE, user: PGUSER, password: PGPASSWORD, port });
}

export async function initializeDatabase(pool, name, initialize) {
  for (let attempt = 1; attempt <= 30; attempt += 1) {
    try {
      await pool.query("SELECT 1");
      await initialize();
      return;
    } catch (error) {
      if (attempt === 30) {
        throw error;
      }

      console.log(`${name} DB not ready (attempt ${attempt}/30)...`);

      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }
}