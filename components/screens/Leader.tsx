"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, GiftIcon, Lock, SnowWave } from "@/components/art";
import { Button, ErrorText } from "@/components/ui";
import { formatWhen, peso, share, useTask } from "@/lib/client";
import type { Member } from "@/lib/types";
import { LinkNotice, type ScreenProps } from "./GroupApp";
import { MemberSheet, RedrawSheet, LinkSheet, SizeSheet, WishlistSheet } from "./Sheets";

const groupUrl = (code: string) => `${location.origin}/g/${code}`;

export function Lobby(props: ScreenProps) {
  const { state, say } = props;
  const { group, me } = state;
  const members = state.members ?? [];
  const missing = Math.max(0, group.size - group.joined);
  const [sheet, setSheet] = useState<"size" | "wishlist" | "link" | Member | null>(null);
  const close = () => setSheet(null);
  const invite = async (text: string) => {
    const notice = await share(text, groupUrl(group.code));
    if (notice) say(notice);
  };
  const inviteText = `Join ${group.name}! ${peso(group.budget)} budget, exchange on ${formatWhen(group.exchangeAt)}. Code: ${group.code}`;
  const nudge = `${group.name} still needs ${missing} more. Join so we can draw names!`;

  return (
    <main className="phone">
      <header className="head">
        <h1>{group.name}</h1>
        <div className="row" style={{ marginTop: 14 }}>
          <div>Invite code<div className="code">{group.code}</div></div>
          <Button tone="white small" onClick={() => invite(inviteText)}>Share link</Button>
        </div>
      </header>
      <SnowWave />
      <div className="body">
        <LinkNotice at={me?.linkUsedAt} />
        <div className="row">
          <h2 style={{ fontFamily: "inherit", fontWeight: 700, fontSize: 21 }}>{group.joined} of {group.size} are in</h2>
          <span className="hint" aria-live="polite">{missing ? `${missing} to go` : "Everyone's here"}</span>
        </div>
        <ul className="people">
          {members.map((m, i) => (
            <li key={m.id}>
              <button type="button" className="person" onClick={() => setSheet(m.isLeader ? "wishlist" : m)}>
                <GiftIcon index={i} />
                <span><b>{m.name}</b><small>{m.isLeader ? "You, leader" : "Joined"}</small></span>
              </button>
            </li>
          ))}
          {Array.from({ length: missing }, (_, i) => (
            <li key={i}>
              <button type="button" className="person empty" onClick={() => invite(nudge)}>
                <span><b>Empty spot</b><small>Send a reminder</small></span>
              </button>
            </li>
          ))}
        </ul>
        <div className="row" style={{ flexWrap: "wrap", rowGap: 0 }}>
          <button type="button" className="link" onClick={() => setSheet("wishlist")}>{me?.wishlist ? "Edit your wishlist" : "Add your wishlist"}</button>
          <button type="button" className="link" onClick={() => setSheet("size")}>Change group size</button>
        </div>
        <div>
          <p className="hint">Tap a name to remove someone.</p>
          <button type="button" className="link" onClick={() => setSheet("link")}>Someone switched phones</button>
        </div>
        <div className="push">
          {missing ? (
            <>
              <p className="hint center">You can draw names once all {group.size} people have joined.</p>
              <Button disabled>Waiting for {missing} more</Button>
            </>
          ) : <Link className="btn" href={`/g/${group.code}/confirm`}>Check the list</Link>}
        </div>
      </div>
      {sheet === "size" && <SizeSheet {...props} onClose={close} />}
      {sheet === "wishlist" && <WishlistSheet {...props} onClose={close} />}
      {sheet === "link" && <LinkSheet {...props} onClose={close} />}
      {sheet && typeof sheet === "object" && <MemberSheet {...props} member={sheet} onClose={close} />}
    </main>
  );
}

export function Confirm({ state, act }: ScreenProps) {
  const router = useRouter();
  const { group } = state;
  const members = state.members ?? [];
  const { busy, error, run } = useTask();
  // Sends the names on screen, so the draw fails if the list changed since they were shown.
  const draw = async () => {
    if (await run(() => act("draw", { memberIds: members.map((m) => m.id) }))) router.replace(`/g/${group.code}`);
  };
  return (
    <main className="phone berry">
      <div className="body" style={{ paddingTop: 36 }}>
        <h1 style={{ fontSize: 42 }}>All {group.size} are in!</h1>
        <p>Check the list before you draw. Is anyone missing, or here twice?</p>
        <ul className="checks">{members.map((m) => <li key={m.id}><Check />{m.name}</li>)}</ul>
      </div>
      <section className="panel">
        <h2>Draw names now?</h2>
        <ul className="bullets">
          <li>Each member finds out who they are giving to.</li>
          <li>You won&apos;t see the pairs, only your own.</li>
          <li>Nobody else can join after this.</li>
        </ul>
        <ErrorText>{error?.message}</ErrorText>
        <Button tone="pine" busy={busy} onClick={draw}>{busy ? "Drawing names…" : "Confirm and draw names"}</Button>
        <Link className="link center" href={`/g/${group.code}`}>Not yet, go back</Link>
      </section>
    </main>
  );
}

export function Drawn(props: ScreenProps) {
  const { state, say } = props;
  const { group, me } = state;
  const left = group.joined - group.opened;
  const [sheet, setSheet] = useState<"redraw" | "link" | null>(null);
  const tell = async () => {
    const text = group.drawNumber > 1
      ? `Names for ${group.name} were redrawn. Your earlier name no longer counts. Open your new gift:`
      : `Names are drawn for ${group.name}! Open your gift to see who you're giving to:`;
    const notice = await share(text, groupUrl(group.code));
    if (notice) say(notice);
  };
  return (
    <main className="phone">
      <header className="head">
        <h1>Names are drawn</h1>
        <p>Gifts are ready. Tell your group so they can open theirs.</p>
      </header>
      <SnowWave />
      <div className="body">
        <LinkNotice at={me?.linkUsedAt} />
        <div className="card">
          <p><span className="count">{group.opened} of {group.joined}</span> have opened theirs</p>
          <div className="meter" aria-hidden="true">
            {Array.from({ length: group.joined }, (_, i) => <i key={i} className={i < group.opened ? "on" : ""} />)}
          </div>
          {left > 0 && (
            <Button tone="outline" onClick={tell}>{group.opened ? `Remind the other ${left}` : "Tell your group"}</Button>
          )}
        </div>
        <div className="row" style={{ justifyContent: "flex-start" }}><Lock /><p>The pairs are hidden from everyone, including you.</p></div>
        <hr className="rule" />
        <div>
          <b>Did someone drop out?</b>
          <p className="hint">A redraw cancels every match and gives everyone a new name.</p>
          <button type="button" className="link red" onClick={() => setSheet("redraw")}>Remove someone and redraw</button>
        </div>
        <hr className="rule" />
        <button type="button" className="link" style={{ alignSelf: "start" }} onClick={() => setSheet("link")}>Someone switched phones</button>
        <div className="push"><Link className="btn" href={`/g/${group.code}/gift`}>Open my own gift</Link></div>
      </div>
      {sheet === "redraw" && <RedrawSheet {...props} onClose={() => setSheet(null)} />}
      {sheet === "link" && <LinkSheet {...props} onClose={() => setSheet(null)} />}
    </main>
  );
}
