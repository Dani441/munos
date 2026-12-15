// Shared by the server and the browser: motions, points, phrases, presets and the rule book.
export const MODES = {
  closed: 'Not in session', roll: 'Roll call', lobby: 'Lobbying and merging', gsl: "General speakers' list",
  open: 'Open debate', for: 'Time for', against: 'Time against', amend: 'Debating an amendment',
  mod: 'Moderated caucus', unmod: 'Unmoderated caucus', voting: 'Voting procedure', break: 'Break'
};
export const POINTS = {
  poi: { name: 'Point of information', to: true, about: 'A question to the speaker or another delegation. It must be phrased as a question.' },
  chair: { name: 'Question to the chair', about: 'A question to the chair that no other point covers.' },
  order: { name: 'Point of order', about: 'The rules were just broken. Refer only to what happened a moment ago.' },
  inquiry: { name: 'Parliamentary inquiry', about: 'A question about the rules of procedure.' },
  privilege: { name: 'Personal privilege', urgent: true, about: 'Something stops you taking part: you cannot hear, the room is too hot. It may interrupt a speaker only when you cannot hear.' },
  reply: { name: 'Right of reply', about: 'A response to a direct insult to your delegation. Rarely granted.' }
};
// vote: how the motion is normally decided. rank: most disruptive first. s: t = THIMUN, u = UNA-USA
export const MOTIONS = {
  adjourn:  { name: 'Adjourn the meeting', s: 'tu', vote: 'simple', rank: 1, second: true, fx: 'closed', about: 'Ends the meeting. In order only when the agenda is finished or time is up.' },
  suspend:  { name: 'Suspend the meeting', s: 'tu', vote: 'simple', rank: 2, second: true, fx: 'break', f: ['total'], about: 'Pauses the meeting for a break.' },
  appeal:   { name: 'Appeal the chair’s decision', s: 'tu', vote: 'twothirds', rank: 3, about: 'Challenges the most recent ruling only.' },
  table:    { name: 'Table the resolution', s: 'tu', vote: 'simple', rank: 4, second: true, about: 'Sets the resolution aside until the others have been debated.' },
  close:    { name: 'Move to voting procedure', s: 'tu', vote: 'chair', uvote: 'twothirds', rank: 5, second: true, fx: 'voting', about: 'Closes debate and goes straight to the vote.' },
  divide:   { name: 'Divide the house', s: 't', vote: 'chair', rank: 6, about: 'Repeats the vote as a roll call with no abstentions. Used when abstentions decided the result.' },
  divideq:  { name: 'Divide the question', s: 'u', vote: 'simple', rank: 6, second: true, about: 'Votes on parts of a resolution separately.' },
  rollvote: { name: 'Roll-call vote', s: 'u', vote: 'chair', rank: 7, about: 'Calls every delegation by name for its vote.' },
  withdraw: { name: 'Withdraw the resolution', s: 'tu', vote: 'chair', rank: 8, about: 'Needs the agreement of the main submitter and every co-submitter, before voting starts.' },
  unmod:    { name: 'Unmoderated caucus', s: 'tu', vote: 'chair', uvote: 'simple', rank: 9, second: true, fx: 'unmod', f: ['total'], about: 'Free discussion and drafting away from your seats.' },
  mod:      { name: 'Moderated caucus', s: 'u', vote: 'simple', rank: 10, second: true, fx: 'mod', f: ['total', 'per', 'topic'], about: 'Short speeches on one topic. The chair picks speakers from raised placards.' },
  extend:   { name: 'Extend debate time', s: 'tu', vote: 'chair', uvote: 'simple', rank: 11, second: true, fx: 'extend', f: ['total'], about: 'Adds time to the current debate or caucus.' },
  extpoi:   { name: 'Extend points of information', s: 't', vote: 'chair', rank: 12, second: true, about: 'Allows the current speaker to take more questions.' },
  reconsider:{ name: 'Reconsider a resolution', s: 't', vote: 'twothirds', rank: 13, about: 'Debates and votes again on a resolution already decided, once all others are done.' },
  introduce:{ name: 'Introduce a draft resolution', s: 'u', vote: 'simple', rank: 14, second: true, about: 'Brings an approved draft to the floor.' },
  speaktime:{ name: 'Set the speaking time', s: 'u', vote: 'simple', rank: 15, second: true, fx: 'speaktime', f: ['per'], about: 'Changes the time each speaker gets.' },
  agenda:   { name: 'Set the agenda', s: 'u', vote: 'simple', rank: 16, second: true, fx: 'topic', f: ['topic'], about: 'Chooses which topic is debated first.' }
};
export const motionVote = (k, style) => (style === 'una' && MOTIONS[k].uvote) || MOTIONS[k].vote;
export const THRESH = { chair: 'Chair’s discretion', simple: 'Simple majority', twothirds: 'Two-thirds majority', unanimous: 'Unanimous' };
export const P5 = ['cn', 'fr', 'ru', 'gb', 'us'];
export const PRESETS = {
  'Permanent five': P5,
  'Security Council (2026)': [...P5, 'bh', 'co', 'cd', 'dk', 'gr', 'lv', 'lr', 'pk', 'pa', 'so'],
  'G20 countries': 'ar au br ca cn fr de in id it jp mx ru sa za kr tr gb us eu'.split(' '),
  'Gulf states': 'bh kw om qa sa ae'.split(' '),
  'Starter 24': 'us gb fr cn ru de in br za eg sa qa ae ir tr jp kr pk ng ke au ca mx id'.split(' ')
};
export const PRE = 'Acknowledging|Affirming|Alarmed by|Alarmed|Anxious|Appreciating|Approving|Aware of|Aware|Bearing in mind|Believing|Concerned by|Concerned|Confident|Congratulating|Conscious of|Considering|Contemplating|Convinced|Declaring|Deeply concerned|Deeply conscious|Deeply convinced|Deeply disturbed|Deeply regretting|Deploring|Desiring|Distressed|Emphasizing|Emphasising|Expecting|Expressing concern|Expressing its appreciation|Expressing its satisfaction|Fulfilling|Fully alarmed|Fully aware|Fully believing|Further deploring|Further recalling|Gravely concerned|Guided by|Having adopted|Having considered|Having examined|Having received|Having studied|Highlighting|Keeping in mind|Mindful of|Noting with approval|Noting with concern|Noting with deep concern|Noting with regret|Noting with satisfaction|Noting further|Noting|Observing|Pointing out|Reaffirming|Realizing|Realising|Recalling|Recognizing|Recognising|Referring to|Regretting|Reiterating|Reminding|Seeking|Stressing|Taking into account|Taking into consideration|Taking note|Underlining|Viewing with appreciation|Welcoming'.split('|');
export const OPS = 'Accepts|Adopts|Affirms|Appeals to|Approves|Asks|Authorizes|Authorises|Calls for|Calls upon|Calls on|Condemns|Confirms|Congratulates|Considers|Decides|Declares accordingly|Declares|Demands|Deplores|Designates|Directs|Draws the attention|Emphasizes|Emphasises|Encourages|Endorses|Establishes|Expresses its appreciation|Expresses its hope|Expresses its concern|Further calls upon|Further encourages|Further invites|Further proclaims|Further recommends|Further reminds|Further requests|Further resolves|Has resolved|Highlights|Implores|Insists|Instructs|Invites|Notes|Proclaims|Proposes|Reaffirms|Recognizes|Recognises|Recommends|Regrets|Reiterates|Reminds|Requests|Resolves|Solemnly affirms|Stresses|Strongly condemns|Strongly recommends|Strongly urges|Suggests|Supports|Takes note of|Transmits|Trusts|Urges|Welcomes'.split('|');
export const RESO_STATUS = {
  draft: 'Draft', submitted: 'Submitted', review: 'Under review', changes: 'Changes requested', approved: 'Approved',
  floor: 'On the floor', passed: 'Passed', failed: 'Failed', tabled: 'Tabled', rejected: 'Rejected', withdrawn: 'Withdrawn'
};
export const RULES = [
  { id: 'flow', t: 'Flow of debate', style: 'thimun', b: [
    'Roll call. Answer “present” or “present and voting”. A delegation that is present and voting cannot abstain on a resolution.',
    'Lobbying and merging. Delegations with similar ideas merge them into one resolution, choose a main submitter and collect co-submitters.',
    'Submission. The main submitter sends the resolution to the chair in MUNOS. The chair or the approval panel checks the format, then approves it or sends it back.',
    'Introduction. The main submitter reads the operative clauses, gives an opening speech and takes points of information.',
    'Debate. The chair sets the debate time, either open or split into time for and time against. Speakers may take points of information, then yield.',
    'Amendments. Delegates send them at any time. The chair decides which are debated.',
    'Voting. Each delegation votes for, against or abstains. The house then moves to the next resolution.' ] },
  { id: 'flow', t: 'Flow of debate', style: 'una', b: [
    'Roll call. Answer “present” or “present and voting”. A delegation that is present and voting cannot abstain on substantive votes.',
    'Setting the agenda. The committee votes on which topic to take first.',
    "General speakers' list. It stays open through the topic. Speakers may yield their remaining time.",
    'Caucuses. Moderated caucuses focus on one subtopic. Unmoderated caucuses are for drafting and negotiating.',
    'Draft resolutions. Sponsors write the draft and signatories agree that it should be debated. The chair approves it and gives it a number.',
    'Amendments. A friendly amendment has the support of every sponsor. An unfriendly one goes to a vote.',
    'Closing debate and voting. Once debate is closed, the doors shut and each draft is voted on in order.' ] },
  { id: 'quorum', t: 'Roll call and quorum', b: [
    'One third of the committee must be present to open debate, unless the chair sets another quorum.',
    'A delegation that arrives late sends the chair a note so the roll can be updated.',
    'Observers and non-member organisations may speak and vote on procedure, but not on resolutions or amendments.' ] },
  { id: 'speaking', t: 'Speaking and yielding', b: [
    'Speak only when the chair recognises you. Stand, address the chair first, and refer to yourself as “the delegate of…” or “this delegation”, not “I”.',
    'After a speech, say whether you are open to points of information: any and all, a set number, or none.',
    'Yield to the chair to open the floor to others.',
    'Yield to another delegation only if they agree. They may not yield to a third delegation.' ] },
  { id: 'amend', t: 'Amendments', b: [
    'An amendment can add, strike or modify an operative clause. Preambulatory clauses are normally not amended.',
    'First degree: changes the resolution. Second degree: changes an amendment being debated.',
    'If a second-degree amendment passes, the first amendment is changed and passes with it. If it fails, the house returns to the first amendment.',
    'The submitter speaks first and takes points of information, then the floor opens for and against.' ] },
  { id: 'voting', t: 'Voting', b: [
    'Simple majority: more votes for than against. A tie fails. Abstentions are not counted either way.',
    'Two-thirds majority: at least twice as many votes for as against.',
    'Procedural votes decide motions. Every delegation present votes and nobody abstains.',
    'Substantive votes decide amendments and resolutions.',
    'In a Security Council with the veto on, a vote against by China, France, the Russian Federation, the United Kingdom or the United States defeats a resolution.',
    'No notes, speeches or movement during voting. Only points of order and personal privilege are in order.' ] },
  { id: 'format', t: 'Writing a resolution', b: [
    'The whole resolution is one sentence. Preambulatory clauses end with a comma, operative clauses with a semicolon, and the last one with a full stop.',
    'Preambulatory clauses give the background and reasons. They begin with a participle such as “Recalling” or “Deeply concerned by” and are not numbered.',
    'Operative clauses say what should happen. They are numbered and begin with a verb such as “Urges” or “Calls upon”.',
    'Sub-clauses use a), b), c). Sub-sub-clauses use i), ii), iii).',
    'Only the Security Council can use binding words such as “demands” or “condemns” with force behind them. Other bodies recommend.' ] },
  { id: 'conduct', t: 'Conduct and notes', b: [
    'Notes must be relevant to the debate and respectful. The chair can read them and can stop a delegation sending them.',
    'Stay in character and represent your country’s policy, not your own opinion.',
    'Use diplomatic language. Criticise policies, never people.' ] }
];
