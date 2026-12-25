// Background music playlist
//
// Songs play in a random order and loop forever. A song whose file is missing
// from assets/audio is skipped.
//
// To add a song: put the file in assets/audio, then copy one of the lines below
// and change the file name, title and artist. MP3 is the safest format.
//
//   level  How loud the song plays: lower is quieter, 1 is the file's own volume.
//          These even out the recordings, which vary a lot. Optional.

window.MUSIC_TRACKS = [
    { src: "assets/audio/02 - Driftveil City.mp3", title: "Driftveil City", artist: "Pokémon Black", level: 0.51 },
    { src: "assets/audio/02 - Title Screen.mp3", title: "Title Screen", artist: "Pokémon FireRed", level: 0.69 },
    { src: "assets/audio/04 - Pallet Town.mp3", title: "Pallet Town", artist: "Pokémon FireRed", level: 1.33 },
    { src: "assets/audio/05 - Littleroot Town.mp3", title: "Littleroot Town", artist: "Pokémon Ruby", level: 1.22 },
    { src: "assets/audio/05 - Twinleaf Town (Day).mp3", title: "Twinleaf Town", artist: "Pokémon Diamond", level: 0.72 },
    { src: "assets/audio/1-03. Postwick.mp3", title: "Postwick", artist: "Pokémon Sword", level: 0.42 },
    { src: "assets/audio/1-33. Motostoke.mp3", title: "Motostoke", artist: "Pokémon Sword", level: 0.23 },
    { src: "assets/audio/15 - Pewter City.mp3", title: "Pewter City", artist: "Pokémon FireRed", level: 0.95 },
    { src: "assets/audio/18 - Accumula Town.mp3", title: "Accumula Town", artist: "Pokémon Black", level: 0.61 },
    { src: "assets/audio/2-14. Turffield.mp3", title: "Turffield", artist: "Pokémon Sword", level: 0.29 },
    { src: "assets/audio/31 - Cerulean City.mp3", title: "Cerulean City", artist: "Pokémon FireRed", level: 1.30 },
    { src: "assets/audio/37 - Lumiose City.mp3", title: "Lumiose City", artist: "Pokémon X", level: 0.28 },
    { src: "assets/audio/60 - National Park.mp3", title: "National Park", artist: "Pokémon HeartGold", level: 0.84 }
];
