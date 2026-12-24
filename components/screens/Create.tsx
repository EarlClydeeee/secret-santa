"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SnowWave, StringLights } from "@/components/art";
import { Button, ErrorText, Field, Stepper } from "@/components/ui";
import { api, useTask } from "@/lib/client";

export function Create({ defaultDay }: { defaultDay: string }) {
  const router = useRouter();
  const { busy, error, run } = useTask();
  const [groupName, setGroupName] = useState("");
  const [leaderName, setLeaderName] = useState("");
  const [size, setSize] = useState(8);
  const [budget, setBudget] = useState("500");
  const [day, setDay] = useState(defaultDay);
  const bad = (field: string) => error?.field === field;

  const submit = () => run(async () => {
    const { code } = await api<{ code: string }>("/api/groups", {
      groupName, leaderName, size, budget: budget ? Number(budget) : undefined,
      exchangeAt: day ? `${day.slice(0, 16)}:00+08:00` : "",
    });
    router.push(`/g/${code}`);
  });

  return (
    <main className="phone">
      <header className="head"><StringLights /><h1>Start your exchange gift</h1></header>
      <SnowWave />
      <form noValidate onSubmit={(e) => { e.preventDefault(); if (!busy) void submit(); }}>
        <div className="body">
          <Field label="Group name" placeholder="Barkada Christmas" value={groupName} maxLength={40}
            invalid={bad("groupName")} onChange={(e) => setGroupName(e.target.value)} />
          <Field label="Your name" placeholder="The name your group knows" value={leaderName} maxLength={24}
            autoComplete="given-name" invalid={bad("leaderName")} onChange={(e) => setLeaderName(e.target.value)} />
          <div className="card stack">
            <div className="row">
              <b>How many people?</b>
              <Stepper label="How many people?" value={size} min={4} onValue={setSize} />
            </div>
            <p className="hint">Count yourself. You need at least 4 so nobody can guess who has them.</p>
          </div>
          <div className="pair">
            <Field label="Budget (₱)" inputMode="numeric" value={budget} invalid={bad("budget")}
              onChange={(e) => setBudget(e.target.value.replace(/\D/g, "").slice(0, 7))} />
            <Field label="Exchange day" type="datetime-local" value={day} invalid={bad("exchangeAt")}
              onChange={(e) => setDay(e.target.value)} />
          </div>
          <p className="hint">Keep using this phone and browser. That&apos;s how the app knows you&apos;re the leader.</p>
          <div className="push">
            <ErrorText>{error?.message}</ErrorText>
            <Button type="submit" busy={busy}>Create and invite</Button>
          </div>
        </div>
      </form>
    </main>
  );
}
