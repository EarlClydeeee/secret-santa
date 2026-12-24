import "server-only";
import { notFound } from "next/navigation";
import { GroupApp } from "@/components/screens/GroupApp";
import { normalizeCode } from "@/lib/validation";
import { getState } from "./groups";

export type GroupPageProps = { params: Promise<{ code: string }> };

export async function groupPage({ params }: GroupPageProps, view: "main" | "confirm" | "gift") {
  const state = await getState(normalizeCode((await params).code));
  if (!state) notFound();
  return <GroupApp initial={state} view={view} />;
}
