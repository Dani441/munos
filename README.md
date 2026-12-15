# MUNdesk

A website for the paperwork of Model UN: signups, research reports, resolutions, amendments, notes, motions, voting, roll call and marking. It does not run the debate itself.

| Who | What they do |
| --- | --- |
| Site owner | You. Checks schools and invites them. |
| Organiser | A school you invited. Sets up its MUNs, manages committees and accounts, hands out chair logins. |
| Chair | Uploads research reports, reviews resolutions, checks notes, opens votes, takes the roll and marks one committee. |
| Delegate | Registers for a country and gets a login straight away. |

## Put it online for free

You need two free accounts: **Neon** for the database and **Render** for the website. Render's free servers forget their files whenever they restart, so the database has to live somewhere else.

1. **Database.** At neon.com create a project in the Frankfurt region. Press Connect and copy the connection string. It starts with `postgresql://`.
2. **Code.** Push this folder to a GitHub repository.
3. **Website.** At render.com choose New, then Blueprint, and pick the repository. Render reads `render.yaml`. When it asks for `DATABASE_URL`, paste the connection string.
4. Open the address Render gives you, choose **Log in**, then **Chair or organiser**, and log in with `admin123` / `admin123`.
5. **Change that password straight away.** The MUNs page shows a button for it. Anyone who has it controls every MUN.

The MUNs page warns you if the database is not connected.

## How a MUN gets on the site

1. A school presses **Host a MUN** and asks for an organiser account. Nothing is emailed to you. The request appears under **Schools** when you log in.
2. Each request shows whether the email address belongs to the school's website, and links to the website and a web search. Check that the school is real.
3. Press **Approve**. The site makes a one-time link and writes the email for you. You send it from your own mailbox, to the school's address only. Whoever can open that mailbox gets the account, and that is the proof.
4. The organiser chooses a password and sets up the MUN. It goes on the site straight away, with a login for every chair.
5. Delegates find the MUN under their country, choose a committee and a country, and get a login.

If a school contacts you directly, press **Invite a school** instead. Under **Accounts** you can send a new password link, block a school (which pauses its MUNs) or delete it. A school keeps its account for its next MUN.

The site itself does not send emails.

### What stops spam

- A hidden box that only bots fill in.
- Five requests a day from one network, one for each email address, and five waiting from one school.
- Throwaway addresses, and addresses that cannot receive email, are refused.
- Requests are deleted after 30 days. An invite works once, for 14 days. Only a fingerprint of the link is stored.

## The demo MUN

The first time the server starts it adds a made-up MUN called Demo MUN. Log in as `delegate`, `chair` or `organiser`, with the password the same as the username. Delete it from the MUNs page before you share the site widely, because anyone can use those logins. You can add it again from the same page. Set `NO_DEMO=1` to start without it.

## Schedules

Organisers type the schedule under Details. Start each day with `Day 1`, then one event per line with its time first, such as `09:00 Opening ceremony`. Everyone in the MUN sees what is on now and next.

## Signups

Every MUN has a time when signups open and a time when they close. Outside that window nobody can join, and the site shows a login button instead. Signups always end when the organiser presses **Start the MUN**, or when the first day begins if that comes first. After that only organisers can add people.

## Starting and ending

Delegates cannot upload resolutions until the organiser presses **Start the MUN**. From then on it is shown as Ongoing. It stays until 11:59 pm on its last day, in its own country.

## The How it works page

Its pictures come from the demo MUN. After changing the design, run `python3 test/shots.py` to take them again. The horseshoe of flags, the browser icons and the link preview picture are drawn by `python3 test/art.py`.

## Changing the address

Render cannot rename an `onrender.com` address. Make a second web service from the same repository with the name you want and the same `DATABASE_URL`, then set `MOVED_TO` on the old one. Never let two copies use the database at once. Or buy a domain and add it under Settings, Custom Domains.

## Deleting finished MUNs

A MUN leaves the list when its last day ends. One full day later it is deleted with its accounts, files, notes and resolutions. Days follow the clock of the MUN's country. Organisers can download a record first, under Details.

Files must be PDF or Word (.docx), 5 MB at most. Each MUN can store 60 MB.

## On the day

- A free Render server sleeps after 15 minutes without visitors and takes about a minute to wake. Open the site a few minutes before you start. It stays awake while anyone has it open.
- Do not push new code during a session. The site restarts when you do.
- Download a backup now and then: log in as the owner, then MUNs, Download backup. Uploaded files are not included.
- Projector: in Resolutions, step 2, press Open projector on the computer connected to the big screen. It follows whatever the chair is debating.

## Settings

| Variable | What it does |
| --- | --- |
| `DATABASE_URL` | Postgres connection string. Without it, data is kept in the `data` folder. |
| `ADMIN_USER`, `ADMIN_PASS` | First owner login. Only used when there is no owner yet. |
| `MOVED_TO` | Only for a server at an old address: the new address, such as `https://mundesk.onrender.com`. It then sends everyone there and does not touch the database. |
| `NO_DNS` | Set to `1` to skip checking that an email domain exists. Used by the tests. |
| `RESET_ADMIN` | Set to `1` and restart to reset the owner login if you are locked out. Remove it afterwards. |

## Run it on your computer

```
npm install
npm start
```

Then open http://localhost:3000. `npm test` plays through a whole session and checks the rules.

Run one copy of the server at a time. It keeps the live session in memory and writes every change to the database.

## Credits

Flags from flag-icons (MIT). Fonts: Schibsted Grotesk and Source Serif 4 (SIL Open Font License). Interface built with Preact and htm. PDFs are shown with PDF.js (Apache 2.0).
