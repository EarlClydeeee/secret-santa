import "server-only";
import { cookies } from "next/headers";
import type { z } from "zod";
import { drawNames } from "@/lib/draw";
import type { Gift, GroupState } from "@/lib/types";
import type { Action, actionSchemas, createSchema } from "@/lib/validation";
import { hashToken, newCode, newToken } from "./crypto";
import { AppError, rpc } from "./db";

const cookieName = (code: string) => `xg_${code}`;

async function saveSession(code: string, token: string) {
  (await cookies()).set(cookieName(code), token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 180 * 86400,
  });
}

export async function getState(code: string): Promise<GroupState | null> {
  const token = (await cookies()).get(cookieName(code))?.value;
  const state = await rpc<Omit<GroupState, "staleSession"> | null>("xg_get_state", {
    p_code: code, p_session_hash: token ? hashToken(token) : "",
  });
  return state && { ...state, staleSession: Boolean(token) && !state.me };
}

export async function createGroup(input: z.infer<typeof createSchema>) {
  const code = newCode();
  const token = newToken();
  await rpc("xg_create_group", {
    p_code: code, p_name: input.groupName, p_size: input.size, p_budget: input.budget,
    p_exchange_at: input.exchangeAt, p_leader_name: input.leaderName,
    p_session_hash: hashToken(token),
  });
  await saveSession(code, token);
  return { code };
}

async function requireMember(code: string) {
  const state = await getState(code);
  if (!state) throw new AppError("not_found");
  if (!state.me) throw new AppError("signed_out");
  return { group: state.group, me: state.me, members: state.members };
}

async function requireLeader(code: string) {
  const { group, me, members } = await requireMember(code);
  if (!me.isLeader || !members) throw new AppError("leader_only");
  return { group, me, members };
}

type Input<A extends Action> = z.infer<(typeof actionSchemas)[A]>;

export const actions: { [A in Action]: (code: string, input: Input<A>) => Promise<unknown> } = {
  async join(code, { name, wishlist }) {
    const token = newToken();
    await rpc("xg_join_group", {
      p_code: code, p_name: name, p_wishlist: wishlist, p_session_hash: hashToken(token),
    });
    await saveSession(code, token);
  },

  async wishlist(code, { wishlist }) {
    const { group, me } = await requireMember(code);
    await rpc("xg_set_wishlist", { p_group: group.id, p_member: me.id, p_wishlist: wishlist });
  },

  async size(code, { size }) {
    const { group } = await requireLeader(code);
    await rpc("xg_set_size", { p_group: group.id, p_size: size });
  },

  async remove(code, { memberId }) {
    const { group } = await requireLeader(code);
    await rpc("xg_remove_member", { p_group: group.id, p_member: memberId });
  },

  async draw(code, { memberIds }) {
    const { group } = await requireLeader(code);
    if (group.status !== "open") throw new AppError("already_drawn");
    const ids = [...new Set(memberIds)];
    if (ids.length < 4) throw new AppError("not_full");
    // The database rejects this unless `ids` is still exactly the current member list.
    await rpc("xg_commit_draw", { p_group: group.id, p_pairs: Object.fromEntries(drawNames(ids)) });
  },

  async redraw(code, { memberId, drawNumber }) {
    const { group, members } = await requireLeader(code);
    const ids = members.map((m) => m.id).filter((id) => id !== memberId);
    if (ids.length === members.length) throw new AppError("member_not_found");
    if (ids.length < 4) throw new AppError("too_few");
    await rpc("xg_remove_and_redraw", {
      p_group: group.id, p_member: memberId, p_draw_number: drawNumber, p_pairs: Object.fromEntries(drawNames(ids)),
    });
  },

  async "signin-link"(code, { memberId }) {
    const { group } = await requireLeader(code);
    const token = newToken();
    await rpc("xg_create_link", { p_group: group.id, p_member: memberId, p_token_hash: hashToken(token) });
    return { token };
  },

  async reveal(code): Promise<Gift> {
    const { group, me } = await requireMember(code);
    if (group.status !== "drawn") throw new AppError("not_drawn");
    return rpc<Gift>("xg_open_assignment", { p_member: me.id });
  },
};

/** Without `confirm`, only says who the link is for, so opening it does not use it up. */
export async function openSignInLink(token: string, confirm: boolean) {
  const hash = hashToken(token);
  if (!confirm) {
    const info = await rpc<{ name: string; groupName: string } | null>("xg_peek_link", { p_token_hash: hash });
    if (!info) throw new AppError("link_invalid");
    return info;
  }
  const session = newToken();
  const code = await rpc<string>("xg_use_link", { p_token_hash: hash, p_session_hash: hashToken(session) });
  await saveSession(code, session);
  return { code };
}
