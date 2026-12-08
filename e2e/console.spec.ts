import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { localSupabaseAvailable, sql } from "./support/local-db";
import { signInWithTestPhone } from "./support/sign-in";

// Uses the fixtures in supabase/seed.sql (run `npx supabase db reset` first).
const seeded = () => localSupabaseAvailable() && sql("select count(*) from public.profiles where display_name = 'Test Coordinator'") === "1";
const PAGES = ["", "/listings", "/people", "/requests", "/categories", "/audit", "/time"];
const audit = (page: import("@playwright/test").Page) =>
  new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();

test.describe("coordinator console", () => {
  test.skip(!seeded(), "Needs local Supabase with the dev seed");
  test.describe.configure({ mode: "serial" });

  test("members cannot open the console", async ({ page }) => {
    await signInWithTestPhone(page, "9000000004");
    await expect(page).toHaveURL(/\/en\/account$/);
    await page.goto("/en/admin/people");
    await expect(page).toHaveURL(/\/en\/admin\/no-access$/);
    await expect(page.getByText("Test Held")).toHaveCount(0);
  });

  test("every console page passes the accessibility scan", async ({ page }) => {
    await signInWithTestPhone(page, "9000000009", "/en/admin");
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await expect(page.getByText("Listings waiting for review")).toBeVisible();
    for (const p of PAGES) {
      await page.goto(`/en/admin${p}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect((await audit(page)).violations, `axe on /en/admin${p}`).toEqual([]);
      // No sideways scrolling of the whole page on a phone; wide tables scroll inside their own box.
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `page width on /en/admin${p}`).toBeLessThanOrEqual(0);
    }
    // The console is English-only, so other language URLs go to English.
    await page.goto("/kn/admin");
    await expect(page).toHaveURL(/\/en\/admin$/);
  });

  test("review queue enforces the safety pathways", async ({ page }, info) => {
    test.skip(info.project.name !== "mobile", "Changes data; runs once");
    await signInWithTestPhone(page, "9000000009", "/en/admin/listings");
    const hearing = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Behind-the-ear hearing aid" }) });
    await expect(hearing.getByText("Referral only")).toBeVisible();
    await expect(hearing.getByRole("button", { name: "Approve and publish" })).toHaveCount(0);
    await expect(hearing.getByText(/past the 72-hour promise/)).toBeVisible();

    // Returning without a reason is refused with a plain message.
    await hearing.getByRole("button", { name: "Return with reason" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("missing or not valid");

    const frame = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Folding walking frame" }) });
    await frame.getByRole("button", { name: "Approve and publish" }).click();
    await expect(page.getByRole("status")).toContainText("Listing approved");
    expect(sql("select status from public.listings l join public.items i on i.id = l.item_id where i.title = 'Folding walking frame'")).toBe("available");
  });

  test("held record: add with consent, give an item, then withdraw", async ({ page }, info) => {
    test.skip(info.project.name !== "mobile", "Changes data; runs once");
    sql("delete from public.assisted_contacts where display_name = 'Test Held E2E'");
    await signInWithTestPhone(page, "9000000009", "/en/admin/people");
    await page.getByLabel("First name or nickname").fill("Test Held E2E");
    await page.getByLabel("Other way to reach them", { exact: true }).fill("Call via neighbour");
    await page.getByLabel("Area", { exact: true }).selectOption({ label: "Jayanagar" });
    await page.getByRole("button", { name: "Add person" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("consent statement");

    await page.getByLabel("First name or nickname").fill("Test Held E2E");
    await page.getByLabel("Other way to reach them", { exact: true }).fill("Call via neighbour");
    await page.getByLabel("Area", { exact: true }).selectOption({ label: "Jayanagar" });
    await page.getByLabel("I read the statement and they agreed.").check();
    await page.getByLabel(/practice record/).check();
    await page.getByRole("button", { name: "Add person" }).click();
    await expect(page.getByRole("status")).toContainText("consent recorded");

    const person = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Test Held E2E" }) });
    await person.getByText("Add an item they are giving").click();
    await person.getByLabel("What is it?").fill("Bed rail");
    await person.getByLabel("They confirmed it is theirs to give away.").check();
    await person.getByRole("button", { name: "Add item for review" }).click();
    await expect(page.getByRole("status")).toContainText("in the review queue");

    const again = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Test Held E2E" }) });
    await again.getByText("They asked to be removed").click();
    await again.getByLabel("Yes, they withdrew consent").check();
    await again.getByRole("button", { name: "Withdraw consent" }).click();
    await expect(page.getByRole("status")).toContainText("Consent withdrawn");
    expect(sql("select l.status from public.listings l join public.assisted_contacts c on c.id = l.assisted_contact_id where c.display_name = 'Test Held E2E'")).toBe("withdrawn");
  });

  test("locked switches cannot be turned on", async ({ page }) => {
    await signInWithTestPhone(page, "9000000009", "/en/admin/categories");
    const payments = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "payments" }) });
    await expect(payments.getByText(/Locked/)).toBeVisible();
    await expect(payments.getByRole("button")).toHaveCount(0);
  });
});
