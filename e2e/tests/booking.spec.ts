import { test, expect, type Page } from '@playwright/test';
import { OWNER, PROJECT_ID } from '../seed';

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

async function logIn(page: Page, path: string, email = OWNER.email, password = OWNER.password) {
  await page.goto(path);
  await page.locator('#a-email').fill(email);
  await page.locator('#a-pass').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
}

// One story, in order: the public is kept out, an admin books the whole flat
// for a guest, the dates close, the request is approved.
test.describe.configure({ mode: 'serial' });

const checkIn = istDate(10);
const middle = istDate(11);
const checkOut = istDate(13);
const guestName = 'E2E Guest';

test('the public only sees the login form', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#a-pass')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send booking request' })).toHaveCount(0);
});

test('the phone app can be installed from the login page and opens the dashboard', async ({ page, request }) => {
  // The browser may offer installation before the login form is on screen.
  await page.addInitScript(() => window.addEventListener('load', () => window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true }))));
  await page.goto('/admin/');
  await expect(page.locator('#a-pass')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Install app' })).toBeVisible();
  expect((await (await request.get('/manifest.webmanifest')).json()).start_url).toBe('/admin/');
});

test('the database refuses visitors who are not logged in', async ({ request }) => {
  const base = `http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
  for (const path of ['settings/public', 'bookings', 'holds', 'locks/room1', 'admins']) {
    expect((await request.get(`${base}/${path}`)).status(), path).toBe(403);
  }
  const create = await request.post(`${base}/bookings`, { data: { fields: { status: { stringValue: 'pending' } } } });
  expect(create.status()).toBe(403);
});

test('admin sends a request for the whole flat', async ({ page }) => {
  await logIn(page, '/');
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

test('those dates are now closed', async ({ page }) => {
  await logIn(page, '/');
  const day = await showDay(page, middle, ', not available');
  await expect(day).toBeDisabled();
});

test('admin logs in and approves the request', async ({ page }) => {
  await logIn(page, '/admin/');

  await expect(page.getByText(guestName).first()).toBeVisible();
  await page.getByRole('button', { name: 'Approve' }).first().click();
  await expect(page.getByText(`Approved — ${guestName}`)).toBeVisible();
});

test('a booking can be made without an email', async ({ page }) => {
  await logIn(page, '/');
  await (await showDay(page, istDate(20))).click();
  await (await showDay(page, istDate(21))).click();
  await page.locator('#f-guestName').fill('No Email Guest');
  await page.locator('#f-purpose').selectOption('Tirumala darshan');
  await page.locator('#f-mobile').fill('9876543211');
  await page.getByRole('button', { name: 'Send booking request' }).click();
  await expect(page.getByRole('heading', { name: /Request sent/ })).toBeVisible();
});

test('admin books and approves without leaving the dashboard', async ({ page }) => {
  await logIn(page, '/admin/');
  await page.getByRole('button', { name: 'New booking' }).click();
  await (await showDay(page, istDate(25))).click();
  await (await showDay(page, istDate(26))).click();
  await page.locator('#f-guestName').fill('Dashboard Guest');
  await page.locator('#f-purpose').selectOption('Tirumala darshan');
  await page.locator('#f-mobile').fill('9876543212');
  await page.getByRole('button', { name: 'Send booking request' }).click();
  await page.getByRole('button', { name: 'Open requests to approve it' }).click();
  const card = page.getByRole('listitem').filter({ hasText: 'Dashboard Guest' });
  await card.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText('Approved — Dashboard Guest')).toBeVisible();
});

test('the dashboard form refuses missing or wrong details and booked dates', async ({ page }) => {
  await logIn(page, '/admin/#book');
  const send = page.getByRole('button', { name: 'Send booking request' });
  await expect(await showDay(page, middle, ', not available')).toBeDisabled(); // whole flat already booked

  await send.click(); // nothing filled in
  await expect(page.getByText('Choose your check-in date.')).toBeVisible();
  await expect(page.getByText('Please enter your full name.')).toBeVisible();
  await expect(page.getByText('Choose the purpose of your visit.')).toBeVisible();
  await expect(page.getByText('Enter a 10-digit mobile number.')).toBeVisible();

  await page.locator('#f-mobile').fill('12345');
  await page.locator('#f-email').fill('not-an-email');
  await send.click();
  await expect(page.getByText('Enter a 10-digit mobile number.')).toBeVisible();
  await expect(page.getByText('Enter a valid email, or leave it empty.')).toBeVisible();
  await expect(page.getByRole('heading', { name: /Request sent/ })).toHaveCount(0);
});

test('no more than 5 admins can be added', async ({ page }) => {
  await logIn(page, '/admin/#team');
  const add = page.getByRole('button', { name: 'Add', exact: true });
  for (let n = 2; n <= 5; n++) {
    await add.click();
    await page.locator('#n-name').fill(`Admin ${n}`);
    await page.locator('#n-email').fill(`admin${n}@e2e.test`);
    await page.locator('#n-pass').fill('e2e-admin-pass-123');
    await page.getByRole('button', { name: 'Create login' }).click();
    await expect(page.getByText('e2e-admin-pass-123', { exact: true })).toBeVisible(); // login details preview
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('heading', { name: `Admins (${n} of 5)` })).toBeVisible();
  }
  await expect(add).toBeDisabled();
});

test('a new admin must replace the temporary password at first login', async ({ page }) => {
  await logIn(page, '/admin/', 'admin2@e2e.test', 'e2e-admin-pass-123');
  await expect(page.getByRole('heading', { name: 'Create a new password' })).toBeVisible();
  await page.locator('#c-next').fill('my-own-pass-456');
  await page.locator('#c-again').fill('my-own-pass-456');
  const save = page.getByRole('button', { name: 'Save new password' });

  await page.locator('#c-current').fill('not-the-password');
  await save.click();
  await expect(page.getByText('The current password is incorrect.')).toBeVisible();

  await page.locator('#c-current').fill('e2e-admin-pass-123');
  await save.click();
  await expect(page.getByRole('button', { name: /Requests/ }).first()).toBeVisible();

  // The new password works and the question is not asked again.
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.locator('#a-pass')).toBeVisible(); // logging out has finished
  await logIn(page, '/admin/', 'admin2@e2e.test', 'my-own-pass-456');
  await expect(page.getByRole('button', { name: /Requests/ }).first()).toBeVisible();
});

test('admin can log out from the booking page and the dashboard', async ({ page }) => {
  for (const path of ['/', '/admin/']) {
    await logIn(page, path);
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.locator('#a-pass')).toBeVisible();
  }
});

test('a wrong password is refused', async ({ page }) => {
  await page.goto('/admin/');
  await page.locator('#a-email').fill(OWNER.email);
  await page.locator('#a-pass').fill('not-the-password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('alert').first()).toBeVisible();
  await expect(page.locator('#a-pass')).toBeVisible(); // still on the login form
});
