import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import path from "node:path";

// The whole give-and-receive journey, run against the deployed test site with
// three test accounts made in Supabase (Auth > Users, auto-confirmed):
//   E2E_BASE_URL=https://test.uenable.org
//   E2E_GIVER_EMAIL / E2E_GIVER_PASSWORD
//   E2E_ASKER_EMAIL / E2E_ASKER_PASSWORD
//   E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD   (granted the admin role)
// Each account must have finished the welcome step once. Nothing here is
// stored; the run leaves one handed-over test listing behind.
const env = (k: string) => process.env[k] ?? "";
const ready = ["E2E_BASE_URL", "E2E_GIVER_EMAIL", "E2E_GIVER_PASSWORD", "E2E_ASKER_EMAIL", "E2E_ASKER_PASSWORD", "E2E_ADMIN_EMAIL", "E2E_ADMIN_PASSWORD"].every((k) => env(k));
const title = `E2E walking stick ${Date.now().toString(36)}`;
const audit = (page: Page) => new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();

async function signIn(page: Page, who: "GIVER" | "ASKER" | "ADMIN", next = "/en/account") {
  await page.context().clearCookies();
  await page.goto(`/en/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email address").fill(env(`E2E_${who}_EMAIL`));
  await page.getByLabel("Password").fill(env(`E2E_${who}_PASSWORD`));
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(next.replace(/[?]/g, "\\?")));
}

test.describe("test site journey", () => {
  test.skip(!ready, "Set E2E_BASE_URL and the three test accounts to run this");
  test.describe.configure({ mode: "serial" });
  // One run is enough (it changes shared data): use the phone project.
  test.skip(({ isMobile }) => !isMobile, "Runs once, on the phone project");

  let itemUrl = "";

  test("giver lists an item with a photo", async ({ page }) => {
    await signIn(page, "GIVER", "/en/give");
    expect((await audit(page)).violations).toEqual([]);
    await page.getByLabel("Type of equipment").selectOption({ label: "Walking aids" });
    await page.getByLabel("Short name").fill(title);
    await page.getByRole("radio", { name: "Good" }).check();
    await page.locator("#photos").setInputFiles(path.join(__dirname, "fixtures", "walker.jpg"));
    await expect(page.getByText("1 of 5 photos added").first()).toBeVisible();
    await page.getByLabel(/This is mine/).check();
    await page.getByLabel(/I won't ask for money/).check();
    await page.getByRole("button", { name: "Send for review" }).click();
    await expect(page).toHaveURL(/\/en\/activity\?listed=1/);
    await expect(page.getByText(title)).toBeVisible();
  });

  test("coordinator approves it, with the photo visible", async ({ page }) => {
    await signIn(page, "ADMIN", "/en/admin/listings");
    const card = page.locator("li", { has: page.getByRole("heading", { name: title }) });
    await expect(card.getByRole("img", { name: /Photo 1/ })).toBeVisible();
    await card.getByRole("button", { name: "Approve and publish" }).click();
    await expect(page.getByText("Listing approved")).toBeVisible();
  });

  test("asker finds it and asks for it", async ({ page }) => {
    await signIn(page, "ASKER", "/en/find");
    await page.getByLabel("Search").fill(title);
    await page.getByRole("button", { name: "Search" }).click();
    await page.getByRole("link", { name: new RegExp(title) }).click();
    itemUrl = page.url();
    await expect(page.getByRole("img").first()).toBeVisible();
    expect((await audit(page)).violations).toEqual([]);
    await page.getByLabel(/Message to the giver/).fill("Would help my father walk to the park.");
    await page.getByLabel(/I will not pay for the item/).check();
    await page.getByRole("button", { name: "Send request" }).click();
    await expect(page.getByText("Request sent")).toBeVisible();
  });

  test("giver says yes and both agree to share contact", async ({ page }) => {
    await signIn(page, "GIVER", "/en/activity");
    await page.getByRole("button", { name: /^Give to / }).first().click();
    await expect(page).toHaveURL(/\/en\/handovers\//);
    const handover = page.url().split("?")[0];
    await page.getByRole("button", { name: "Share my contact details" }).click();
    await signIn(page, "ASKER", "/en/activity");
    await page.goto(handover);
    await page.getByRole("button", { name: "Share my contact details" }).click();
    await expect(page.getByRole("heading", { name: /^Contact / })).toBeVisible();
    await page.getByLabel("When").fill(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
    await page.getByRole("button", { name: "Save plan" }).click();
    await expect(page.getByText("Plan saved")).toBeVisible();
    for (const box of await page.getByRole("checkbox").all()) await box.check();
    await page.getByRole("button", { name: "Confirm handover" }).click();
    await expect(page.getByText(/You've confirmed/)).toBeVisible();
    expect((await audit(page)).violations).toEqual([]);

    await signIn(page, "GIVER", "/en/activity");
    await page.goto(handover);
    for (const box of await page.getByRole("checkbox").all()) await box.check();
    await page.getByRole("button", { name: "Confirm handover" }).click();
    await expect(page.getByText("Handed over. Thank you for giving!")).toBeVisible();
  });

  test("the item is no longer on Find", async ({ page }) => {
    await page.goto(itemUrl || "/en/find");
    await expect(page.getByText(title)).toHaveCount(0);
  });
});
