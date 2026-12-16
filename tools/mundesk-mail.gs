/**
 * Lets MUNdesk send email from a Gmail account, for free. It can only send. It cannot read anything.
 *
 * 1. Log in to the MUNdesk Gmail account, open https://script.google.com and choose New project.
 * 2. Delete what is there and paste this whole file.
 * 3. Put a long random password between the quotes after SECRET below, and save.
 * 4. Choose Deploy, New deployment, type "Web app". Execute as: Me. Who has access: Anyone. Then Deploy, and allow it.
 * 5. On Render, add these to the mundesk service:
 *      MAIL_URL       the web app address, which ends in /exec
 *      MAIL_SECRET    the same password as below
 *      NOTIFY_EMAIL   the address that approves schools
 * 6. Log in to MUNdesk as the owner, open Schools and press "Send a test email".
 *
 * "Anyone" only means that the MUNdesk server can reach it. Without the password it does nothing.
 * Do not put the password in GitHub or in a chat.
 */
const SECRET = '';

function doPost(e) {
  const say = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  try {
    const m = JSON.parse(e.postData.contents);
    if (SECRET.length < 16) return say({ error: 'Put a password of at least 16 characters in the script, then deploy it again.' });
    if (m.secret !== SECRET) return say({ error: 'The password in the script and MAIL_SECRET are not the same.' });
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+$/.test(m.to)) return say({ error: 'That is not one email address.' });
    const seen = CacheService.getScriptCache(), key = 'sent-' + String(m.once).slice(0, 200);
    if (m.once && seen.get(key)) return say({ ok: true });
    if (MailApp.getRemainingDailyQuota() < 1) return say({ error: 'Gmail’s limit for today has been reached. It starts again tomorrow.' });
    MailApp.sendEmail({ to: m.to, subject: m.subject, body: m.text, htmlBody: m.html, name: 'MUNdesk' });
    if (m.once) seen.put(key, '1', 21600);
    return say({ ok: true });
  } catch (err) {
    return say({ error: String(err && err.message || err) });
  }
}
