const MESSAGES: Record<string, string> = {
  not_found: "We can't find that group. Check the invite code.",
  already_drawn: "Names are already drawn, so this can't change now.",
  name_taken: "Someone in this group already uses that name. Add a last initial, or ask the leader for a sign-in link if it's you.",
  group_full: "This group is full. Ask the leader to add a spot.",
  size_too_small: "More people than that have already joined.",
  member_not_found: "That person is no longer in the group.",
  list_changed: "The list changed while you were looking. Check it again.",
  not_full: "Not everyone has joined yet.",
  too_few: "You need at least 4 people left to redraw.",
  not_drawn: "Names haven't been drawn yet.",
  link_invalid: "This link was already used or has expired. Ask your leader for a new one.",
  signed_out: "You're signed out of this group. Ask the leader for a sign-in link.",
  leader_only: "Only the leader can do that.",
  offline: "You seem to be offline. Check your connection and try again.",
};

export function messageFor(code: string): string {
  return MESSAGES[code] ?? "Something went wrong. Try again.";
}
