import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Public pages of the test site. These run without a database: Find then shows
// its "couldn't load" message, which must be accessible too.
const PAGES = ["/en/find", "/en/sign-in", "/en/terms", "/kn/find", "/hi/find"];
const audit = (page: import("@playwright/test").Page) =>
  new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();

for (const path of PAGES) {
  test(`${path} has no automatically detectable WCAG 2.2 A/AA violations`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const results = await audit(page);
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
  });
}

test("home leads to Find and Give", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByRole("link", { name: "Find equipment" }).first()).toHaveAttribute("href", "/en/find");
  await expect(page.getByRole("link", { name: "Give something" }).first()).toHaveAttribute("href", "/en/give");
});

test("Find filters work without JavaScript and keep a shareable link", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/en/find");
  await page.getByLabel("Search").fill("walker");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/\/en\/find\?q=walker/, { timeout: 15_000 });
  await expect(page.getByLabel("Search")).toHaveValue("walker");
  await context.close();
});

test("Give, Ask and My activity ask visitors to sign in first and come back", async ({ page }) => {
  for (const path of ["/en/give", "/en/ask", "/en/activity"]) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/en/sign-in\\?next=${encodeURIComponent(path).replace(/[/]/g, "%2F")}`));
  }
});

test("Find works at 320px wide and 200% text without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/en/find");
  await page.addStyleTag({ content: "html{font-size:200%}" });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
