// ============================================================
// SOUND EFFECTS — change any sound in this file.
// ============================================================
//
// HOW TO CHANGE A SOUND
// ---------------------
// Every setting below holds the NAME of a sound from the SOUND LIBRARY
// (the list right underneath). To change what plays, swap the name:
//
//     npcs: { default: "beep" }     ->     npcs: { default: "pcOn" }
//
// Use null to make something silent:
//
//     signs: { default: null }
//
// HOW TO ADD YOUR OWN SOUND FILE
// ------------------------------
// 1. Put the file (.mp3, .wav or .ogg) in assets/sfx/
// 2. Add it to the SOUND LIBRARY with a short name:
//        oak: "assets/sfx/oak-hello.mp3",
// 3. Use that name anywhere below:
//        npcs: { default: "beep", Oak: "oak" },
//
// GIVING ONE SPECIFIC NPC OR SIGN ITS OWN SOUND
// ---------------------------------------------
// Inside "npcs" or "signs", add the exact name used in the game.
//   - NPC names come from the npcs list in script.js ("Old Man", "Mom", ...).
//   - Sign/object names come from the Interactables layer in Tiled
//     ("Welcome_Sign", "Snorlax", "Piano", ...).
// Anything not listed uses that group's "default".
//
// To rebuild the original generated sounds: python tools/generate_sfx.py
// ============================================================

window.SOUND_EFFECTS = {
    // Sound-effect volume, from 0 (silent) to 1 (full). Separate from music.
    volume: 0.45,

    // -------------------------------------------------- SOUND LIBRARY
    // Short name -> audio file. Only names listed here can be used below.
    // The firered/ files are recordings from Pokémon FireRed, trimmed and
    // levelled.
    library: {
        beep: "assets/sfx/firered/click.wav",           // Soft low click, used everywhere
        doorOpen: "assets/sfx/firered/door-open.wav",   // Going into a building
        doorExit: "assets/sfx/firered/door-exit.wav",   // Coming back outside
        pcOn: "assets/sfx/firered/pc-on.wav",           // PC switching on
        pcLogin: "assets/sfx/firered/pc-login.wav",     // PC menu opening
        dex: "assets/sfx/firered/dex.wav",              // Pokédex page
        tv: "assets/sfx/firered/tv.wav",                // TV switching on
        levelUp: "assets/sfx/firered/level-up.wav",     // "Level up!" jingle
        // Poké Ball opening, then the Pokémon's cry
        bulbasaur: "assets/sfx/firered/starter-bulbasaur.wav",
        charmander: "assets/sfx/firered/starter-charmander.wav",
        squirtle: "assets/sfx/firered/starter-squirtle.wav",
        snorlax: "assets/sfx/firered/snorlax.wav",      // Snorlax's cry
        piano: "assets/sfx/firered/piano.wav",          // Piano notes
        fire: "assets/sfx/firered/fire.wav",            // Fire crackle
        bikeHop: "assets/sfx/firered/bike-hop.wav",     // Bike hop
        ballOpen: "assets/sfx/firered/ball-open.wav",   // Poké Ball opening
        // The zelda/ files are recordings from Zelda: Breath of the Wild. They
        // are only used for Warren's room and About Me.
        slateOpen: "assets/sfx/zelda/slate-open.wav",   // Sheikah Slate waking up
        slateClose: "assets/sfx/zelda/slate-close.wav", // Sheikah Slate closing
        slateHover: "assets/sfx/zelda/slate-hover.wav", // Moving the menu cursor
        slateTab: "assets/sfx/zelda/slate-tab.wav",     // Changing menu page
        zeldaDoorOpen: "assets/sfx/zelda/door-open.wav",   // Kakariko Village door
        zeldaDoorClose: "assets/sfx/zelda/door-close.wav"
    },

    // -------------------------------------------------- 1. NPCS (people)
    // As in the real games, everyone shares the same beep.
    npcs: {
        default: "beep"
        // Example: Oak: "pcOn",
    },

    // -------------------------------------------------- 2. SIGNS & OBJECTS
    signs: {
        default: "beep",
        Piano: "piano",
        Snorlax: "snorlax",
        Hearth_Sign: "fire"
        // Example: Welcome_Sign: null,
    },

    // -------------------------------------------------- 3. ROOMS (doors)
    rooms: {
        enter: "doorOpen",   // Walking into a building
        exit: "doorExit",    // Walking back outside
        // One room can have its own door: apartment, lab, house or hearth.
        apartment: { enter: "zeldaDoorOpen", exit: "zeldaDoorClose" }
    },

    // -------------------------------------------------- 4. PORTFOLIO SECTIONS
    // Plays when the section opens, from the map object or the toolbar.
    sections: {
        resume: "levelUp",    // Masterball / Resume button
        aboutMe: "slateOpen", // TV / About Me button
        projects: "dex",      // Pokédex / Projects button
        contact: "pcLogin",   // Contact Me button
        starter: "pcOn"       // Starter Pokémon machine
    },

    // -------------------------------------------------- 5. MENUS & BUTTONS
    // FireRed uses the A-button beep for all of these.
    menus: {
        close: "beep",         // Closing any window
        select: "beep",        // Project list entries
        click: "beep",         // Music controls, links, small buttons
        dialogue: "beep"       // Space/Enter to continue dialogue
    },

    // Inside the About Me screen. Its opening sound is in PORTFOLIO SECTIONS.
    aboutMe: {
        hover: "slateHover",   // Pointing at a tab or EXIT
        tab: "slateTab",       // Changing tab
        close: "slateClose"    // Closing About Me
    },

    // -------------------------------------------------- 6. OTHER GAME EVENTS
    other: {
        gameStart: "ballOpen",  // Pressing any button on the title screen
        bikeOn: "bikeHop",      // Pressing B to get on the bike
        bikeOff: "beep"         // Pressing B to get off the bike
    },

    // -------------------------------------------------- 7. CHOOSING A STARTER
    // Uses the Pokémon names from the top of script.js.
    starters: {
        default: "beep",
        Bulbasaur: "bulbasaur",
        Charmander: "charmander",
        Squirtle: "squirtle"
    }
};
