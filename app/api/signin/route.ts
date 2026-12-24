import type { NextRequest } from "next/server";
import { openSignInLink } from "@/lib/server/groups";
import { handle, readBody } from "@/lib/server/http";
import { signInSchema } from "@/lib/validation";

export const POST = (request: NextRequest) =>
  handle(async () => {
    const { token, confirm } = signInSchema.parse(await readBody(request));
    return openSignInLink(token, confirm);
  });
