import { Page, expect } from '@playwright/test';

/**
 * Real login with a dedicated TEST account — more reliable than injecting tokens.
 * Credentials come from env only; never commit them. Seed the account in the
 * dev/test database (never on prod).
 *
 *   E2E_USER=... E2E_PASS=... npx playwright test e2e/<spec>.spec.ts --reporter=list
 */
export async function login(page: Page) {
  const user = process.env.E2E_USER;
  const pass = process.env.E2E_PASS;
  if (!user || !pass) throw new Error('set E2E_USER and E2E_PASS (test account)');

  await page.goto('/');
  await page.locator('{{LOGIN_USER_SELECTOR}}').fill(user);
  await page.locator('{{LOGIN_PASS_SELECTOR}}').fill(pass);
  await page.locator('{{LOGIN_SUBMIT_SELECTOR}}').click();
  // Success = the login form is gone (stabler than waiting for a menu label that may be renamed).
  await expect(page.locator('{{LOGIN_USER_SELECTOR}}')).toBeHidden({ timeout: 20_000 });
}
