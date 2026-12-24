"use client";
import { useState } from "react";
import { SnowWave } from "@/components/art";
import { Button, ErrorText, Field, WishlistField } from "@/components/ui";
import { formatWhen, peso, useTask } from "@/lib/client";
import type { ScreenProps } from "./GroupApp";

export function Join({ state, act }: ScreenProps) {
  const { group, staleSession } = state;
  const drawn = group.status === "drawn";
  const closed = drawn || group.joined >= group.size;
  const [name, setName] = useState("");
  const [wishlist, setWishlist] = useState("");
  const { busy, error, run } = useTask();
  const switched = `Already joined on another phone or browser? Open the link there, or ask ${group.leaderName} for a sign-in link.`;

  return (
    <main className="phone">
      <header className="head berry">
        <p>{group.leaderName} invited you to</p>
        <h1>{group.name}</h1>
        <p>{peso(group.budget)} budget. Exchange on {formatWhen(group.exchangeAt)}.</p>
      </header>
      <SnowWave tone="berry" />
      <form noValidate onSubmit={(e) => { e.preventDefault(); if (!busy) void run(() => act("join", { name, wishlist })); }}>
        <div className="body">
          {staleSession && <p className="notice">You&apos;re no longer signed in here. {group.leaderName} may have removed you from the group.</p>}
          {closed ? (
            <>
              <p className="notice">
                {drawn ? "Names are already drawn, so nobody new can join." : `All ${group.size} spots are taken. Ask ${group.leaderName} to add one.`}
              </p>
              <p>{switched}</p>
            </>
          ) : (
            <>
              <Field label="Your name" value={name} maxLength={24} autoComplete="given-name" invalid={error?.field === "name"}
                hint="Use the name your group knows." onChange={(e) => setName(e.target.value)} />
              <WishlistField value={wishlist} onValue={setWishlist} />
              <p className="hint">Open your gift later on this same phone and browser.</p>
              <div className="push">
                <ErrorText>{error?.message}</ErrorText>
                <Button type="submit" tone="pine" busy={busy}>Join the exchange</Button>
                <p className="hint center">{switched}</p>
              </div>
            </>
          )}
        </div>
      </form>
    </main>
  );
}
