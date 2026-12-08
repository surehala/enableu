import { expect, type Page } from "@playwright/test";

/** Sign in with a local test number (code is always 123456). */
export async function signInWithTestPhone(page: Page, tenDigits: string, next = "/en/account") {
  await page.goto(`/en/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Mobile number").fill(tenDigits);
  // The other browser project may be signing in with the same test number at
  // the same moment; the 1-second resend limit then refuses one of them. Retry once.
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.getByRole("button", { name: "Send my code" }).click();
    try {
      await expect(page).toHaveURL(/\/en\/sign-in\/verify$/, { timeout: 4000 });
      break;
    } catch (error) {
      if (attempt === 2) throw error;
      await page.waitForTimeout(1500);
    }
  }
  await page.getByLabel("6-digit code").fill("123456");
  await page.getByRole("button", { name: "Continue" }).click();
}
