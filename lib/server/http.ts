import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { messageFor } from "@/lib/messages";
import { AppError } from "./db";

const STATUS: Record<string, number> = {
  not_found: 404, signed_out: 401, leader_only: 403, bad_origin: 403,
};

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function handle(run: () => Promise<unknown>) {
  try {
    return json((await run()) ?? { ok: true });
  } catch (error) {
    if (error instanceof AppError) {
      return json({ code: error.code, error: messageFor(error.code) }, STATUS[error.code] ?? 409);
    }
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      return json({ code: "invalid", field: issue.path[0], error: issue.message }, 400);
    }
    // Only the message is logged. Request bodies can hold sign-in links and must stay out of logs.
    console.error("Request failed:", error instanceof Error ? error.message : "unknown error");
    return json({ code: "server", error: messageFor("server") }, 500);
  }
}

/** Reads a JSON body and rejects posts sent from other websites. */
export async function readBody(request: NextRequest): Promise<unknown> {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) throw new AppError("bad_origin");
  return request.json().catch(() => ({}));
}
