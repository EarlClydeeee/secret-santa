import { expect, test, type Page } from "@playwright/test";
import { createGroup, draw, join, openGift, person } from "./helpers";

const SIZES = [[360, 740], [390, 844], [1280, 900]] as const;

/** Saves each screen at each size and fails if anything is cut off sideways. */
async function shoot(page: Page, name: string) {
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => document.fonts.ready);
    const wide = await page.evaluate(() => [...document.querySelectorAll("main *, dialog *")]
      .filter((el) => !el.closest("svg") && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== "inline")
      .map((el) => `${el.tagName}.${el.className}`));
    expect(wide, `${name} at ${width}px`).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: `test-results/screens/${name}-${width}.png`, fullPage: true, animations: "disabled" });
  }
  await page.setViewportSize({ width: 390, height: 844 });
}

const NAMES = ["Ana", "Marco", "Liza", "Paolo", "Jenny", "Rico", "Tess", "Maximiliano Bartholomew"];

test("screens fit before the draw", async ({ browser }) => {
  const people = await Promise.all(NAMES.map((n) => person(browser, n)));
  const [ana, ...members] = people;
  await ana.page.goto("/");
  await shoot(ana.page, "home");
  await ana.page.goto("/new");
  await shoot(ana.page, "L1-create");
  const path = await createGroup(ana, 8);
  const last = members.pop()!;
  await Promise.all(members.map((m) => join(m, path)));
  await expect(ana.page.getByText("7 of 8 are in")).toBeVisible();
  await shoot(ana.page, "L2-lobby");
  await ana.page.getByRole("button", { name: "Marco" }).click();
  await shoot(ana.page, "L2-member-sheet");
  await ana.page.getByRole("button", { name: "Close" }).click();
  await last.page.goto(path);
  await shoot(last.page, "M1-join");
});

test("screens fit after everyone joins", async ({ browser }) => {
  const people = await Promise.all([...NAMES, "Late"].map((n) => person(browser, n)));
  const late = people.pop()!;
  const [ana, ...members] = people;
  const path = await createGroup(ana, 8);
  await Promise.all(members.map((m) => join(m, path)));
  const last = members.pop()!;
  await shoot(last.page, "M2-waiting");
  await ana.page.getByRole("link", { name: "Check the list" }).click();
  await shoot(ana.page, "L3-confirm");
  await ana.page.goBack();
  await draw(ana);
  await Promise.all(members.slice(0, 5).map(openGift));
  await expect(ana.page.getByText("5 of 8")).toBeVisible();
  await shoot(ana.page, "L4-drawn");
  await shoot(last.page, "M3-ready");
  await openGift(last);
  await shoot(last.page, "M4-match");
  await late.page.goto(path);
  await expect(late.page.getByText("Names are already drawn")).toBeVisible();
  await shoot(late.page, "M1-closed");
});
