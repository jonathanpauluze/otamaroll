# Otamaroll: Otamatone viewer/play-along (POC)

## Stack
- Vite + React + TypeScript; PixiJS v8 for the railway (loop outside React); Zustand for state
- Tone.js (guide audio and master clock), @tonejs/midi (import), pitchy (mic detection)
- Local persistence: IndexedDB (songs) and localStorage (profiles/calibration); no backend in the POC
- Network access via `vite --host`
- Assumed: pt-BR interface with i18n ready for EN; Vitest for the logic (MIDI, mapping, timing)

## Key concepts
- Horizontal railway: stem on the left, notes come from the right; low at the top, high at the bottom
- Lines on natural notes, sharps between them; colours from the reference video (C red … B purple), sharp = the colour of the note below, darker, labelled "C#"
- Names as letters (C D E), with a Dó Ré Mi option
- Classic mode (default): linear per semitone, framed on the song's range
- Stem mirror mode: real calibrated proportions (string model), fixed scale
- Hide unused notes (on by default) in both modes
- Internal JSON format (notes, BPM, time signature, offset, metadata, reserved `audio` field)
- MIDI import: track picker, chords reduced to the highest note, "the Otamatone plays one note at a time" notice
- Automatic transposition into the profile's comfortable range + manual ±semitone/±octave adjustment

## Profiles and calibration
- Factory profiles Standard (MID G#3–D6) and Deluxe (MID D#3–B5), marked "estimated"
- LOW/MID/HIGH switch on the profile (default MID) shifts the range; positions apply to all of them
- Calibration: the mic measures the real range, tuner + dragging lines at ≥3 anchors, interpolation by the string model; manual alternative

## Deliveries
1. POC: Classic railway, MIDI import, tempo 0.25–1.5x, separate zoom, A-B loop, one-bar count-in, guide audio, network access
2. Profiles, calibration, Mirror mode, hide unused notes
3. Mic: real-time hit/miss, final %, "wait for the note" mode (±40 cents, 80 ms, any octave by default), on/off button
4. Editor on the railway itself (1/4–1/16 grid, BPM/time signature, JSON export/import) and a synthesised Otamatone timbre
5. `.otama` bundle (zip: chart.json + optional backing track + cover)

## Publishing (later)
- Phase (a): static on Cloudflare Pages; domain via Cloudflare Registrar/Porkbun; final name and trademark checked first
- Phase (c): Supabase or Cloudflare D1/R2 for user charts, without distributing protected audio
