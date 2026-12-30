import { test, expect, type Page } from '@playwright/test';
import { OWNER } from '../seed';

/** YYYY-MM-DD in India time, `days` from today. */
function istDate(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
}

/** Clicks "Next month" until the day button with this exact label is shown. */
async function showDay(page: Page, iso: string, suffix = '') {
  // Wait until the calendar has loaded (it shows a placeholder at first).
  await expect(page.getByRole('button', { name: /^\d{4}-\d{2}-\d{2}/ }).first()).toBeVisible();
  // Find the month by date alone: booked days load a moment later than the calendar.
  const anyState = page.getByRole('button', { name: iso });
  for (let i = 0; i < 4 && !(await anyState.isVisible()); i++) {
    await page.getByRole('button', { name: 'Next month' }).click();
  }
  const day = page.getByRole('button', { name: iso + suffix, exact: true });
  await expect(day).toBeVisible();
  return day;
}

// One story, in order: a guest books the whole flat, the dates close,
// an admin approves it.
test.describe.configure({ mode: 'serial' });

const checkIn = istDate(10);
const middle = istDate(11);
const checkOut = istDate(13);
const guestName = 'E2E Guest';

test('guest sends a request for the whole flat', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Choose your dates and time/ })).toBeVisible();

  await (await showDay(page, checkIn)).click();
  await (await showDay(page, checkOut)).click();

  // 7 people is more than one bedroom takes, so both bedrooms are needed.
  const more = page.getByRole('button', { name: 'More guests' });
  for (let i = 2; i < 7; i++) await more.click(); // the form starts at 2
  await expect(page.locator('#f-guests')).toHaveText('7');
  await expect(page.getByText('Whole flat', { exact: true })).toBeVisible();

  await page.locator('#f-guestName').fill(guestName);
  await page.locator('#f-purpose').selectOption('Tirumala darshan');
  await page.locator('#f-mobile').fill('9876543210');
  await page.locator('#f-email').fill('guest@e2e.test');
  await page.getByRole('button', { name: 'Send booking request' }).click();

  await expect(page.getByRole('heading', { name: /Request sent/ })).toBeVisible();
});

test('those dates are now closed to other guests', async ({ page }) => {
  await page.goto('/');
  const day = await showDay(page, middle, ', not available');
  await expect(day).toBeDisabled();
});

test('admin logs in and approves the request', async ({ page }) => {
  await page.goto('/admin/');
  await page.locator('#a-email').fill(OWNER.email);
  await page.locator('#a-pass').fill(OWNER.password);
  await page.getByRole('button', { name: 'Log in' }).click();

  await expect(page.getByText(guestName).first()).toBeVisible();
  await page.getByRole('button', { name: 'Approve' }).first().click();
  await expect(page.getByText(`Approved — ${guestName}`)).toBeVisible();
});

test('a wrong password is refused', async ({ page }) => {
  await page.goto('/admin/');
  await page.locator('#a-email').fill(OWNER.email);
  await page.locator('#a-pass').fill('not-the-password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('alert').first()).toBeVisible();
  await expect(page.locator('#a-pass')).toBeVisible(); // still on the login form
});
