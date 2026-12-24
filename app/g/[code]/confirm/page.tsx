import { groupPage, type GroupPageProps } from "@/lib/server/page";

export default function Page(props: GroupPageProps) {
  return groupPage(props, "confirm");
}
