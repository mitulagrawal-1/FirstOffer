/* All guidance text in one place (docs/redesign.md section 6).
   HELP: per page (the Shell.init ids): name and href = its sidebar label and address, about = the one sentence under the title, how = the "How this works" steps, terms = GLOSSARY ids used there.
   GLOSSARY: short plain explanations, shown by Shell.term(id). */
const HELP = {
  home: {
    name: 'Today', href: './',
    about: 'What to do next and how your practice is going',
    how: ['The first card shows the next problem in the sheet you follow', 'Your streak and the strip of ticks count the days you solved something', 'Press N to start the next problem, C to open your sheet and E to open your last resume'],
    terms: ['sheet', 'follow']
  },
  sheet: {
    name: 'LeetCode sheets', href: 'sheet.html',
    about: 'Lists of LeetCode problems in a set order. Follow one and solve it from the top',
    how: ['Link your LeetCode account once, so ResumeForge can see your accepted submissions', 'Press Solve on a problem. This starts a practice session and opens it on LeetCode', 'Solve it there and press Submit, not only Run', 'The browser extension marks it complete by itself. Without it, come back and press Mark complete', 'A session lasts 6 hours, and only your 20 most recent accepted submissions are checked', 'Problems solved before you pressed Solve do not count'],
    terms: ['sheet', 'follow', 'session', 'link', 'accepted', 'difficulty']
  },
  cat: {
    name: 'CAT 2027 plan', href: 'cat.html',
    about: 'A day-by-day study plan for CAT 2027, with AI resources and quizzes for each task',
    how: ['Each day lists its tasks. Tick a task when you finish it', 'Unfinished tasks carry over to the next study day', 'Make a day a rest day and its tasks move to the following days', 'Open AI resources for notes and links on a task, or AI quiz to test yourself', 'Plan days follow India time, the same as the exam'],
    terms: ['cat', 'qa', 'varc', 'rc', 'va', 'dilr', 'mock', 'checkpoint', 'phase', 'rest', 'carry', 'score']
  },
  study: {
    name: 'Study folders', href: 'study.html',
    about: 'Turn your own PDFs and notes into study notes, questions and answers',
    how: ['Make a folder for each subject, and subfolders inside it for units or chapters', 'Make from a folder uses the documents in its subfolders too', 'Drag a folder onto another folder to move it, or onto the path at the top to move it up', 'Add PDF or text documents. They are read in your browser and split into parts', 'Choose which documents to use, then make notes or questions, or ask a question, each in its own tab', 'Pick an answer in a question set to check it', 'Each answer lists the parts of your documents it used'],
    terms: ['folder', 'part', 'sources', 'key']
  },
  pomo: {
    name: 'Focus timer', href: 'pomodoro.html',
    about: 'Work in focused blocks with short breaks, alone or with friends',
    how: ['Press Start for a 25-minute focus session. Each square is one minute', 'Take a 5-minute break after each session and a longer one after four', 'Open a lobby to share one timer with friends'],
    terms: ['pomodoro', 'lobby']
  },
  friends: {
    name: 'Friends', href: 'friends.html',
    about: 'See what your friends finished today and study together',
    how: ['Add a friend by the email they signed up with', 'Friends see your name and what you finished today: problems, CAT tasks and focus sessions', 'Invite a friend to your focus lobby from their card'],
    terms: ['lobby']
  },
  resume: {
    name: 'Resume', href: 'resume.html',
    about: 'Build a one-page resume, check it against a job and export it as a PDF',
    how: ['Start from the example or a blank page, or import an existing resume', 'Fill in each section. The preview updates as you type', 'Use ATS check to see how well it matches a job description, and Job match to reorder it for that job', 'Export PDF when it fits on one page'],
    terms: ['ats', 'match', 'verb', 'key']
  },
  welcome: {
    name: 'Help and guides', href: 'welcome.html',
    about: 'Short films on each part of ResumeForge, and what to set up first',
    how: [],
    terms: ['key', 'model']
  },
  settings: {
    name: 'Settings', href: 'settings.html',
    about: 'Your profile, password, AI key, theme, and what is saved where',
    how: [],
    terms: ['key']
  }
};

const GLOSSARY = {
  sheet: { term: 'Sheet', def: 'A list of LeetCode problems in a set order, grouped by topic. Pick one that matches your level' },
  follow: { term: 'Follow', def: 'The sheet you follow is the one Today takes your next problem from. You can follow one at a time' },
  session: { term: 'Practice session', def: 'Starts when you press Solve. A problem counts only if LeetCode accepts it during a session, which lasts 6 hours' },
  link: { term: 'Link LeetCode', def: 'Shows that a LeetCode account is yours, by putting a short code in its profile once' },
  accepted: { term: 'Accepted submission', def: 'A solution LeetCode ran against all its tests after you pressed Submit, and passed' },
  difficulty: { term: 'Easy, Medium, Hard', def: 'LeetCode’s own rating of a problem. Most interviews ask Medium problems' },
  cat: { term: 'CAT', def: 'The Common Admission Test, the entrance exam for IIMs and many other Indian business schools' },
  qa: { term: 'QA (Quant)', def: 'Quantitative Ability: arithmetic, algebra, geometry and number problems' },
  varc: { term: 'VARC', def: 'Verbal Ability and Reading Comprehension, one of the three exam sections' },
  rc: { term: 'RC', def: 'Reading Comprehension: passages with questions on them' },
  va: { term: 'VA', def: 'Verbal Ability: summaries, sentence order and odd sentence out' },
  dilr: { term: 'DILR', def: 'Data Interpretation and Logical Reasoning: sets of puzzles and charts' },
  mock: { term: 'Mock', def: 'A full practice exam under exam timing, followed by analysis of what went wrong' },
  checkpoint: { term: 'Checkpoint', def: 'A timed test with a target score. If you miss the target, it says what to revise before moving on' },
  phase: { term: 'Phase', def: 'A stretch of the plan with one focus: Setup, Foundations, Application, Mocks and the Final stretch' },
  rest: { term: 'Rest day', def: 'A day without tasks. Making a day a rest day moves its tasks to the following days' },
  carry: { term: 'Carried over', def: 'A task not ticked on its day moves to the next study day' },
  score: { term: 'Learning score', def: 'For each task of a day: half for ticking it and half for your best quiz result on it, out of 100' },
  pomodoro: { term: 'Focus timer', def: 'Also called Pomodoro: focus for a set time, then take a short break. Four sessions earn a longer break' },
  lobby: { term: 'Lobby', def: 'A shared focus timer. Everyone in it starts, pauses and takes breaks together' },
  ats: { term: 'ATS check', def: 'Applicant tracking systems scan resumes for a job’s keywords. This check scores yours against a job description' },
  match: { term: 'Job match', def: 'Compares your skills with a job and suggests which sections, entries and bullets to put first' },
  verb: { term: 'Action verb', def: 'A strong first word for a bullet, such as Built, Cut or Led, followed by what you did and the result' },
  folder: { term: 'Study folder', def: 'A set of documents on one subject that notes and answers are made from' },
  part: { term: 'Document part', def: 'A piece of about a page of text. Only the parts that fit your question are sent to the AI' },
  sources: { term: 'Sources', def: 'The document parts an answer was made from. Numbers like [2] point to them' },
  key: { term: 'Gemini key', def: 'Your own free key from Google AI Studio. AI features run on it; ResumeForge never stores it' },
  model: { term: 'Model', def: 'Which Gemini version answers. Flash models are fast and free; Pro models need a paid key' },
  limit: { term: 'Free-tier limit', def: 'Google limits how many requests a free key can make each minute and day. Wait a minute and try again' }
};
/* Getting started on Today. goals: who sees it; desktop: needs Chrome or Edge on a computer (on phones it shows but does not count).
   do: a link, or 'ai' to open the AI settings dialog in place */
const CHECKLIST = [
  { id: 'ai', name: 'Turn on AI', why: 'Hints, resume fixes, CAT notes and quizzes use your own free Gemini key. It is saved in this browser only', do: 'ai', goals: ['jobs', 'cat', 'both'] },
  { id: 'follow', name: 'Follow a LeetCode sheet', why: 'Today then shows its next problem each day', do: 'sheet.html', goals: ['jobs', 'both'] },
  { id: 'link', name: 'Link your LeetCode account', why: 'So problems you solve on LeetCode count here by themselves', do: 'sheet.html#link', goals: ['jobs', 'both'] },
  { id: 'ext', name: 'Add the browser extension', why: 'It marks problems complete and gives AI hints on the LeetCode page', do: 'welcome.html#set', goals: ['jobs', 'both'], desktop: true },
  { id: 'cat', name: 'Tick your first CAT task', why: 'The plan moves unfinished tasks on, so ticking them keeps it right', do: 'cat.html', goals: ['cat', 'both'] },
  { id: 'study', name: 'Add a document to a study folder', why: 'Turn your own notes or PDFs into study notes and questions', do: 'study.html#new', goals: ['jobs', 'cat', 'both'] },
  { id: 'resume', name: 'Start a resume', why: 'Build it once and keep it up to date as you go', do: 'resume.html#new', goals: ['jobs', 'cat', 'both'] }
];
/* facts: { ai, follow, link, ext, cat, study, resume, desktop } as booleans. An unknown goal shows everything.
   Returns the items for this goal, each with done and (on phones, for the extension) skip, and the count over items that are not skipped */
function checklistState(goal, facts) {
  const g = ['jobs', 'cat', 'both'].includes(goal) ? goal : 'both';
  const items = CHECKLIST.filter(c => c.goals.includes(g)).map(c => ({ ...c, done: !!facts[c.id], skip: !!c.desktop && !facts.desktop && !facts[c.id] }));
  const counted = items.filter(c => !c.skip);
  return { items, done: counted.filter(c => c.done).length, total: counted.length };
}
if (typeof module != 'undefined') module.exports = { HELP, GLOSSARY, CHECKLIST, checklistState };
