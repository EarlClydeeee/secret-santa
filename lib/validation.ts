import { z } from "zod";

const text = (max: number, label: string) =>
  z.string().trim().transform((s) => s.replace(/\s+/g, " "))
    .pipe(z.string().min(1, `Enter ${label}.`).max(max, `Keep ${label} under ${max + 1} characters.`));

const personName = text(24, "your name");
const wishlist = z.string().trim().max(500, "Keep your wishlist under 501 characters.");
const size = z.number().int().min(4, "You need at least 4 people.").max(50, "The limit is 50 people.");
const id = z.uuid();

export const createSchema = z.object({
  groupName: text(40, "a group name"),
  leaderName: personName,
  size,
  budget: z.number("Enter a gift budget.").int("Use whole pesos.").min(1, "Enter a gift budget.").max(1_000_000, "That budget is too large."),
  exchangeAt: z.iso.datetime({ offset: true, error: "Pick the exchange day." })
    .refine((v) => new Date(v).getTime() > Date.now(), "Pick a day in the future."),
});

export const actionSchemas = {
  join: z.object({ name: personName, wishlist }),
  wishlist: z.object({ wishlist }),
  size: z.object({ size }),
  remove: z.object({ memberId: id }),
  draw: z.object({ memberIds: z.array(id).max(50) }),
  redraw: z.object({ memberId: id, drawNumber: z.number().int() }),
  "signin-link": z.object({ memberId: id }),
  reveal: z.object({}),
};
export type Action = keyof typeof actionSchemas;

export const signInSchema = z.object({ token: z.string().min(20).max(100), confirm: z.boolean() });

export function normalizeCode(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return clean.length > 4 ? `${clean.slice(0, -4)}-${clean.slice(-4)}` : clean;
}
