// Fastest Log Secret Redactor: mask API keys, emails and card numbers.
// The three passes run in the brief's order, each on the text the previous
// pass produced, exactly as the JavaScript regular expressions read.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, chmodSync } from 'node:fs';

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Each run handles one test: the only file in the input directory.
const name = readdirSync(inputDir)[0];

// Work on the raw bytes through a latin1 string instead of decoding UTF-8.
// Every character the three patterns name is ASCII, and a byte of a
// multi-byte UTF-8 sequence is >= 0x80: never in a pattern's class and
// never a \b word character, exactly like the character it belongs to.
// So the matches are the same, the string stays one-byte (faster scans),
// no character can be cut in pieces, and writing latin1 back reproduces
// every untouched byte as it was, CR LF and a missing final line end
// included.
const text = readFileSync(inputDir + '/' + name, 'latin1');

const redacted = text
  .replace(/(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g, '[KEY]')
  .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[EMAIL]')
  .replace(/\b(?:\d{4}[- ]?){3}\d{4}\b/g, '[CARD]');

const outPath = outputDir + '/' + name.slice(0, -3) + '.out';
try {
  writeFileSync(outPath, redacted, 'latin1');
} catch {
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(outPath, redacted, 'latin1');
}
chmodSync(outPath, 0o644);
