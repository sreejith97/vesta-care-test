import { Pool, type QueryResult, type QueryResultRow } from "pg";
export * from "./types";

const globalForDb = globalThis as unknown as {
  pgPool: Pool | undefined;
  dbConnectedLogged: boolean | undefined;
};

export function getPool(): Pool {
  if (!globalForDb.pgPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not set");
    }

    const isLocal =
      connectionString.includes("localhost") ||
      connectionString.includes("127.0.0.1");

    const pool = new Pool({
      connectionString,
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
    });

    pool.on("connect", () => {
      if (!globalForDb.dbConnectedLogged) {
        globalForDb.dbConnectedLogged = true;
        console.log("[db] Connected to PostgreSQL");
      }
    });

    pool.on("error", (err) => {
      console.error("[db] PostgreSQL error:", err.message);
    });

    globalForDb.pgPool = pool;
  }

  return globalForDb.pgPool;
}

export function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  return getPool().query<T>(text, params);
}

export async function checkDbConnection(): Promise<boolean> {
  try {
    await query("SELECT 1");
    console.log("[db] Database connection OK");
    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown DB error";
    console.error("[db] Database connection FAILED:", message);
    return false;
  }
}
