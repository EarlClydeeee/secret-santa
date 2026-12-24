import { randomInt } from "node:crypto";

export const MIN_PEOPLE = 4;

/** Returns giver -> receiver. Rejection sampling keeps every valid result equally likely. */
export function drawNames(ids: readonly string[]): Map<string, string> {
  if (new Set(ids).size !== ids.length) throw new Error("Duplicate ids");
  if (ids.length < MIN_PEOPLE) throw new Error("Too few people");
  const receivers = [...ids];
  do {
    for (let i = receivers.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [receivers[i], receivers[j]] = [receivers[j], receivers[i]];
    }
  } while (receivers.some((id, i) => id === ids[i]));
  return new Map(ids.map((id, i) => [id, receivers[i]]));
}
