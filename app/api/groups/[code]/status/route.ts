import { AppError } from "@/lib/server/db";
import { getState } from "@/lib/server/groups";
import { handle } from "@/lib/server/http";
import { normalizeCode } from "@/lib/validation";

export const GET = (_request: Request, { params }: { params: Promise<{ code: string }> }) =>
  handle(async () => {
    const state = await getState(normalizeCode((await params).code));
    if (!state) throw new AppError("not_found");
    return state;
  });
