# gregorymdunaway.com

Personal site built with Eleventy. `npm start` serves it locally; `npm run build` writes `_site/`.

## Adding a song to /music

The quickest start: copy `music/song-template.txt` into `music/songs/`,
rename it `your-song-name.cho`, and fill it in.

1. Put a ChordPro file in `music/songs/`, for example `music/songs/my-song.cho`
   (`.cho`, `.chopro` and `.chordpro` all work). The file name becomes the
   address: `/music/my-song/`.
2. Start the file with the song's details:

   ```
   {title: My Song}
   {artist: Me}
   {key: G}
   {capo: 2}
   ```

   `title` and `artist` show on the song list; `key`, `capo`, `tuning`,
   `tempo` and `time` show at the top of the chart.
3. Write the chart with chords in square brackets right before the syllable
   they land on: `[G]Words go [C]here`. On the site each of those lines is
   shown as a chord line above a lyric line.
4. Optional sections:
   - `{start_of_chorus}` … `{end_of_chorus}` (or `{soc}` … `{eoc}`), and the same
     for `verse` and `bridge`. Add a label with `{start_of_verse: Verse 2}`.
   - `{start_of_tab: Riff}` … `{end_of_tab}` for tab, shown exactly as typed.
   - `{comment: Intro}` (or `{c: Intro}`) for a section label or note.
   - `{chorus}` on its own line to mark where the chorus repeats.
   - Lines starting with `#` are hidden notes.
5. Lines without any `[brackets]` are shown exactly as typed in a monospace
   font, so a plain "chords over lyrics" text file works too: rename it to
   `.cho` and add a `{title: …}` line.

Most songbook apps (OnSong, SongbookPro, ChordPro) can export `.cho` files.
`music/songs/i-love-you-and-buddha-too.cho` is a short working example.
`npm test` checks the ChordPro reader in `_lib/chordpro.js`.

## Offline songbook

Every page under `/music/` links `music/manifest.webmanifest` and registers
the service worker built from `music/sw.njk`. On iPhone, open
gregorymdunaway.com/music in Safari, tap Share, then Add to Home Screen, and
open it once from the Home Screen icon while online: every song is saved then.
Pages are fetched fresh whenever there's a connection, and the saved copies
are used with no signal. Each build changes the cache version
(`_data/build.js`), so new or edited songs are saved on the next online visit.
