import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Pool } from "pg";

export class AppError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

const store = globalThis as unknown as { xgPool?: Promise<Pool>; xgSupabase?: SupabaseClient };

async function localPool(url: string): Promise<Pool> {
  const { Pool } = await import("pg");
  return new Pool({ connectionString: url, options: "-c role=service_role" });
}

function toError(message: string): Error {
  const match = /APP:([a-z_]+)/.exec(message);
  return match ? new AppError(match[1]) : new Error(`Database error: ${message}`);
}

/** Every database access is a call to one of the xg_* functions in supabase/migrations. */
export async function rpc<T = void>(name: string, args: Record<string, unknown>): Promise<T> {
  const local = process.env.LOCAL_DATABASE_URL;
  if (local && !process.env.VERCEL) {
    const pool = await (store.xgPool ??= localPool(local));
    const keys = Object.keys(args);
    const params = keys.map((key, i) => `${key} => $${i + 1}`).join(", ");
    try {
      const result = await pool.query(`select public.${name}(${params}) as value`, Object.values(args));
      return result.rows[0].value as T;
    } catch (error) {
      throw toError(error instanceof Error ? error.message : "unknown");
    }
  }
  const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) throw new Error("SUPABASE_URL and SUPABASE_SECRET_KEY are required");
  store.xgSupabase ??= createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await store.xgSupabase.rpc(name, args);
  if (error) throw toError(error.message);
  return data as T;
}
