# Fastest Top-10 Word Frequency Sprint in Node

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/kkker-yeran/makefun-word-freq-sprint/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/kkker-yeran/makefun-word-freq-sprint/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)


[![make.fun](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Reads UTF-8/ASCII text made of lowercase words (`a-z`) separated by
whitespace and prints the 10 most frequent words, one per line as
`<word> <count>`, ordered by count descending and then by word
lexicographically ascending. If there are fewer than 10 distinct words,
all of them are printed.

## Run

Requires Node.js (standard library only, no dependencies).

```sh
# stdin -> stdout
echo "beta alpha beta gamma alpha beta delta alpha" | node main.mjs
# alpha 3
# beta 3
# delta 1
# gamma 1

# file mode by id: reads /input/<id>.in, writes /output/<id>.out
node main.mjs <id>

# file mode with explicit paths
node main.mjs <input> <output>
```

## Approach

- **Streaming input:** the input is consumed in 1 MiB chunks and never held
  in memory as a whole, so arbitrarily large inputs are fine. Only the
  word-to-count `Map` is retained.
- **Byte-level scanning:** each chunk is scanned as raw bytes (`a-z` are
  word bytes, everything else separates words) and words are sliced out
  with `Buffer.toString`, avoiding per-character string building and
  regex splitting.
- **Chunk boundaries:** a word that runs to the end of a chunk is carried
  over and prepended to its continuation in the next chunk, so words
  split across chunks are counted correctly.
- **Fast top-10 selection:** instead of sorting the entire vocabulary, a
  sorted list of at most 10 entries is maintained. Once it is full, most
  candidates are rejected by one comparison against the current 10th
  entry, giving an O(vocabulary) selection pass with a tiny constant —
  important when the vocabulary is huge.

## License

MIT — see [LICENSE](LICENSE).
