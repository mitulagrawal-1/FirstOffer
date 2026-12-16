/* Runs as part of LeetCode's own page, the only place its editor and its requests can be seen. It knows nothing secret and changes nothing:
   it says when a submission was accepted, and gives the code in the editor when panel.js asks. ResumeForge still checks every Accepted with LeetCode */
(() => {
  const real = window.fetch;
  // a submission is polled at /submissions/detail/<number>/check/; Run uses the same address with runcode_... instead of a number
  const CHECK = /\/submissions\/detail\/\d+\/(?:v\d+\/)?check\//;
  window.fetch = function (...a) {
    const p = real.apply(this, a), url = String(a[0]?.url || a[0]);
    if (CHECK.test(url)) p.then((r) => r.clone().json()).then((d) => { if (d.state === 'SUCCESS' && d.status_msg === 'Accepted') document.dispatchEvent(new CustomEvent('rf-accepted')); }).catch(() => {});
    return p;
  };
  document.addEventListener('rf-ask', () => {
    let code = '';
    try {
      const models = monaco.editor.getModels().filter((m) => !/^(plaintext|json)$/.test(m.getLanguageId()));
      code = (models.find((m) => m.isAttachedToEditor?.()) || models[0])?.getValue() || '';
    } catch { /* no editor on this page, or not loaded yet */ }
    // what is on screen, when the editor itself cannot be reached
    code ||= [...document.querySelectorAll('.view-lines .view-line')].sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top)).map((l) => l.textContent.replace(/\u00a0/g, ' ')).join('\n');
    document.dispatchEvent(new CustomEvent('rf-code', { detail: code }));
  });
})();
