"use client";
import { useState } from "react";
import { Button, ErrorText, Sheet, Stepper, WishlistField } from "@/components/ui";
import { share, useTask } from "@/lib/client";
import type { Member } from "@/lib/types";
import type { ScreenProps } from "./GroupApp";

type Props = ScreenProps & { onClose: () => void };

export function WishlistSheet({ state, act, onClose, say }: Props) {
  const [text, setText] = useState(state.me?.wishlist ?? "");
  const { busy, error, run } = useTask();
  const save = async () => {
    if (await run(() => act("wishlist", { wishlist: text }))) { say("Wishlist saved."); onClose(); }
  };
  return (
    <Sheet title="Your wishlist" onClose={onClose}>
      <WishlistField label="What would you like?" value={text} onValue={setText} />
      <ErrorText>{error?.message}</ErrorText>
      <Button tone="pine" busy={busy} onClick={save}>Save wishlist</Button>
      <button type="button" className="link center" onClick={onClose}>Cancel</button>
    </Sheet>
  );
}

export function SizeSheet({ state, act, onClose }: Props) {
  const min = Math.max(4, state.group.joined);
  const [size, setSize] = useState(Math.max(min, state.group.size));
  const { busy, error, run } = useTask();
  const save = async () => { if (await run(() => act("size", { size }))) onClose(); };
  return (
    <Sheet title="Change group size" onClose={onClose}>
      <div className="row"><b>How many people?</b><Stepper label="Group size" value={size} min={min} onValue={setSize} /></div>
      <p className="hint">{state.group.joined} joined so far. The smallest group is 4.</p>
      <ErrorText>{error?.message}</ErrorText>
      <Button tone="pine" busy={busy} onClick={save}>Save size</Button>
      <button type="button" className="link center" onClick={onClose}>Cancel</button>
    </Sheet>
  );
}

function SignInLink({ member, state, act, say }: ScreenProps & { member: Member }) {
  const [url, setUrl] = useState("");
  const { busy, error, run } = useTask();
  const send = async (link: string) => {
    const notice = await share(`${member.name}, use this private link to sign in to ${state.group.name}. It works once, within 24 hours.`, link);
    if (notice) say(notice.replace("your group chat", `a private chat with ${member.name}`));
  };
  // Sharing needs its own tap: browsers refuse a share sheet that opens after a network wait.
  return url ? (
    <>
      <p className="hint">Send this privately to {member.name}. Anyone with the link can open {member.name}&apos;s gift. It works once, within 24 hours.</p>
      <Button tone="pine" onClick={() => send(url)}>Share the link</Button>
    </>
  ) : (
    <>
      <p className="hint">New phone or browser? Make a private sign-in link. {member.name} will always see that a link was used.</p>
      <ErrorText>{error?.message}</ErrorText>
      <Button tone="outline" busy={busy} onClick={() => run(async () => {
        const { token } = await act<{ token: string }>("signin-link", { memberId: member.id });
        setUrl(`${location.origin}/signin#${token}`);
      })}>Make a sign-in link</Button>
    </>
  );
}

export function MemberSheet({ member, onClose, ...props }: Props & { member: Member }) {
  const [asking, setAsking] = useState(false);
  const { busy, error, run } = useTask();
  if (asking) {
    return (
      <Sheet key="ask" title={`Remove ${member.name}?`} onClose={onClose}>
        <p>Their spot opens up again and their wishlist is deleted. They can rejoin with the invite code.</p>
        <ErrorText>{error?.message}</ErrorText>
        <Button busy={busy} onClick={async () => { if (await run(() => props.act("remove", { memberId: member.id }))) onClose(); }}>
          Remove {member.name}
        </Button>
        <button type="button" className="link center" onClick={onClose}>Keep them</button>
      </Sheet>
    );
  }
  return (
    <Sheet key="menu" title={member.name} onClose={onClose}>
      <SignInLink {...props} member={member} />
      <hr className="rule" />
      <button type="button" className="link red center" onClick={() => setAsking(true)}>Remove from group</button>
      <button type="button" className="link center" onClick={onClose}>Close</button>
    </Sheet>
  );
}

function Picker({ members, value, onValue }: { members: Member[]; value: string; onValue: (id: string) => void }) {
  return (
    <fieldset style={{ border: 0, padding: 0 }}>
      <legend className="hint">Choose a person</legend>
      {members.map((m) => (
        <label className="pick" key={m.id}>
          <input type="radio" name="member" checked={value === m.id} onChange={() => onValue(m.id)} />{m.name}
        </label>
      ))}
    </fieldset>
  );
}

export function LinkSheet({ onClose, ...props }: Props) {
  const members = props.state.members ?? [];
  const [id, setId] = useState("");
  const member = members.find((m) => m.id === id);
  return (
    <Sheet title="Switch phones" onClose={onClose}>
      <Picker members={members} value={id} onValue={setId} />
      {member && <SignInLink key={id} {...props} member={member} />}
      <button type="button" className="link center" onClick={onClose}>Close</button>
    </Sheet>
  );
}

export function RedrawSheet({ state, act, onClose, say }: Props) {
  const members = (state.members ?? []).filter((m) => !m.isLeader);
  const [id, setId] = useState("");
  const [drawNumber] = useState(state.group.drawNumber);
  const { busy, error, run } = useTask();
  const member = members.find((m) => m.id === id);
  const tooFew = members.length < 4;
  const redraw = async () => {
    if (await run(() => act("redraw", { memberId: id, drawNumber }))) { say("Names redrawn. Tell your group."); onClose(); }
  };
  return (
    <Sheet title="Remove someone and redraw" onClose={onClose}>
      {tooFew ? <p>You need at least 4 people after removing someone, so this group can&apos;t redraw.</p> : (
        <>
          <Picker members={members} value={id} onValue={setId} />
          <p>Every match is cancelled and everyone gets a new name. People who already bought a gift may need a different one.</p>
          <ErrorText>{error?.message}</ErrorText>
          <Button disabled={!member} busy={busy} onClick={redraw}>{member ? `Remove ${member.name} and redraw` : "Choose a person"}</Button>
        </>
      )}
      <button type="button" className="link center" onClick={onClose}>Keep the current draw</button>
    </Sheet>
  );
}
