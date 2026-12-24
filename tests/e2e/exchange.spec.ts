import { expect, test } from "@playwright/test";
import { createGroup, draw, join, openGift, person, type Person } from "./helpers";

function checkMatches(people: Person[], got: string[]) {
  expect([...got].sort()).toEqual(people.map((p) => p.name).sort());
  people.forEach((p, i) => expect(got[i]).not.toBe(p.name));
}

test("full exchange, then someone drops out", async ({ browser }) => {
  const people = await Promise.all(["Ana", "Marco", "Liza", "Paolo", "Jenny"].map((n) => person(browser, n)));
  const [leader, ...members] = people;
  const path = await createGroup(leader, 5);
  await Promise.all(members.map((m) => join(m, path)));

  await expect(leader.page.getByText("5 of 5 are in")).toBeVisible(); // by polling
  await draw(leader);
  await leader.page.getByRole("link", { name: "Open my own gift" }).click();
  // Members' waiting rooms turn into gifts without a reload.
  const first = await Promise.all(people.map(openGift));
  checkMatches(people, first);
  await expect(members[0].page.getByText(`${first[1]} wish one`)).toBeVisible({ visible: first[1] !== "Ana" });

  // Nobody receives anyone else's match. Only "reveal" names a match, and only their own.
  people.forEach((p, i) => {
    const reveals = p.bodies.filter((b) => b.includes("/reveal "));
    expect(reveals).toHaveLength(1);
    expect(JSON.parse(reveals[0].slice(reveals[0].indexOf("{"))).name).toBe(first[i]);
    const rest = p.bodies.filter((b) => !b.includes("/reveal ")).join("\n");
    expect(rest).not.toMatch(/receiver|assignment|encrypted|pin_?hash/i);
    if (p !== leader) {
      for (const other of members) if (other !== p) expect(rest).not.toContain(other.name);
      expect(rest).not.toMatch(/"members":\[/);
    }
    for (const other of people) if (other !== p) expect(rest).not.toContain(`${other.name} wish`);
  });

  // Refreshing hides the name again.
  await members[0].page.reload();
  await expect(members[0].page.getByRole("button", { name: "Open my gift" })).toBeVisible();
  expect(await members[0].page.content()).not.toContain(`${first[1]} wish`);

  await leader.page.getByRole("link", { name: "Back to the group" }).click();
  await expect(leader.page.getByText("5 of 5")).toBeVisible();
  await leader.page.getByRole("button", { name: "Remove someone and redraw" }).click();
  await leader.page.getByLabel("Jenny").check();
  await leader.page.getByRole("button", { name: "Remove Jenny and redraw" }).click();
  await expect(leader.page.getByText("0 of 4")).toBeVisible();

  // An open name is hidden by the redraw, and the removed person is out.
  await expect(members[1].page.getByText("Names were redrawn")).toBeVisible();
  await expect(members[3].page.getByText("no longer signed in here")).toBeVisible();
  await leader.page.getByRole("link", { name: "Open my own gift" }).click();
  const left = people.slice(0, 4);
  checkMatches(left, await Promise.all(left.map(openGift)));

  await leader.page.getByRole("link", { name: "Back to the group" }).click();
  await leader.page.getByRole("button", { name: "Remove someone and redraw" }).click();
  await expect(leader.page.getByText("this group can't redraw")).toBeVisible();
});

test("switching phones needs a one-time link", async ({ browser }) => {
  const [ana, ben, phone2, eve] = await Promise.all(["Ana", "Ben", "Ben", "Eve"].map((n) => person(browser, n)));
  const path = await createGroup(ana, 4);
  await join(ben, path);

  // Knowing a name is not enough to get in as that person.
  await eve.page.goto(path);
  await eve.page.getByLabel("Your name").fill("ben");
  await eve.page.getByRole("button", { name: "Join the exchange" }).click();
  await expect(eve.page.getByText("already uses that name")).toBeVisible();

  await ana.page.getByRole("button", { name: "Ben" }).click();
  await ana.page.getByRole("button", { name: "Make a sign-in link" }).click();
  await ana.page.evaluate(() => Object.defineProperty(navigator, "share", { value: undefined }));
  await ana.page.getByRole("button", { name: "Share the link" }).click();
  await expect(ana.page.getByText(/private chat with Ben/)).toBeAttached();
  const link = (await ana.page.evaluate(() => navigator.clipboard.readText())).match(/https?:\S+/)![0];

  await phone2.page.goto(link);
  await phone2.page.getByRole("button", { name: "Continue as Ben" }).click();
  await expect(phone2.page.getByText("You're in, Ben!")).toBeVisible();
  await expect(ben.page.getByText("A sign-in link for you was used on")).toBeVisible(); // the first phone sees it too
  await eve.page.goto(link);
  await expect(eve.page.getByText("already used or has expired")).toBeVisible();
});

test("the server refuses what the screens do not offer", async ({ browser }) => {
  const [ana, ben, eve] = await Promise.all(["Ana", "Ben", "Eve"].map((n) => person(browser, n)));
  const path = await createGroup(ana, 4);
  await join(ben, path);
  await eve.page.goto(path);
  const post = (p: Person, action: string, body: unknown) => p.page.evaluate(async ([url, data]) => {
    const r = await fetch(url as string, { method: "POST", body: JSON.stringify(data) });
    return { status: r.status, code: (await r.json()).code };
  }, [`/api${path.replace("/g/", "/groups/")}/${action}`, body]);
  const id = crypto.randomUUID();

  expect(await post(ben, "remove", { memberId: id })).toEqual({ status: 403, code: "leader_only" });
  expect(await post(ben, "signin-link", { memberId: id })).toEqual({ status: 403, code: "leader_only" });
  expect(await post(ben, "draw", { memberIds: [id] })).toEqual({ status: 403, code: "leader_only" });
  expect(await post(eve, "reveal", {})).toEqual({ status: 401, code: "signed_out" });
  expect(await post(ben, "reveal", {})).toEqual({ status: 409, code: "not_drawn" });
  expect(await post(ana, "constructor", {})).toMatchObject({ status: 404 });
  const outside = await ana.page.request.post(`/api${path.replace("/g/", "/groups/")}/size`, {
    data: { size: 9 }, headers: { origin: "https://example.com" },
  });
  expect(outside.status()).toBe(403);
  const cookie = (await ana.page.context().cookies()).find((c) => c.name.startsWith("xg_"));
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" });

  await ben.page.goto("/g/NOPE-2345");
  await expect(ben.page.getByText("We can't find that group")).toBeVisible();
});
