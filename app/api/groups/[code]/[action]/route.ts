import type { NextRequest } from "next/server";
import { AppError } from "@/lib/server/db";
import { actions } from "@/lib/server/groups";
import { handle, readBody } from "@/lib/server/http";
import { actionSchemas, normalizeCode, type Action } from "@/lib/validation";

type Context = { params: Promise<{ code: string; action: string }> };

export const POST = (request: NextRequest, { params }: Context) =>
  handle(async () => {
    const { code, action } = await params;
    if (!Object.hasOwn(actionSchemas, action)) throw new AppError("not_found");
    const input = actionSchemas[action as Action].parse(await readBody(request));
    const run = actions[action as Action] as (code: string, input: unknown) => Promise<unknown>;
    return run(normalizeCode(code), input);
  });
