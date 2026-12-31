import { Pool, type QueryResult, type QueryResultRow } from "pg";

export const INTENT_TAGS = ["pricing", "booking", "complaint", "other"] as const;
export type IntentTag = (typeof INTENT_TAGS)[number];

export const AI_STATUSES = ["pending", "completed", "failed"] as const;
export type AiStatus = (typeof AI_STATUSES)[number];

export interface Enquiry {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  message: string;
  intent_tag: IntentTag | null;
  draft_reply: string | null;
  ai_status: AiStatus;
  ai_error: string | null;
  created_at: string;
}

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
