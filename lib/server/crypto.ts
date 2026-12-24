import { createHash, randomBytes, randomInt } from "node:crypto";

export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const WORDS = ["PAROL", "BELEN", "TINSEL", "CAROL", "HOLLY", "BIBINGKA", "JINGLE", "NOEL", "MISTLE", "SLEIGH"];
const CODE_CHARS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export function newCode(): string {
  let tail = "";
  for (let i = 0; i < 4; i++) tail += CODE_CHARS[randomInt(CODE_CHARS.length)];
  return `${WORDS[randomInt(WORDS.length)]}-${tail}`;
}
