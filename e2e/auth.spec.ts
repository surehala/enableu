import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { localSupabaseAvailable, resetTestPhone, sql } from "./support/local-db";

// Uses the test phone numbers from supabase/config.jsonc ([auth.sms.test_otp]):
// no SMS is sent and the code is always 123456. Local Supabase only.
const PHONES: Record<string, string> = { mobile: "9000000001", desktop: "9000000002" };

test.describe("sign-up with a phone code", () => {
  test.skip(!localSupabaseAvailable(), "Needs local Supabase (npx supabase start)");

  test("new member signs up, agrees to terms and opts out of updates", async ({ page }, info) => {
    const phone = PHONES[info.project.name] ?? "9000000003";
    resetTestPhone(`91${phone}`);

    await page.goto("/en/sign-in");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign in or join EnableU");
    expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations).toEqual([]);

    // Validation errors are announced and linked to the field.
    await page.getByLabel("Mobile number").fill("12345");
    await page.getByRole("button", { name: "Send my code" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("10-digit Indian mobile number");
    await expect(page.getByLabel("Mobile number")).toHaveAttribute("aria-invalid", "true");

    await page.getByLabel("Mobile number").fill(phone);
    await page.getByRole("button", { name: "Send my code" }).click();
    await expect(page).toHaveURL(/\/en\/sign-in\/verify$/);
    // The full number is never shown or put in the URL.
    await expect(page.getByText(`+91 ••••• ${phone.slice(-5)}`)).toBeVisible();

    await page.getByLabel("6-digit code").fill("000000");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("That code didn't work");

    await page.getByLabel("6-digit code").fill("123456");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(/\/en\/welcome/);
    // After a client-side navigation the page title streams in; wait for it before auditing.
    await expect(page).toHaveTitle(/Welcome to the EnableU community/);
    expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations).toEqual([]);

    // Terms are required; updates are optional and start unticked.
    await page.getByLabel("What should we call you?").fill("Test Member");
    await page.getByLabel("Your area in Bengaluru").selectOption({ label: "Jayanagar" });
    await expect(page.getByLabel(/community updates/)).not.toBeChecked();
    await page.getByRole("button", { name: "Join the community" }).click();
    const alert = page.getByRole("main").getByRole("alert");
    await expect(alert).toContainText("Please agree to the Terms and Conditions");
    await expect(alert).toContainText("Please tick the box to confirm that equipment is passed on as it is");

    // The key points are always on screen, and the full Terms open in place.
    const keyPoints = page.getByRole("region", { name: "Before you join, please read" });
    await expect(keyPoints).toContainText("You use it at your own risk.");
    await page.getByText("Read the full Terms and Conditions here").click();
    await expect(page.getByRole("heading", { name: "10. Limits of our responsibility" })).toBeVisible();

    // Both ticks are needed: one alone is not enough.
    await page.getByLabel(/I have read and agree to the Terms and Conditions/).check();
    await page.getByRole("button", { name: "Join the community" }).click();
    await expect(alert).toContainText("Please tick the box to confirm that equipment is passed on as it is");
    await expect(alert).not.toContainText("Please agree to the Terms");
    await page.getByLabel(/only lists items and connects people/).check();
    await page.getByLabel("Share equipment I no longer use").check();
    await page.getByRole("button", { name: "Join the community" }).click();
    await expect(page).toHaveURL(/\/en\/account$/);
    await expect(page.getByText("Hello, Test Member.")).toBeVisible();

    const consents = sql(
      `select string_agg(consent_type || '=' || granted, ',' order by consent_type::text) from public.consents c
       join auth.users u on u.id = c.user_id where u.phone = '91${phone}'`,
    );
    expect(consents).toBe("community_updates=false,privacy=true,terms=true,transactional_notices=true");
    const versions = sql(
      `select string_agg(distinct policy_version, ',') from public.consents c join auth.users u on u.id = c.user_id where u.phone = '91${phone}'`,
    );
    expect(versions).toBe("2026-12-draft-2");

    // Signing out ends the session; private pages send visitors back to sign in.
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/en$/);
    await page.goto("/en/account");
    await expect(page).toHaveURL(/\/en\/sign-in$/);
  });

  test("private pages are never cached", async ({ request }) => {
    const res = await request.get("/en/sign-in");
    expect(res.headers()["cache-control"]).toContain("no-store");
  });

  test("verify step without a pending code goes back to sign in", async ({ page }) => {
    await page.goto("/en/sign-in/verify");
    await expect(page).toHaveURL(/\/en\/sign-in\?expired=1$/);
    await expect(page.getByRole("status")).toContainText("expired");
  });
});

