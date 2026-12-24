import { connection } from "next/server";
import { Create } from "@/components/screens/Create";

export default async function Page() {
  await connection(); // the default date depends on today
  const now = new Date();
  const year = new Date(now.getTime() + 8 * 3600_000).getUTCFullYear();
  const passed = now >= new Date(`${year}-12-31T19:00:00+08:00`);
  return <Create defaultDay={`${passed ? year + 1 : year}-12-31T19:00`} />;
}
