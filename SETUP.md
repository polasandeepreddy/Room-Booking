# Tirupati Flat — setup guide

A free, admin-only booking site for one 2-bedroom flat. Everything runs on free plans:

| Piece | Service (free) | Limit that matters |
|---|---|---|
| Website | Firebase Hosting (Spark) — `https://<project>.web.app` | 10 GB storage, 360 MB/day transfer |
| Database | Cloud Firestore (Spark) | 50,000 reads / 20,000 writes per day |
| Admin logins | Firebase Authentication | unlimited email/password users |
| Emails + reminders | GitHub Actions (this public repo) + Gmail | Gmail ~500 emails/day |

No card or paid plan is needed anywhere.

## How it works

```
Admin (logged in) ──► Firestore  bookings/{id}  (status: pending)
                           holds/{room_booking} (exact times) + locks/{room} (→ no double booking)
Admin dashboard ─► approve / reject  (transaction: first admin wins, closes it for others)
GitHub Actions, every 5 min ─► reads Firestore ─► sends due emails ─► marks them sent
Guest taps "I'm coming" / "I can't come" in email ─► /respond page ─► updates Firestore
```

* **Rooms:** groups up to *N* people (default 6, change in Settings) get one bedroom automatically; larger groups get the whole flat.
* **Pending holds dates:** a request blocks its dates straight away; a rejection or cancellation frees them.
* **Emails:** admins on every new request and guest cancellation; guest on approval, rejection and host cancellation; daily reminders from 4 days before check-in (after 8 am IST) until the guest answers; one final note the day before for guests who tapped "I'm coming".
* Emails normally arrive within 5–15 minutes (GitHub's timer is not exact). Nothing is lost — failed emails are retried every run and shown on the booking card in the dashboard.

## One-time setup (about 30 minutes)

### 1. Create the Firebase project
1. Go to <https://console.firebase.google.com> → **Add project**. Analytics is not needed. Stay on the free **Spark** plan.
2. **Build → Firestore Database → Create database** → *production mode* → location **asia-south1 (Mumbai)**.
3. **Build → Authentication → Get started → Email/Password → Enable**.
4. **Authentication → Users → Add user** with the owner's email and a password.

### 2. Connect the website
1. **Project settings → General → Your apps → Web (`</>`)** → register an app (no hosting checkbox needed).
2. Copy `.env.example` to `.env.local` and paste the config values in. They are public by design; security is in `firestore.rules`.
3. Put the project id into `.firebaserc` (replace `your-firebase-project-id`).

### 3. Deploy the site and the security rules
```bash
npm install
firebase login          # opens your browser once
npm run deploy          # builds ./out and deploys Hosting + Firestore rules
```
The site is now live at `https://<project-id>.web.app`. Repeat `npm run deploy` after any change.

### 4. Make yourself the owner
1. **Project settings → Service accounts → Generate new private key** → save it as `service-account.json` in the project folder (it is git-ignored; never commit it).
2. Run:
   ```bash
   cd notifier
   npm install
   # Windows PowerShell:  $env:GOOGLE_APPLICATION_CREDENTIALS="..\service-account.json"
   # macOS/Linux:         export GOOGLE_APPLICATION_CREDENTIALS=../service-account.json
   npx tsx src/make-owner.ts owner@example.com "Owner Name"
   ```
3. Open `https://<project-id>.web.app/admin/`, log in, fill in **Settings** (address, phone, UPI ID for donations), and add the other admins in **Team** (5 admins at most, owner included). The owner is shown as **Super admin**. New admins get a temporary password and must replace it at first login.

### 5. Turn on emails (GitHub Actions + Gmail)
1. On the Gmail account that will send the emails: turn on **2-Step Verification**, then create an **App password** at <https://myaccount.google.com/apppasswords>.
2. In GitHub → this repo → **Settings → Secrets and variables → Actions**:
   * **Secrets:** `FIREBASE_SERVICE_ACCOUNT` = the whole contents of `service-account.json`; `SMTP_USER` = the Gmail address; `SMTP_PASS` = the 16-letter app password.
   * **Variables:** `SITE_URL` = `https://<project-id>.web.app`; `MAIL_FROM_NAME` = e.g. `Tirupati Flat`.
3. Push the code. Then **Actions → Send booking emails → Run workflow** to test it. A green tick means it worked; open the run to see what was sent.
4. Delete the local `service-account.json` if you no longer need it.

### 5b. Backup email timer (Google Apps Script, free)
GitHub's timer can be late or skip runs. This starts the same job every 5 minutes from your Google account. Both can be on: the job never runs twice at once and never sends an email twice.
1. GitHub → **Settings → Developer settings → Fine-grained tokens → Generate new token**. Repository access: only this repo. Permissions → Repository → **Actions: Read and write**. Copy the token.
2. <https://script.google.com> → **New project** → replace the code with `notifier/google-timer.gs` → save.
3. **Project Settings → Script properties** → add `GITHUB_TOKEN` with the token as its value.
4. In the editor choose the function **setup** → **Run** → allow access.

When the token expires, Google emails you that the script failed. Make a new token and replace the value in step 3.

### 6. Automatic deploys from GitHub (optional, recommended)
Every push to `main` builds the site and deploys it to Firebase Hosting (`.github/workflows/deploy.yml`).
1. Google Cloud console → **IAM** → find the `firebase-adminsdk-…@tirupati-room.iam.gserviceaccount.com` account → **Edit** → add the roles **Firebase Hosting Admin**, **Firebase Rules Admin** and **API Keys Viewer**.
2. GitHub → **Settings → Secrets and variables → Actions → Variables**: add `FIREBASE_PROJECT_ID` = `tirupati-room` and the six `NEXT_PUBLIC_FIREBASE_*` values from `.env.local` (they are public).
3. The `FIREBASE_SERVICE_ACCOUNT` secret from step 5 is reused.
4. Push to `main`, or run **Actions → Deploy website → Run workflow**.

The same workflow also publishes `firestore.rules`, before the site. Do not deploy from your computer: GitHub is the only way to production.

### 7. Protect `main` (recommended)
GitHub → **Settings → Branches → Add branch ruleset** (or *Add rule*) for `main`:
* **Require a pull request before merging**
* **Require status checks to pass**: add `Site — typecheck + build` and `Notifier — typecheck + tests` (they appear after CI has run once)
* **Block force pushes**

## Making a change (the professional way)
```
local branch → push → Pull Request ─┬─ CI: typecheck + build + 24 tests  → ✅ / ❌
                                     └─ Preview: temporary site, link on the PR
             review "Files changed" + test the preview link → Merge
main ─┬─ CD: security rules + site → https://tirupati-room.web.app
      └─ CI runs again on main
```
1. `git checkout main && git pull` then `git checkout -b feature/short-name`
2. Change code, test on `npm run dev`, then `git add -A && git commit -m "What changed"` and `git push -u origin feature/short-name`
3. On GitHub click **Compare & pull request**. The checklist from `.github/pull_request_template.md` fills in.
4. Check the PR:
   * **Files changed** tab: the exact difference against `main`.
   * **Checks** at the bottom: both CI jobs must be green.
   * **Preview link** comment: open it on a phone and try the change. Previews use the live database, so reject or cancel test bookings afterwards.
5. If it is good, **Squash and merge**. Within about 3 minutes it is live. If not, push more commits to the same branch; CI and the preview update.
6. Something went wrong in production? Firebase console → Hosting → **Release history → Roll back** to the previous version (instant), then fix it with a new PR.

## Everyday use
* **Admins:** open `/admin/` (to install it on a phone, tap **Install app** on the login page). Waiting requests show at the top; **Approve** or **Reject**. If another admin got there first, you'll see who.
* **New booking:** open `/admin/` → **New booking** (or the main link) and log in; admins enter bookings for guests. The public cannot see or book anything. Guests only get emails, with buttons to say if they are coming.

## Adding WhatsApp or the TTD app later
Notification channels live in `notifier/src/channels/`. Each message is built once and passed to every enabled channel.
* **WhatsApp:** `whatsapp.ts` is written for the WhatsApp Business Cloud API. Add the `WHATSAPP_*` secrets described in that file, and the env lines in `.github/workflows/notify.yml`. Meta may charge beyond its free allowance, so check their pricing first.
* **TTD app:** `ttd.ts` is a placeholder webhook, because TTD has no public API today.

## Development
```bash
npm run dev                 # site on http://localhost:3000 (uses .env.local)
npm run typecheck
cd notifier && npm test     # reminder/notification timing tests
cd notifier && npm run dry-run   # shows which emails are due, sends nothing (needs credentials)
```

The previous SQLite/Next.js-server version is kept in `_legacy/` for reference. It is not built or deployed and can be deleted.
