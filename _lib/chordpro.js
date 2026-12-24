/* ----------------------------------------------------------------------------
chordpro: a small ChordPro reader for the /music chord charts

Supports the common subset of the ChordPro format (https://www.chordpro.org):

  {title: Song Name}          metadata directives (title/t, subtitle/st,
  {artist: Someone}           artist, key, capo, tempo, time, tuning, album,
  {key: G}                    year, composer, lyricist, copyright)

  [G]Words with [C]chords     inline chords, drawn above the lyric they sit on

  {start_of_chorus} / {soc}   chorus block, ended by {end_of_chorus} / {eoc}
  {start_of_verse}  / {sov}   verse block,  ended by {end_of_verse}  / {eov}
  {start_of_bridge} / {sob}   bridge block, ended by {end_of_bridge} / {eob}
  {start_of_tab}    / {sot}   tab block, shown exactly as typed, {eot} ends it
  {start_of_grid}   / {sog}   chord grid, shown exactly as typed, {eog} ends it
  {comment: Intro} / {c: …}   a section label or note
  {chorus}                    a "Chorus" marker where the chorus repeats

Every line with [chords] is drawn as a chord line above its lyric line, in a
monospace face so the chords stay over the right syllable. Lines without any
[chords] are kept exactly as typed, so a plain "chords over lyrics" text chart
also works without converting it; lines made only of chord names are
coloured as chord lines.
Lines starting with # are ChordPro comments and are not shown. Any other
{directive} is ignored.
---------------------------------------------------------------------------- */

const META_ALIASES = {
  t: "title",
  st: "subtitle",
  su: "subtitle",
};

const META_KEYS = new Set([
  "title", "subtitle", "artist", "key", "capo", "tempo", "time", "tuning",
  "album", "year", "composer", "lyricist", "copyright", "duration",
]);

const BLOCKS = {
  start_of_chorus: ["chorus", "Chorus"], soc: ["chorus", "Chorus"],
  start_of_verse:  ["verse", ""],        sov: ["verse", ""],
  start_of_bridge: ["bridge", "Bridge"], sob: ["bridge", "Bridge"],
  start_of_tab:    ["tab", ""],          sot: ["tab", ""],
  start_of_grid:   ["grid", ""],         sog: ["grid", ""],
};

const BLOCK_ENDS = new Set([
  "end_of_chorus", "eoc", "end_of_verse", "eov", "end_of_bridge", "eob",
  "end_of_tab", "eot", "end_of_grid", "eog",
]);

const COMMENTS = new Set(["comment", "c", "comment_italic", "ci", "comment_box", "cb", "highlight"]);

const DIRECTIVE = /^\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}$/i;

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* metadata from {directives} in the file, used to list songs on /music */
function readMeta(text) {
  const meta = {};
  for (const raw of text.split(/\r?\n/)) {
    const m = raw.trim().match(DIRECTIVE);
    if (!m) continue;
    let name = m[1].toLowerCase();
    name = META_ALIASES[name] || name;
    if (META_KEYS.has(name) && m[2] && !(name in meta)) {
      meta[name] = m[2];
    }
  }
  return meta;
}

/* a token that reads as a chord, bar line or repeat mark, used to spot the
   chord lines in plain "chords over lyrics" text */
const CHORD_TOKEN =
  /^(\(?[A-G][#b]?(m|maj|min|dim|aug|sus|add|M)?\d*(sus\d*|add\d*|[#b]\d+|\+|°|ø)*(\/[A-G][#b]?)?\)?|\||\|\||-|\/|N\.?C\.?|[x×]\d+|\(?\d+x\)?)$/;

function isChordText(line) {
  const tokens = line.trim().split(/\s+/);
  return tokens.length > 0 && tokens[0] !== "" && tokens.every((t) => CHORD_TOKEN.test(t));
}

const row = (cls, text) => `<div class="chart__row chart__row--${cls}">${escapeHtml(text)}</div>`;

/* one ChordPro line with inline [chords] → a chord line above a lyric line,
   with each chord placed over the character it was written in front of */
function renderChordLine(line) {
  const parts = line.split(/\[([^\]]*)\]/);
  // parts: [lyric, chord, lyric, chord, lyric, ...]
  let chords = "";
  let lyrics = parts[0];
  for (let i = 1; i < parts.length; i += 2) {
    const chord = parts[i];
    const text = parts[i + 1] ?? "";
    // keep one space between chords that would otherwise touch, padding the
    // lyric line to match so the next chord still sits over its syllable
    const gap = chords.length > 0 ? 1 : 0;
    if (lyrics.length < chords.length + gap) {
      lyrics = lyrics.padEnd(chords.length + gap, " ");
    }
    chords = chords.padEnd(lyrics.length, " ") + chord;
    lyrics += text;
  }
  const out = [row("chords", chords.replace(/\s+$/, ""))];
  if (lyrics.trim() !== "") out.push(row("lyrics", lyrics.replace(/\s+$/, "")));
  return out.join("\n");
}

function render(text) {
  const out = [];
  let block = null; // current block type
  let raw = [];     // lines of a tab/grid block

  const closeBlock = () => {
    if (!block) return;
    if (block === "tab" || block === "grid") {
      out.push(`<pre class="chart__tab">${escapeHtml(raw.join("\n"))}</pre>`);
      raw = [];
    }
    out.push(`</div>`);
    block = null;
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/\s+$/, "");
    const trimmed = line.trim();
    const d = trimmed.match(DIRECTIVE);

    // inside a tab or grid, everything is kept as typed until its end directive
    if ((block === "tab" || block === "grid") && !(d && BLOCK_ENDS.has(d[1].toLowerCase()))) {
      raw.push(line);
      continue;
    }

    if (d) {
      const name = d[1].toLowerCase();
      const value = d[2] || "";
      if (name in BLOCKS) {
        closeBlock();
        const [type, defaultLabel] = BLOCKS[name];
        const label = value || defaultLabel;
        block = type;
        out.push(`<div class="chart__block chart__block--${type}">`);
        if (label) out.push(`<p class="chart__label">${escapeHtml(label)}</p>`);
      } else if (BLOCK_ENDS.has(name)) {
        closeBlock();
      } else if (name === "chorus") {
        // {chorus} on its own means "play the chorus again here"
        out.push(`<p class="chart__label chart__label--repeat">${escapeHtml(value || "Chorus")}</p>`);
      } else if (COMMENTS.has(name)) {
        out.push(`<p class="chart__label">${escapeHtml(value)}</p>`);
      }
      // metadata and unknown directives are not drawn in the chart body
      continue;
    }

    if (trimmed.startsWith("#")) continue;

    if (trimmed === "") {
      out.push(`<div class="chart__gap"></div>`);
    } else if (line.includes("[")) {
      out.push(renderChordLine(line));
    } else {
      out.push(row(isChordText(line) ? "chords" : "lyrics", line));
    }
  }
  closeBlock();

  // drop gaps at the start and end, collapse runs of blank lines into one gap
  while (out[0] === '<div class="chart__gap"></div>') out.shift();
  while (out[out.length - 1] === '<div class="chart__gap"></div>') out.pop();
  return out.join("\n").replace(/(<div class="chart__gap"><\/div>\n?){2,}/g, '<div class="chart__gap"></div>\n');
}

module.exports = { readMeta, render, escapeHtml };
