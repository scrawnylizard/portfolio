// Checks the ChordPro reader used by the /music pages. Run with `npm test`.
// Every song line here is made up for the test.
const test = require("node:test");
const assert = require("node:assert/strict");
const { readMeta, render } = require("../_lib/chordpro.js");

test("reads song details from directives", () => {
  const meta = readMeta("{t: Made Up Tune}\n{artist: Nobody}\n{key: D}\n{capo: 3}\n[D]la");
  assert.deepEqual(meta, { title: "Made Up Tune", artist: "Nobody", key: "D", capo: "3" });
});

test("puts each chord on its own line above its syllable", () => {
  const html = render("[G]Walking down the [C]road to[D]day");
  assert.match(html, /chart__row--chords">G                C      D<\/div>/);
  assert.match(html, /chart__row--lyrics">Walking down the road today<\/div>/);
});

test("keeps chords that would touch apart, padding the lyric line", () => {
  const html = render("[Am][D7]go");
  assert.match(html, /chords">Am D7</);
  assert.match(html, /lyrics">   go</);
});

test("wraps a chorus and labels comments", () => {
  const html = render("{c: Intro}\n{soc}\n[C]Sing it [F]loud\n{eoc}\n{chorus}");
  assert.match(html, /chart__label">Intro</);
  assert.match(html, /chart__block--chorus">\n<p class="chart__label">Chorus</);
  assert.match(html, /chart__label--repeat">Chorus</);
});

test("keeps tab and plain chords-over-lyrics text as typed", () => {
  const html = render("{sot}\ne|--0--|\n{eot}\nG    C\nplain words here");
  assert.match(html, /<pre class="chart__tab">e\|--0--\|<\/pre>/);
  assert.match(html, /chords">G    C</);
  assert.match(html, /lyrics">plain words here</);
});

test("escapes HTML in song text", () => {
  assert.match(render("[C]<b>hi</b>"), /&lt;b&gt;hi&lt;\/b&gt;/);
});
