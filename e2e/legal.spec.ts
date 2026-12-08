import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const [path, title] of [["terms", "Terms and Conditions"], ["privacy", "Privacy notice"]] as const) {
  for (const lang of ["en", "kn", "hi"]) {
    test(`${path} page (${lang}) is a clearly marked draft and accessible`, async ({ page }) => {
      await page.goto(`/${lang}/${path}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
      await expect(page.getByRole("note")).toBeVisible();
      // English text inside a Kannada or Hindi page is marked as English.
      await expect(page.locator("article")).toHaveAttribute("lang", "en");
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations).toEqual([]);
    });
  }
}

test("footer links to the terms and privacy notice", async ({ page }) => {
  await page.goto("/en");
  await page.getByRole("contentinfo").getByRole("link", { name: "Privacy" }).click();
  await expect(page).toHaveURL(/\/en\/privacy$/);
  await expect(page.getByText(/never ask for a diagnosis/i).first()).toBeVisible();
});
