<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/logo-dark.svg" />
    <img src="public/logo.svg" alt="Otamaroll" width="280" />
  </picture>
</h1>

**[Play it in your browser](https://otamaroll.jonathanpauluze.dev)** · [Changelog](CHANGELOG.md)

![Otamaroll playing Ode to Joy: coloured notes scroll toward the stem on the left](docs/otamaroll.gif)

Otamaroll is a free web app for playing along with songs on the [Otamatone](https://en.wikipedia.org/wiki/Otamatone). Notes come in from the right and you play each one when it reaches the stem on the left. The height of a note on screen is where your finger goes: low notes at the top, high notes at the bottom, as on the instrument in your hand.

## What inspired Otamaroll

I built Otamaroll as a personal project to practice songs on my own Otamatone. I found inspiration in the tutorials by [Nelson Silva (@moshibass)](https://www.instagram.com/moshibass/) on the [Otamatone US](https://www.instagram.com/otamatone.us/) Instagram account. In his animations, colored notes show where and when to play on the stem. His approach to teaching inspired how the Otamaroll track looks and works.

## Features

- **Practice:** change the tempo from 25% to 150%, loop a section and start with a four-click count-in. A guide melody plays along, with a sound modelled on a real Otamatone.
- **Microphone scoring:** the app listens to your Otamatone and scores each note. Closer notes and long streaks earn more points; each song ends with 1 to 3 stars, your best score and a chart of how you played. Points can be turned off, and it can also stop at each note and wait until you play it.
- **Calibration:** profiles for the Standard and Deluxe models, adjustable to your own instrument with a built-in tuner.
- **Your songs:** open a MIDI file and it is transposed to a comfortable range, or write your own in the editor and export it as JSON. Nine public-domain melodies are included.
- **Any screen:** works on desktop, tablet and phone, in English and Portuguese, with light and dark themes.

## Install and practice offline

Open **Settings → App** while online. Once the offline status appears, you can reopen Otamaroll, play built-in songs and edit projects saved in that browser without a connection. Use the install button where available, or use **Share → Add to Home Screen** on iPhone and iPad. Open the installed app online once before taking it offline.

The app asks supported devices to keep the screen awake during playback and while waiting for a note. You can turn this off in **Settings → App**. Battery saving settings can override it.

Files opened from a folder still need to be selected again after a reload. Export important projects as JSON before switching browsers or clearing site data. To test offline support locally, run `npm run build` and `npm run preview` on localhost. The development server does not register the service worker.

## Browse local music

Choose a song on the home screen to open the railway paused. Returning to the library pauses playback and switches off the microphone. Reopening the same song preserves your position and loop during the session. You can also import a single file or create a song from scratch.

In the editor, **Save** keeps a copy under **Projects** in this browser. Open a project with **Edit** to update it. Switching songs or reloading the page keeps saved projects. Export JSON for a backup before clearing site data or moving to another device.

To browse local songs, choose **My files** on the home screen. Open a folder (including subfolders) or select several files on devices without a folder picker. The browser reads MIDI files and version 1 Otamaroll JSON charts locally. Each non-percussion MIDI track gets its own entry. Search by title or path, or use the headphones button to preview up to six seconds without replacing the current song.

The list lasts until you reload or close the tab. Importing the same relative path again updates its entries. Difficulty is an estimate based on pitch jumps and time between notes at the original tempo.

## Mark playing techniques

Select a note in the editor and toggle one or more techniques. The same symbols appear during playback.

- **Slide** connects the selected note to the next different pitch immediately following it. Follow the diagonal line without lifting your finger. Add the destination note first. Use the arrow beside Slide to start moving early (30% of the note), normally (65%) or late (85%). Linear slides move at a steady rate. Smooth slides ease into and out of the movement.
- **Vibrato** adds a wavy line. Rock your finger gently along the stem while sustaining the note. Select a note and use the arrow beside Vibrato to choose its speed (slow, normal or fast) and depth (light, medium or strong). Each change plays a short preview.
- **Wah** adds an open mouth. Squeeze the cheeks and release them as the note sounds.

Both guide timbres play these techniques. Select a marked note in the editor to hear a short preview. Microphone scoring checks the written notes without grading the gestures. Projects and JSON exports preserve the optional boolean fields `slide`, `vibrato` and `wah` on each note. The optional `slideStart` and `slideCurve` fields default to `normal` and `linear`. Optional `vibratoSpeed` and `vibratoDepth` fields default to `normal` and `medium` for existing version 1 charts. A wah uses `wahMotion` (single, double, triple or open) and `wahDepth` (light, medium or full). The default is one full opening. Open holds the selected opening throughout the note.

## Repeat a passage

Open the repeat control (on phones, tap the tempo percentage) and choose **Select section**. Drag across the notes or use the timeline for longer passages. Adjust A and B by dragging their handles, or focus a timeline handle and use the arrow keys. **Repeat** plays the selection immediately. Escape cancels an unfinished selection.

To retry something you just played, choose the last 3, 5 or 10 seconds. The boundaries follow whole notes, so the exact length can vary.

Shortcuts: space plays and pauses, ←/→ moves 2 seconds, A and B set the loop, Esc clears it.

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173, also on your local network
npm test
npm run build
```

Browsers only allow the microphone on HTTPS or localhost. To use it on a phone or tablet during development:

```bash
npm run dev:https   # self-signed certificate: accept the browser warning once
```

Built with React, TypeScript, PixiJS, Tone.js and Zustand. The original plan and design decisions are in [docs/PLAN.md](docs/PLAN.md).

## Structure

- `src/core`: internal format (`Chart`), MIDI import, pitches/colours, transposition, layouts, profiles and the string model (`stemModel.ts`)
- `src/audio/player.ts`: clock (the audio clock is the master) and guide scheduling
- `src/audio/micPitch.ts`: microphone pitch detection (pitchy)
- `src/core/scoring.ts`: note scoring (hit, miss, skipped, wait mode), points and stars
- `src/core/records.ts`: best scores and recent attempts per song
- `src/core/editor.ts`: note editing (grid, monophony, BPM, JSON, undo)
- `src/editor/editorInput.ts`: mouse/touch and keyboard for the railway editor
- `src/audio/timbre.ts`: guide timbres
- `src/practice`: microphone practice controller, wired to the store
- `src/render/railway.ts`: PixiJS railway, drawn outside React
- `src/state/store.ts`: state (Zustand) and persistence
- `src/ui`: React components

## Future ideas

See [Ideas & Future Improvements](docs/IDEAS.md) for experiments in practice, song browsing and recording tutorials.

## Legal

Otamaroll is an independent, unofficial project. It is not affiliated with Maywa Denki or CUBE Co., Ltd., nor sponsored or endorsed by them. Otamatone is a trademark of its owners; the name is used only to say which instrument the app works with.

- **License:** the code is open source under the [MIT License](LICENSE). It does not cover the Otamatone trademark, which belongs to its owners.
- **Songs:** the built-in melodies (`src/core/songs.ts`) are public-domain tunes written out for the app. Songs users open (MIDI/JSON) or create stay in their browser; their rights remain with their authors.
- **Privacy:** microphone audio is analysed on the device and never recorded or sent. Settings, profiles, best scores and the last song live in the browser's storage.
- **AI assistance:** Otamaroll is built with the help of AI (Claude, by Anthropic). Much of the code and text was written with it; the ideas, decisions and testing are a person's, who reviews every change.
- **Third-party software:** React, PixiJS, Tone.js, @tonejs/midi, pitchy and Zustand (MIT), Lucide icons (ISC).
- The same information is shown in the app: the ⓘ button in the header on desktop, or Settings → About Otamaroll on phones. It also has its own link, `#about` (or `#sobre`).
