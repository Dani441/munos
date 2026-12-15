# Comity

A website for the paperwork of Model UN: signups, research reports, resolutions, amendments, notes, motions, voting, roll call and marking. It does not run the debate itself.

| Who | What they do |
| --- | --- |
| Site owner | You. Approves or rejects every MUN before it is listed. |
| Organiser | Applies to list a MUN, manages its committees and accounts, hands out chair logins. |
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

1. A school fills in **Register your MUN**: school, dates, committees, countries and number of chairs. It gets an organiser login.
2. You log in under **Chair or organiser** and open **MUNs**. Check the request, then approve or reject it.
3. The organiser logs in again and opens the chair logins, which were created on approval.
4. Delegates find the MUN under their country, choose a committee and a country, and get a login.

The site does not send emails. You see new requests when you log in, and organisers see your answer when they log in.

## The demo MUN

The first time the server starts it adds a made-up MUN called Demo MUN. Log in as `delegate`, `chair` or `organiser`, with the password the same as the username. Delete it from the MUNs page before you share the site widely, because anyone can use those logins. You can add it again from the same page. Set `NO_DEMO=1` to start without it.

## Schedules

Organisers type the schedule under MUN details. Start each day with `Day 1`, then one event per line with its time first, such as `09:00 Opening ceremony`. Everyone in the MUN sees what is on now and next.

## Signups

Every MUN has a time when signups open and a time when they close. Outside that window nobody can join, and the site shows a login button instead. Once the MUN starts it is shown as Ongoing.

## The How it works page

Its pictures come from the demo MUN. After changing the design, run `python3 test/shots.py` to take them again.

## Deleting finished MUNs

A MUN leaves the list when its last day ends. One full day later it is deleted with its accounts, files, notes and resolutions. Days are counted in UTC. Organisers can download a record first, under MUN details.

Rejected requests are deleted after 14 days. Files must be PDF or Word (.docx), 5 MB at most. Each MUN can store 60 MB.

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
