// Runs a command against a throwaway Postgres with the real migrations applied.
// Usage: node tests/with-db.mjs <command> [args]. Set PG_BIN if Postgres is not on PATH.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";

const windowsBin = "C:/Program Files/PostgreSQL/17/bin";
const bin = process.env.PG_BIN ?? (existsSync(windowsBin) ? windowsBin : "");
const tool = (name) => (bin ? join(bin, name) : name);
const freePort = () => new Promise((resolve) => {
  const server = createServer().listen(0, "127.0.0.1", () => {
    const { port } = server.address();
    server.close(() => resolve(port));
  });
});

const dir = mkdtempSync(join(tmpdir(), "xg-test-db-"));
const data = join(dir, "data");
const port = await freePort();
let code = 1;
let started = false;
try {
  execFileSync(tool("initdb"), ["-D", data, "-U", "postgres", "-A", "trust", "-E", "UTF8", "--no-sync"], { stdio: "ignore" });
  execFileSync(tool("pg_ctl"), ["-D", data, "-l", join(dir, "log"), "-w", "-o", `-p ${port} -c listen_addresses=127.0.0.1 -c fsync=off`, "start"], { stdio: "ignore" });
  started = true;
  const url = `postgres://postgres@127.0.0.1:${port}/postgres`;
  const client = new pg.Client(url);
  await client.connect();
  // Same roles and default grants as an existing Supabase project, so the revokes are really tested.
  await client.query(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`);
  for (const file of readdirSync("supabase/migrations").sort()) {
    await client.query(readFileSync(join("supabase/migrations", file), "utf8"));
  }
  await client.end();

  const env = {
    ...process.env, LOCAL_DATABASE_URL: url, APP_PORT: String(await freePort()),
  };
  const child = spawn(process.argv.slice(2).join(" "), { stdio: "inherit", shell: true, env });
  code = await new Promise((resolve) => child.on("exit", (c) => resolve(c ?? 1)));
} finally {
  if (started) execFileSync(tool("pg_ctl"), ["-D", data, "-m", "immediate", "-w", "stop"], { stdio: "ignore" });
  rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
}
process.exit(code);
