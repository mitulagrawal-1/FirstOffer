/* The Pomodoro timer site.js reads from ResumeForge (its fields are described in frontend/pomo.js), for the panel and the background worker */
/* what the panel shows. null: nothing to show */
function face(t, now) {
  if (!t) return null;
  const NAME = { focus: 'Focus', short: 'Short break', long: 'Long break' };
  // with no ResumeForge tab open nobody moves a finished timer on, so it is noticed here
  const over = t.over || (t.end && t.end <= now ? t.mode : '');
  if (over) return now - t.end < 36e5 || !t.end ? { name: NAME[over] + ' done' } : null;
  const n = Math.ceil((t.end ? t.end - now : t.left) / 1000);
  return { name: NAME[t.mode] + (t.end ? '' : ' paused'), left: String(n / 60 | 0).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0'), run: !!t.end, room: !!t.room };
}
/* pause or resume, as toggle() in pomo.js does */
const flip = (t, now) => t.end ? { ...t, left: Math.max(0, t.end - now), end: 0 } : { ...t, end: now + t.left, over: '' };
if (typeof module !== 'undefined') module.exports = { face, flip };
