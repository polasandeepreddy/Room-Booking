## What changed
<!-- One or two lines: what and why. -->

## How to check
<!-- What to click on the preview link to see the change. -->

## Checklist before merging
- [ ] **CI** is green ✅ (Site — typecheck + build, Notifier — typecheck + tests)
- [ ] **Preview link** (comment below from the PR preview job) opens on a phone
- [ ] Guest page: dates → people → details → send works
- [ ] Admin page (`/admin`): log in, the request shows up, approve / reject works
- [ ] Test bookings made on the preview were rejected or cancelled afterwards (the preview uses the live database)
- [ ] If `firestore.rules` changed: I understand they go live the moment this is merged
