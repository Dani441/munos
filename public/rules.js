// Shared by the server and the browser.
// vote: how the motion is normally decided. rank: most disruptive first. s: t = THIMUN, u = UNA-USA
export const MOTIONS = {
  adjourn:  { name: 'Adjourn the meeting', s: 'tu', vote: 'simple', rank: 1, second: true, about: 'Ends the meeting. In order only when the agenda is finished or time is up.' },
  suspend:  { name: 'Suspend the meeting', s: 'tu', vote: 'simple', rank: 2, second: true, f: ['total'], about: 'Pauses the meeting for a break.' },
  appeal:   { name: 'Appeal the chair’s decision', s: 'tu', vote: 'twothirds', rank: 3, about: 'Challenges the most recent ruling only.' },
  table:    { name: 'Table the resolution', s: 'tu', vote: 'simple', rank: 4, second: true, about: 'Sets the resolution aside until the others have been debated.' },
  close:    { name: 'Move to voting procedure', s: 'tu', vote: 'chair', uvote: 'twothirds', rank: 5, second: true, about: 'Closes debate and goes straight to the vote.' },
  divide:   { name: 'Divide the house', s: 't', vote: 'chair', rank: 6, about: 'Repeats the vote as a roll call with no abstentions. Used when abstentions decided the result.' },
  divideq:  { name: 'Divide the question', s: 'u', vote: 'simple', rank: 6, second: true, about: 'Votes on parts of a resolution separately.' },
  rollvote: { name: 'Roll-call vote', s: 'u', vote: 'chair', rank: 7, about: 'Calls every delegation by name for its vote.' },
  withdraw: { name: 'Withdraw the resolution', s: 'tu', vote: 'chair', rank: 8, about: 'Needs the agreement of the main submitter and every co-submitter, before voting starts.' },
  unmod:    { name: 'Unmoderated caucus', s: 'tu', vote: 'chair', uvote: 'simple', rank: 9, second: true, f: ['total'], about: 'Free discussion and drafting away from your seats.' },
  mod:      { name: 'Moderated caucus', s: 'u', vote: 'simple', rank: 10, second: true, f: ['total', 'per', 'topic'], about: 'Short speeches on one topic. The chair picks speakers from raised placards.' },
  extend:   { name: 'Extend debate time', s: 'tu', vote: 'chair', uvote: 'simple', rank: 11, second: true, f: ['total'], about: 'Adds time to the current debate or caucus.' },
  extpoi:   { name: 'Extend points of information', s: 't', vote: 'chair', rank: 12, second: true, about: 'Allows the current speaker to take more questions.' },
  reconsider:{ name: 'Reconsider a resolution', s: 't', vote: 'twothirds', rank: 13, about: 'Debates and votes again on a resolution already decided, once all others are done.' },
  introduce:{ name: 'Introduce a draft resolution', s: 'u', vote: 'simple', rank: 14, second: true, about: 'Brings an approved draft to the floor.' },
  speaktime:{ name: 'Set the speaking time', s: 'u', vote: 'simple', rank: 15, second: true, f: ['per'], about: 'Changes the time each speaker gets.' },
  agenda:   { name: 'Set the agenda', s: 'u', vote: 'simple', rank: 16, second: true, f: ['topic'], about: 'Chooses which topic is debated first.' }
};
export const motionVote = (k, style) => (style === 'una' && MOTIONS[k].uvote) || MOTIONS[k].vote;
export const THRESH = { chair: 'Chair’s discretion', simple: 'Simple majority', twothirds: 'Two-thirds majority' };
export const P5 = ['cn', 'fr', 'ru', 'gb', 'us'];
export const PRESETS = {
  'Permanent five': P5,
  'Security Council (2026)': [...P5, 'bh', 'co', 'cd', 'dk', 'gr', 'lv', 'lr', 'pk', 'pa', 'so'],
  'G20 countries': 'ar au br ca cn fr de in id it jp mx ru sa za kr tr gb us eu'.split(' '),
  'Gulf states': 'bh kw om qa sa ae'.split(' '),
  'Starter 24': 'us gb fr cn ru de in br za eg sa qa ae ir tr jp kr pk ng ke au ca mx id'.split(' ')
};
export const RESO_STATUS = { draft: 'Draft', submitted: 'Submitted', changes: 'Changes needed', approved: 'Approved', passed: 'Passed', failed: 'Failed', rejected: 'Rejected', withdrawn: 'Withdrawn' };

// Points a chair gives during the day. "auto" ones are worked out from what happened in the committee, so nobody has to remember them.
export const POINTS = { speech: { name: 'Speech', tip: 'A speech for or against' }, question: { name: 'Question', tip: 'A point of information, asked or answered' }, team: { name: 'Teamwork', tip: 'Lobbying, merging, helping others' }, writing: { name: 'Writing', tip: 'Work on clauses and amendments' }, warn: { name: 'Warning', tip: 'Breaking the rules', minus: true } };
export function autoPoints(id, { resos, amends, motions }) {
  const l = [];
  for (const r of resos) if (['approved', 'passed', 'failed'].includes(r.status)) { if (r.by === id) l.push({ t: `Submitted ${r.code}`, v: 3 }); else if (r.co.some(x => x.uid === id && x.ok)) l.push({ t: `Ally on ${r.code}`, v: 1 }); if (r.status === 'passed' && r.by === id) l.push({ t: `${r.code} passed`, v: 2 }); }
  for (const a of amends) if (a.by === id && a.status === 'passed') l.push({ t: 'Amendment adopted', v: 2 });
  for (const m of motions) if (m.from === id && m.status === 'accepted') l.push({ t: 'Motion accepted', v: 1 });
  return l;
}
