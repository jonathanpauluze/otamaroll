# Ideas & Future Improvements

These are experiments worth trying, with no promised release dates. If you pick one up, describe what you tried and how it felt with an Otamatone in hand.

## Practice & learning

- **First song.** Offer a short, skippable demonstration on the railway. Show where to press, when to start and how long to hold the note.
- **Difficult passages.** Use the existing microphone results to find a short stretch with repeated misses. Let the player hear it again or practise it with the A/B loop already set.
- **Pitch accuracy over time.** Show whether a player tends to land above or below a target across attempts. Keep the history on the device.

## Visual experience

The stem is a map of the instrument. Even an empty stretch helps players judge how far to move their fingers. Keep pitch positions stable when changing colours, labels or feedback.

- Give the next note a subtle cue so players can prepare for a jump.
- Mark the instant a note reaches the stem. Make this cue distinct from confirmation that the microphone heard the right pitch.
- Let players customise note colours and check that labels remain readable in both themes.

## Song library

- Explain which jumps or quick passages contributed to a song’s difficulty estimate.
- Add favourites and recently played songs.
- Let players save their local library across sessions and export a backup.
- Explore a portable song format (possible extensions include `.omata` and `.otamaroll`). Define versioning, metadata and backwards compatibility with existing JSON charts before choosing an extension.

## Content creation

### Recording mode

A teacher filming a tutorial could place the scrolling notes beside a close-up of their hand. The viewer should be able to follow the same movement on a real instrument.

Start with a clean view for screen recording. Let the creator frame a vertical 9:16 video, edit the song title, choose a background and leave room for the camera footage. A countdown gives them time to pick up the instrument. Hide all controls during the take and provide a keyboard or touch gesture to bring them back.

For a first test, record a short passage and watch it on a phone. Can the viewer see the whole stem, follow the next note and compare it with the player's finger?

### Video export

Explore rendering the railway directly to a video file, with an optional transparent background for compositing. Check which browsers and formats preserve transparency, how much memory a long song needs on mobile, and whether the guide audio stays in sync through the final note. Keep microphone input out of the export.

## Instrument support

- Add profiles for more models once finger positions have been measured on real instruments.
- Help players check the low, middle and high parts of the stem during calibration. Explain that calibration adjusts the on-screen map and leaves the instrument's tuning unchanged.
