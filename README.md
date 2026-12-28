# Otamaroll

A horizontal "railway" for playing along with songs on the Otamatone: notes come in from the right and are played when they reach the stem drawn on the left. Low notes at the top, high notes at the bottom, as on the instrument in your hand.

Full plan and decisions: [docs/PLAN.md](docs/PLAN.md).

## Run

```bash
npm install
npm run dev      # opens at http://localhost:5173 and on the local network ("Network" URL)
npm test         # logic tests (MIDI, transposition, layout)
npm run build
```

To open it on a tablet or phone, use the "Network" URL Vite prints (same Wi-Fi).

The microphone (calibration tuner) only works over HTTPS outside localhost. On a phone or tablet use:

```bash
npm run dev:https   # self-signed certificate: accept the browser warning once
```

## Delivery 1 (POC)

- PixiJS railway (in delivery 1 with equal spacing per semitone; since delivery 3 the railway follows the calibrated stem)
- MIDI import (`.mid`): track picker, chords reduced to the highest note, with a notice
- Automatic transposition into the comfortable range (Standard, MID: G#3 + 18 semitones) and manual ±½ / ±8ve adjustment
- Tempo 25–150% (double-click returns to 100%) and a separate horizontal zoom
- A-B loop, one-bar count-in, guide audio (Tone.js) with volume and mute
- Note names C D E or Dó Ré Mi; settings and the last song saved in the browser
- Shortcuts: space (play/pause), ←/→ (±2 s), A/B (loop), Esc (clear loop)

## Delivery 2

- Standard (MID F3–A5) and Deluxe (MID F3–E6) profiles, with ranges per LOW/MID/HIGH switch; duplicate, rename, restore
- Calibration: microphone tuner, real range (lowest / highest), comfortable range
- Positions: drag any line on the stem; the ends of the range stay fixed and the rest follows the string model
- The railway mirrors the calibrated stem: it shows the whole stem as in calibration, with high notes closer together, and every height on screen is a finger position. Notes outside the instrument's range get a red outline. The old equally spaced "Classic" view was removed because it was misleading.
- "Restore defaults", next to Calibrate, appears once the profile has been calibrated and resets ranges and positions to the model's factory values (asks for confirmation)
- On phones, settings open in a bottom sheet (⚙); the bottom bar keeps only restart, play and the seek bar
- "Used notes only": shows only the lines of the song's notes, without moving positions

## Delivery 3

- 🎤 button at the bottom: the app listens to the Otamatone and scores each note (hit = right pitch for ~80 ms, ±40¢ by default)
- On the railway: green outline on hit notes, missed notes dimmed, a ring on the stem showing the heard note (green when it matches)
- Live score (%, hits, streak) and a result at the end of the song; notes skipped with the seek bar do not count
- "Wait for the note": the railway stops at each note until you play it
- "Any octave" (default) or "Exact octave", tolerance 15–100¢
- The guide is muted while the microphone is on (the mic would hear it); "Guide with mic" turns it back on, for headphone users

## Delivery 4

- Editor on the railway itself ("Edit"): click creates a note in the grid cell, drag moves it, the right edge changes its length, right-click or Delete removes it, ↑/↓ changes the selected note's pitch, the mouse wheel scrolls
- 1/4, 1/8 and 1/16 grid; title, artist, BPM (notes stay on the same beats) and time signature; undo/redo (Ctrl/⌘+Z, Shift+Ctrl/⌘+Z)
- Songs stay monophonic: a new note replaces whatever it covers
- "New" starts an empty song; "Export" downloads a `.json` that opens again through "Open" (MIDI or JSON)
- Settings in a side panel (⚙), in sections (Otamatone, Practice, Sound, Microphone, Display), that pushes the railway instead of covering it and remembers whether it was open; the bottom bar keeps only restart, play, time, tempo, 🎤 and ⚙. On phones the panel is still the bottom sheet
- "Otamatone" guide timbre, fitted to a real recording (harmonics of 7 notes, ~4 dB mean error): a rough source through a "tiny speaker" (cut below ~475 Hz, body around ~1 kHz, resonance at ~3.85 kHz), notes that swell in ~80 ms, no vibrato or glide; "Simple" is the old sound; "▶ Listen" in Settings → Sound plays a test phrase

## Polish

- Icons from [Lucide](https://lucide.dev) (lucide-react) instead of emoji and symbols
- Light, dark or system theme (Settings → Appearance), including the railway; colours taken from the instrument itself (black stem, white head)
- Portuguese or English (Settings → Appearance); starts from the browser language
- Logo: an eighth note with a face inspired by the instrument (flag on top, note-colour stripes inside the stem); the head forms the "O" of "tama**roll**". Files in `public/logo.svg`, `public/logo-dark.svg` and `public/favicon.svg` (the tab icon follows the system theme)
- "Songs" replaces the Demo button: a list of simple public-domain melodies (Ode to Joy, Twinkle Twinkle Little Star, Mary Had a Little Lamb, Frère Jacques, Happy Birthday, London Bridge, Old MacDonald, Jingle Bells, Silent Night), written in `src/core/songs.ts`
- Layout review: song title as the song picker, labelled mic button, narrower stem on phones, single top bar in landscape, editor text labels and row highlight, reworked calibration screen, faint guide lines for the rest of the stem

## Legal

Otamaroll is an independent, unofficial project. It is not affiliated with Maywa Denki or CUBE Co., Ltd., nor sponsored or endorsed by them. Otamatone is a trademark of its owners; the name is used only to say which instrument the app works with.

- **License:** the code is open source under the [MIT License](LICENSE). It does not cover the Otamatone trademark, which belongs to its owners.
- **Songs:** the built-in melodies (`src/core/songs.ts`) are public-domain tunes written out for the app. Songs users open (MIDI/JSON) or create stay in their browser; their rights remain with their authors.
- **Privacy:** microphone audio is analysed on the device and never recorded or sent. Settings, profiles and the last song live in the browser's storage.
- **AI assistance:** Otamaroll is built with the help of AI (Claude, by Anthropic). Much of the code and text was written with it; the ideas, decisions and testing are a person's, who reviews every change.
- **Third-party software:** React, PixiJS, Tone.js, @tonejs/midi, pitchy and Zustand (MIT), Lucide icons (ISC).
- The same information is shown in the app: the ⓘ button in the header on desktop, or Settings → About Otamaroll on phones. It also has its own link, `#about` (or `#sobre`).

## Structure

- `src/core`: internal format (`Chart`), MIDI import, pitches/colours, transposition, layouts, profiles and the string model (`stemModel.ts`)
- `src/audio/player.ts`: clock (the audio clock is the master) and guide scheduling
- `src/audio/micPitch.ts`: microphone pitch detection (pitchy)
- `src/core/scoring.ts`: note scoring (hit, miss, skipped, wait mode)
- `src/core/editor.ts`: note editing (grid, monophony, BPM, JSON, undo)
- `src/editor/editorInput.ts`: mouse/touch and keyboard for the railway editor
- `src/audio/timbre.ts`: guide timbres
- `src/practice`: microphone practice controller, wired to the store
- `src/render/railway.ts`: PixiJS railway, drawn outside React
- `src/state/store.ts`: state (Zustand) and persistence
- `src/ui`: React components
