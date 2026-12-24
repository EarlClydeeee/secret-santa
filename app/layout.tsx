import type { Metadata, Viewport } from "next";
import { Figtree, Lilita_One } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
const lilita = Lilita_One({ subsets: ["latin"], weight: "400", variable: "--font-lilita" });

export const metadata: Metadata = {
  title: "Christmas exchange gift",
  description: "Draw names for your Christmas exchange gift. Nobody finds out who has theirs.",
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: "#103d2f" };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en" className={`${figtree.variable} ${lilita.variable}`}><body>{children}</body></html>;
}
