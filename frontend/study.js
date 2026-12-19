/* Study folders without the page: pull the text out of a file and cut it into overlapping chunks for the API. Also loaded by tests/study.test.js */
const Study = (() => {
  // ~1200 characters a chunk, cut at a paragraph, sentence or word where one is near; 150 repeated so an idea split in two is still found
  function chunk(text, size = 1200, overlap = 150) {
    const t = text.replace(/\r/g, '').replace(/[ \t\f\v]+/g, ' ').replace(/\n\s*\n\s*/g, '\n\n').trim(), out = [];
    for (let i = 0; i < t.length;) {
      let end = Math.min(i + size, t.length);
      if (end < t.length) for (const sep of ['\n\n', '. ', '\n', ' ']) {
        const c = t.lastIndexOf(sep, end - sep.length);
        if (c > i + size / 2) { end = c + sep.length; break }
      }
      const s = t.slice(i, end).trim(); if (s) out.push(s);
      if (end >= t.length) break;
      i = Math.max(end - overlap, i + 1);
    }
    return out;
  }
  // PDF text is read in the browser with pdf.js, so the server never holds the file
  async function read(file) {
    if (/\.pdf$/i.test(file.name)) {
      const pdf = await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs');
      pdf.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
      const doc = await pdf.getDocument({ data: await file.arrayBuffer() }).promise;
      let text = '';
      for (let p = 1; p <= doc.numPages; p++) text += (await (await doc.getPage(p)).getTextContent()).items.map(x => x.str + (x.hasEOL ? '\n' : ' ')).join('') + '\n\n';
      return text;
    }
    if (/\.(txt|md|markdown|csv|json|html?|tex)$/i.test(file.name) || file.type.startsWith('text/')) return file.text();
    throw new Error(`${file.name}: only PDF and text files can be read. Save Word or slides as PDF first`);
  }
  return { chunk, read };
})();
if (typeof module != 'undefined') module.exports = Study;
