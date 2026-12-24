import type { CSSProperties } from "react";

const BULBS = ["#f5bd41", "#e23a48", "#fff"];

export function StringLights() {
  const swags = [0, 144, 288];
  return (
    <svg className="lights" viewBox="0 0 430 64" aria-hidden="true">
      {swags.map((x) => (
        <g key={x}>
          <path d={`M${x} 18 Q${x + 72} 66 ${x + 144} 18`} fill="none" stroke="#6f9a88" strokeWidth="2" />
          {[33, 75, 117].map((dx, i) => (
            <circle key={dx} cx={x + dx} cy={[38, 48, 38][i]} r="8.5" fill={BULBS[i]} />
          ))}
        </g>
      ))}
    </svg>
  );
}

/** Drawn wider than its box, so no hairline shows at either edge. */
export function SnowWave({ tone = "pine" }: { tone?: "pine" | "berry" }) {
  return (
    <svg className={`wave ${tone}`} viewBox="0 0 430 30" preserveAspectRatio="none" aria-hidden="true">
      <path d="M-5 -2H435V12C410 32 378 26 340 14C290 -2 262 12 216 20C160 30 130 8 78 8C40 8 18 14 -5 18Z" fill="currentColor" />
    </svg>
  );
}

const BOXES = [["#b71d2b", "#f5bd41"], ["#103d2f", "#f5bd41"], ["#f5bd41", "#b71d2b"]];

export function GiftIcon({ index }: { index: number }) {
  const [box, ribbon] = BOXES[index % 3];
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
      <path d="M17 9C13 0 6 2 8 6c1 2 5 3 9 3ZM17 9c4-9 11-7 9-3-1 2-5 3-9 3Z" fill={ribbon} />
      <rect x="1" y="9" width="32" height="8" rx="1.5" fill={box} />
      <path d="M3 18h28v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" fill={box} />
      <path d="M14 9h6v23h-6Z" fill={ribbon} />
    </svg>
  );
}

const star = (cx: number, cy: number, outer: number, inner: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 ? inner : outer;
    return [+(cx + r * Math.cos(angle)).toFixed(1), +(cy + r * Math.sin(angle)).toFixed(1)] as const;
  });

const SNOW = [[30, 60], [80, 38], [250, 24], [286, 48], [22, 262], [276, 280], [294, 160]];

export function Snow({ points = SNOW }: { points?: number[][] }) {
  return <>{points.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 2 ? 2.5 : 4} fill="#fff" />)}</>;
}

export function Parol() {
  const points = star(150, 150, 96, 40);
  return (
    <svg className="parol" viewBox="0 0 300 310" aria-hidden="true">
      <circle cx="150" cy="148" r="108" fill="#1d5443" />
      <Snow />
      <g className="sway">
        <path d="M150 0V54" stroke="#dce9e2" strokeWidth="2.5" />
        {[["#e23a48", 92], ["#f5bd41", 208]].map(([color, x]) => (
          <path key={x} d={[-9, -3, 3, 9].map((d) => `M${x} 226Q${+x + d / 2} 256 ${+x + d} 292`).join("")}
            stroke={color as string} strokeWidth="4" strokeLinecap="round" fill="none" />
        ))}
        {points.map((p, i) => {
          const next = points[(i + 1) % 10];
          return <path key={i} d={`M150 150L${p}L${next}Z`} fill={i % 2 ? "#e23a48" : "#f5bd41"} />;
        })}
        <polygon points={points.join(" ")} fill="none" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="150" cy="150" r="14" fill="#fff" />
      </g>
    </svg>
  );
}

export function GiftBox({ opening }: { opening: boolean }) {
  return (
    <svg className={`bigbox ${opening ? "opening" : ""}`} viewBox="0 0 240 270" aria-hidden="true">
      <Snow points={[[-24, 30], [262, 58], [0, 152], [254, 190], [-32, 236]]} />
      <path d="M16 98h208v164a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6Z" fill="#103d2f" />
      {[[46, 146], [186, 172], [58, 220]].map(([x, y]) => (
        <polygon key={x} points={star(x, y, 17, 7.5).join(" ")} fill="#2b6b56" />
      ))}
      <path d="M100 98h40v170h-40Z" fill="#f5bd41" />
      <g className="lid">
        <path d="M118 62C96-8 26-8 26 22s50 40 92 40ZM100 50C70 48 50 36 52 26s32-4 48 24ZM122 62c22-70 92-70 92-40s-50 40-92 40Zm18-12c30-2 50-14 48-24s-32-4-48 24Z" fill="#f5bd41" fillRule="evenodd" />
        <rect y="58" width="240" height="48" rx="8" fill="#1a5140" />
        <path d="M100 58h40v48h-40Z" fill="#f5bd41" />
        <ellipse cx="120" cy="58" rx="23" ry="17" fill="#d89e1e" />
      </g>
    </svg>
  );
}

const icon = (d: string, style?: CSSProperties) => (
  <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="2.6"
    strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none", ...style }} aria-hidden="true"><path d={d} /></svg>
);
export const Check = () => icon("M5 14l5 5L21 7", { color: "#f5bd41", width: 20 });
export const Lock = () => icon("M8 11V8a5 5 0 0 1 10 0v3M5 11h16v11H5Z");
export const Clock = () => icon("M13 3a10 10 0 1 0 0 20a10 10 0 0 0 0-20M13 8v5l3 3", { color: "#f5bd41" });
