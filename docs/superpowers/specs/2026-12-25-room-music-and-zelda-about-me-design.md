# Room music and Zelda About Me: short design

**Why:** walking into Warren's room should feel like stepping into Zelda, while the rest of the map stays Pokémon.

## Decided by Warren
- About Me keeps its Breath of the Wild look and slate sounds.
- Warren's room is the Apartment, where the TV opens About Me.
- Entering the room swaps the Pokémon music for Zelda music. Leaving continues the Pokémon music.
- The room music is retro Zelda (Nintendo 64 and Super Nintendo era): an overworld theme, Great Fairy Fountain, Temple of Time and character themes.
- Entering the lab plays Pokémon Center music.
- Zelda sounds are used only for the room and About Me.
- About Me gets a glowing startup: the Sheikah eye lights up and blue particles drift behind the screen.

## Proposed details
- The Apartment has its own small shuffled playlist in random order, with no fixed first song, reshuffled each time it runs out. The lab loops its one song. Both start with a short fade during the door's white flash. The Pokémon song resumes from the same second.
- Music follows the room, so opening About Me from the top button elsewhere changes sounds but not music.
- The pause button and volume slider control room songs too. Music that was paused stays paused through doors.
- The player shows the room song's name. Previous and next move through the Zelda songs in the Apartment, and are disabled in the lab, which has one song.
- The Apartment door gets a Zelda sound. The lab door and lab objects keep their current sounds.
- About Me gets its own sounds for opening, hovering a tab, changing tab and closing.
- The startup takes about 1 second and never blocks clicking. With reduced motion on, the eye is simply lit and particles stay still.
- If a room song fails to load, the Pokémon music keeps playing.
- Songs are matched to the loudness of the current playlist.

## Not included
Heart containers, new tab icons, inventory or quest log layouts, and the hidden Korok. They were offered and not chosen.

## Approaches
1. **A second music player for room songs (chosen by Claude).** The Pokémon player just pauses, so it keeps its exact place. It must also be unlocked by the first click or key press, for Safari.
2. **Reuse the one player and swap its file.** Less to add, but it must reload the Pokémon song and jump back, which causes a gap and fails on servers without seeking.
3. **Put room songs in the shuffled playlist.** Rejected because Zelda could then play outside the room.

## Checks
All four doors in and out, pausing before and during a room visit, quick in and out, missing song file, About Me from the TV and the top button, reduced motion, and no slowdown from the particles.
