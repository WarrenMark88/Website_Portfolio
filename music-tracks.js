// Background music playlist
//
// Songs play in a random order and loop forever. A song whose file is missing
// is skipped. Rooms with their own songs are at the bottom of this file.
//
// To add a song: put the file in assets/audio, then copy one of the lines below
// and change the file name, title and artist. MP3 is the safest format.
//
//   level  How loud the song plays: lower is quieter, 1 is the file's own volume.
//          These even out the recordings, which vary a lot. Optional.
//   opener One of these, picked at random, is always the first song when the site
//          loads. After that, any song can play. Optional.

window.MUSIC_TRACKS = [
    { src: "assets/audio/02 - Title Screen.mp3", title: "Title Screen", artist: "Pokémon FireRed", level: 0.69, opener: true },
    { src: "assets/audio/04 - Pallet Town.mp3", title: "Pallet Town", artist: "Pokémon FireRed", level: 1.33 },
    { src: "assets/audio/05 - Littleroot Town.mp3", title: "Littleroot Town", artist: "Pokémon Ruby", level: 1.22 },
    { src: "assets/audio/05 - Twinleaf Town (Day).mp3", title: "Twinleaf Town", artist: "Pokémon Diamond", level: 0.72 },
    { src: "assets/audio/1-03. Postwick.mp3", title: "Postwick", artist: "Pokémon Sword", level: 0.42 },
    { src: "assets/audio/1-33. Motostoke.mp3", title: "Motostoke", artist: "Pokémon Sword", level: 0.23 },
    { src: "assets/audio/15 - Pewter City.mp3", title: "Pewter City", artist: "Pokémon FireRed", level: 0.95 },
    { src: "assets/audio/2-14. Turffield.mp3", title: "Turffield", artist: "Pokémon Sword", level: 0.29 },
    { src: "assets/audio/22 - Violet City.mp3", title: "Violet City", artist: "Pokémon HeartGold", level: 0.63, opener: true },
    { src: "assets/audio/31 - Cerulean City.mp3", title: "Cerulean City", artist: "Pokémon FireRed", level: 1.30 },
    { src: "assets/audio/33 - Azalea Town.mp3", title: "Azalea Town", artist: "Pokémon HeartGold", level: 0.76, opener: true },
    { src: "assets/audio/37 - Lumiose City.mp3", title: "Lumiose City", artist: "Pokémon X", level: 0.28 },
    { src: "assets/audio/45 - Eterna City (Day).mp3", title: "Eterna City", artist: "Pokémon Diamond", level: 0.52 },
    { src: "assets/audio/60 - National Park.mp3", title: "National Park", artist: "Pokémon HeartGold", level: 0.84, opener: true }
];

// Songs for single rooms. They replace the music above while the visitor is
// inside, also in a random order. Outside, the song above carries on from where
// it stopped. Rooms: apartment, lab, house, hearth. Rooms not listed here keep
// the music above.
window.ROOM_MUSIC = {
    // Warren's room
    apartment: [
        { src: "assets/audio/zelda/4.27 Zelda's Wish.mp3", title: "Zelda's Wish", artist: "Zelda: Breath of the Wild", level: 0.86 },
        { src: "assets/audio/zelda/27. Zelda's Theme.mp3", title: "Zelda's Theme", artist: "Zelda: Ocarina of Time", level: 1.42 },
        { src: "assets/audio/zelda/41. Great Fairy's Fountain.mp3", title: "Great Fairy Fountain", artist: "Zelda: Ocarina of Time", level: 3.35 },
        { src: "assets/audio/zelda/01. Title Theme.mp3", title: "Title Theme", artist: "Zelda: Ocarina of Time", level: 1.04 }
    ],
    lab: [
        { src: "assets/audio/lab/15 - Pokémon Center.mp3", title: "Pokémon Center", artist: "Pokémon HeartGold", level: 0.80 }
    ],
    house: [
        { src: "assets/audio/house/12. Home.mp3", title: "Home", artist: "Undertale", level: 0.67 }
    ],
    hearth: [
        { src: "assets/audio/hearth/22. Snowdin Town.mp3", title: "Snowdin Town", artist: "Undertale", level: 0.60 }
    ]
};
