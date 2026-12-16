// Guides for people who run or join a MUN. Plain pages: they need no JavaScript and no login.
// day: when the text was last changed. Keep the example resolution and the school list correct when editing.
const pic = (n, alt) => `<figure><img src="/help/${n}.webp" alt="${alt}" width="1100" height="690" loading="lazy"><figcaption>${alt}</figcaption></figure>`;
const table = (head, rows) => `<div class="scroll"><table><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;

export const GUIDES = {
'how-to-host-a-mun': { day: '2026-12-16', t: 'How to host a MUN at your school', title: 'How to host a MUN conference: a step-by-step plan', desc: 'Plan a Model UN conference from scratch: the team, dates, committees, countries, signups, chairs and the day itself, with a timeline and checklist.', sum: 'A plan from the first idea to the closing ceremony, with a timeline.', body: `
<p class="lead2">Hosting a Model UN conference is mostly planning. If the committees, countries and chairs are settled early, the day itself runs well. This is a plan for a one or two day school conference.</p>
<h2>1. Get permission and a small team</h2>
<p>Start with a teacher who will be responsible for the event, and ask the school for a date and rooms. Then fill these roles:</p>
<ul><li><b>MUN director:</b> the teacher in charge, and the contact for other schools.</li><li><b>Secretary-General:</b> the student who leads the conference and makes the final decisions.</li><li><b>Head of chairs:</b> finds and trains the chairs.</li><li><b>Head of logistics:</b> rooms, food, badges, projectors and the timetable.</li></ul>
<h2>2. Choose a size you can manage</h2>
<p>For a first conference, three or four committees of 15 to 25 delegates is plenty. Each committee needs one room, two chairs and a projector. It is better to run three good committees than eight empty ones.</p>
<h2>3. Choose committees and topics</h2>
<p>Mix one or two well-known committees, such as the Human Rights Council or the World Health Organization, with one that is harder, such as the Security Council. Give each committee one or two topics. A good topic has real disagreement between countries and enough public information for a beginner to research.</p>
<h2>4. Make the country list</h2>
<p>Include the countries that matter most to each topic, then add a spread from every region. The Security Council has 15 members, including the five permanent ones: China, France, Russia, the United Kingdom and the United States. Leave out countries nobody will represent, because empty seats make debates and votes weaker.</p>
<h2>5. Open signups</h2>
<p>Send schools one message with the date, place, fee, committees and how to sign up. Say how many students each school can bring and when signups close. Decide whether schools choose their countries or you hand them out.</p>
${pic('o-matrix', 'One table that shows every country and committee, and which school has each place')}
<h2>6. Train the chairs</h2>
<p>Chairs make or break a conference. Run at least one practice session where they chair a short debate. Ask each pair to write a research report of two or three pages for their delegates, and publish it at least three weeks before the conference. Our <a href="/guides/how-to-chair-a-mun-committee">chairing guide</a> is a good start.</p>
<h2>7. Plan the day</h2>
${table(['Time', 'What happens'], [['08:00', 'Registration'], ['08:30', 'Opening ceremony'], ['09:15', 'Lobbying: delegates form groups and agree on resolutions'], ['11:00', 'First debate'], ['12:30', 'Lunch'], ['13:30', 'Second debate'], ['15:30', 'Closing ceremony and awards']])}
<h2>A simple timeline</h2>
${table(['Before the MUN', 'What to finish'], [['4 months', 'Date, rooms, teacher in charge, core team'], ['3 months', 'Committees, topics and country lists'], ['10 weeks', 'Invitations sent and signups open'], ['6 weeks', 'Chairs chosen and trained'], ['3 weeks', 'Research reports published, countries confirmed'], ['1 week', 'Room plan, projector test, name badges'], ['The day before', 'Walk through every room with the chairs']])}
<h2>Common mistakes</h2>
<ul><li><b>Opening signups too late.</b> Schools need time to get permission from parents.</li><li><b>Too many committees.</b> Ten people cannot hold a real debate on a wide topic.</li><li><b>No backup.</b> Have a spare laptop and a way to carry on if the internet fails.</li><li><b>Printing everything.</b> Put resolutions on the projector and on phones instead.</li></ul>` },

'how-to-write-a-mun-resolution': { day: '2026-12-16', t: 'How to write a MUN resolution', title: 'How to write a MUN resolution, with an example', desc: 'The three parts of a Model UN resolution, lists of opening phrases for preambulatory and operative clauses, formatting rules and a full example.', sum: 'The parts, the phrases, the format, and a full example to learn from.', body: `
<p class="lead2">A resolution is a formal text that says what a committee thinks about a problem and what it wants to do. In Model UN it has three parts: the heading, the preambulatory clauses and the operative clauses. The whole text is one long sentence.</p>
<h2>The heading</h2>
<p>Name the committee, the topic, the main submitter and the co-submitters. Then write the committee’s name again, followed by a comma. That is the subject of the sentence.</p>
<h2>Preambulatory clauses: why</h2>
<p>These explain the problem and what has already been done. Each one starts with a phrase in italics and ends with a comma. They are not numbered.</p>
<p><b>Useful openings:</b> Alarmed by, Aware of, Bearing in mind, Believing, Concerned by, Convinced that, Deeply regretting, Emphasising, Guided by, Having considered, Noting, Recalling, Recognising, Welcoming.</p>
<h2>Operative clauses: what</h2>
<p>These say what should happen. They are numbered, start with an underlined verb, and end with a semicolon. The last one ends with a full stop. Good clauses say who does it, how, and by when.</p>
<p><b>Useful openings:</b> Asks, Calls upon, Encourages, Endorses, Invites, Recommends, Requests, Suggests, Supports, Urges.</p>
<p>Some verbs are only for the Security Council, because only it can make decisions that all members must follow. In other committees, avoid “Demands” and “Decides” when you are telling countries what to do.</p>
<h2>A full example</h2>
<div class="reso"><p><b>Forum:</b> World Health Organization<br><b>Question of:</b> Clean air in growing cities<br><b>Main submitter:</b> Kenya<br><b>Co-submitters:</b> Brazil, Japan, Qatar</p><p>The World Health Organization,</p><p><i>Recognising</i> that air pollution harms the health of people in every region,</p><p><i>Concerned</i> that many fast-growing cities do not measure the quality of their air,</p><p><i>Noting</i> that children and older people are affected most,</p><ol><li><u>Encourages</u> Member States to measure air quality in every city with more than 500,000 people and to publish the results each month;</li><li><u>Recommends</u> that cities improve buses and trains first in the districts with the worst air;</li><li><u>Invites</u> countries with experience in this field to share training and equipment through yearly regional workshops;</li><li><u>Requests</u> a report on progress after two years.</li></ol></div>
<h2>Sub-clauses</h2>
<p>If a clause needs detail, end its first line with a colon and add points a), b) and c). Do not use a sub-clause for a single point.</p>
<h2>Check it before you submit</h2>
<ul><li>Does every operative clause say something a country could really do?</li><li>Is it clear who pays and who checks?</li><li>Does each preambulatory clause end with a comma, and each operative clause with a semicolon?</li><li>Would your country really support it?</li><li>Do you have enough co-submitters or signatories? The number differs between conferences, so ask your chair.</li></ul>
<h2>What happens next</h2>
<p>The chairs or an approval panel check the text. Then the main submitter reads out the operative clauses, the committee debates it, delegates propose amendments, and everyone votes.</p>
${pic('d-upload', 'Uploading a finished resolution and choosing allied countries')}` },

'how-to-chair-a-mun-committee': { day: '2026-12-16', t: 'How to chair a MUN committee', title: 'How to chair a MUN committee: guide and phrases', desc: 'A practical guide for Model UN chairs: preparing, opening the session, running debate, amendments and votes, staying fair, and phrases to use.', sum: 'What to prepare, what to say, and how to stay fair under pressure.', body: `
<p class="lead2">A chair keeps the debate fair, clear and on time. You do not need to know everything about the topic. You need to know the rules, speak calmly, and make sure quiet delegates get a turn.</p>
<h2>Before the conference</h2>
<ul><li>Read your conference’s rules of procedure. They differ, so never rely on what another conference did.</li><li>Write the research report with your co-chair and publish it early.</li><li>Agree who does what. One chair leads the debate while the other keeps the list of speakers, the notes and the marks. Swap after each break.</li><li>Test the projector in your own room.</li></ul>
<h2>Opening the session</h2>
<ol><li>Welcome everyone, introduce yourselves and explain the house rules in two minutes.</li><li>Take the roll. Delegates answer “present”, or “present and voting”, which means they may not abstain on resolutions.</li><li>Work out the majority and write it where you can see it.</li><li>Open the first topic.</li></ol>
${pic('c-roll', 'Taking the roll: absent, present, or present and voting')}
<h2>Running the debate</h2>
<p>Ask the main submitter to read out the operative clauses and make a speech. Then open the floor. Choose speakers from different parts of the room, and keep a note of who has spoken. If the debate slows down, ask a direct question, such as “Does any delegation see a problem with clause 3?”</p>
<h2>Amendments</h2>
<p>Read each amendment aloud and show it on the screen. Let the submitter explain it, hear a speech against it, and vote. In many conferences, if the main submitter agrees to a change it is friendly and needs no vote. Check your own rules.</p>
<h2>Voting</h2>
<ol><li>Announce that you are moving into voting procedure. Nobody enters, leaves or talks.</li><li>Ask for votes in favour, votes against, and abstentions.</li><li>Say the numbers aloud, then the result.</li></ol>
<p>A resolution usually passes if more delegates vote for it than against it. Some conferences use other majorities, and in the Security Council a vote against by a permanent member is a veto.</p>
${pic('c-vote', 'The chair watches the count while delegates vote on their own screens')}
<h2>Phrases that help</h2>
${table(['When', 'What to say'], [['Starting', '“The house will come to order.”'], ['Opening the floor', '“The floor is now open. Are there any delegations wishing to speak?”'], ['Calling a speaker', '“Kenya, you have been recognised. Please take the floor.”'], ['Questions', '“Does the delegate open themselves to points of information?”'], ['Time is short', '“Please come to your closing remarks.”'], ['Noise', '“Decorum, please.”'], ['Voting', '“We are now in voting procedure. Please do not leave the room.”']])}
<h2>Staying fair</h2>
<ul><li>Never show your own opinion on the topic.</li><li>Do not always choose your friends or the loudest delegates.</li><li>If you make a mistake, say so and correct it. It earns respect.</li><li>Mark speeches as you go, not from memory. See <a href="/guides/mun-awards-and-marking">how to mark delegates</a>.</li></ul>` },

'mun-points-and-motions': { day: '2026-12-16', t: 'MUN points and motions explained', title: 'MUN points and motions: what each one means', desc: 'Point of order, point of information, personal privilege, moderated caucus and more: what each Model UN point and motion does and when to use it.', sum: 'What each one does, when to use it, and what the chair does next.', body: `
<p class="lead2">Points are about you or the rules. Motions ask the whole committee to do something. Every conference has its own rules, so treat this as a starting point and check your handbook.</p>
<h2>Points</h2>
${table(['Point', 'Use it when', 'Can it interrupt a speaker?'], [['Point of personal privilege', 'You cannot hear, or the room is too hot or too cold', 'Usually only if you cannot hear'], ['Point of order', 'You think a rule has been broken', 'Often yes, but only about the rules'], ['Point of parliamentary inquiry', 'You want to ask the chair how something works', 'No'], ['Point of information', 'You want to ask the speaker a question about the speech', 'No, wait until the speaker accepts questions']])}
<p>Points need no vote. The chair answers them straight away.</p>
<h2>Motions</h2>
${table(['Motion', 'What it does', 'What to include'], [['Moderated caucus', 'A short debate on one part of the topic, led by the chair', 'Total time, time for each speaker and the subject'], ['Unmoderated caucus', 'Free time to walk around, talk and write', 'Total time'], ['Introduce a resolution', 'Puts a resolution in front of the committee', 'Its number or title'], ['Move to voting', 'Ends the debate and starts the vote', 'Nothing'], ['Suspend the session', 'Takes a break, such as lunch', 'Until when'], ['Adjourn the session', 'Ends the meeting for the day or the conference', 'Nothing']])}
<h2>Two styles of debate</h2>
<p>Many international schools follow a style close to THIMUN, the Hague conference. Delegates prepare clauses before they arrive, form groups during lobbying, and then debate one resolution at a time with points of information.</p>
<p>Many North American conferences use a style close to UNA-USA. They start with a speakers list, then use moderated and unmoderated caucuses, and delegates write working papers during the conference. There, caucus motions are very common. In THIMUN-style debates they may not exist at all.</p>
<h2>Which motion goes first?</h2>
<p>When several motions are raised together, chairs usually vote on the most disruptive one first. Ending the meeting changes more than a caucus, so it comes first. A longer caucus normally comes before a shorter one of the same kind.</p>
${pic('c-motions', 'Motions from delegates, with the most disruptive one first')}
<h2>How to raise one</h2>
<p>Raise your placard and wait for the chair. Then be exact: “Qatar moves for a ten-minute moderated caucus, with one minute for each speaker, on the cost of clean water.”</p>` },

'mun-awards-and-marking': { day: '2026-12-16', t: 'How to mark delegates and choose MUN awards', title: 'MUN awards: how to mark delegates fairly', desc: 'A simple points system for Model UN chairs: what to mark, how many points to give, how to stay fair to quiet delegates, and how to choose winners.', sum: 'A simple points system, and how to keep it fair to quiet delegates.', body: `
<p class="lead2">Awards mean something only if delegates believe they are fair. The easiest way is to give small numbers of points during the debate, instead of trying to remember everything at the end.</p>
<h2>What to mark</h2>
${table(['What', 'What good looks like'], [['Speeches', 'Clear, on the topic, and true to the country’s real position'], ['Questions', 'Short, and they test an idea instead of attacking a person'], ['Teamwork', 'Brings quieter countries in and finds a compromise'], ['Writing', 'Clauses that say who does what, and by when'], ['Rules', 'Uses points and motions correctly and respects the chair']])}
<h2>How many points?</h2>
<p>Keep the scale small. One to three points for a speech or a question is enough. With a scale of one to ten, two chairs will disagree all day. Agree with your co-chair on an example of a one, a two and a three before you begin.</p>
${pic('c-points', 'Giving points to a country with one tap during the debate')}
<h2>Keep it fair</h2>
<ul><li><b>Watch who has not spoken.</b> Look at the list every half hour and invite them to speak.</li><li><b>Do not reward volume.</b> Ten weak speeches should not beat three strong ones.</li><li><b>Judge the delegate, not the country.</b> A small country can be represented brilliantly.</li><li><b>Keep the points private.</b> A public ranking changes how people debate.</li><li><b>Write notes.</b> One line for each delegate makes the final talk much easier.</li></ul>
<h2>Choosing the winners</h2>
<p>About half an hour before the end, both chairs write down their own top three without talking. Then compare them with the points. If you agree, you are done. If you do not, talk about what each delegate did for the committee, not how often they spoke.</p>
<h2>Common awards</h2>
<ul><li><b>Best Delegate:</b> the strongest all round.</li><li><b>Outstanding Delegate or runner-up:</b> very close behind.</li><li><b>Honourable Mention:</b> made a real difference to the debate.</li></ul>
<p>Keep the number small. If half the room wins something, the award loses its value. Announce the runners-up first and the winner last.</p>` },

'mun-conferences-in-qatar': { day: '2026-12-16', t: 'MUN conferences in Qatar', title: 'MUN conferences in Qatar: a list for schools', desc: 'Model UN conferences hosted by schools and organisations in Qatar, with the usual month and a link to each organiser, plus tips for joining one.', sum: 'School conferences in Doha, when they usually happen, and where to ask.', body: `
<p class="lead2">Qatar has a busy school MUN scene, mostly in Doha. This list helps students and teachers find a conference. Dates change every year, so always check with the organiser.</p>
${table(['Conference', 'Host', 'When', 'Where to look'], [
['DCMUN', 'Doha College', 'Usually November', '<a href="https://www.dohacollege.com/campus/doha-college-model-united-nations-dcmun" rel="noopener">Doha College</a>'],
['RGSMUN', 'Royal Grammar School Guildford Qatar', 'October (last held 2 to 3 October 2026)', '<a href="https://www.rgsgq.com/school-life/model-united-nations/" rel="noopener">RGS Guildford Qatar</a>'],
['Doha MUN', 'Qatar Foundation', 'January. Ask the organisers to confirm the 2027 dates', '<a href="https://dohamun.org/" rel="noopener">dohamun.org</a>'],
['OISMUN', 'Oryx International School', 'Every school year', '<a href="https://oryxschool.qa/school-life/school-model-united-nations-oismun" rel="noopener">Oryx International School</a>'],
['SQMUN', 'Sherborne Qatar', 'The second one was in December 2024', '<a href="https://www.sherborneqatar.org/calendar/2024-12-05/sqmun-ii-conference/" rel="noopener">Sherborne Qatar</a>'],
['DPSMUN Qatar', 'DPS Modern Indian School', 'The sixth one was in 2024', '<a href="https://website.dpsmisdoha.com/dps-misclubs/mun-club/" rel="noopener">DPS Modern Indian School</a>']])}
<p class="mute">Last checked on 16 December 2026. These conferences are run by their own hosts. Being on this list does not mean that they use or support MUNdesk.</p>
<h2>How students can join</h2>
<ol><li>Ask whether your school has a MUN club or a MUN director. Most conferences in Qatar take school teams.</li><li>If it does not, look for a conference that accepts independent delegates.</li><li>Start with a beginner committee, such as the Human Rights Council or the World Health Organization.</li><li>Read the chairs’ research report first. It answers most of your questions.</li></ol>
<h2>Hosting one in Qatar</h2>
<p>The school year gives you two good windows: October to early December, and late January to April. Check the dates of Ramadan and Eid, exam weeks and other schools’ conferences before you choose. Our <a href="/guides/how-to-host-a-mun">hosting guide</a> has a full timeline.</p>
<p>You can also see <a href="/muns/qatar">MUNs in Qatar that are taking signups on MUNdesk</a>.</p>` }
};

// What MUNdesk does, for people comparing software. Every line here must be true of the site today.
export const PRODUCT = { day: '2026-12-16', t: 'Model UN software for school conferences', title: 'MUN software for schools: signups, resolutions, voting', desc: 'MUNdesk is free Model UN conference software that runs in the browser. See what it does for organisers, chairs and delegates, and what it does not do.', body: `
<p class="lead2">MUNdesk is a free website that handles the paperwork of a Model UN conference: who is coming, which country they have, where their resolution is, and how the committee voted. It runs in the browser on phones, tablets and laptops, so there is nothing to install.</p>
<p class="row"><a class="btn pri" href="/host">Host a MUN</a><a class="btn" href="/help">See how it works</a></p>
<h2>For organisers</h2>
<ul><li>A page for your conference with dates, committees, schedule and fee</li><li>School signups: a MUN director signs up once and adds the students</li><li>One table of every country and committee, so no country is given out twice</li><li>One login code for each person, instead of passwords</li><li>Signup rules: schools, single students or both, with a limit for each school</li><li>A closing ceremony screen with the runners-up and winners</li></ul>
${pic('o-matrix', 'Handing out countries to schools in one table')}
<h2>For chairs</h2>
<ul><li>Resolutions arrive as PDF or Word files, to approve or send back with a comment</li><li>Amendments, motions and roll call in one place</li><li>Voting on delegates’ own screens, with simple or two-thirds majorities and the veto</li><li>Notes between delegations that you can check before they are passed on</li><li>Points for each delegate during the debate, which only chairs and organisers see</li></ul>
${pic('c-review', 'A chair reading a resolution before approving it')}
<h2>For delegates</h2>
<ul><li>Log in with a code on any device</li><li>Upload a resolution and ask allies to agree to it</li><li>Follow the current resolution on your own screen, not only on the projector</li><li>Send notes, propose amendments and motions, and vote</li></ul>
${pic('d-proj', 'A delegate’s screen while the committee votes')}
<h2>What it does not do</h2>
<p>MUNdesk does not run the speakers list or the clock, it does not write resolutions, and it does not take payments. It does not work without an internet connection. If you need those, use another tool next to it.</p>
<h2>What to check in any MUN software</h2>
<ul><li><b>Can every delegate use it on their own phone,</b> without an app or an email address?</li><li><b>What happens to students’ details</b> after the conference? MUNdesk deletes a MUN one full day after it ends.</li><li><b>Does it fit your rules?</b> Ask whether you can switch off the parts you do not use.</li><li><b>Can a new chair learn it in ten minutes?</b> Try it with a real chair before you decide.</li></ul>
<h2>What it costs</h2>
<p>Nothing. Every school is checked by a person before it gets an organiser account. <a href="/host">Ask for one here</a>.</p>` };
