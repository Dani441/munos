# MUNdesk

A website for the paperwork of Model UN: signups, research reports, resolutions, amendments, notes, motions, voting, roll call, points and winners. It does not run the debate itself.

| Who | What they do |
| --- | --- |
| Site owner | You. Checks schools and invites them. |
| Organiser | A school you invited. Sets up its MUNs, confirms schools, gives out countries, hands out chair codes. |
| MUN director | The teacher or student who brings a school's team. Signs the school up, chooses its countries, types the students' names and sends each one a code. |
| Chair | Uploads research reports, reviews resolutions, checks notes, opens votes, takes the roll, gives points and chooses the winners of one committee. |
| Delegate | Logs in with a code. Uploads resolutions, sends notes, proposes motions and votes. |

## How people log in

Everyone inside a MUN types one code, such as `ABCD-2345`. There is nothing else to remember. Delegates get it from their MUN director, chairs and directors from the organiser. Organisers can look up any code under **People**, or make a new one, which ends the old login. Codes can be copied as a message, shown as cards or downloaded as a list.

Only organisers and the site owner use an email address or username with a password: choose **Log in**, then **Organiser? Use your email**.

Codes are stored readable, because organisers have to look them up. They are deleted with the MUN. After 40 wrong codes in ten minutes, one network has to wait.

## Put it online for free

You need two free accounts: **Neon** for the database and **Render** for the website. Render's free servers forget their files whenever they restart, so the database has to live somewhere else.

1. **Database.** At neon.com create a project in the Frankfurt region. Press Connect and copy the connection string. It starts with `postgresql://`.
2. **Code.** Push this folder to a GitHub repository.
3. **Website.** At render.com choose New, then Blueprint, and pick the repository. Render reads `render.yaml`. When it asks for `DATABASE_URL`, paste the connection string.
4. Open the address Render gives you, choose **Log in**, then **Organiser? Use your email**, and log in with `admin123` / `admin123`.
5. **Change that password straight away.** The MUNs page shows a button for it. Anyone who has it controls every MUN.

The MUNs page warns you if the database is not connected.

## How a MUN gets on the site

1. A school presses **Host a MUN** and asks for an organiser account. Nothing is emailed to you. The request appears under **Schools** when you log in.
2. Each request shows whether the email address belongs to the school's website, and links to the website and a web search. Check that the school is real.
3. Press **Approve**. The site makes a one-time link and writes the email for you. You send it from your own mailbox, to the school's address only. Whoever can open that mailbox gets the account, and that is the proof.
4. The organiser chooses a password and sets up the MUN. It goes on the site straight away, with a code for every chair.
5. Schools sign up their teams, and students on their own choose a country. See Signups.

If a school contacts you directly, press **Invite a school** instead. Under **Accounts** you can send a new password link, block a school (which pauses its MUNs) or delete it. A school keeps its account for its next MUN.

The site itself does not send emails.

### What stops spam

- A hidden box that only bots fill in.
- Five requests a day from one network, one for each email address, and five waiting from one school.
- Throwaway addresses, and addresses that cannot receive email, are refused.
- Requests are deleted after 30 days. An invite works once, for 14 days. Only a fingerprint of the link is stored.

## Privacy and terms

Both pages are linked at the bottom of the site. Under **MUNs** the owner types the name and contact email they show. The text is in `public/legal.js`. It is a plain description of what the site does, not legal advice, so have someone check it before a school pays you.

## Google and other search engines

The site starts hidden: every page says `noindex` and there is no sitemap. To open it, log in as the owner, go to **MUNs**, open **Google: the site is hidden** and press **Show the site on Google**. It refuses while the password is still the default one. The same panel takes a verification code from Google Search Console. Afterwards, submit `/sitemap.xml` there.

Demo MUNs, missing pages and everything behind the login are never listed, also when the site is open.

How it works: public pages have their own addresses (`public/paths.js`, with their titles and descriptions). `lib/draw.js` draws them on the server with the same components the browser uses, and `lib/seo.js` adds previews, structured data, `robots.txt` and the sitemap. The guides are in `lib/guides.js`. Change the `day` of a guide when you change its text.

If you buy a domain, set `PUBLIC_URL` (for example `https://mundesk.com`), so search engines see one address.

## The demo MUNs

Two made-up MUNs are added the first time the server starts. Type these codes at **Log in**.

| Code | Who |
| --- | --- |
| `DELEGATE` | A delegate in Demo MUN, which is going on now |
| `CHAIR` | A chair in Demo MUN |
| `SCHOOL` | A MUN director in Demo MUN |
| `ORGANISER` | An organiser of Demo MUN |
| `SCHOOL2` | A MUN director still choosing countries for Demo Spring MUN, which is open for signups |
| `ORGANISER2` | An organiser of Demo Spring MUN, with a school waiting to be confirmed |

Delete them from the MUNs page before you share the site widely, because anyone can use those codes. You can add them again from the same page. Set `NO_DEMO=1` to start without them.

## Schedules

Organisers type the schedule under **Schedule**, next to the dates, and see what everyone else will see as they type. Start each day with `Day 1`, `Friday` or `Friday 5 March` on its own line, then one event per line with its time first, such as `09:00 Opening ceremony`. A line such as `Friday prayers` does not start a new day. The dates and schedule can be changed at any time, also during the MUN. Everyone in the MUN sees what is on now and next.

## Signups

A school signs up once. Its MUN director says how many students are coming and gets a code. The organiser confirms the school, then either side fills in the country table. The director types a name next to each place and the student's code appears.

Students can also sign up alone. Organisers decide while setting up the MUN, and later under **Signups**, who can sign up, whether schools choose their own countries, whether schools need confirming, and the most places for one school.

Every MUN has a time when signups open and a time when they close. Signups always end when the organiser presses **Start the MUN**, or when the first day begins if that comes first. After that only organisers can add people. A closing time after the start of the first day is refused, with the latest possible time.

A school cannot hold more countries than its places. To give it more, raise its places under **Signups, Manage** or with the button under **Countries**.

## Points and winners

Chairs tap a country under **Delegates, Points** and add points as the session goes on: speeches, questions, teamwork, writing, warnings. Approved and passed resolutions, adopted amendments and accepted motions add points by themselves, which can be switched off. Only chairs and organisers see points.

Under **Winners** the site suggests the delegates with the most points and the chair decides: one winner and up to three runners-up. The projector shows the runners-up first, then the winner, with no points and no ranking. Organisers can present every committee in turn at the closing ceremony.

## Printing

Resolutions are meant to be read on screen. Chairs and organisers can still print one, after a message that says how many sheets it would use.

## Starting and ending

Delegates cannot upload resolutions until the organiser presses **Start the MUN**. From then on it is shown as Ongoing. It stays until 11:59 pm on its last day, in its own country.

## The How it works page

Its pictures come from the demo MUN. After changing the design, run `python3 test/shots.py` to take them again. The horseshoe of flags, the browser icons and the link preview picture are drawn by `python3 test/art.py`.

## Changing the address

Render cannot rename an `onrender.com` address. Make a second web service from the same repository with the name you want and the same `DATABASE_URL`, then set `MOVED_TO` on the old one. Never let two copies use the database at once. Or buy a domain and add it under Settings, Custom Domains.

## Deleting finished MUNs

A MUN leaves the list when its last day ends. One full day later it is deleted with its accounts, files, notes and resolutions. Days follow the clock of the MUN's country. Organisers can download a record first, under Details.

Files must be PDF or Word (.docx), 10 MB at most. Each MUN can store 60 MB.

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

Then open http://localhost:3000. `npm test` checks the dates and the schedule reader, then plays through a whole session and checks the rules.

`node test/load.mjs 400 8` runs a whole conference at once against a copy of the site: 400 delegates in 8 committees arrive in one minute, debate, open a resolution together, vote together three times, and lose the Wi-Fi. Read the top of the file for how to slow it down to the speed of Render's free plan.

Run one copy of the server at a time. It keeps the live session in memory and writes every change to the database.

## Credits

Flags from flag-icons (MIT). Fonts: Schibsted Grotesk and Source Serif 4 (SIL Open Font License). Interface built with Preact and htm. PDFs are shown with PDF.js (Apache 2.0).

## Keeping the free server awake

Render's free plan puts the site to sleep after 15 minutes without visitors, and the next visitor waits up to a minute. Set `KEEP_AWAKE_UNTIL` to a date (for example `2027-01-01`) and until then the site visits itself every 10 minutes so it stays awake. Every awake hour counts against Render's 750 free hours a month, which all your free services share. On a paid plan, leave it out.
