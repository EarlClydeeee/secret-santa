"use client";
import Link from "next/link";
import { useState } from "react";
import { Clock, GiftBox, Parol } from "@/components/art";
import { Button, ErrorText } from "@/components/ui";
import { formatWhen, peso, useTask } from "@/lib/client";
import type { Gift as GiftData } from "@/lib/types";
import { LinkNotice, type ScreenProps } from "./GroupApp";
import { WishlistSheet } from "./Sheets";

export function Waiting(props: ScreenProps) {
  const { state, refresh, say } = props;
  const { group, me } = state;
  const [editing, setEditing] = useState(false);
  const { busy, error, run } = useTask();
  const missing = Math.max(0, group.size - group.joined);
  const check = async () => { if (await run(refresh)) say("Up to date."); };
  return (
    <main className="phone pine">
      <Parol />
      <div className="body">
        <div>
          <h1>You&apos;re in, {me?.name}!</h1>
          <p style={{ marginTop: 8 }}>
            {group.leaderName} will draw the names after checking that everyone is here. Keep this page open, or come back when {group.leaderName} messages the group.
          </p>
        </div>
        <LinkNotice at={me?.linkUsedAt} />
        <div className="tile row" aria-live="polite">
          <div>
            <b>{missing ? `${group.joined} of ${group.size} have joined` : `All ${group.size} have joined`}</b>
            <small>{missing ? `Waiting for ${missing} more` : `Waiting for ${group.leaderName} to confirm`}</small>
          </div>
          <Clock />
        </div>
        {error && <p className="notice" role="alert">{error.message}</p>}
        <div className="push two">
          <Button tone="outline" onClick={() => setEditing(true)}>{me?.wishlist ? "Edit wishlist" : "Add wishlist"}</Button>
          <Button tone="gold" busy={busy} onClick={check}>Check again</Button>
        </div>
      </div>
      {editing && <WishlistSheet {...props} onClose={() => setEditing(false)} />}
    </main>
  );
}

const nameSize = (name: string) => (name.length <= 7 ? 72 : name.length <= 12 ? 50 : 36);

export function Gift({ state, act }: ScreenProps) {
  const { group, me } = state;
  const [shown, setShown] = useState<{ gift: GiftData; draw: number } | null>(null);
  const [opening, setOpening] = useState(false);
  const { busy, error, run } = useTask();
  // A redraw while the name is on screen hides it, because it no longer counts.
  const gift = shown?.draw === group.drawNumber ? shown.gift : null;

  const open = () => run(async () => {
    const result = await act<GiftData>("reveal", {});
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setOpening(true);
      await new Promise((resolve) => setTimeout(resolve, 650));
      setOpening(false);
    }
    setShown({ gift: result, draw: group.drawNumber });
  });

  const back = me?.isLeader && <Link className="link center" href={`/g/${group.code}`}>Back to the group</Link>;

  if (gift) {
    const wishes = gift.wishlist.split("\n").map((w) => w.trim()).filter(Boolean);
    return (
      <main className="phone pine">
        <div className="body" style={{ paddingTop: 32 }}>
          <h1 className="center" style={{ fontSize: 29 }}>You&apos;re giving a gift to</h1>
          <section className="tag">
            <div className="hole" />
            <p className="receiver" style={{ fontSize: nameSize(gift.name) }}>{gift.name}</p>
            <hr className="dash" />
            <div>
              <b>{gift.name}&apos;s wishlist</b>
              {wishes.length ? <ul className="bullets" style={{ marginTop: 6 }}>{wishes.map((w, i) => <li key={i} style={{ overflowWrap: "anywhere" }}>{w}</li>)}</ul>
                : <p style={{ marginTop: 6 }}>No wishlist, so it&apos;s up to you. Surprise them!</p>}
            </div>
            <Button tone="outline" onClick={() => setShown(null)}>Hide the name</Button>
          </section>
          <div className="two">
            <div className="tile"><small>Budget</small><b>{peso(group.budget)}</b></div>
            <div className="tile"><small>Exchange day</small><b>{formatWhen(group.exchangeAt)}</b></div>
          </div>
          <LinkNotice at={me?.linkUsedAt} />
          <div className="push">
            <p className="center">
              Only you can see this. {gift.name} won&apos;t know it&apos;s you{!me?.isLeader && gift.name !== group.leaderName && `, and neither will ${group.leaderName}`}. Keep the secret until the exchange!
            </p>
            {back}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="phone berry">
      <div className="body center" style={{ paddingTop: 34 }}>
        <h1>Your gift is ready</h1>
        <p>There&apos;s a name inside. Make sure nobody is looking at your screen.</p>
        <LinkNotice at={me?.linkUsedAt} />
        {group.drawNumber > 1 && <p className="notice">Names were redrawn. Any name you saw before no longer counts.</p>}
        <GiftBox opening={opening} />
      </div>
      <section className="panel">
        <ErrorText>{error?.message}</ErrorText>
        <Button tone="pine" busy={busy} onClick={open}>Open my gift</Button>
        {back}
      </section>
    </main>
  );
}
