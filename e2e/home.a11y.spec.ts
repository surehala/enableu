import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const lang of ["en", "kn", "hi"]) {
  test.describe(`home page (${lang})`, () => {
    test("has no automatically detectable WCAG 2.2 A/AA violations", async ({ page }) => {
      await page.goto(`/${lang}`);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
    });

    test("declares its language and offers a skip link", async ({ page }) => {
      await page.goto(`/${lang}`);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await page.keyboard.press("Tab");
      await expect(page.locator("a[href='#main']")).toBeFocused();
    });
  });
}

test("never shows invented numbers before real activity", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByText("Be part of our founding community")).toBeVisible();
});

test("visitors without a language in the URL are sent to their preferred one", async ({ browser }) => {
  const context = await browser.newContext({ locale: "hi-IN", extraHTTPHeaders: { "Accept-Language": "hi-IN,hi;q=0.9" } });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page).toHaveURL(/\/hi$/);
  await context.close();
});

test("works at 320px wide and 200% text without horizontal scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/en");
  await page.addStyleTag({ content: "html{font-size:200%}" });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
