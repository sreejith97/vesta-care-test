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

    globalForDb.pgPool = new Pool({
      connectionString,
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
    });
  }

  return globalForDb.pgPool;
}

export function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  return getPool().query<T>(text, params);
}
