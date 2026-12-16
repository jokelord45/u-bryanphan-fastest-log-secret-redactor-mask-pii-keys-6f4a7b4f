import fs from 'node:fs';

// The input is valid UTF-8 and every character the three patterns name is
// ASCII, so working on the raw bytes via latin1 (one char per byte) gives
// exactly the same matches as working on the decoded text: ASCII bytes are
// never part of a multi-byte UTF-8 sequence, and every byte >= 0x80 maps to
// a non-word character outside all three patterns' classes, just as the
// decoded non-ASCII character is. Writing back as latin1 reproduces every
// untouched byte exactly. This also avoids UTF-8 decode/encode cost.

// Pass 2 (emails) is hand-scanned because the regex backtracks heavily on
// log text. It is equivalent to
//   s.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[EMAIL]')
// Argument: every match contains exactly one '@' (neither class includes
// it), so matches are found by scanning '@'s left to right; a later '@'
// cannot yield an earlier-starting match because its local part cannot
// cross an earlier '@'. For a fixed '@', the greedy local part is forced
// to be the maximal run of local-class characters ending at the '@'
// (backtracking it would put a non-'@' where the '@' must be), bounded
// below by the end of the previous match, where the regex search resumes.
// For the domain, the greedy [A-Za-z0-9.-]+ backtracks to the rightmost
// '.' that still leaves a '.'-separated tail: the first (rightmost) dot
// with at least two letters after it and at least one domain character
// before it, and the match then ends after the maximal letter run
// following that dot. If an '@' yields no match, no match uses that '@',
// and the next candidate is the next '@' (whose local run may extend back
// through this one's domain, stopping at this '@', exactly as the regex
// scan would find).
const LOCAL = new Uint8Array(256);
const DOMAIN = new Uint8Array(256);
const LETTER = new Uint8Array(256);
for (let c = 48; c <= 57; c++) { LOCAL[c] = 1; DOMAIN[c] = 1; }
for (let c = 65; c <= 90; c++) { LOCAL[c] = 1; DOMAIN[c] = 1; LETTER[c] = 1; }
for (let c = 97; c <= 122; c++) { LOCAL[c] = 1; DOMAIN[c] = 1; LETTER[c] = 1; }
for (const ch of '._%+-') LOCAL[ch.charCodeAt(0)] = 1;
for (const ch of '.-') DOMAIN[ch.charCodeAt(0)] = 1;

function redactEmails(s) {
  const n = s.length;
  let parts = null;
  let last = 0; // end of previous match; local parts may not cross it
  let search = 0;
  for (;;) {
    const at = s.indexOf('@', search);
    if (at < 0) break;
    // Maximal local run ending at `at`, not crossing `last`.
    let start = at;
    while (start > last && LOCAL[s.charCodeAt(start - 1)]) start--;
    if (start === at) { search = at + 1; continue; }
    // Scan the maximal domain run, remembering the rightmost usable dot.
    let dot = -1;
    let i = at + 1;
    while (i < n && DOMAIN[s.charCodeAt(i)]) {
      if (s.charCodeAt(i) === 46 && i >= at + 2 &&
          i + 2 < n && LETTER[s.charCodeAt(i + 1)] && LETTER[s.charCodeAt(i + 2)]) {
        dot = i;
      }
      i++;
    }
    if (dot < 0) { search = at + 1; continue; }
    let end = dot + 3;
    while (end < n && LETTER[s.charCodeAt(end)]) end++;
    if (parts === null) parts = [];
    parts.push(s.slice(last, start), '[EMAIL]');
    last = end;
    search = end;
  }
  if (parts === null) return s;
  parts.push(s.slice(last));
  return parts.join('');
}

let name = null;
try {
  const files = fs.readdirSync('/input');
  if (files.length) name = files[0];
} catch {}
let text;
if (name !== null) {
  text = fs.readFileSync('/input/' + name, 'latin1');
} else {
  // Fallback for the listing's sample check, which pipes stdin.
  text = fs.readFileSync(0, 'latin1');
}

if (text.includes('k_')) {
  text = text.replace(/(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g, '[KEY]');
}
text = redactEmails(text);
text = text.replace(/\b(?:\d{4}[- ]?){3}\d{4}\b/g, '[CARD]');

if (name !== null) {
  fs.writeFileSync('/output/' + name.replace(/\.in$/, '.out'), text, 'latin1');
} else {
  fs.writeFileSync(1, text, 'latin1');
}
