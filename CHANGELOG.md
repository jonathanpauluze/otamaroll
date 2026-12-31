# Changelog

The first two versions were tagged retrospectively. Their dates reflect when the changes reached `main`.

## Unreleased

- Set how far the mouth opens and how many times it moves per note. The animated mouth follows the wah sound.

- Choose when each slide starts and switch between linear and smooth curves in the editor. The track and audio guide follow the same motion.
- Adjust vibrato speed and depth per note, with an audio preview and matching wave on the track.
- Hear slides, vibrato and wah in both guide voices, the editor and library previews.
- [#8](https://github.com/jonathanpauluze/otamaroll/pull/8) — Mark slides, vibrato and wah in the editor and follow the cues on the track. Projects and JSON exports keep the markings.
- [#9](https://github.com/jonathanpauluze/otamaroll/pull/9) — Download JSON directly from Projects or the editor toolbar, even when song details are collapsed.

### v1.2.0 — Practice Anywhere

These changes are on `main` and will ship with the next release.

- [#5](https://github.com/jonathanpauluze/otamaroll/pull/5) — Install Otamaroll from the library or Settings. On iPhone and iPad, follow the guide to add it to the Home Screen.
- [#5](https://github.com/jonathanpauluze/otamaroll/pull/5) — After the first online load, wait for the offline status in Settings → App. Built-in songs, the editor and projects saved in that browser are then available offline. Select local folders again after reloading.
- [#5](https://github.com/jonathanpauluze/otamaroll/pull/5) — Keep the screen awake on supported devices during playback and while waiting for a note. Turn this off in Settings → App.
- [#6](https://github.com/jonathanpauluze/otamaroll/pull/6) — The microphone ring and scoring use the same pitch tolerance and octave settings. Notes exactly on the tolerance boundary count as in tune. Scoring still checks timing and how long you hold the note.

## [v1.1.0](https://github.com/jonathanpauluze/otamaroll/releases/tag/v1.1.0) — Your Practice Library (2026-12-30)

Start with a song, then focus on the passage you want to learn.

### Library and editor

- Browse built-in songs and local MIDI or JSON folders. Search by title or path, preview a melody, and check its range and estimated difficulty.
- Pick up the last song with its position and loop intact within the same session.
- Save each composition as a separate project in your browser. Opening another song leaves your work intact. Export JSON for a backup.

### Practice

- Try the optional first-note lesson, then choose between classic and high-contrast tracks. The animated stem stays visible in full screen with compact controls.
- Drag to select a loop, adjust its boundaries or replay the last 3, 5 or 10 seconds. Selections snap to whole notes.
- Choose a microphone for practice and calibration. Change practice settings without shifting the track or library.
- Fixed the count-in so it gives four clicks even at fast tempos and in short meters.

The tutorials by [Nelson Silva (@moshibass)](https://www.instagram.com/moshibass/) on [Otamatone US](https://www.instagram.com/otamatone.us/) inspired the visual approach to following notes along the stem.

[Full changes in PR #4](https://github.com/jonathanpauluze/otamaroll/pull/4)

## [v1.0.0](https://github.com/jonathanpauluze/otamaroll/releases/tag/v1.0.0) — First Notes (2026-12-29)

Jonathan Pauluze built the first version of Otamaroll with help from Claude (Anthropic) as a personal project to practice playing the Otamatone.

- Follow scrolling notes along a stem mapped to finger positions. Calibrate Standard and Deluxe profiles with the built-in tuner.
- Play nine public-domain melodies, import MIDI files or write a song in the editor and export it as JSON.
- Slow down or speed up playback, repeat a passage, and practice with a count-in and an optional guide melody.
- Use the microphone to wait for the correct note or review a performance with points, stars, personal bests and a pitch chart.
- Play on desktop or mobile in English or Brazilian Portuguese, with light and dark themes.

[Source at the first release](https://github.com/jonathanpauluze/otamaroll/tree/ad84294) · [Scoring and practice updates in PR #3](https://github.com/jonathanpauluze/otamaroll/pull/3)
