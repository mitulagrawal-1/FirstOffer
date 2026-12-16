/* What the panel shows for the Pomodoro timer site.js reads from ResumeForge (its fields are described in frontend/pomo.js). null: nothing to show */
function face(t, now) {
  if (!t) return null;
  const NAME = { focus: 'Focus', short: 'Short break', long: 'Long break' };
  const clock = (n) => String(n / 60 | 0).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
  // with no ResumeForge tab open nobody moves a finished timer on, so it is noticed here
  const over = t.over || (t.end && t.end <= now ? t.mode : '');
  if (over) return now - t.end < 36e5 || !t.end ? { name: NAME[over] + ' done' } : null;
  const left = Math.ceil((t.end ? t.end - now : t.left) / 1000);
  return { name: NAME[t.mode] + (t.end ? '' : ' paused'), left: clock(left), spent: clock(t.total / 1000 - left) };
}
if (typeof module !== 'undefined') module.exports = face;
