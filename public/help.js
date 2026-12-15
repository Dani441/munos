// How it works: short steps with real screenshots. Pictures are made by test/shots.py.
import { html, S, Rise, Seg, Icon, go } from '/ui.js';
const G = {
  chair: ['For chairs', [
    ['c-home', 'See what needs you', 'Home counts what is waiting. Tap a number to go straight to it. Under Research, upload your research report so every delegate can read it.'],
    ['c-roll', 'Take the roll', 'Open Delegates and mark who is present. “Present and voting” means they cannot abstain. Absent delegations are left out of votes.'],
    ['c-review', 'Review resolutions', 'Open Resolutions, step 1. Read the file, then press Approve or Send back for changes. The next one opens by itself.'],
    ['c-pick', 'Start the debate', 'In step 2, press Start debate. The resolution goes on the projector and on every delegate’s screen. Press Open projector on the computer connected to the big screen.'],
    ['c-amend', 'Handle amendments', 'Tap an amendment to put it on the projector. Then vote on it, adopt it, or reject it.'],
    ['c-vote', 'Hold the vote', 'Press Vote on the resolution. Delegates vote on their own screens and you watch the count. Press Close voting to see the result, then choose the next resolution.'],
    ['c-motions', 'Deal with motions', 'Motions from delegates appear here, most disruptive first. Accept, put to a vote, or reject.'],
    ['c-notes', 'Check notes', 'Notes between delegations wait for you first. Forward them or block them. You can change this under Home, Committee.'],
    ['c-marks', 'Mark delegates', 'Open Delegates, then Marking. Give marks out of 5 and keep private notes. Sort by highest total to choose awards, or download the list.']]],
  delegate: ['For delegates', [
    ['d-home', 'Start at Home', 'See what is on now, your to-do list and the schedule. The research report is under Research, and the countries are under Committee.'],
    ['d-upload', 'Upload your resolution', 'Choose a PDF or Word file, give it a title and pick your allied countries. Each one is asked to agree.'],
    ['d-reso', 'Submit it', 'Uploading opens once the organiser starts the MUN. When enough allies have agreed, press Submit to the chair. The bar at the top shows how far it has come.'],
    ['d-proj', 'Follow the debate and vote', 'Projector shows what the committee is debating. When a vote opens, the buttons appear at the top of every page.'],
    ['d-notes', 'Pass notes', 'Write to another country or to the chair. The chair may check notes before passing them on.']]],
  organiser: ['For organisers', [
    ['o-ask', 'Ask for an account', 'Press Host a MUN and use your school email address. Once your school is checked, an invite arrives there. Open it and choose a password.'],
    ['o-new', 'Set up your MUN', 'Fill in the dates, when signups open and close, and your committees. It goes on the site straight away, and you get a login for every chair.'],
    ['o-coms', 'Look after your committees', 'See how many countries have signed up and which committees still need a research report. Press Open to see what the chairs see.'],
    ['o-signups', 'Control signups', 'Copy the link to send to schools, and set when signups open and close. You can also ask for a code.'],
    ['o-start', 'Start it on the day', 'Press Start the MUN when you begin. Delegates can then upload resolutions, and signups close. It runs until 11:59 pm on the last day.'],
    ['o-people', 'Find anyone', 'People lists every chair and delegate. Tap Manage to make a new password or remove an account.']]]
};
const FAQ = [['How do I get my login?', 'It appears on your screen as soon as you sign up. Save it. If you lose it, your chair or organiser can make a new one.'], ['Who checks the MUNs?', 'Every school is checked by a person before it gets an organiser account. The invite goes to the school’s own email address.'], ['What happens to my details?', 'Delegates give only a name and a school. The chairs and organisers of that MUN and the site owner can see them. Everything is deleted one full day after the MUN ends. Only the organiser’s own account stays, for the next MUN.']];
export function HelpPage({ who }) {
  const k = G[who] ? who : 'chair', [t, steps] = G[k];
  return html`<div class="guide"><div class="ghead"><h1>How it works</h1><button type="button" class="btn" onClick=${() => go(S.back || '#/')}><${Icon} n="x" s=${18} />Close</button></div><${Seg} label="Guide" v=${k} on=${x => { location.hash = '#/help/' + x; }} opts=${Object.entries(G).map(([a, b]) => [a, b[0]])} />
    <ol aria-label=${t}>${steps.map(([img, h, p], i) => html`<${Rise} as="li" key=${img}><div><b>${i + 1}</b><h2>${h}</h2><p>${p}</p></div><img src=${`/help/${img}.webp`} alt=${'Screenshot: ' + h} width="1100" height="690" loading=${i > 1 ? 'lazy' : 'eager'} /><//>`)}</ol>
    <section class="faq"><h2>Questions</h2>${FAQ.map(([q, a]) => html`<details><summary>${q}</summary><p>${a}</p></details>`)}</section></div>`;
}
