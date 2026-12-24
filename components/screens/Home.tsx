"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Parol } from "@/components/art";
import { Button, ErrorText, Field } from "@/components/ui";
import { api, useTask } from "@/lib/client";
import { normalizeCode } from "@/lib/validation";

export function Home() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const { busy, error, run } = useTask();
  const open = () => run(async () => {
    const clean = normalizeCode(code) || "-";
    await api(`/api/groups/${clean}/status`);
    router.push(`/g/${clean}`);
  });
  return (
    <main className="phone pine">
      <Parol />
      <div className="body">
        <div>
          <h1>Christmas exchange gift</h1>
          <p style={{ marginTop: 8 }}>Everyone draws a name. Nobody finds out who has theirs, not even the leader.</p>
        </div>
        <div className="push">
          <Link className="btn gold" href="/new">Start an exchange</Link>
          <form onSubmit={(e) => { e.preventDefault(); if (!busy) void open(); }}>
            <div className="card stack">
              <Field label="Have an invite code?" placeholder="PAROL-7K2M" value={code} autoCapitalize="characters"
                autoComplete="off" spellCheck={false} maxLength={20} invalid={Boolean(error)}
                onChange={(e) => setCode(e.target.value.toUpperCase())} />
              <ErrorText>{error?.message}</ErrorText>
              <Button type="submit" tone="pine" busy={busy}>Find my group</Button>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}
