import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { newCode, newToken } from "@/lib/server/crypto";
import { rpc } from "@/lib/server/db";
import type { GroupState } from "@/lib/types";

const admin = new pg.Pool({ connectionString: process.env.LOCAL_DATABASE_URL });
beforeAll(async () => { await admin.query("select 1"); });
afterAll(() => admin.end());

async function group(size: number, joined: number) {
  const code = newCode();
  const session = newToken();
  await rpc("xg_create_group", {
    p_code: code, p_name: "Test", p_size: size, p_budget: 500, p_exchange_at: "2030-12-31T19:00:00+08:00",
    p_leader_name: "Ana", p_session_hash: session,
  });
  for (let i = 1; i < joined; i++) await join(code, `M${i}`);
  const load = () => rpc<GroupState>("xg_get_state", { p_code: code, p_session_hash: session });
  const state = await load();
  return { code, id: state.group.id, ids: state.members!.map((m) => m.id), load };
}
const join = (code: string, name: string) =>
  rpc("xg_join_group", { p_code: code, p_name: name, p_wishlist: "", p_session_hash: newToken() });
const pairs = (ids: string[]) => Object.fromEntries(ids.map((id, i) => [id, ids[(i + 1) % ids.length]]));
const codes = (results: PromiseSettledResult<unknown>[]) =>
  results.map((r) => (r.status === "fulfilled" ? "ok" : (r.reason as { code: string }).code)).sort();

describe("races", () => {
  it("lets one of many people take the last spot", async () => {
    const g = await group(4, 3);
    const results = await Promise.allSettled(Array.from({ length: 8 }, (_, i) => join(g.code, `Late${i}`)));
    expect(codes(results)).toEqual([...Array(7).fill("group_full"), "ok"]);
    expect((await g.load()).group.joined).toBe(4);
  });

  it("draws once when several requests arrive together", async () => {
    const g = await group(4, 4);
    const draw = () => rpc("xg_commit_draw", { p_group: g.id, p_pairs: pairs(g.ids) });
    expect(codes(await Promise.allSettled([draw(), draw(), draw(), draw()])))
      .toEqual([...Array(3).fill("already_drawn"), "ok"]);
    expect((await g.load()).group.drawNumber).toBe(1);
  });

});

describe("draw rules", () => {
  it("refuses a draw where someone has themselves or a name repeats", async () => {
    const g = await group(4, 4);
    const [a, b, c, d] = g.ids;
    for (const bad of [{ [a]: a, [b]: c, [c]: d, [d]: b }, { [a]: b, [b]: a, [c]: a, [d]: c }]) {
      await expect(rpc("xg_commit_draw", { p_group: g.id, p_pairs: bad })).rejects.toThrow();
    }
    expect((await g.load()).group.status).toBe("open");
  });

  it("refuses a stale list or a group that is not full", async () => {
    const g = await group(5, 4);
    await expect(rpc("xg_commit_draw", { p_group: g.id, p_pairs: pairs(g.ids) })).rejects.toMatchObject({ code: "not_full" });
    await join(g.code, "New");
    await expect(rpc("xg_commit_draw", { p_group: g.id, p_pairs: pairs(g.ids) })).rejects.toMatchObject({ code: "list_changed" });
    expect((await g.load()).group.status).toBe("open");
  });

  it("closes joining, removal and size changes after the draw", async () => {
    const g = await group(4, 4);
    await rpc("xg_commit_draw", { p_group: g.id, p_pairs: pairs(g.ids) });
    expect(codes(await Promise.allSettled([
      join(g.code, "Late"),
      rpc("xg_remove_member", { p_group: g.id, p_member: g.ids[1] }),
      rpc("xg_set_size", { p_group: g.id, p_size: 9 }),
    ]))).toEqual(Array(3).fill("already_drawn"));
  });

  it("redraws once, clears opened marks and keeps at least 4", async () => {
    const g = await group(5, 5);
    await rpc("xg_commit_draw", { p_group: g.id, p_pairs: pairs(g.ids) });
    await rpc("xg_open_assignment", { p_member: g.ids[0] });
    const redraw = (gone: number, draw: number, left: string[]) =>
      rpc("xg_remove_and_redraw", { p_group: g.id, p_member: g.ids[gone], p_draw_number: draw, p_pairs: pairs(left) });
    const left = g.ids.slice(0, 4);
    expect(codes(await Promise.allSettled([redraw(4, 1, left), redraw(4, 1, left)]))).toEqual(["list_changed", "ok"]);
    const { group: after } = await g.load();
    expect(after).toMatchObject({ size: 4, joined: 4, opened: 0, drawNumber: 2 });
    await expect(redraw(3, 2, left.slice(0, 3))).rejects.toMatchObject({ code: "too_few" });
    expect((await g.load()).group.joined).toBe(4);
  });

  it("never removes the leader and blocks repeated names", async () => {
    const g = await group(5, 2);
    await expect(rpc("xg_remove_member", { p_group: g.id, p_member: g.ids[0] })).rejects.toMatchObject({ code: "member_not_found" });
    await expect(join(g.code, "aNA")).rejects.toMatchObject({ code: "name_taken" });
  });
});

describe("sign-in link", () => {
  it("works once, expires, and leaves a notice", async () => {
    const g = await group(4, 2);
    const make = async () => {
      const hash = newToken();
      await rpc("xg_create_link", { p_group: g.id, p_member: g.ids[1], p_token_hash: hash });
      return hash;
    };
    const use = (hash: string) => rpc<string>("xg_use_link", { p_token_hash: hash, p_session_hash: newToken() });
    const replaced = await make();
    const first = await make();
    await expect(use(replaced)).rejects.toMatchObject({ code: "link_invalid" });
    expect(codes(await Promise.allSettled([use(first), use(first)]))).toEqual(["link_invalid", "ok"]);
    const row = await admin.query("select link_used_at from members where id = $1", [g.ids[1]]);
    expect(row.rows[0].link_used_at).toBeTruthy();
    const old = await make();
    await admin.query("update access_tokens set expires_at = now() - interval '1 minute' where token_hash = $1", [old]);
    await expect(use(old)).rejects.toMatchObject({ code: "link_invalid" });
  });
});

describe("public access", () => {
  it.each(["anon", "authenticated"])("gives %s no tables and no functions", async (role) => {
    const client = await admin.connect();
    try {
      await client.query(`set role ${role}`);
      for (const table of ["groups", "members", "assignments", "access_tokens"]) {
        await expect(client.query(`select * from public.${table}`)).rejects.toThrow(/permission denied/);
      }
      await expect(client.query("select public.xg_open_assignment($1)", [randomUUID()])).rejects.toThrow(/permission denied/);
      await client.query("reset role");
      const open = await client.query(
        `select proname from pg_proc where proname like 'xg\\_%' and has_function_privilege($1, oid, 'execute')`, [role]);
      expect(open.rows).toEqual([]);
    } finally {
      client.release(true);
    }
  });
});
