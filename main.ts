// Fastest Top-10 Word Frequency Sprint in Node
//
// Input : UTF-8/ASCII text, lowercase words (a-z) separated by whitespace.
// Output: the 10 most frequent words, one per line as "<word> <count>",
//         ordered by count descending, then word lexicographically ascending.
//         Fewer than 10 distinct words -> all of them are printed.
//
// Usage:
//   node main.ts                  read stdin, write stdout
//   node main.ts <id>             read /input/<id>.in, write /output/<id>.out
//   node main.ts <input> <output> read <input>, write <output>
//   node main.ts <path>.in        read <path>.in, write the matching .out
//                                  (/input/... maps to /output/...)
//
// Standard library only. The input is streamed in large chunks and never
// held in memory as a whole; only the word -> count Map is retained.

import { createReadStream } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const TOP_N = 10;
const CHUNK_SIZE = 1 << 22; // 4 MiB read chunks: fewer reads/async turns on large inputs

// Byte-class lookup: IS_WORD[c] is 1 exactly for 'a'..'z', so the hot
// scan loop needs one table access instead of two range comparisons.
const IS_WORD = new Uint8Array(256);
for (let c = 97; c <= 122; c++) IS_WORD[c] = 1;

/**
 * Count word frequencies from a readable stream of Buffers.
 *
 * Bytes are scanned directly: a-z are word bytes, everything else
 * (whitespace per the spec) is a separator. Words are extracted with
 * Buffer.toString over the exact byte range, so no per-character string
 * building happens. A word that runs to the end of a chunk is kept in
 * `pending` and prepended to its continuation in the next chunk, so
 * words split across chunk boundaries are counted correctly.
 */
async function countWords(stream) {
  const counts = new Map();
  let pending = ''; // partial word carried over from the previous chunk

  for await (const chunk of stream) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    const len = buf.length;
    let start = -1; // start index of the word currently being scanned

    for (let i = 0; i < len; i++) {
      const c = buf[i];
      if (IS_WORD[c]) {
        // 'a'..'z'
        if (start === -1) start = i;
      } else if (start !== -1) {
        // Separator after a word that began inside this chunk.
        let word = buf.toString('ascii', start, i);
        if (pending !== '') {
          word = pending + word;
          pending = '';
        }
        counts.set(word, (counts.get(word) ?? 0) + 1);
        start = -1;
      } else if (pending !== '') {
        // Separator immediately after a chunk boundary: the carried-over
        // partial word was in fact complete.
        counts.set(pending, (counts.get(pending) ?? 0) + 1);
        pending = '';
      }
    }

    if (start !== -1) {
      // Word runs to the end of the chunk; carry it into the next one.
      pending += buf.toString('ascii', start, len);
    }
  }

  if (pending !== '') {
    counts.set(pending, (counts.get(pending) ?? 0) + 1);
  }

  return counts;
}

/**
 * Select the top TOP_N entries without sorting the whole vocabulary.
 *
 * `top` is kept sorted best-first and never grows past TOP_N, so the scan
 * over the Map is O(vocabulary) with a tiny constant: once `top` is full,
 * most candidates are rejected by a single comparison against the current
 * worst (10th) entry, and only qualifying candidates pay an insertion
 * shift of at most TOP_N - 1 elements.
 *
 * Ordering: count descending, then word lexicographically ascending.
 */
function topWords(counts) {
  const top = []; // [{ word, count }], best first, length <= TOP_N
  // Cached 10th-place entry once `top` is full, so the common rejection
  // path avoids re-indexing `top` and re-reading its properties for
  // every vocabulary word. Refreshed after each insertion below.
  let worstCount = -1;
  let worstWord = '';

  for (const [word, count] of counts) {
    if (
      top.length === TOP_N &&
      (count < worstCount || (count === worstCount && word > worstWord))
    ) {
      continue; // cannot displace the current 10th place
    }

    // Find the insertion point, scanning from the worst end: most
    // qualifying candidates land near the bottom, so this is short.
    let pos = top.length;
    while (pos > 0) {
      const prev = top[pos - 1];
      if (count > prev.count || (count === prev.count && word < prev.word)) {
        pos--;
      } else {
        break;
      }
    }

    // Manual shift instead of splice(): splice allocates a return array
    // for the removed elements on every qualifying candidate.
    const newLen = Math.min(top.length + 1, TOP_N);
    for (let i = newLen - 1; i > pos; i--) top[i] = top[i - 1];
    top[pos] = { word, count };
    top.length = newLen;
    if (newLen === TOP_N) {
      worstCount = top[TOP_N - 1].count;
      worstWord = top[TOP_N - 1].word;
    }
  }

  return top;
}

function render(top) {
  if (top.length === 0) return '';
  let out = '';
  for (const { word, count } of top) out += `${word} ${count}\n`;
  return out;
}

async function main() {
  const args = process.argv.slice(2);

  let inputPath = null;
  let outputPath = null;

  if (args.length === 1) {
    const arg = args[0];
    if (arg.includes('/') || arg.endsWith('.in')) {
      inputPath = arg;
      outputPath = arg
        .replace(/(^|\/)input\//, '$1output/')
        .replace(/\.in$/, '.out');
      if (outputPath === inputPath) outputPath = `${inputPath}.out`;
    } else {
      // Bare id: /input/<id>.in -> /output/<id>.out
      inputPath = `/input/${arg}.in`;
      outputPath = `/output/${arg}.out`;
    }
  } else if (args.length >= 2) {
    [inputPath, outputPath] = args;
  }

  const stream = inputPath
    ? createReadStream(inputPath, { highWaterMark: CHUNK_SIZE })
    : process.stdin;

  const counts = await countWords(stream);
  const text = render(topWords(counts));

  if (outputPath) {
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, text);
  } else {
    process.stdout.write(text);
  }
}

main().catch((err) => {
  process.stderr.write(`${err?.stack ?? err}\n`);
  process.exitCode = 1;
});
