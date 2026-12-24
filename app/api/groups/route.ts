import type { NextRequest } from "next/server";
import { createGroup } from "@/lib/server/groups";
import { handle, readBody } from "@/lib/server/http";
import { createSchema } from "@/lib/validation";

export const POST = (request: NextRequest) =>
  handle(async () => createGroup(createSchema.parse(await readBody(request))));
