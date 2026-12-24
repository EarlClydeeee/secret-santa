import { expect, type Browser, type Page } from "@playwright/test";

export type Person = { name: string; page: Page; bodies: string[] };

/** One separate browser per person. Records every API reply they receive. */
export async function person(browser: Browser, name: string): Promise<Person> {
  const context = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage();
  const bodies: string[] = [];
  page.on("response", async (response) => {
    if (response.url().includes("/api/")) bodies.push(`${new URL(response.url()).pathname} ${await response.text().catch(() => "")}`);
  });
  return { name, page, bodies };
}

export async function createGroup(leader: Person, size: number) {
  const { page } = leader;
  await page.goto("/new");
  await page.getByLabel("Group name").fill("Barkada Christmas");
  await page.getByLabel("Your name").fill(leader.name);
  for (let n = 8; n > size; n--) await page.getByRole("button", { name: "One fewer" }).click();
  await page.getByRole("button", { name: "Create and invite" }).click();
  await expect(page.getByText(`1 of ${size} are in`)).toBeVisible();
  return new URL(page.url()).pathname;
}

export async function join(p: Person, path: string) {
  await p.page.goto(path);
  await p.page.getByLabel("Your name").fill(p.name);
  await p.page.getByLabel("Your wishlist").fill(`${p.name} wish one\n${p.name} wish two`);
  await p.page.getByRole("button", { name: "Join the exchange" }).click();
  await expect(p.page.getByRole("heading", { name: `You're in, ${p.name}!` })).toBeVisible();
}

export async function draw(leader: Person) {
  await leader.page.getByRole("link", { name: "Check the list" }).click();
  await leader.page.getByRole("button", { name: "Confirm and draw names" }).click();
  await expect(leader.page.getByRole("heading", { name: "Names are drawn" })).toBeVisible();
}

export async function openGift(p: Person) {
  await p.page.getByRole("button", { name: "Open my gift" }).click();
  await expect(p.page.getByText("You're giving a gift to")).toBeVisible();
  return (await p.page.locator(".receiver").textContent())!;
}
