import { Pool, type QueryResultRow } from "pg";
import { getFirebaseDatabaseUrl } from "@/lib/firebase/env";

let pool: Pool | null = null;

function shouldUseSsl(connectionString: string): boolean {
  return (
    process.env.FIREBASE_DATABASE_SSL === "true" ||
    connectionString.includes("sslmode=require")
  );
}

export function firebaseSqlPool(): Pool {
  if (pool) return pool;
  const connectionString = getFirebaseDatabaseUrl();
  pool = new Pool({
    connectionString,
    ssl: shouldUseSsl(connectionString) ? { rejectUnauthorized: false } : undefined,
    max: 5,
  });
  return pool;
}

export async function sql<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const result = await firebaseSqlPool().query<T>(text, params);
  return result.rows;
}

export async function sqlOne<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await sql<T>(text, params);
  return rows[0] ?? null;
}
