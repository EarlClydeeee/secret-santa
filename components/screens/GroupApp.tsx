"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, formatDay } from "@/lib/client";
import type { GroupState } from "@/lib/types";
import type { Action } from "@/lib/validation";
import { Join } from "./Join";
import { Confirm, Drawn, Lobby } from "./Leader";
import { Gift, Waiting } from "./Member";

export type ScreenProps = {
  state: GroupState;
  /** Runs an action, then reloads the group. Rejects with an ApiError. */
  act: <T = unknown>(action: Action, body: unknown) => Promise<T>;
  refresh: () => Promise<void>;
  say: (message: string) => void;
};

const POLL_MS = 5000;

export function LinkNotice({ at }: { at?: string | null }) {
  return at ? <p className="notice">A sign-in link for you was used on {formatDay(at)}. If that wasn&apos;t you, someone else may have seen your match.</p> : null;
}

export function GroupApp({ initial, view }: { initial: GroupState; view: "main" | "confirm" | "gift" }) {
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [toast, setToast] = useState("");
  const latest = useRef(0);
  const code = initial.group.code;

  const refresh = useCallback(async () => {
    const turn = ++latest.current;
    const next = await api<GroupState>(`/api/groups/${code}/status`);
    if (turn === latest.current) setState(next); // ignore replies that arrive out of order
  }, [code]);

  const act = useCallback(async <T,>(action: Action, body: unknown) => {
    try {
      return await api<T>(`/api/groups/${code}/${action}`, body);
    } finally {
      await refresh().catch(() => {});
    }
  }, [code, refresh]);

  useEffect(() => {
    const tick = () => { if (!document.hidden) refresh().catch(() => {}); };
    const timer = setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [refresh]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const { group, me } = state;
  const drawn = group.status === "drawn";
  const canConfirm = Boolean(me?.isLeader) && !drawn && group.joined === group.size;
  const wrongPlace = (view === "confirm" && !canConfirm) || (view === "gift" && !(me && drawn));
  useEffect(() => { if (wrongPlace) router.replace(`/g/${code}`); }, [wrongPlace, router, code]);

  const props: ScreenProps = { state, act, refresh, say: setToast };
  let screen;
  if (!me) screen = <Join {...props} />;
  else if (view === "confirm" && canConfirm) screen = <Confirm {...props} />;
  else if (drawn && (view === "gift" || !me.isLeader)) screen = <Gift {...props} />;
  else if (me.isLeader) screen = drawn ? <Drawn {...props} /> : <Lobby {...props} />;
  else screen = <Waiting {...props} />;

  return <>{screen}<div className="toast" role="status">{toast}</div></>;
}
