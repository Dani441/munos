// How it works: short steps with real screenshots. Pictures are made by test/shots.py.
import { html, S, Rise, Seg, Icon, go } from '/ui.js';
const G = {
  chair: ['For chairs', [
    ['c-home', 'See what needs you', 'Home counts what is waiting. Tap a number to go straight to it. Under Research, upload your research report so every delegate can read it.'],
    ['c-roll', 'Take the roll', 'Open Delegates and mark who is present. “Present and voting” means they cannot abstain. Absent delegations are left out of votes.'],
    ['c-review', 'Review resolutions', 'Open Resolutions, step 1. Read the file, then press Approve or Send back for changes. The next one opens by itself. Ones you sent back are listed below until the delegates submit them again.'],
    ['c-pick', 'Start the debate', 'In step 2, press Start debate. The resolution goes on the projector and on every delegate’s screen. Press Open projector on the computer connected to the big screen.'],
    ['c-amend', 'Handle amendments', 'Tap an amendment to put it on the projector. Then vote on it, adopt it, or reject it.'],
    ['c-vote', 'Hold the vote', 'Press Vote on the resolution. Delegates vote on their own screens and you watch the count. Press Close voting to see the result, then choose the next resolution.'],
    ['c-motions', 'Deal with motions', 'Motions from delegates appear here, most disruptive first. Accept, put to a vote, or reject.'],
    ['c-notes', 'Check notes', 'Notes between delegations wait for you first. Forward them or block them. You can change this under Home, Committee.'],
    ['c-points', 'Give points as you go', 'Open Delegates, then Points. Tap a country and tap the points for a speech, a question or good teamwork. Resolutions, amendments and motions add points by themselves. “Fewest speeches” shows who has been quiet.'],
    ['c-winners', 'Choose and show the winners', 'Under Winners the top delegates are filled in. Change them if you like, then show the runners-up and the winner on the projector. Nobody sees the points.']]],
  school: ['For MUN directors', [
    ['s-ways', 'Sign up your school', 'Open the MUN’s page and press Sign up your school. Say how many students you bring. You get one code for yourself.'],
    ['s-pick', 'Choose your countries', 'Once the organisers confirm your school, tap free places in the table. Some MUNs hand out the countries instead.'],
    ['s-team', 'Add your students', 'Type each student’s name next to a country. They get a login code at once. Copy all the codes into one message and send it.']]],
  delegate: ['For delegates', [
    ['d-login', 'Log in with your code', 'Your MUN director or the organisers give you a code. Type it on the login page, or open the link they sent.'],
    ['d-home', 'Start at Home', 'See what is on now, your to-do list and the schedule. The research report is under Research, and the countries are under Committee.'],
    ['d-upload', 'Upload your resolution', 'Choose a PDF or Word file, give it a title and pick your allied countries. Each one is asked to agree.'],
    ['d-reso', 'Submit it', 'Uploading opens once the organiser starts the MUN. When enough allies have agreed, press Submit to the chair. The bar at the top shows how far it has come.'],
    ['d-proj', 'Follow the debate and vote', 'Projector shows what the committee is debating. When a vote opens, the buttons appear at the top of every page.'],
    ['d-notes', 'Pass notes', 'Write to another country or to the chair. The chair may check notes before passing them on.']]],
  organiser: ['For organisers', [
    ['o-ask', 'Ask for an account', 'Press Host a MUN and use your school email address. Once your school is checked, an invite arrives there. Open it and choose a password.'],
    ['o-new', 'Set up your MUN', 'Fill in five short steps: about, dates, signups, committees, check. Under signups you decide who can join: schools, single students or both. It goes on the site straight away, and you get a code for every chair. You can change everything later.'],
    ['o-coms', 'Look after your committees', 'See how many countries have signed up and which committees still need a research report. Press Open to see what the chairs see.'],
    ['o-signups', 'Let schools sign up', 'Send schools the link. Each one appears here with its MUN director. Confirm it, and it can choose its places.'],
    ['o-matrix', 'Hand out countries', 'Countries shows every country and committee in one table. Choose a school and tap its places. Schools can also choose for themselves.'],
    ['o-start', 'Start it on the day', 'Press Start the MUN when you begin. Delegates can then upload resolutions, and signups close. It runs until 11:59 pm on the last day.'],
    ['o-people', 'Find anyone’s code', 'People lists everyone with their login code. If someone forgot theirs, look it up here in a second.']]]
};
export const FAQ = [['How do I log in?', 'With your code. Delegates get theirs from their MUN director, or on the screen when they sign up alone. Chairs get theirs from the organisers. If you lose it, they can look it up.'], ['Is MUNdesk free?', 'Yes. Schools can host a MUN, and delegates can join one, without paying for MUNdesk. A conference may ask for its own fee, which it shows on its page.'], ['Does it have a speakers list or a timer?', 'No. MUNdesk handles signups, resolutions, amendments, notes, motions, voting, roll call and points. The chair runs the speakers and the clock the usual way.'], ['Who checks the MUNs?', 'Every organiser’s school is checked by a person before it gets an account. Organisers then confirm the schools that sign up for their MUN.'], ['Can we print?', 'Yes, under More options next to a resolution. It is on the projector and on every screen, so most committees do not need to.'], ['What happens to our details?', 'Very little is stored, and a MUN is deleted one full day after it ends.', ['Read the privacy page', '/privacy']], ['How do I run a MUN for the first time?', 'Our guides cover planning a conference, chairing, resolutions, motions and marking.', ['Read the guides', '/guides']]];
export function HelpPage({ who }) {
  const k = G[who] ? who : 'chair', [t, steps] = G[k];
  return html`<div class="guide"><div class="ghead"><h1>How it works</h1><button type="button" class="btn" onClick=${() => go(S.back || '/')}><${Icon} n="x" s=${18} />Close</button></div><${Seg} label="Guide" v=${k} on=${x => go('/help/' + x)} opts=${Object.entries(G).map(([a, b]) => [a, b[0]])} />
    <ol aria-label=${t}>${steps.map(([img, h, p], i) => html`<${Rise} as="li" key=${img}><div><b>${i + 1}</b><h2>${h}</h2><p>${p}</p></div><img src=${`/help/${img}.webp`} alt=${'Screenshot: ' + h} width="1100" height="690" loading=${i > 1 ? 'lazy' : 'eager'} fetchpriority=${i ? 'auto' : 'high'} /><//>`)}</ol>
    <section class="faq"><h2>Questions</h2>${FAQ.map(([q, a, l]) => html`<details><summary>${q}</summary><p>${a}${l && html` <a href=${l[1]}>${l[0]}</a>.`}</p></details>`)}</section></div>`;
}
