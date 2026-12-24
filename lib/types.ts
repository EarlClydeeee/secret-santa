export type Member = { id: string; name: string; isLeader: boolean };

export type GroupInfo = {
  id: string; code: string; name: string; size: number; budget: number; exchangeAt: string;
  status: "open" | "drawn"; drawNumber: number; joined: number; opened: number; leaderName: string;
};

export type Me = Member & { wishlist: string; opened: boolean; linkUsedAt: string | null };

/** `members` is sent to the leader only. No field here ever holds a match. */
export type GroupState = { group: GroupInfo; me: Me | null; members: Member[] | null; staleSession: boolean };

export type Gift = { name: string; wishlist: string };
