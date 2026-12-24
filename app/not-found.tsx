import Link from "next/link";

export default function NotFound() {
  return (
    <main className="phone pine">
      <div className="body" style={{ paddingTop: 60 }}>
        <h1>We can&apos;t find that group</h1>
        <p>Check the invite code, or ask your leader to send the link again.</p>
        <div className="push"><Link className="btn gold" href="/">Enter a code</Link></div>
      </div>
    </main>
  );
}
