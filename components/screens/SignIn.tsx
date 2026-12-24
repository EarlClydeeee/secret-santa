"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SnowWave } from "@/components/art";
import { Button, ErrorText } from "@/components/ui";
import { api, useTask } from "@/lib/client";

export function SignIn() {
  const router = useRouter();
  const [info, setInfo] = useState<{ name: string; groupName: string } | null>(null);
  const { busy, error, run } = useTask();

  // The token sits after "#", which browsers never send, so it stays out of server logs.
  const token = () => location.hash.slice(1).padEnd(20, "-");
  useEffect(() => {
    void run(async () => setInfo(await api("/api/signin", { token: token(), confirm: false })));
  }, [run]);

  const signIn = () => run(async () => {
    const { code } = await api<{ code: string }>("/api/signin", { token: token(), confirm: true });
    router.replace(`/g/${code}`);
  });

  return (
    <main className="phone">
      <header className="head berry"><h1>Sign in on this phone</h1>{info && <p>As {info.name} in {info.groupName}</p>}</header>
      <SnowWave tone="berry" />
      <div className="body">
        {info ? <p>Only continue if you are {info.name}. This link works once, and {info.name} will see that it was used.</p>
          : !error && <p>Checking your link…</p>}
        <ErrorText>{error?.message}</ErrorText>
        {info && <div className="push"><Button tone="pine" busy={busy} onClick={signIn}>Continue as {info.name}</Button></div>}
      </div>
    </main>
  );
}
