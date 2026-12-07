export function createDatabasePool(Pool) {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is required");
  }

  return new Pool({ connectionString });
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