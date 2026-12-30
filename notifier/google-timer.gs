/**
 * Backup timer for the booking emails. Runs free in Google Apps Script and
 * starts the "Send booking emails" job on GitHub every 5 minutes, because
 * GitHub's own timer can be late or skip runs. Setup: SETUP.md, step 5b.
 *
 * The GitHub token is kept in Project Settings → Script properties, under the
 * name GITHUB_TOKEN. Never paste it into this file.
 */
const JOB_URL = 'https://api.github.com/repos/polasandeepreddy/Room-Booking/actions/workflows/notify.yml/dispatches';

/** Run this once. It tests the token, then switches the timer on. */
function setup() {
  startEmailJob();
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'startEmailJob')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('startEmailJob').timeBased().everyMinutes(5).create();
  console.log('Done. The email job now starts every 5 minutes.');
}

function startEmailJob() {
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) throw new Error('Add GITHUB_TOKEN in Project Settings → Script properties first.');
  const res = UrlFetchApp.fetch(JOB_URL, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token.trim(), Accept: 'application/vnd.github+json' },
    payload: JSON.stringify({ ref: 'main' }),
    muteHttpExceptions: true,
  });
  const code = res.getResponseCode();
  // Throwing makes Google email you that the timer is failing.
  if (code < 200 || code > 299) throw new Error('GitHub answered ' + code + '. Check that the token is correct and has not expired.');
}
