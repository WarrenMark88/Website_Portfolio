// --- 1. STARTER COUNTER ---
// Web address of the Firebase Realtime Database that counts every starter picked
// by every visitor. It is safe to be public: the database rules in
// tools/firebase-rules.json only let a visitor add 1 to a total.
// Leave it empty to turn the counter off.
const STARTER_DATABASE_URL = 'https://portfolio-counter-76381-default-rtdb.firebaseio.com';
const starterCountsUrl = STARTER_DATABASE_URL
    ? `${STARTER_DATABASE_URL.replace(/\/+$/, '')}/pokemonCounts`
    : '';
let starterCountsStream = null;
let starterCountsFailed = false;

// 🟢 hasPicked is per-page-load only (resets on refresh / reopen), so a
// visitor can pick again after refreshing the site.
let selectionState = {
    hasPicked: false,
    pickedId: null,
    currentIndex: 0,
    pokemonData: [
        { id: "pokemon_1", name: "Bulbasaur", count: null },
        { id: "pokemon_2", name: "Charmander", count: null },
        { id: "pokemon_3", name: "Squirtle", count: null }
    ]
};

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const wrapper = document.getElementById('game-wrapper'); 
const canvasContainer = document.getElementById('canvas-container'); 
const titleCard = document.getElementById('title-card'); 
const debugCoords = document.getElementById('debug-coords');
const toolbar = document.getElementById('toolbar');
const musicPlayer = document.getElementById('music-player');
const musicAudio = document.getElementById('background-music');
const roomMusicAudio = document.getElementById('room-music');
const soundPrompt = document.getElementById('sound-prompt');
const musicPreviousButton = document.getElementById('music-previous');
const musicToggleButton = document.getElementById('music-toggle');
const musicNextButton = document.getElementById('music-next');
const musicVolumeInput = document.getElementById('music-volume');
const musicTrackTitle = document.getElementById('music-track-title');
const musicTrackArtist = document.getElementById('music-track-artist');
const sfxToggleButton = document.getElementById('sfx-toggle');
const objectivePointerElements = new Map([
    ['Pokedex', document.getElementById('projects-arrow')],
    ['Masterball', document.getElementById('resume-arrow')],
    ['TV', document.getElementById('about-arrow')],
    ['Poke_Machine', document.getElementById('starter-arrow')]
]);

// --- SETUP & WORLD SETTINGS ---
const TARGET_TILES_WIDE = 40; 
const TARGET_TILES_TALL = 30;
const NATIVE_TILE_SIZE = 16;
const NATIVE_WIDTH = TARGET_TILES_WIDE * NATIVE_TILE_SIZE;
const NATIVE_HEIGHT = TARGET_TILES_TALL * NATIVE_TILE_SIZE;

let SCALE = 1.75, CAMERA_OFFSET_X = 0, CAMERA_OFFSET_Y = 0;
let globalMapData = null, globalImages = null;

// --- 🧱 MAP DATA ---
let mapGridWidth = 0; 
let collisionData = null;

// Each existing Door_N tile layer remains the source of its trigger geometry.
// The registry pairs the two connected regions explicitly by portal identity.
const TELEPORT_DEFINITIONS = [
    { id: 'lab',       objectName: 'Lab',       layerName: 'Door_1' },
    { id: 'apartment', objectName: 'Apartment', layerName: 'Door_2' },
    { id: 'hearth',    objectName: 'Hearth',    layerName: 'Door_3' },
    { id: 'house',     objectName: 'House',     layerName: 'Door_4' }
];
let teleportPortals = new Map();
let teleportEndpoints = [];
let suppressedTeleportEndpointId = null;

// 🖱️ INTERACTABLES DATA
let mapInteractables = [];
let interactables = [];
let objectivePointers = [];
let mouseX = 0;
let mouseY = 0;
let hoveredObject = null;
// The object or NPC that SPACE would interact with right now.
let nearbyObject = null;
// How close the player's feet must be to use SPACE, measured to the object's edge.
const INTERACT_REACH = NATIVE_TILE_SIZE * 1.75;
// Things that sit in the middle of furniture. SPACE measures from the furniture's
// edge (in map tiles) because the player can't get any closer than that.
const INTERACT_FURNITURE = {
    Pokedex: { minX: 58, maxX: 61, minY: 129, maxY: 131 }
};

// --- 🕹️ PLAYER SETTINGS ---
// 🟢 Walking sprite dimensions and dedicated wider bike-frame dimensions
const PLAYER_WIDTH = NATIVE_TILE_SIZE * 1.5;
const PLAYER_HEIGHT = NATIVE_TILE_SIZE * 3;
// Gen 4 bike sheet from tools/generate_bike.py: 24x32 frames drawn at 1.5x,
// the same scale as the 16x32 walking frames, so Warren never changes size.
const BIKE_FRAME_WIDTH = 24;
const BIKE_FRAME_HEIGHT = 32;
const BIKE_WORLD_WIDTH = BIKE_FRAME_WIDTH * 1.5;    // 36
const BIKE_WORLD_HEIGHT = BIKE_FRAME_HEIGHT * 1.5;  // 48, same as walking
const BIKE_LAST_RIDING_FRAME = 9;                   // Pedal phases are columns 6-9.
// Bump this after regenerating the sheet so browsers skip their cached copy.
const BIKE_SHEET_VERSION = 'gen4-1';
// NPC sprites (not the player) render one tile above their data position.
// Collision and talking range still use the original npc.x / npc.y.
const NPC_SPRITE_OFFSET_Y = -NATIVE_TILE_SIZE;
let PLAYER_SPEED = 2.5; 
let isOnBike = false;
// True inside the lab, apartment, house and hearth, where the bike is not allowed.
let isInsideRoom = false;
let playerImg = null;
let bikeImg = null;

// Player Animation Sync Timers
let playerFrameX = 0;
let playerAnimTimer = 0;

// Spawn Coordinates
let playerX = 99 * NATIVE_TILE_SIZE;
let playerY = 44 * NATIVE_TILE_SIZE;
let targetX = playerX;
let targetY = playerY;
let isMoving = false;
let playerFacing = 'DOWN'; 

// The starter walking behind the player. It retraces the exact path the player
// took, as in HeartGold, so it can never walk through a wall. It never blocks.
// The game draws people 1.5x bigger than the tiles, so it keeps about 2 tiles back,
// and a bit more behind the longer bike.
const FOLLOWER_GAP = NATIVE_TILE_SIZE * 1.9;
const FOLLOWER_BIKE_GAP = NATIVE_TILE_SIZE * 2.4;
const FOLLOWER_SCALE = 1.5;
const FOLLOWER_APPEAR_MS = 250;
const follower = {
    name: null,        // Set once a starter is picked, until the page is reloaded.
    x: 0, y: 0,        // Same kind of position as playerX / playerY.
    facing: 'DOWN',
    gap: FOLLOWER_GAP,
    trail: [],         // Where the player has been, oldest first.
    isHidden: false,   // Right after a door it waits out of sight until the player moves.
    appearedAt: 0,
    animTimer: 0,
    movedAt: 0
};

let dialogueSystem = {
    isActive: false,
    lines: [],
    currentLineIndex: 0,
    onCompleteCallback: null
};

// 🚶‍♂️ NPC DATA
const npcs = [
    { name: "Oak", x: 96 * NATIVE_TILE_SIZE, y: 40 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#00ff00", behavior: "idle" },
    { name: "Assistant", x: 103 * NATIVE_TILE_SIZE, y: 50 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#ff00ff", behavior: "patrol", axis: "y", dir: 1, speed: 1, patrolDistance: 5 * NATIVE_TILE_SIZE, startX: 105 * NATIVE_TILE_SIZE, startY: 50 * NATIVE_TILE_SIZE },
    { name: "Hudson", x: 134 * NATIVE_TILE_SIZE, y: 130 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#ff00ff", behavior: "idle" },
    { name: "Mom", x: 101 * NATIVE_TILE_SIZE, y: 130 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#ff00ff", behavior: "idle" },
    { name: "Dad", x: 103 * NATIVE_TILE_SIZE, y: 130 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#00ff26", behavior: "idle" },
    { name: "Josh", x: 180 * NATIVE_TILE_SIZE, y: 129 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#00ff26", behavior: "idle" },
    { name: "Yawen", x: 174 * NATIVE_TILE_SIZE, y: 129 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#fc08db", behavior: "idle" },
    { name: "Will", x: 170.5 * NATIVE_TILE_SIZE, y: 135 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#6900fc", behavior: "idle" },
    { name: "Corey", x: 180 * NATIVE_TILE_SIZE, y: 138 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#f8fc08", behavior: "idle" },
    { name: "Jayden", x: 45 * NATIVE_TILE_SIZE, y: 67 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#6900fc", behavior: "patrol", axis: "y", dir: 1, speed: 3, patrolDistance: 5 * NATIVE_TILE_SIZE, startX: 45 * NATIVE_TILE_SIZE, startY: 67 * NATIVE_TILE_SIZE },
    { name: "Moujan", x: 42 * NATIVE_TILE_SIZE, y: 64 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#f8fc08", behavior: "idle" },
    { name: "Justin", x: 83 * NATIVE_TILE_SIZE, y: 48 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#f8fc08", behavior: "idle" },
    { name: "Henry", x: 77 * NATIVE_TILE_SIZE, y: 67 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#f8fc08", behavior: "idle" },
    { name: "Zain", x: 77 * NATIVE_TILE_SIZE, y: 80 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#0820fc", behavior: "idle" },
    { name: "Aden", x: 66 * NATIVE_TILE_SIZE, y: 84 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#08fc08", behavior: "idle" },
    { name: "Ryan", x: 129 * NATIVE_TILE_SIZE, y: 67 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#2008fc", behavior: "idle" },
    { name: "Brian", x: 149 * NATIVE_TILE_SIZE, y: 42 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#ff00e6", behavior: "follow_path", speed: 1.5, pathIndex: 0, path: [ { x: 149 * NATIVE_TILE_SIZE, y: 42 * NATIVE_TILE_SIZE }, { x: 149 * NATIVE_TILE_SIZE, y: 50 * NATIVE_TILE_SIZE }, { x: 157 * NATIVE_TILE_SIZE, y: 50 * NATIVE_TILE_SIZE }, { x: 157 * NATIVE_TILE_SIZE, y: 42 * NATIVE_TILE_SIZE } ] },
    { name: "Old Man", sprite: "Old Man", x: 110 * NATIVE_TILE_SIZE, y: 48 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#2008fc", behavior: "idle" },
    { name: "Prof. Oak", sprite: "Oak", x: 56 * NATIVE_TILE_SIZE, y: 124 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#00ff00", behavior: "idle" },
    { name: "Runner", x: 69 * NATIVE_TILE_SIZE, y: 41 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#6900fc", behavior: "patrol", axis: "x", dir: 1, speed: 3, patrolDistance: 15 * NATIVE_TILE_SIZE, startX: 69 * NATIVE_TILE_SIZE, startY: 41 * NATIVE_TILE_SIZE },
    { name: "Security Guard", sprite: "Security Guard", x: 64 * NATIVE_TILE_SIZE, y: 50.5 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#000000", behavior: "idle" },
    { name: "Vendor", x: 134 * NATIVE_TILE_SIZE, y: 55 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#00ff2f", behavior: "idle" },
    { name: "Sean", x: 64 * NATIVE_TILE_SIZE, y: 136 * NATIVE_TILE_SIZE, width: NATIVE_TILE_SIZE * 1.5, height: NATIVE_TILE_SIZE * 3, color: "#00e1ff", behavior: "idle" },
];  

// --- 🎮 THE INPUT STACK ---
const activeDirections = [];
const keyMap = {
    'ArrowUp': 'UP', 'w': 'UP',
    'ArrowDown': 'DOWN', 's': 'DOWN',
    'ArrowLeft': 'LEFT', 'a': 'LEFT',
    'ArrowRight': 'RIGHT', 'd': 'RIGHT'
};

// 🛑 MODAL STATE
let isModalOpen = false;
let isModalClosing = false;
let currentAnimationType = 'default';

// 🎵 BACKGROUND MUSIC
// Track paths/titles/artists are configured in music-tracks.js.
// Rooms with their own songs use a second player. The town's player just pauses,
// so its song carries on from the same second when the visitor walks back out.
const townMusic = { audio: musicAudio, tracks: getPlayableTracks(window.MUSIC_TRACKS), index: 0 };
const roomMusic = { audio: roomMusicAudio, tracks: [], index: 0 };
let currentMusic = townMusic;
// 0 is normal volume, 1 is silent. Follows the white flash of a door.
let musicFade = 0;
// Whether the visitor wants music on. The audio element cannot be asked, because
// browsers mark it as paused when a file fails to load or sound is blocked.
let isMusicWanted = true;

// 🎬 INTRO / STARTUP STATE
// 'TITLE'   -> logo above the bike scene + "press any button", input frozen
// 'PANNING' -> camera tilts down from the bike scene to the player spawn
// 'DONE'    -> normal gameplay
let introState = 'TITLE';
// True until the loading screen finishes; all game input is ignored meanwhile.
let isGameLoading = true;
// The bike scene sits directly on top of the map, with its bottom edge at this
// tile row (the start of a row of treetops). The camera tilts down across both.
const INTRO_SCENE_BOTTOM_TILE = 25;
const INTRO_PAN_MS = 2600;
// The logo is nearer to the viewer than the scene, so it leaves a bit faster.
const INTRO_LOGO_PARALLAX = 1.2;
let introPanElapsed = 0;
let lastFrameTime = 0;
// Speeds in this file are "per frame at 60fps". Multiplying by this keeps them
// the same on every screen: 1 at 60fps, 2 at 30fps, about 0.4 at 144Hz.
let frameSteps = 1;

// 🎵 MUSIC PLAYER
function getPlayableTracks(tracks) {
    return Array.isArray(tracks) ? tracks.filter((track) => track && track.src && track.title && track.artist) : [];
}

function updateMusicPlayerUI() {
    const { audio, tracks, index } = currentMusic;
    const hasTracks = tracks.length > 0;
    const track = hasTracks ? tracks[index] : null;
    const isPlaying = hasTracks && !audio.paused && !audio.ended;

    musicPlayer.classList.toggle('is-empty', !hasTracks);
    musicPlayer.classList.toggle('is-playing', isPlaying);
    musicTrackTitle.textContent = track ? track.title : 'ADD MUSIC';
    musicTrackArtist.textContent = track ? track.artist : 'Edit music-tracks.js';
    musicToggleButton.textContent = isPlaying ? 'Ⅱ' : '▶';
    musicToggleButton.setAttribute('aria-label', isPlaying ? 'Pause music' : 'Play music');
    musicToggleButton.setAttribute('aria-pressed', String(isPlaying));

    musicToggleButton.disabled = !hasTracks;
    musicVolumeInput.disabled = !hasTracks;
    // With a single song there is nothing to skip to.
    musicPreviousButton.disabled = tracks.length < 2;
    musicNextButton.disabled = tracks.length < 2;
}

// The volume slider, adjusted by the song's own level from music-tracks.js.
function updateMusicVolume() {
    const track = currentMusic.tracks[currentMusic.index];
    const level = track && Number.isFinite(track.level) ? track.level : 1;
    const volume = Math.min(1, Math.max(0, Number(musicVolumeInput.value) * level));
    currentMusic.audio.volume = volume * (1 - musicFade);
}

function loadMusicTrack(player, index) {
    if (index < 0 || index >= player.tracks.length) return false;
    player.index = index;
    player.audio.loop = player.tracks.length === 1;
    player.audio.src = player.tracks[index].src;
    player.audio.load();
    updateMusicVolume();
    updateMusicPlayerUI();
    return true;
}

function playCurrentMusicTrack() {
    if (currentMusic.tracks.length === 0) return;
    isMusicWanted = true;
    const playAttempt = currentMusic.audio.play();
    if (playAttempt && typeof playAttempt.catch === 'function') {
        playAttempt.catch((error) => {
            if (error.name === 'NotAllowedError') soundPrompt.classList.add('is-visible');
            updateMusicPlayerUI();
        });
    }
}

// The music tries to play as soon as the page opens, but most browsers block
// sound until the visitor clicks or presses a key. Then the "turn sound on"
// prompt shows, and the first press anywhere starts the music. A visitor who
// starts the game with the music off keeps the prompt until they turn it on.
const SOUND_UNLOCK_EVENTS = ['keydown', 'mousedown', 'click'];

function startBlockedMusic(event) {
    // The music player's own buttons already do what they say.
    if (event.target instanceof Element && event.target.closest('#music-player')) return;
    if (!isMusicWanted || !currentMusic.audio.paused) return;
    // Has to run directly in the press, before any timer, await, or callback.
    playCurrentMusicTrack();
    // Safari only lets a player start later if it was touched during a press.
    if (currentMusic === townMusic) roomMusicAudio.load();
}

function updateSoundPrompt() {
    const { audio } = currentMusic;
    // A song that just ended counts as on: the next one is about to start.
    const isMusicOn = (!audio.paused || audio.ended) && Number(musicVolumeInput.value) > 0;
    if (isMusicOn) soundPrompt.classList.remove('is-visible');
    // Turning the music off later, inside the game, does not bring it back.
    else if (introState === 'TITLE' && currentMusic.tracks.length > 0) soundPrompt.classList.add('is-visible');
}

function turnSoundOn() {
    if (Number(musicVolumeInput.value) === 0) musicVolumeInput.value = musicVolumeInput.defaultValue;
    updateMusicVolume();
    setSfxMuted(false);
    playCurrentMusicTrack();
    updateSoundPrompt();
}

function finishMusicStart() {
    SOUND_UNLOCK_EVENTS.forEach((name) => window.removeEventListener(name, startBlockedMusic, true));
}

// Puts a player's songs in a random order. The song that was heard last is kept
// away from the front so it never plays twice in a row.
function shuffleMusicTracks(player, lastTrack = null) {
    const { tracks } = player;
    for (let i = tracks.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [tracks[i], tracks[j]] = [tracks[j], tracks[i]];
    }
    if (tracks.length > 1 && tracks[0] === lastTrack) tracks.push(tracks.shift());
}

// The first song after loading is one of those marked "opener" in music-tracks.js.
// The list is already in a random order, so the first one found is a random pick.
function moveOpenerToFront(tracks) {
    const index = tracks.findIndex((track) => track.opener);
    if (index > 0) tracks.unshift(...tracks.splice(index, 1));
}

// Loads the next song, reshuffling each time the playlist has been played through.
function loadNextMusicTrack(player) {
    if (player.index + 1 < player.tracks.length) return loadMusicTrack(player, player.index + 1);
    shuffleMusicTracks(player, player.tracks[player.index]);
    return loadMusicTrack(player, 0);
}

// Drops a song whose file is missing or broken and carries on with the rest.
function skipBrokenMusicTrack(player) {
    if (player.tracks.length === 0) return;
    const [broken] = player.tracks.splice(player.index, 1);
    console.warn(`[Music] Skipping "${broken.title}": could not load ${broken.src}`);
    if (player.tracks.length > 0) {
        loadMusicTrack(player, player.index % player.tracks.length);
        if (player === currentMusic && isMusicWanted) playCurrentMusicTrack();
    } else if (player === roomMusic) {
        switchMusic(townMusic);
    } else {
        updateMusicPlayerUI();
    }
}

// Gets a room's songs ready while its door is still fading out, and returns the
// player to switch to. Rooms without songs in music-tracks.js keep the town music.
function prepareMusicForRoom(roomId) {
    const tracks = getPlayableTracks((window.ROOM_MUSIC || {})[roomId]);
    if (tracks.length === 0) return townMusic;
    const lastTrack = roomMusic.tracks[roomMusic.index];
    roomMusic.tracks = tracks;
    shuffleMusicTracks(roomMusic, lastTrack);
    loadMusicTrack(roomMusic, 0);
    return roomMusic;
}

function switchMusic(player) {
    const nextMusic = player.tracks.length > 0 ? player : townMusic;
    if (nextMusic === currentMusic) return;
    currentMusic.audio.pause();
    currentMusic = nextMusic;
    updateMusicVolume();
    updateMusicPlayerUI();
    if (isMusicWanted) playCurrentMusicTrack();
}

function initializeMusicPlayer() {
    shuffleMusicTracks(townMusic);
    moveOpenerToFront(townMusic.tracks);
    if (!loadMusicTrack(townMusic, 0)) updateMusicPlayerUI();

    musicToggleButton.addEventListener('click', () => {
        if (currentMusic.audio.paused || currentMusic.audio.ended) playCurrentMusicTrack();
        else { isMusicWanted = false; currentMusic.audio.pause(); }
    });

    musicPreviousButton.addEventListener('click', () => {
        const { tracks, index } = currentMusic;
        if (loadMusicTrack(currentMusic, (index + tracks.length - 1) % tracks.length)) playCurrentMusicTrack();
    });

    musicNextButton.addEventListener('click', () => {
        if (loadNextMusicTrack(currentMusic)) playCurrentMusicTrack();
    });

    musicVolumeInput.addEventListener('input', () => { updateMusicVolume(); updateSoundPrompt(); });
    soundPrompt.addEventListener('click', turnSoundOn);

    [townMusic, roomMusic].forEach((player) => {
        player.audio.addEventListener('play', updateMusicPlayerUI);
        player.audio.addEventListener('pause', updateMusicPlayerUI);
        player.audio.addEventListener('ended', () => {
            if (loadNextMusicTrack(player) && player === currentMusic) playCurrentMusicTrack();
        });
        player.audio.addEventListener('error', () => skipBrokenMusicTrack(player));
        player.audio.addEventListener('play', updateSoundPrompt);
        player.audio.addEventListener('pause', updateSoundPrompt);
        player.audio.addEventListener('playing', finishMusicStart, { once: true });
    });

    SOUND_UNLOCK_EVENTS.forEach((name) => window.addEventListener(name, startBlockedMusic, true));
    playCurrentMusicTrack();
}

initializeMusicPlayer();

// 🔊 SOUND EFFECTS
// Which sound plays for each object/event is configured in sound-effects.js.
const soundConfig = window.SOUND_EFFECTS || {};
const soundCache = new Map();
// Always on when the page loads.
let sfxMuted = false;

function getSfxVolume() {
    const volume = Number(soundConfig.volume);
    return Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 0.45;
}

function playSound(soundName) {
    if (sfxMuted || !soundName) return;
    const src = soundConfig.library && soundConfig.library[soundName];
    if (!src) {
        console.warn(`[Sound] "${soundName}" is not in the library in sound-effects.js.`);
        return;
    }

    let baseAudio = soundCache.get(soundName);
    if (!baseAudio) {
        baseAudio = new Audio(src);
        baseAudio.preload = 'auto';
        soundCache.set(soundName, baseAudio);
    }

    // Clone so rapid repeats (dialogue blips, clicks) can overlap cleanly.
    const instance = baseAudio.cloneNode();
    instance.volume = getSfxVolume();
    const playAttempt = instance.play();
    if (playAttempt && typeof playAttempt.catch === 'function') playAttempt.catch(() => {});
}

// Maps each game event to its group and key in sound-effects.js.
const SOUND_EVENT_SETTINGS = {
    modalClose: ['menus', 'close'],
    menuSelect: ['menus', 'select'],
    slateClose: ['aboutMe', 'close'],
    slateHover: ['aboutMe', 'hover'],
    slateTab: ['aboutMe', 'tab'],
    uiClick: ['menus', 'click'],
    dialogueAdvance: ['menus', 'dialogue'],
    gameStart: ['other', 'gameStart'],
    bikeOn: ['other', 'bikeOn'],
    bikeOff: ['other', 'bikeOff']
};

// Portfolio sections are opened by these object/route names.
const SOUND_SECTION_SETTINGS = {
    Masterball: 'resume',
    TV: 'aboutMe',
    Pokedex: 'projects',
    Contact: 'contact',
    Poke_Machine: 'starter'
};

function readSoundSetting(group, key) {
    const settings = soundConfig[group] || {};
    return Object.prototype.hasOwnProperty.call(settings, key) ? settings[key] : undefined;
}

function playEventSound(eventName) {
    const setting = SOUND_EVENT_SETTINGS[eventName];
    if (setting) playSound(readSoundSetting(setting[0], setting[1]));
}

function playObjectSound(objectName) {
    if (SOUND_SECTION_SETTINGS[objectName]) {
        playSound(readSoundSetting('sections', SOUND_SECTION_SETTINGS[objectName]));
        return;
    }
    playGroupSound(npcs.some((npc) => npc.name === objectName) ? 'npcs' : 'signs', objectName);
}

// A named entry wins (null means silent); otherwise use the group default.
function playGroupSound(group, name) {
    const specific = readSoundSetting(group, name);
    playSound(specific !== undefined ? specific : readSoundSetting(group, 'default'));
}

// A room listed by name in sound-effects.js has its own door sounds.
function playDoorSound(roomId, isEntering) {
    const key = isEntering ? 'enter' : 'exit';
    const ownSounds = readSoundSetting('rooms', roomId);
    playSound(ownSounds && ownSounds[key] !== undefined ? ownSounds[key] : readSoundSetting('rooms', key));
}

function updateSfxToggleUI() {
    sfxToggleButton.setAttribute('aria-pressed', String(!sfxMuted));
    sfxToggleButton.setAttribute('aria-label', sfxMuted ? 'Unmute sound effects' : 'Mute sound effects');
    sfxToggleButton.title = sfxMuted ? 'Sound effects off' : 'Sound effects on';
}

function setSfxMuted(isMuted) {
    sfxMuted = isMuted;
    updateSfxToggleUI();
}

function initializeSoundEffects() {
    updateSfxToggleUI();

    // Warm the cache so the first play of each sound starts without delay.
    Object.keys(soundConfig.library || {}).forEach((soundName) => {
        const audio = new Audio(soundConfig.library[soundName]);
        audio.preload = 'auto';
        soundCache.set(soundName, audio);
    });

    sfxToggleButton.addEventListener('click', () => {
        setSfxMuted(!sfxMuted);
        playEventSound('uiClick');
    });

    // Small UI click for the music controls.
    [musicPreviousButton, musicToggleButton, musicNextButton].forEach((button) => {
        button.addEventListener('click', () => playEventSound('uiClick'));
    });
}

initializeSoundEffects();

// 🎬 Begin the camera tilt from the title down to the player spawn.
function startIntroPan() {
    if (isGameLoading || introState !== 'TITLE') return;
    playEventSound('gameStart');
    introState = 'PANNING';
    const overlay = document.getElementById('intro-overlay');
    if (overlay) overlay.classList.add('intro-hide');

    // A soft glow answers the button press. gameLoop moves the camera and logo.
    const flash = document.getElementById('title-flash');
    if (flash) {
        flash.classList.remove('flash-exit');
        void flash.offsetWidth; // Restart the CSS animation.
        flash.classList.add('flash-exit');
    }
}

window.addEventListener('keydown', (e) => {
    // ` (backtick) toggles the tile-coordinate debug box. It never starts the game.
    if (e.key === '`' && !e.repeat) {
        if (debugCoords) debugCoords.classList.toggle('debug-hidden');
        return;
    }

    if (isGameLoading) return;

    // 🎬 Any key starts the game from the title screen
    if (introState === 'TITLE') { startIntroPan(); e.preventDefault(); return; }
    if (introState === 'PANNING') { e.preventDefault(); return; }

    if (dialogueSystem.isActive) {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (!e.repeat) advanceDialogue();
        }
        return; 
    }

    if (isModalOpen) return;

    // Do not let key-repeat refill movement input during a teleport fade.
    if (teleportFade.active) {
        if (keyMap[e.key] || ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
        return;
    }

    if ((e.key === 'b' || e.key === 'B') && !e.repeat && !isInsideRoom) {
        isOnBike = !isOnBike;
        PLAYER_SPEED = isOnBike ? 4 : 2.5;
        playEventSound(isOnBike ? 'bikeOn' : 'bikeOff');

        // Preserve the correct motion range when mounting or dismounting mid-step.
        const playerIsInMotion = isMoving || activeDirections.length > 0;
        playerFrameX = playerIsInMotion ? 6 : 0;
        playerAnimTimer = 0;
    }

    if (e.key === ' ' && !e.repeat && nearbyObject) {
        const { x, y } = getInteractionCenter(nearbyObject);
        const feet = getPlayerFootPoint();
        playerFacing = getDirectionTo(x - feet.x, y - feet.y);
        openModal(nearbyObject.name);
        e.preventDefault();
        return;
    }

    let dir = keyMap[e.key];
    if (dir && !activeDirections.includes(dir)) activeDirections.push(dir);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault(); 
});

window.addEventListener('keyup', (e) => {
    let dir = keyMap[e.key];
    if (dir) {
        const index = activeDirections.indexOf(dir);
        if (index > -1) activeDirections.splice(index, 1);
    }
});

// Adds this visitor's pick to the shared total, then follows the live totals.
async function countStarterPick(pokemonId) {
    if (!starterCountsUrl) return;
    try {
        const response = await fetch(`${starterCountsUrl}/${pokemonId}.json`, {
            method: 'PUT',
            // The database does the adding, so picks made at the same moment all count.
            body: JSON.stringify({ '.sv': { increment: 1 } }),
            // Still sent if the visitor closes the page right after picking.
            keepalive: true
        });
        if (!response.ok) throw new Error(`Request failed (${response.status})`);
    } catch (error) {
        console.warn('[Starter] This pick could not be counted:', error);
    }
    openStarterCounts();
}

// Keeps the totals up to date while the starter window is open.
function openStarterCounts() {
    if (!starterCountsUrl || starterCountsStream || !document.getElementById('starter-ui')) return;
    starterCountsFailed = false;
    starterCountsStream = new EventSource(`${starterCountsUrl}.json`);

    const receive = (event) => {
        const { path, data } = JSON.parse(event.data);
        const changes = path === '/' ? (data || {}) : { [path.slice(1)]: data };
        selectionState.pokemonData.forEach((poke) => {
            if (poke.id in changes) poke.count = changes[poke.id] || 0;
            // The first message holds every total; a missing one has no picks yet.
            else if (poke.count === null) poke.count = 0;
        });
        starterCountsFailed = false;
        updateStarterTotals();
    };
    starterCountsStream.addEventListener('put', receive);
    starterCountsStream.addEventListener('patch', receive);
    starterCountsStream.addEventListener('error', () => {
        starterCountsFailed = true;
        updateStarterTotals();
    });
}

function closeStarterCounts() {
    if (starterCountsStream) starterCountsStream.close();
    starterCountsStream = null;
}

function updateStarterTotals() {
    const summary = document.getElementById('starter-summary');
    if (!summary) return;

    const picked = selectionState.pokemonData.find((poke) => poke.id === selectionState.pickedId);
    if (picked.count !== null) {
        summary.textContent = `${picked.count.toLocaleString()} ${picked.count === 1 ? 'trainer has' : 'trainers have'} picked ${picked.name}!`;
    } else {
        summary.textContent = starterCountsFailed ? 'Trainer totals are not available right now.' : 'Counting trainers...';
    }

    selectionState.pokemonData.forEach((poke) => {
        const total = document.getElementById(`starter-total-${poke.id}`);
        total.querySelector('strong').textContent = poke.count === null ? '-' : poke.count.toLocaleString();
        total.querySelector('span').textContent = poke.count === 1 ? 'TRAINER' : 'TRAINERS';
    });
}

// 🖱️ MOUSE TRACKING
canvas.addEventListener('mousemove', (e) => {
    if (isModalOpen) return;
    const rect = canvas.getBoundingClientRect();
    mouseX = e.clientX - rect.left;
    mouseY = e.clientY - rect.top;
});

// 🖱️ CLICK TO INTERACT
canvas.addEventListener('mousedown', (e) => {
    if (introState === 'TITLE') { startIntroPan(); return; }
    if (introState === 'PANNING') return;
    if (isModalOpen) return;
    if (dialogueSystem.isActive) { advanceDialogue(); return; }
    if (hoveredObject) openModal(hoveredObject.name);
});

document.getElementById('global-dialogue-box').addEventListener('click', () => {
    if (dialogueSystem.isActive) advanceDialogue();
});

// Toolbar navigation uses stable route names instead of visible button labels.
toolbar.addEventListener('click', (event) => {
    const routeButton = event.target.closest('[data-modal-route]');
    if (!routeButton || isModalClosing || isGameLoading) return;
    if (dialogueSystem.isActive) closeDialogue();
    if (isModalOpen) closePortfolioModal(() => openModal(routeButton.dataset.modalRoute));
    else openModal(routeButton.dataset.modalRoute);
});

// --- 📚 THE PORTFOLIO CONTENT DICTIONARY ---
const portfolioContent = {
    'Masterball': { title: "ITEM: WARREN MARK RESUME.PDF", body: `<p>You found a high-value item! Accessing secure terminal...</p><p>Click below to preview my professional experience, education, and technical skills.</p><button id="view-resume-btn" class="resume-action-btn">Load Resume Viewer</button>` },
    'Poke_Machine': { title: "F!rosh Week 2T6 Kits", body: `<p><strong>Role:</strong> Kits Subcommittee Chair</p><p>Collaborated closely with teammates to manage sourcing, design, and vendor negotiations for 1,100 units of orientation merchandise.</p>` },
    'Lab': { title: "LuxVision Project", body: `<p><strong>Design Project Leader</strong></p><p>Led the development of an integrated glasses-frame wearable device to monitor heart rate variability and light intensity, focusing on hardware component integration.</p>` },
    'Pokedex': { title: "Interactive Pokedex", body: `` }, 
    'Bank_Sign': { title: "Career Interests", body: `Actively pursuing opportunities in commercial risk analysis, economics, and finance.` },
    'TV': { title: "Retro TV", body: `<p>A game console is hooked up to the TV...</p>` },
    'Snorlax': { title: "A Wild Snorlax Blocks the Path!", body: `Zzz... Zzz... It looks like it's in a deep sleep. You might need a Poké Flute to wake it up.` },
    'Welcome_Sign': { title: "Warren's Portfolio", body: `The journey of a thousand miles begins with a single step.` },
    'Apartment_Sign': { title: "Chestnut Residence", body: `Downtown Toronto, Ontario. Please ring the bell for entry.` },
    'Apartment': { title: "Apartment Building", body: `The door is firmly locked. You need a keycard to enter.` },
    'Hearth_Sign': { title: "The Hearth", body: `A warm place to rest and recover your HP.` },
    'Hearth': { title: "Cozy Fireplace", body: `The fire is crackling warmly.` },
    'House_Sign': { title: "My House", body: `Home sweet home.` },
    'House': { title: "Front Door", body: `It's locked right now. I should explore the town first!` },
    'Lab_Sign': { title: "Oak's Research Lab", body: `Mechanical and Industrial Engineering Research. Authorized personnel only.` },
    'Piano': { title: "Piano", body: `You play a few notes.` },
    'Rand_Sign': { title: "Notice Board", body: `Don't forget: Table Tennis club meeting this Wednesday in the North Gym!` },
    'Closed_Sign': { title: "Shop Closed", body: `Sorry, we're currently closed! Try coming back during regular business hours.` }
};

const generalAboutMe = `
    <ul>
        <li><strong>Status:</strong> Systems Online</li>
        <li><strong>Class:</strong> Industrial Engineer</li>
        <li><strong>Level:</strong> 2nd Year (Sophomore)</li>
        <li><strong>Job:</strong> Junior Security Analyst for University of Toronto Information Security Department</li>
        <li><strong>Current Quest:</strong> Looking for 2027 summer internships</li>
    </ul>
`;

const zeldaQuestData = {
    'Academics': `
        <ul>
            <li><strong>Degree:</strong> Bachelor of Applied Science</li>
            <li><strong>Major:</strong> Industrial Engineering</li>
            <li><strong>Institution:</strong> University of Toronto</li>
            <li><strong>Minor in AI:</strong> Interested in Artificial Intelligence, Machine Learning, and Optimization</li>
            <li><strong>Minor in Business:</strong> Interested in Economics and how AI and cloud computing integrates into business workflows</li>
        </ul>
    `,
    'Skills': `
        <ul>
            <li><strong>Programming:</strong> C++, Java, Python, SQL, JavaScript, HTML, and CSS</li>
            <li><strong>Data & AI:</strong> PyTorch, XGBoost, CNNs, agentic AI</li>
            <li><strong>Cybersecurity:</strong> Threat hunting, KQL</li>
            <li><strong>Robotics:</strong> ROS 2, 3D LiDAR, Arduino, VEX</li>
            <li><strong>Design:</strong> Fusion 360, Onshape, AutoCAD, 3D printing, laser cutting, and basic machining</li>
            <li><strong>Operations:</strong> Budgets, vendors, and logistics</li>
        </ul>
    `,
    'Hobbies': `
        <ul>
            <li><strong>Table Tennis:</strong> I love playing Table Tennis, I even founded a club for Table Tennis in high school!</li>
            <li><strong>Ultimate Frisbee:</strong> I used to always play Ultimate Frisbee, I was a pretty good handler, although I'm rusty now.</li>
            <li><strong>Working out:</strong> I started working out recently! My split is upper-lower.</li>
            <li><strong>Video Games:</strong> I love playing Video Games with my friends, some of my favourites are Super Smash Bros. Ultimate, Minecraft, and It Takes Two!</li>
        </ul>
    `
};

const pokedexProjects = {
    "Interactive Portfolio": {
        image: "https://upload.wikimedia.org/wikipedia/commons/8/89/Portrait_Placeholder.png", 
        desc: "A gamified, retro RPG portfolio ecosystem engineered using pure JS, procedural CSS, and customized JSON tilemaps. Includes custom routing, collision math, and collision-based UI popups to emulate 8-bit game mechanics.",
        link: "https://github.com"
    },
    "LuxVision": {
        image: "https://upload.wikimedia.org/wikipedia/commons/8/89/Portrait_Placeholder.png",
        desc: "Designed and engineered an integrated glasses-frame hardware device utilizing sensor arrays to monitor heart rate variability and light intensity. Focused on ergonomic data collection and immediate hardware-to-software feedback loops.",
        link: "https://github.com"
    },
    "F!rosh Week Kits": {
        image: "https://upload.wikimedia.org/wikipedia/commons/8/89/Portrait_Placeholder.png",
        desc: "Executed supply chain procurement, vendor negotiation, and large-scale logistical deployment for 1,100 orientation merchandise units, achieving high operational efficiency and ensuring under-budget delivery.",
        link: "https://github.com"
    }
};

function renderStarterUI() {
    const container = document.getElementById('starter-ui');
    if (!container) return;

    const cards = selectionState.pokemonData.map((poke, index) => {
        const isSelected = selectionState.hasPicked && selectionState.pickedId === poke.id;
        return `
            <button
                class="starter-card${isSelected ? ' is-selected' : ''}"
                type="button"
                data-pokemon-id="${poke.id}"
                data-slot="0${index + 1}"
                aria-pressed="${isSelected}"
                ${selectionState.hasPicked ? 'disabled' : ''}
            >
                <span class="starter-card-label">PARTY SLOT</span>
                <span class="starter-card-image">
                    <img src="PortfolioProject/${poke.id}.png" alt="${poke.name}">
                </span>
                <strong class="starter-card-name">${poke.name.toUpperCase()}</strong>
                <span class="starter-card-action">${isSelected ? 'PARTNER' : 'CHOOSE'}</span>
            </button>
        `;
    }).join('');

    const results = selectionState.hasPicked
        ? `
            <section class="starter-result-panel" aria-live="polite">
                <strong>${selectionState.pokemonData.find((poke) => poke.id === selectionState.pickedId).name} joined your party!</strong>
                ${starterCountsUrl ? `
                    <p id="starter-summary" class="starter-summary"></p>
                    <div class="starter-popularity-grid" aria-label="Starter selection totals">
                        ${selectionState.pokemonData.map((poke) => `
                            <div class="starter-popularity" id="starter-total-${poke.id}">
                                ${poke.name.toUpperCase()}
                                <strong></strong>
                                <span></span>
                            </div>
                        `).join('')}
                    </div>
                ` : ''}
            </section>
        `
        : `<div class="starter-intro-copy">Choose your partner.${starterCountsUrl ? ' Trainer totals unlock only after your decision.' : ''}</div>`;

    container.innerHTML = `
        <div class="starter-selection-screen">
            ${results}
            <div class="starter-party-grid" role="list" aria-label="Choose one starter Pokémon">
                ${cards}
            </div>
        </div>
    `;

    container.querySelectorAll('.starter-card').forEach((card) => {
        card.addEventListener('click', () => pickPokemon(card.dataset.pokemonId));
    });
    updateStarterTotals();
}

function pickPokemon(pokemonId) {
    if (selectionState.hasPicked) return;
    const selectedIndex = selectionState.pokemonData.findIndex((poke) => poke.id === pokemonId);
    if (selectedIndex < 0) return;

    playGroupSound('starters', selectionState.pokemonData[selectedIndex].name);
    selectionState.hasPicked = true;
    selectionState.currentIndex = selectedIndex;
    selectionState.pickedId = pokemonId;
    renderStarterUI();
    countStarterPick(pokemonId);
}

// Blue sparks that drift up behind the About Me screen, each at its own pace.
// The negative delay spreads them out from the first frame.
function createSlateParticles() {
    const between = (min, max) => min + (Math.random() * (max - min));
    return Array.from({ length: 24 }, () => {
        const duration = between(9, 18);
        const size = Math.random() < 0.3 ? 6 : 4;
        return `<i style="left:${between(3, 97).toFixed(1)}%;top:${between(10, 100).toFixed(1)}%;width:${size}px;height:${size}px;--drift:${between(-40, 40).toFixed(0)}px;animation-duration:${duration.toFixed(1)}s;animation-delay:-${between(0, duration).toFixed(1)}s"></i>`;
    }).join('');
}

// Lines come from npc-dialogue.js.
function talkToNpc(npc) {
    const lines = (window.NPC_DIALOGUE || {})[npc.name];
    const feet = getPlayerFootPoint();
    const { x, y } = getInteractionCenter(npc);
    npc.facing = getDirectionTo(feet.x - x, feet.y - y);
    npc.isMoving = false;
    const spokenLines = Array.isArray(lines) && lines.length > 0 ? lines : ['...'];
    startDialogue(spokenLines.map((line) => `${npc.name.toUpperCase()}: ${line}`));
}

// --- 📜 THE UI PORTFOLIO SYSTEM ---
function openModal(objectName) {
    if (!objectName) return; 
    
    const cleanName = objectName.trim();

    // Building objects are navigation targets, not dialogue entries. Clicking
    // one uses the same validated transition path as walking through its door.
    if (teleportFromObject(cleanName)) return;

    // Every object/NPC interaction plays its configured sound (see sound-effects.js).
    playObjectSound(cleanName);

    const npc = npcs.find((candidate) => candidate.name === cleanName);
    if (npc) { talkToNpc(npc); return; }

    if (portfolioContent[cleanName] && !['Masterball', 'Pokedex', 'TV', 'Poke_Machine'].includes(cleanName)) {
        const textToDisplay = portfolioContent[cleanName].body;
        startDialogue([`${portfolioContent[cleanName].title.toUpperCase()}: ${textToDisplay}`]);
        return;
    }

    if (cleanName === 'Poke_Machine') {
        isModalOpen = true;
        isModalClosing = false;
        currentAnimationType = 'default';
        activeDirections.length = 0; 
        canvas.style.cursor = 'default';
        const modal = document.getElementById('portfolio-modal');
        modal.style.display = 'flex';
        document.getElementById('modal-content').className = 'starter-theme anim-default-on';
        document.getElementById('modal-title').innerText = "CHOOSE YOUR STARTER";
        document.getElementById('modal-body').innerHTML = `<div id="starter-ui"></div>`;
        renderStarterUI();
        if (selectionState.hasPicked) openStarterCounts();
        document.getElementById('modal-content').focus({ preventScroll: true });
        return;
    }

    isModalOpen = true;
    isModalClosing = false;
    activeDirections.length = 0; 
    canvas.style.cursor = 'default';

    const modal = document.getElementById('portfolio-modal');
    const modalContent = document.getElementById('modal-content'); 
    const modalTitle = document.getElementById('modal-title');
    const modalBody = document.getElementById('modal-body');

    modal.style.display = 'flex';
    modalContent.className = '';

    let isSpecialModal = false;

    if (portfolioContent[cleanName]) {
        modalTitle.innerText = portfolioContent[cleanName].title;
        modalBody.innerHTML = portfolioContent[cleanName].body;

        if (cleanName === 'Masterball') {
            isSpecialModal = true;
            currentAnimationType = 'pokeball';
            modalContent.classList.add('resume-theme', 'anim-pokeball-on'); 
            
            const viewBtn = document.getElementById('view-resume-btn');
            if (viewBtn) {
                viewBtn.addEventListener('click', () => {
                    playEventSound('menuSelect');
                    modalBody.innerHTML = `
                        <div style="text-align: center; margin-bottom: 15px;">
                            <a href="Warren Mark Resume.pdf" target="_blank" rel="noopener noreferrer" class="click-to-open-link">▶ CLICK TO OPEN FULL SCREEN ◀</a>
                        </div>
                        <iframe class="pdf-preview" title="Warren Mark resume preview" src="Warren Mark Resume.pdf#toolbar=0&navpanes=0&view=FitH"></iframe>
                        <a href="Warren Mark Resume.pdf" download="Warren Mark Resume.pdf" style="text-decoration: none;">
                            <button class="resume-action-btn" style="margin-top: 35px;">Download PDF</button>
                        </a>
                    `;
                });
            }
        }
        else if (cleanName === 'Pokedex') {
            isSpecialModal = true;
            currentAnimationType = 'pokedex';
            modalContent.classList.add('pokedex-theme', 'anim-pokedex-on');

            const projectEntries = Object.entries(pokedexProjects);
            if (projectEntries.length === 0) {
                modalBody.innerHTML = `<div class="pokenav-projects"><p>No project records are configured yet.</p></div>`;
                return;
            }

            const projectListHTML = projectEntries.map(([title], index) => `
                <li>
                    <button class="dex-entry${index === 0 ? ' active' : ''}" type="button" data-project-index="${index}">
                        <span aria-hidden="true">${index === 0 ? '▶' : '◇'}</span> ${title}
                    </button>
                </li>
            `).join('');
            const [firstProjectTitle, defaultProject] = projectEntries[0];

            modalBody.innerHTML = `
                <div class="pokenav-projects">
                    <header class="pokenav-projects-header">
                        <div class="pokenav-orb" aria-hidden="true"></div>
                        <div>
                            <h1>PROJECT FIELD GUIDE</h1>
                            <p>WARREN MARK / ENGINEERING RECORDS</p>
                        </div>
                        <span class="pokenav-record-count">${projectEntries.length} RECORDS</span>
                    </header>

                    <div class="pokenav-projects-body">
                        <aside class="pokenav-index" aria-label="Project index">
                            <div class="pokenav-screen-label">PROJECT.DAT</div>
                            <ul class="dex-project-list" id="dex-list">${projectListHTML}</ul>
                        </aside>

                        <section class="pokenav-detail" aria-live="polite">
                            <div class="dex-picture-frame">
                                <img id="dex-project-img" src="${defaultProject.image}" alt="${firstProjectTitle} project preview">
                            </div>
                            <div class="pokenav-readout-column">
                                <h2 class="pokenav-project-name" id="dex-project-name">${firstProjectTitle}</h2>
                                <div class="dex-data-readout" id="dex-readout">${defaultProject.desc}</div>
                            </div>
                            <div class="pokenav-detail-actions">
                                <a id="dex-project-link" href="${defaultProject.link}" target="_blank" rel="noopener noreferrer" class="dex-github-btn">
                                    ACCESS PROJECT FILE
                                </a>
                                <button id="pokedex-close-btn" type="button">CLOSE</button>
                            </div>
                        </section>
                    </div>

                    <footer class="pokenav-projects-footer">
                        <span>SELECT A RECORD TO INSPECT</span>
                        <span>POKÉNAV // ONLINE</span>
                    </footer>
                </div>
            `;

            document.getElementById('pokedex-close-btn').addEventListener('click', closePortfolioModal);
            document.getElementById('dex-project-link').addEventListener('click', () => playEventSound('uiClick'));

            const entries = [...document.querySelectorAll('.dex-entry')];
            const readout = document.getElementById('dex-readout');
            const nameElement = document.getElementById('dex-project-name');
            const imgElement = document.getElementById('dex-project-img');
            const linkElement = document.getElementById('dex-project-link');

            entries.forEach((entry) => {
                entry.addEventListener('click', () => {
                    playEventSound('menuSelect');
                    entries.forEach((candidate) => {
                        candidate.classList.remove('active');
                        candidate.querySelector('span').textContent = '◇';
                    });
                    entry.classList.add('active');
                    entry.querySelector('span').textContent = '▶';

                    const [projectTitle, projectData] = projectEntries[Number(entry.dataset.projectIndex)];
                    nameElement.textContent = projectTitle;
                    imgElement.src = projectData.image;
                    imgElement.alt = `${projectTitle} project preview`;
                    readout.textContent = projectData.desc;
                    linkElement.href = projectData.link || '#';
                });
            });
        }
        else if (cleanName === 'TV') {
            isSpecialModal = true;
            currentAnimationType = 'slate';
            modalContent.classList.add('sheikah-theme', 'anim-slate-on');

            modalBody.innerHTML = `
                <div class="sheikah-slate-ui">
                    <div class="sheikah-border-layer" aria-hidden="true"></div>
                    <img class="sheikah-watermark" src="PortfolioProject/logo.png" alt="" aria-hidden="true">
                    <div class="sheikah-particles" aria-hidden="true">${createSlateParticles()}</div>
                    <div class="sheikah-boot" aria-hidden="true"><img src="PortfolioProject/logo.png" alt=""></div>

                    <button id="sheikah-close-btn" aria-label="Close About Me">[ EXIT ]</button>

                    <header class="sheikah-header">
                        <div class="sheikah-eye" aria-hidden="true">
                            <span class="sheikah-eye-core"></span>
                        </div>
                        <div>
                            <span class="sheikah-kicker">SHEIKAH PROFILE SLATE</span>
                            <h1>WARREN MARK</h1>
                        </div>
                        <span class="sheikah-status"><i></i> DATA ONLINE</span>
                    </header>

                    <div class="sheikah-layout">
                        <aside class="sheikah-sidebar">
                            <div class="sheikah-portrait-frame">
                                <img src="PortfolioProject/Warren_Photo.jpg" alt="Photo of Warren Mark">
                            </div>
                            <div class="sheikah-identity">
                                <strong>WARREN MARK</strong>
                                <span>INDUSTRIAL ENGINEER</span>
                            </div>
                            <nav class="sheikah-tabs" aria-label="About Warren sections">
                                <button class="sheikah-tab active" data-section="Profile"><span>◈</span> PROFILE</button>
                                <button class="sheikah-tab" data-section="Academics"><span>△</span> ACADEMICS</button>
                                <button class="sheikah-tab" data-section="Skills"><span>◇</span> SKILLS</button>
                                <button class="sheikah-tab" data-section="Hobbies"><span>○</span> HOBBIES</button>
                            </nav>
                        </aside>

                        <section class="sheikah-content-panel" aria-live="polite">
                            <div class="sheikah-content-heading">
                                <span id="sheikah-section-code">PROFILE</span>
                                <h2 id="sheikah-section-title">GENERAL PROFILE</h2>
                            </div>
                            <div class="sheikah-content-scroll" id="sheikah-section-content">
                                ${generalAboutMe}
                            </div>
                        </section>
                    </div>

                    <footer class="sheikah-message" id="sheikah-message">
                        Select a rune to inspect profile data.
                    </footer>
                </div>
            `;

            const sectionCopy = {
                Profile: {
                    title: 'GENERAL PROFILE',
                    code: 'PROFILE',
                    message: 'Core profile data loaded.',
                    content: generalAboutMe
                },
                Academics: {
                    title: 'ACADEMIC RECORD',
                    code: 'ACADEMICS',
                    message: 'Academic record and fields of study loaded.',
                    content: zeldaQuestData.Academics
                },
                Skills: {
                    title: 'SKILL MATRIX',
                    code: 'SKILLS',
                    message: 'Technical and strategic capabilities loaded.',
                    content: zeldaQuestData.Skills
                },
                Hobbies: {
                    title: 'SIDE QUESTS',
                    code: 'HOBBIES',
                    message: 'Interests and side quests loaded.',
                    content: zeldaQuestData.Hobbies
                }
            };

            const tabs = document.querySelectorAll('.sheikah-tab');
            const sectionTitle = document.getElementById('sheikah-section-title');
            const sectionCode = document.getElementById('sheikah-section-code');
            const sectionContent = document.getElementById('sheikah-section-content');
            const slateMessage = document.getElementById('sheikah-message');

            tabs.forEach(tab => {
                tab.addEventListener('click', () => {
                    playEventSound('slateTab');
                    const selected = sectionCopy[tab.dataset.section];
                    tabs.forEach(candidate => candidate.classList.remove('active'));
                    tab.classList.add('active');
                    sectionTitle.textContent = selected.title;
                    sectionCode.textContent = selected.code;
                    sectionContent.innerHTML = selected.content;
                    sectionContent.scrollTop = 0;
                    slateMessage.textContent = selected.message;
                });

                tab.addEventListener('mouseenter', () => {
                    playEventSound('slateHover');
                    slateMessage.textContent = sectionCopy[tab.dataset.section].message;
                });

                tab.addEventListener('mouseleave', () => {
                    const activeTab = document.querySelector('.sheikah-tab.active');
                    slateMessage.textContent = sectionCopy[activeTab.dataset.section].message;
                });
            });

            const slateCloseButton = document.getElementById('sheikah-close-btn');
            slateCloseButton.addEventListener('mouseenter', () => playEventSound('slateHover'));
            slateCloseButton.addEventListener('click', closePortfolioModal);
        }

    } else if (cleanName === 'Contact') {
        isSpecialModal = true;
        currentAnimationType = 'default';
        modalTitle.innerText = 'CONTACT WARREN MARK';
        modalContent.classList.add('contact-theme', 'anim-default-on');
        modalBody.innerHTML = `
            <div class="contact-card">
                <header class="contact-header">
                    <span class="contact-pokeball" aria-hidden="true"></span>
                    <div>
                        <h1>TRAINER COMM LINK</h1>
                        <p>WARREN MARK / CONTACT RECORD</p>
                    </div>
                </header>
                <p class="contact-message">Feel free to reach out!</p>
                <div class="contact-links">
                    <a class="contact-link" href="mailto:w.m.mark88@gmail.com">
                        <span class="contact-link-icon" aria-hidden="true">✉</span>
                        <span class="contact-link-label">EMAIL</span>
                        <span class="contact-link-value">w.m.mark88@gmail.com</span>
                    </a>
                    <a class="contact-link" href="https://github.com/WarrenMark88" target="_blank" rel="noopener noreferrer">
                        <span class="contact-link-icon" aria-hidden="true">◆</span>
                        <span class="contact-link-label">GITHUB</span>
                        <span class="contact-link-value">github.com/WarrenMark88</span>
                    </a>
                    <a class="contact-link" href="https://www.linkedin.com/in/warren-mark/" target="_blank" rel="noopener noreferrer">
                        <span class="contact-link-icon" aria-hidden="true">▣</span>
                        <span class="contact-link-label">LINKEDIN</span>
                        <span class="contact-link-value">linkedin.com/in/warren-mark</span>
                    </a>
                </div>
                <footer class="contact-footer">
                    <button id="contact-close-btn" type="button">CLOSE LINK</button>
                </footer>
            </div>
        `;
        document.getElementById('contact-close-btn').addEventListener('click', closePortfolioModal);
        modalBody.querySelectorAll('.contact-link').forEach((link) => {
            link.addEventListener('click', () => playEventSound('uiClick'));
        });
    } else {
        modalTitle.innerText = cleanName.replace(/_/g, ' ');
        modalBody.innerHTML = `<p>Interaction logged!</p>`;
    }

    if (!isSpecialModal) {
        currentAnimationType = 'default';
        modalContent.classList.add('anim-default-on');
    }
    modalContent.focus({ preventScroll: true });
}

function closePortfolioModal(onClosed = null) {
    if (!isModalOpen || isModalClosing) return;
    isModalClosing = true;
    closeStarterCounts();
    playEventSound(currentAnimationType === 'slate' ? 'slateClose' : 'modalClose');

    const modal = document.getElementById('portfolio-modal');
    const modalContent = document.getElementById('modal-content');
    modalContent.classList.remove('anim-pokeball-on', 'anim-crt-on', 'anim-slate-on', 'anim-pokedex-on', 'anim-default-on');

    const exitClass = {
        pokeball: 'anim-pokeball-off',
        slate: 'anim-slate-off',
        tv: 'anim-crt-off',
        pokedex: 'anim-pokedex-off',
        default: 'anim-default-off'
    }[currentAnimationType] || 'anim-default-off';
    modalContent.classList.add(exitClass);

    setTimeout(() => {
        modal.style.display = 'none';
        modalContent.className = '';
        isModalOpen = false;
        isModalClosing = false;
        releaseFollower();
        if (typeof onClosed === 'function') onClosed();
    }, 400);
}

document.getElementById('modal-close').addEventListener('click', () => { if (isModalOpen) closePortfolioModal(); });
document.getElementById('portfolio-modal').addEventListener('click', (e) => { if (e.target.id === 'portfolio-modal' && isModalOpen) closePortfolioModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isModalOpen) closePortfolioModal(); });

let teleportFade = { active: false, alpha: 0, stage: 'OUT', pendingDest: null, nextMusic: null, changesMusic: false };

function getTileAt(x, y, layerData) {
    if (!layerData) return false;
    let tileX = Math.floor(x / NATIVE_TILE_SIZE);
    let tileY = Math.floor(y / NATIVE_TILE_SIZE);
    if (tileX < 0 || tileX >= mapGridWidth || tileY < 0) return true; 
    let index = (tileY * mapGridWidth) + tileX;
    return index < layerData.length && layerData[index] !== 0; 
}

// --- 🛑 COLLISION & DOOR CHECKER ---
// 🟢 1-TILE HITBOX: a single 16x16 footprint centered at the player's feet
function getHitbox(x, y) {
    let left = x + (PLAYER_WIDTH / 2) - (NATIVE_TILE_SIZE / 2);
    let right = left + NATIVE_TILE_SIZE;
    let bottom = y + PLAYER_HEIGHT - 2;
    let top = bottom - NATIVE_TILE_SIZE;
    return { left, right, top, bottom };
}

function checkCollision(newX, newY) {
    let { left, right, top, bottom } = getHitbox(newX, newY);
    const sampleRight = right - 0.01;
    const sampleBottom = bottom - 0.01;

    if (getTileAt(left, top, collisionData) || getTileAt(sampleRight, top, collisionData) ||
        getTileAt(left, sampleBottom, collisionData) || getTileAt(sampleRight, sampleBottom, collisionData)) {
        return true;
    }

    for (let i = 0; i < npcs.length; i++) {
        let npc = npcs[i];
        let nLeft = npc.x + 5;
        let nRight = npc.x + npc.width - 5;
        let nTop = npc.y + 28;
        let nBottom = npc.y + npc.height - 3;

        if (left < nRight && right > nLeft && top < nBottom && bottom > nTop) return true;
    }
    return false;
}

// Group the painted tiles on one Door_N layer into connected trigger regions.
function groupLayerTiles(layerData, layerWidth, layerHeight) {
    const marked = new Set();
    for (let i = 0; i < layerData.length; i++) {
        if (layerData[i] !== 0) marked.add(i);
    }

    const visited = new Set();
    const groups = [];

    for (const startIndex of marked) {
        if (visited.has(startIndex)) continue;

        const tiles = [];
        const queue = [startIndex];
        visited.add(startIndex);

        while (queue.length > 0) {
            const index = queue.pop();
            const x = index % layerWidth;
            const y = Math.floor(index / layerWidth);
            tiles.push({ x, y });

            const neighbors = [
                { x: x + 1, y }, { x: x - 1, y },
                { x, y: y + 1 }, { x, y: y - 1 }
            ];

            for (const neighbor of neighbors) {
                if (neighbor.x < 0 || neighbor.x >= layerWidth || neighbor.y < 0 || neighbor.y >= layerHeight) continue;
                const neighborIndex = (neighbor.y * layerWidth) + neighbor.x;
                if (marked.has(neighborIndex) && !visited.has(neighborIndex)) {
                    visited.add(neighborIndex);
                    queue.push(neighborIndex);
                }
            }
        }

        const xs = tiles.map(tile => tile.x);
        const ys = tiles.map(tile => tile.y);
        groups.push({
            tiles,
            tileKeys: new Set(tiles.map(tile => `${tile.x},${tile.y}`)),
            minX: Math.min(...xs), maxX: Math.max(...xs),
            minY: Math.min(...ys), maxY: Math.max(...ys),
            centerX: xs.reduce((sum, value) => sum + value, 0) / tiles.length,
            centerY: ys.reduce((sum, value) => sum + value, 0) / tiles.length
        });
    }

    return groups;
}

function initializeTeleportPortals(mapData) {
    teleportPortals.clear();
    teleportEndpoints = [];

    for (const definition of TELEPORT_DEFINITIONS) {
        const layer = mapData.layers.find(candidate => candidate.name === definition.layerName && candidate.type === 'tilelayer');
        if (!layer) {
            console.error(`[Teleport] Missing layer ${definition.layerName}; ${definition.objectName} teleport disabled.`);
            continue;
        }

        const groups = groupLayerTiles(layer.data, layer.width, layer.height)
            .sort((a, b) => a.centerY - b.centerY);

        if (groups.length !== 2) {
            console.error(`[Teleport] ${definition.layerName} must contain exactly two disconnected regions; found ${groups.length}. ${definition.objectName} teleport disabled.`);
            continue;
        }

        const portal = {
            ...definition,
            layerWidth: layer.width,
            layerHeight: layer.height,
            offsetX: layer.offsetx || 0,
            offsetY: layer.offsety || 0,
            endpoints: {}
        };

        portal.endpoints.exterior = createTeleportEndpoint(portal, 'exterior', groups[0]);
        portal.endpoints.interior = createTeleportEndpoint(portal, 'interior', groups[1]);
        teleportPortals.set(portal.id, portal);
        teleportEndpoints.push(portal.endpoints.exterior, portal.endpoints.interior);

        console.info(`[Teleport] ${definition.objectName}: ${groups[0].tiles.length}-tile exterior paired with ${groups[1].tiles.length}-tile interior; offset (${portal.offsetX}, ${portal.offsetY}).`);
    }
}

function createTeleportEndpoint(portal, role, group) {
    return {
        id: `${portal.id}:${role}`,
        portalId: portal.id,
        role,
        destinationRole: role === 'exterior' ? 'interior' : 'exterior',
        facingAfterArrival: role === 'interior' ? 'UP' : 'DOWN',
        group,
        layerWidth: portal.layerWidth,
        offsetX: portal.offsetX,
        offsetY: portal.offsetY
    };
}

function getPlayerFootPoint(x = playerX, y = playerY) {
    const hitbox = getHitbox(x, y);
    return {
        x: (hitbox.left + hitbox.right) / 2,
        y: (hitbox.top + hitbox.bottom) / 2
    };
}

function getTeleportEndpointAt(worldX, worldY) {
    for (const endpoint of teleportEndpoints) {
        const localX = worldX - endpoint.offsetX;
        const localY = worldY - endpoint.offsetY;
        const tileX = Math.floor(localX / NATIVE_TILE_SIZE);
        const tileY = Math.floor(localY / NATIVE_TILE_SIZE);
        if (endpoint.group.tileKeys.has(`${tileX},${tileY}`)) return endpoint;
    }
    return null;
}

function getPlayerPositionForFootTile(tileX, tileY) {
    return {
        // Align the 16x16 hitbox exactly to the chosen map tile.
        x: (tileX * NATIVE_TILE_SIZE) - ((PLAYER_WIDTH - NATIVE_TILE_SIZE) / 2),
        y: (tileY * NATIVE_TILE_SIZE) - (PLAYER_HEIGHT - 2 - NATIVE_TILE_SIZE)
    };
}

function findSafeLanding(endpoint) {
    const centerWorldX = (((endpoint.group.minX + endpoint.group.maxX + 1) * NATIVE_TILE_SIZE) / 2) + endpoint.offsetX;
    const centerTileX = Math.floor(centerWorldX / NATIVE_TILE_SIZE);
    const travelDirection = endpoint.role === 'interior' ? -1 : 1;
    const edgeTileY = endpoint.role === 'interior' ? endpoint.group.minY - 1 : endpoint.group.maxY + 1;
    const xOffsets = [0, -1, 1, -2, 2, -3, 3];

    // Search outward from the desired side of the destination doorway. This
    // tolerates unequal 1x3 / 1x4 trigger rectangles and nearby obstacles.
    for (let distance = 0; distance <= 3; distance++) {
        const footTileY = edgeTileY + (travelDirection * distance);
        for (const xOffset of xOffsets) {
            const footTileX = centerTileX + xOffset;
            const position = getPlayerPositionForFootTile(footTileX, footTileY);
            const footPoint = getPlayerFootPoint(position.x, position.y);

            if (getTeleportEndpointAt(footPoint.x, footPoint.y)) continue;
            if (!checkCollision(position.x, position.y)) {
                return {
                    ...position,
                    facing: endpoint.facingAfterArrival,
                    endpointId: endpoint.id,
                    isInsideRoom: endpoint.role === 'interior'
                };
            }
        }
    }

    console.error(`[Teleport] No collision-free landing found beside ${endpoint.id}. Check the nearby Obstacle tiles.`);
    return null;
}

function beginTeleportToEndpoint(endpoint) {
    if (!endpoint || teleportFade.active) return false;
    const landing = findSafeLanding(endpoint);
    if (!landing) return false;

    // Arriving at an interior endpoint means the player is entering a building.
    const isEntering = endpoint.role === 'interior';
    playDoorSound(endpoint.portalId, isEntering);
    activeDirections.length = 0;
    isMoving = false;
    targetX = playerX;
    targetY = playerY;
    teleportFade.active = true;
    teleportFade.alpha = 0;
    teleportFade.stage = 'OUT';
    teleportFade.pendingDest = landing;
    teleportFade.nextMusic = isEntering ? prepareMusicForRoom(endpoint.portalId) : townMusic;
    teleportFade.changesMusic = teleportFade.nextMusic !== currentMusic;
    return true;
}

function teleportFromObject(objectName) {
    const definition = TELEPORT_DEFINITIONS.find(candidate => candidate.objectName === objectName);
    if (!definition) return false;

    const portal = teleportPortals.get(definition.id);
    if (!portal) {
        console.error(`[Teleport] ${objectName} was clicked, but its portal is unavailable.`);
        return true;
    }

    beginTeleportToEndpoint(portal.endpoints.interior);
    return true;
}

function checkTeleports() {
    if (teleportFade.active) return;

    const footPoint = getPlayerFootPoint();
    const sourceEndpoint = getTeleportEndpointAt(footPoint.x, footPoint.y);

    if (!sourceEndpoint) {
        suppressedTeleportEndpointId = null;
        return;
    }

    if (sourceEndpoint.id === suppressedTeleportEndpointId) return;

    const portal = teleportPortals.get(sourceEndpoint.portalId);
    if (!portal) return;
    beginTeleportToEndpoint(portal.endpoints[sourceEndpoint.destinationRole]);
}

function isPointInPolygon(px, py, polyObj) {
    let poly = polyObj.polygon, originX = polyObj.x, originY = polyObj.y, isInside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        let xi = originX + poly[i].x, yi = originY + poly[i].y;
        let xj = originX + poly[j].x, yj = originY + poly[j].y;
        let intersect = ((yi > py) != (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi);
        if (intersect) isInside = !isInside;
    }
    return isInside;
}

function getInteractableBounds(object) {
    if (object.polygon && object.polygon.length > 0) {
        const points = object.polygon.map((point) => ({
            x: object.x + point.x,
            y: object.y + point.y
        }));
        const xs = points.map((point) => point.x);
        const ys = points.map((point) => point.y);
        return {
            left: Math.min(...xs),
            right: Math.max(...xs),
            top: Math.min(...ys),
            bottom: Math.max(...ys)
        };
    }

    return {
        left: object.x,
        right: object.x + (object.width || 0),
        top: object.y,
        bottom: object.y + (object.height || 0)
    };
}

function initializeObjectivePointers() {
    objectivePointers = [];
    objectivePointerElements.forEach((element, objectName) => {
        const object = mapInteractables.find((candidate) => candidate.name === objectName);
        if (element && object) objectivePointers.push({ element, object });
        else if (element) element.style.opacity = '0';
    });
}

function updateObjectivePointers() {
    objectivePointers.forEach(({ element, object }) => {
        const bounds = getInteractableBounds(object);
        const screenX = (((bounds.left + bounds.right) / 2) * SCALE) - CAMERA_OFFSET_X;
        const targetY = (bounds.top * SCALE) - CAMERA_OFFSET_Y;
        const chipHeight = element.offsetHeight || 30;
        const screenY = targetY - chipHeight - 11;
        const isOnScreen = introState === 'DONE'
            && screenX >= 0 && screenX <= canvas.width
            && targetY >= 0 && targetY <= canvas.height;

        element.style.left = `${Math.round(screenX)}px`;
        element.style.top = `${Math.round(screenY)}px`;
        element.style.opacity = isOnScreen ? '1' : '0';
    });
}

function updateNPCs() {
    if (isModalOpen || dialogueSystem.isActive) return;

    let pHit = getHitbox(playerX, playerY);
    let pLeft = pHit.left, pRight = pHit.right;
    let pTop = pHit.top, pBottom = pHit.bottom;

    for (let npc of npcs) {
        if (npc.behavior === "idle") { npc.isMoving = false; continue; }
        if (npc.behavior === "patrol") {
            let nextX = npc.x + (npc.axis === "x" ? npc.speed * npc.dir * frameSteps : 0);
            let nextY = npc.y + (npc.axis === "y" ? npc.speed * npc.dir * frameSteps : 0);
            if (npc.axis === "x") npc.facing = npc.dir > 0 ? 'RIGHT' : 'LEFT';
            if (npc.axis === "y") npc.facing = npc.dir > 0 ? 'DOWN' : 'UP';

            if (checkNpcCollision(nextX, nextY, npc, pLeft, pRight, pTop, pBottom)) {
                npc.isMoving = false;
            } else {
                npc.isMoving = true; npc.x = nextX; npc.y = nextY;
                // Past either end of the patrol, always turn back toward the middle.
                const offset = npc.axis === "x" ? npc.x - npc.startX : npc.y - npc.startY;
                if (Math.abs(offset) >= npc.patrolDistance) npc.dir = offset > 0 ? -1 : 1;
            }
        }
        if (npc.behavior === "follow_path") {
            let target = npc.path[npc.pathIndex];
            let dx = target.x - npc.x, dy = target.y - npc.y;
            let dist = Math.hypot(dx, dy);

            if (Math.abs(dx) > Math.abs(dy)) npc.facing = dx > 0 ? 'RIGHT' : 'LEFT';
            else if (dy !== 0) npc.facing = dy > 0 ? 'DOWN' : 'UP';

            if (dist < 1) { npc.pathIndex = (npc.pathIndex + 1) % npc.path.length; } 
            else {
                const step = Math.min(dist, npc.speed * frameSteps);
                let moveX = (dx / dist) * step, moveY = (dy / dist) * step;
                if (!checkNpcCollision(npc.x + moveX, npc.y + moveY, npc, pLeft, pRight, pTop, pBottom)) {
                    npc.x += moveX; npc.y += moveY; npc.isMoving = true;
                } else { npc.isMoving = false; }
            }
        }
    }
}

function checkNpcCollision(nx, ny, npc, pLeft, pRight, pTop, pBottom) {
    let nLeft = nx + 5, nRight = nx + npc.width - 5, nTop = ny + 28, nBottom = ny + npc.height - 3;
    return (nLeft < pRight && nRight > pLeft && nTop < pBottom && nBottom > pTop);
}

function getDirectionTo(dx, dy) {
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'RIGHT' : 'LEFT';
    return dy > 0 ? 'DOWN' : 'UP';
}

// The area on the ground that counts as "the object". For an NPC that is the
// same box the player bumps into, for a building it is the doorway, and for
// something on a table it is the whole table.
function getInteractionBounds(object) {
    const door = TELEPORT_DEFINITIONS.find((definition) => definition.objectName === object.name);
    const doorway = door && teleportPortals.get(door.id)?.endpoints.exterior;
    if (doorway) {
        return {
            left: doorway.group.minX * NATIVE_TILE_SIZE + doorway.offsetX,
            right: (doorway.group.maxX + 1) * NATIVE_TILE_SIZE + doorway.offsetX,
            top: doorway.group.minY * NATIVE_TILE_SIZE + doorway.offsetY,
            bottom: (doorway.group.maxY + 1) * NATIVE_TILE_SIZE + doorway.offsetY
        };
    }
    const furniture = INTERACT_FURNITURE[object.name];
    if (furniture) {
        return {
            left: furniture.minX * NATIVE_TILE_SIZE,
            right: (furniture.maxX + 1) * NATIVE_TILE_SIZE,
            top: furniture.minY * NATIVE_TILE_SIZE,
            bottom: (furniture.maxY + 1) * NATIVE_TILE_SIZE
        };
    }
    if (!npcs.includes(object)) return getInteractableBounds(object);
    return {
        left: object.x + 5,
        right: object.x + object.width - 5,
        top: object.y + 28,
        bottom: object.y + object.height - 3
    };
}

function getInteractionCenter(object) {
    const { left, right, top, bottom } = getInteractionBounds(object);
    return { x: (left + right) / 2, y: (top + bottom) / 2 };
}

// Picks what SPACE would interact with: the closest thing within reach, with a
// preference for things in front of the player.
function checkInteractionStates() {
    nearbyObject = null;
    if (isModalOpen || dialogueSystem.isActive || teleportFade.active || introState !== 'DONE') return;

    const feet = getPlayerFootPoint();
    let bestScore = Infinity;
    for (const object of interactables) {
        const { left, right, top, bottom } = getInteractionBounds(object);
        const dx = Math.max(left - feet.x, 0, feet.x - right);
        const dy = Math.max(top - feet.y, 0, feet.y - bottom);
        const distance = Math.hypot(dx, dy);
        if (distance > INTERACT_REACH) continue;

        const center = getInteractionCenter(object);
        const isInFront = getDirectionTo(center.x - feet.x, center.y - feet.y) === playerFacing;
        const score = distance + (isInFront ? 0 : NATIVE_TILE_SIZE);
        if (score < bestScore) { bestScore = score; nearbyObject = object; }
    }
}

function checkMouseHover() {
    if (isModalOpen) { hoveredObject = null; return; }
    let worldMouseX = (mouseX + CAMERA_OFFSET_X) / SCALE, worldMouseY = (mouseY + CAMERA_OFFSET_Y) / SCALE;

    if (debugCoords) {
        let currentTileX = Math.floor(worldMouseX / NATIVE_TILE_SIZE); let currentTileY = Math.floor(worldMouseY / NATIVE_TILE_SIZE);
        debugCoords.innerText = `Tile X: ${currentTileX} | Tile Y: ${currentTileY}`;
    }

    hoveredObject = null;
    for (let i = 0; i < interactables.length; i++) {
        let obj = interactables[i];
        if (obj.polygon) { if (isPointInPolygon(worldMouseX, worldMouseY, obj)) { hoveredObject = obj; break; } } 
        else if (obj.width && obj.height) {
            // NPC sprites draw one tile higher than their data position, so
            // the mouse hover area follows what the visitor actually sees.
            const top = npcs.includes(obj) ? obj.y + NPC_SPRITE_OFFSET_Y : obj.y;
            if (worldMouseX >= obj.x && worldMouseX <= obj.x + obj.width && worldMouseY >= top && worldMouseY <= top + obj.height) { hoveredObject = obj; break; }
        }
    }
    canvas.style.cursor = hoveredObject ? 'pointer' : 'default';
}

function getIntroCameraStartY() {
    return (INTRO_SCENE_BOTTOM_TILE * NATIVE_TILE_SIZE * SCALE) - canvas.height;
}

// Moves the camera for the current point in the intro. The bike scene and logo
// are shifted by the same whole-pixel distance in the same frame, so the scene
// and the map stay joined together.
function updateIntroCamera(camTargetX, camTargetY, frameMs) {
    const fromY = getIntroCameraStartY();
    if (introState === 'PANNING') introPanElapsed += frameMs;
    const progress = Math.min(introPanElapsed / INTRO_PAN_MS, 1);
    // Sine ease-in-out: a gentle start and stop with no rush in the middle.
    const eased = (1 - Math.cos(Math.PI * progress)) / 2;
    const travelled = Math.round((camTargetY - fromY) * eased);

    CAMERA_OFFSET_X = camTargetX;
    CAMERA_OFFSET_Y = progress >= 1 ? camTargetY : fromY + travelled;
    LoadingScreen.setLift(travelled);
    if (titleCard) titleCard.style.transform = `translate3d(0, ${-travelled * INTRO_LOGO_PARALLAX}px, 0)`;

    if (progress >= 1) {
        introState = 'DONE';
        LoadingScreen.remove();
        if (titleCard) titleCard.remove();
    }
}

// Starts a step onto the next tile in the held direction, if it is free.
function tryStartStep() {
    if (activeDirections.length === 0) return false;
    playerFacing = activeDirections[activeDirections.length - 1];
    let nextX = playerX; let nextY = playerY;

    if (playerFacing === 'UP') nextY -= NATIVE_TILE_SIZE;
    else if (playerFacing === 'DOWN') nextY += NATIVE_TILE_SIZE;
    else if (playerFacing === 'LEFT') nextX -= NATIVE_TILE_SIZE;
    else if (playerFacing === 'RIGHT') nextX += NATIVE_TILE_SIZE;

    if (checkCollision(nextX, nextY)) return false;
    targetX = nextX; targetY = nextY; isMoving = true;
    return true;
}

// Brings the picked starter out next to the player: behind if there is room,
// then to the sides, then in front.
function releaseFollower() {
    const picked = selectionState.pokemonData.find((poke) => poke.id === selectionState.pickedId);
    if (!picked || follower.name) return;

    const offsets = { UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] };
    const order = {
        UP: ['DOWN', 'LEFT', 'RIGHT', 'UP'],
        DOWN: ['UP', 'LEFT', 'RIGHT', 'DOWN'],
        LEFT: ['RIGHT', 'DOWN', 'UP', 'LEFT'],
        RIGHT: ['LEFT', 'DOWN', 'UP', 'RIGHT']
    }[playerFacing];
    const isFree = ([dx, dy], distance) => {
        const x = playerX + dx * distance, y = playerY + dy * distance;
        const feet = getPlayerFootPoint(x, y);
        return !checkCollision(x, y) && !getTeleportEndpointAt(feet.x, feet.y);
    };
    const side = order.map((name) => offsets[name])
        .find((offset) => isFree(offset, NATIVE_TILE_SIZE) && isFree(offset, FOLLOWER_GAP));

    follower.name = picked.name;
    placeFollowerAtPlayer();
    if (!side) return;
    follower.x = playerX + side[0] * FOLLOWER_GAP;
    follower.y = playerY + side[1] * FOLLOWER_GAP;
    follower.facing = getDirectionTo(playerX - follower.x, playerY - follower.y);
    follower.trail = [{ x: follower.x, y: follower.y }, { x: playerX, y: playerY }];
    follower.isHidden = false;
    follower.appearedAt = performance.now();
}

// Starts a new trail where the player stands. The starter steps out from there
// once the player walks on.
function placeFollowerAtPlayer() {
    follower.x = playerX;
    follower.y = playerY;
    follower.facing = playerFacing;
    follower.trail = [{ x: playerX, y: playerY }];
    follower.isHidden = true;
}

// Adds the player's new position to the trail and moves the starter along it.
function updateFollower() {
    if (!follower.name) return;
    const { trail } = follower;
    const last = trail[trail.length - 1];
    if (last.x === playerX && last.y === playerY) return;
    trail.push({ x: playerX, y: playerY });
    follower.isHidden = false;

    // Getting on or off the bike changes the gap little by little, so it never jumps.
    const moved = Math.abs(playerX - last.x) + Math.abs(playerY - last.y);
    const change = (isOnBike ? FOLLOWER_BIKE_GAP : FOLLOWER_GAP) - follower.gap;
    follower.gap += Math.sign(change) * Math.min(Math.abs(change), moved / 2);

    // Walk back from the player until the gap is used up.
    let gap = follower.gap;
    for (let i = trail.length - 1; i > 0; i--) {
        const from = trail[i - 1], to = trail[i];
        const length = Math.abs(to.x - from.x) + Math.abs(to.y - from.y);
        if (length < gap) { gap -= length; continue; }
        follower.x = to.x + (from.x - to.x) * (gap / length);
        follower.y = to.y + (from.y - to.y) * (gap / length);
        follower.facing = getDirectionTo(to.x - from.x, to.y - from.y);
        follower.movedAt = lastFrameTime;
        trail.splice(0, i - 1);
        return;
    }
}

// Moves the player for this frame. Distance left over after reaching a tile
// carries into the next one, so holding a direction gives one even glide.
function updatePlayerMovement() {
    let distance = PLAYER_SPEED * frameSteps;
    while (true) {
        if (!isMoving && !tryStartStep()) { checkTeleports(); return; }
        if (distance <= 0) return;

        // Only one axis changes per step.
        const remaining = Math.abs(targetX - playerX) + Math.abs(targetY - playerY);
        if (distance < remaining) {
            playerX += Math.sign(targetX - playerX) * distance;
            playerY += Math.sign(targetY - playerY) * distance;
            updateFollower();
            return;
        }
        distance -= remaining;
        playerX = targetX; playerY = targetY;
        isMoving = false;
        updateFollower();
        checkTeleports();
        if (teleportFade.active) return;
    }
}

function gameLoop(now) {
    // Time since the last frame. Capped so a slow frame cannot skip the pan ahead.
    const frameMs = lastFrameTime ? Math.min(50, Math.max(0, now - lastFrameTime)) : 0;
    lastFrameTime = now;
    frameSteps = frameMs / (1000 / 60);

    if (introState === 'DONE' && !teleportFade.active && !isModalOpen && !dialogueSystem.isActive) updatePlayerMovement();

    if (teleportFade.active) {
        if (teleportFade.stage === 'OUT') {
            teleportFade.alpha += 0.04 * frameSteps;
            if (teleportFade.alpha >= 1) {
                teleportFade.alpha = 1;
                const destination = teleportFade.pendingDest;
                playerX = destination.x;
                playerY = destination.y;
                playerFacing = destination.facing;
                targetX = playerX;
                targetY = playerY;
                isMoving = false;
                isInsideRoom = destination.isInsideRoom;
                isOnBike = false;
                PLAYER_SPEED = 2.5;
                playerFrameX = 0;
                playerAnimTimer = 0;
                suppressedTeleportEndpointId = destination.endpointId;
                activeDirections.length = 0;
                placeFollowerAtPlayer();
                if (teleportFade.changesMusic) switchMusic(teleportFade.nextMusic);
                teleportFade.stage = 'IN';
            }
        } else if (teleportFade.stage === 'IN') {
            teleportFade.alpha -= 0.04 * frameSteps;
            if (teleportFade.alpha <= 0) { teleportFade.alpha = 0; teleportFade.active = false; }
        }
        // The music fades out and back in together with the white flash.
        if (teleportFade.changesMusic) {
            musicFade = teleportFade.alpha;
            updateMusicVolume();
        }
    }

    let playerCenterX = playerX + (PLAYER_WIDTH / 2); let playerCenterY = playerY + (PLAYER_HEIGHT / 2);

    // 🎬 Camera target for normal gameplay (centered on player)
    let camTargetX = (playerCenterX * SCALE) - (canvas.width / 2);
    let camTargetY = (playerCenterY * SCALE) - (canvas.height / 2);

    if (introState !== 'DONE') {
        updateIntroCamera(camTargetX, camTargetY, frameMs);
    } else {
        CAMERA_OFFSET_X = camTargetX;
        CAMERA_OFFSET_Y = camTargetY;
    }

    // Objective chips are anchored to their real Tiled interactables.
    updateObjectivePointers();

    updateNPCs();
    checkMouseHover();
    checkInteractionStates();

    // The bike scene covers the whole map on the title screen, so skip drawing it.
    const isMapVisible = introState === 'PANNING' || (introState === 'DONE' && !isModalOpen);
    if (globalMapData && globalImages && isMapVisible) renderScene();
    requestAnimationFrame(gameLoop);
}

function resizeCanvas() {
    const FIXED_WIDTH = 1200; const FIXED_HEIGHT = 600;
    canvas.width = FIXED_WIDTH; canvas.height = FIXED_HEIGHT;
    canvasContainer.style.width = FIXED_WIDTH + 'px'; canvasContainer.style.height = FIXED_HEIGHT + 'px';
    SCALE = 1.75; ctx.imageSmoothingEnabled = false; 
}

window.addEventListener('resize', () => { resizeCanvas(); ctx.imageSmoothingEnabled = false; });

// Loading progress: the map file, Warren's two sprite sheets, then each tileset.
let loadingStepsDone = 0;
let loadingStepsTotal = 3;
function completeLoadingStep() {
    loadingStepsDone++;
    LoadingScreen.setProgress(loadingStepsDone / loadingStepsTotal);
}

async function init() {
    // Size the game window first so the loading scene never appears small and jumps.
    resizeCanvas();
    LoadingScreen.start({ riderSrc: `PortfolioProject/Warren_Bike.png?v=${BIKE_SHEET_VERSION}` });

    const response = await fetch('PortfolioProject/MainScreen.tmj');
    if (!response.ok) throw new Error(`Map request failed (${response.status})`);
    const mapData = await response.json();
    loadingStepsTotal = 3 + mapData.tilesets.filter((tileset) => tileset.image).length;
    completeLoadingStep();

    const obstacleLayer = mapData.layers.find(layer => layer.name && layer.name.toLowerCase().includes('obstacle'));
    if (obstacleLayer) { collisionData = obstacleLayer.data; mapGridWidth = obstacleLayer.width; }

    initializeTeleportPortals(mapData);

    const interactLayer = mapData.layers.find(layer => layer.type === 'objectgroup' && layer.name === 'Interactables');
    mapInteractables = interactLayer ? [...interactLayer.objects] : [];
    interactables = [...mapInteractables];
    initializeObjectivePointers();
    
    playerImg = new Image();
    bikeImg = new Image();
    await Promise.all([
        new Promise(resolve => { playerImg.onload = resolve; playerImg.onerror = resolve; playerImg.src = 'PortfolioProject/Warren.png'; }).then(completeLoadingStep),
        new Promise(resolve => { bikeImg.onload = resolve; bikeImg.onerror = resolve; bikeImg.src = `PortfolioProject/Warren_Bike.png?v=${BIKE_SHEET_VERSION}`; }).then(completeLoadingStep)
    ]);

    if (!bikeImg.naturalWidth) console.error('[Bike] Warren_Bike.png could not be loaded; walking sprite fallback will be used.');

    npcs.forEach((person) => interactables.push(person));

    npcs.forEach(npc => {
        npc.img = new Image(); npc.img.src = `PortfolioProject/${npc.sprite || npc.name.replace(/ /g, '_')}.png`; 
        npc.facing = npc.dir > 0 ? (npc.axis === 'x' ? 'RIGHT' : 'DOWN') : 'DOWN';
        npc.frameX = 0; npc.animTimer = 0; npc.isMoving = false;
    });

    // Load every tileset at the same time; the bar fills as each one finishes.
    const images = {};
    await Promise.all(mapData.tilesets.filter((tileset) => tileset.image).map((tileset) => new Promise((resolve) => {
        const img = new Image();
        img.onload = img.onerror = () => {
            completeLoadingStep();
            resolve();
        };
        img.src = 'PortfolioProject/' + tileset.image.split('/').pop();
        images[tileset.name] = img;
    })));

    globalMapData = mapData; globalImages = images;
    prepareStartingMapChunks(); requestAnimationFrame(gameLoop);

    await LoadingScreen.finish();
    // Showing the title card starts its drop-in. The bike scene keeps playing behind it.
    canvasContainer.classList.remove('is-loading');
    isGameLoading = false;
}

// Like the originals, it keeps stepping in place while it waits, only slower.
function drawFollower() {
    const isWalking = lastFrameTime - follower.movedAt < 60;
    follower.animTimer += frameSteps * (isWalking ? (isOnBike ? 2.5 : 2) : 1);
    const step = Math.floor(follower.animTimer / 16) % 2;
    const growth = Math.min(1, Math.max(0, (performance.now() - follower.appearedAt) / FOLLOWER_APPEAR_MS));
    const footX = (follower.x + PLAYER_WIDTH / 2) * SCALE - CAMERA_OFFSET_X;
    const footY = (follower.y + PLAYER_HEIGHT) * SCALE - CAMERA_OFFSET_Y;
    window.FollowerSprites.draw(ctx, follower.name, follower.facing, step, footX, footY, FOLLOWER_SCALE * SCALE * growth);
}

function drawEntities() {
    const renderables = [];

    if (follower.name && !follower.isHidden) {
        renderables.push({ ySort: follower.y + PLAYER_HEIGHT, draw: drawFollower });
    }

    // 🟢 SMOOTH PLAYER RENDERING
    renderables.push({
        ySort: playerY + PLAYER_HEIGHT,
        draw: () => {
            let drawX = Math.floor((playerX * SCALE) - CAMERA_OFFSET_X);
            let drawY = Math.floor((playerY * SCALE) - CAMERA_OFFSET_Y);
        
            let row = 0;
            if (playerFacing === 'UP') row = 1;
            else if (playerFacing === 'LEFT') row = 2;
            else if (playerFacing === 'RIGHT') row = 3;

            // 🟢 Smooth Frame Logic decoupled from grid snaps
            const hasMovementInput = activeDirections.length > 0 && !isModalOpen && !dialogueSystem.isActive && !teleportFade.active;
            const isPlayerWalking = isOnBike ? isMoving : (isMoving || hasMovementInput);

            // Walking cycles columns 6-11. The bike sheet has 4 pedal phases in
            // columns 6-9, so riding loops over those four only.
            const walkThreshold = isOnBike ? 7 : 6;
            const lastMovingFrame = isOnBike ? BIKE_LAST_RIDING_FRAME : 11;

            if (isPlayerWalking) {
                if (playerFrameX < 6 || playerFrameX > lastMovingFrame) playerFrameX = 6;
                playerAnimTimer += frameSteps;
                if (playerAnimTimer >= walkThreshold + 1) {
                    playerFrameX++; 
                    if (playerFrameX > lastMovingFrame) playerFrameX = 6; 
                    playerAnimTimer = 0;
                }
            } else {
                if (playerFrameX < 0 || playerFrameX > 5) playerFrameX = 0;
                playerAnimTimer += frameSteps;
                if (playerAnimTimer >= 21) {
                    playerFrameX++;
                    if (playerFrameX > 5) playerFrameX = 0; 
                    playerAnimTimer = 0;
                }
            }

            // Swap to the dedicated 24x40 bike sheet. Keep the sprite centered
            // over the same one-tile footprint and anchor both modes at the feet.
            const canDrawBike = isOnBike && bikeImg && bikeImg.complete && bikeImg.naturalWidth > 0;
            const activeImg = canDrawBike ? bikeImg : playerImg;
            const sourceWidth = canDrawBike ? BIKE_FRAME_WIDTH : NATIVE_TILE_SIZE;
            const sourceHeight = canDrawBike ? BIKE_FRAME_HEIGHT : NATIVE_TILE_SIZE * 2;
            const worldWidth = canDrawBike ? BIKE_WORLD_WIDTH : PLAYER_WIDTH;
            const worldHeight = canDrawBike ? BIKE_WORLD_HEIGHT : PLAYER_HEIGHT;
            const worldDrawX = (playerX + (PLAYER_WIDTH / 2)) - (worldWidth / 2);
            const worldDrawY = (playerY + PLAYER_HEIGHT) - worldHeight;
            drawX = Math.floor((worldDrawX * SCALE) - CAMERA_OFFSET_X);
            drawY = Math.floor((worldDrawY * SCALE) - CAMERA_OFFSET_Y);

            if (activeImg && activeImg.complete && activeImg.naturalWidth > 0) {
                ctx.drawImage(
                    activeImg,
                    playerFrameX * sourceWidth, row * sourceHeight,
                    sourceWidth, sourceHeight,
                    drawX, drawY,
                    Math.ceil(worldWidth * SCALE), Math.ceil(worldHeight * SCALE)
                );
            }
        }
    });

    for (let i = 0; i < npcs.length; i++) {
        let npc = npcs[i];
        renderables.push({
            // Sort by the visible feet, which sit one tile above the collision box.
            ySort: npc.y + npc.height + NPC_SPRITE_OFFSET_Y,
            draw: () => {
                let drawX = Math.floor((npc.x * SCALE) - CAMERA_OFFSET_X);
                let drawY = Math.floor(((npc.y + NPC_SPRITE_OFFSET_Y) * SCALE) - CAMERA_OFFSET_Y);

                if (npc.img && npc.img.complete && npc.img.naturalWidth !== 0) {
                    
                    let row = 0; 
                    if (npc.facing === 'UP') row = 1;
                    else if (npc.facing === 'LEFT') row = 2;
                    else if (npc.facing === 'RIGHT') row = 3;

                    if (npc.isMoving) {
                        if (npc.frameX < 6 || npc.frameX > 11) npc.frameX = 6; 

                        npc.animTimer += frameSteps;
                        if (npc.animTimer >= 11) {
                            npc.frameX++; 
                            if (npc.frameX > 11) npc.frameX = 6; 
                            npc.animTimer = 0;
                        }
                    } else {
                        if (npc.frameX < 0 || npc.frameX > 5) npc.frameX = 0;

                        npc.animTimer += frameSteps;
                        if (npc.animTimer >= 21) {
                            npc.frameX++;
                            if (npc.frameX > 5) npc.frameX = 0; 
                            npc.animTimer = 0;
                        }
                    }

                    ctx.drawImage(
                        npc.img,
                        npc.frameX * NATIVE_TILE_SIZE, row * (NATIVE_TILE_SIZE * 2), 
                        NATIVE_TILE_SIZE, NATIVE_TILE_SIZE * 2,                      
                        drawX, drawY,                                                
                        Math.ceil(npc.width * SCALE), Math.ceil(npc.height * SCALE)  
                    );

                } else {
                    ctx.fillStyle = npc.color || "#00ff00"; 
                    ctx.fillRect(drawX, drawY, Math.ceil(npc.width * SCALE), Math.ceil(npc.height * SCALE));
                }
            }
        });
    }

    renderables.sort((a, b) => a.ySort - b.ySort);
    renderables.forEach((renderable) => renderable.draw());
}

function drawInteractableMarker(object) {
    if (!object) return;
    const isNpc = npcs.includes(object);
    const bounds = getInteractableBounds(object);
    const worldX = isNpc ? object.x + object.width / 2 : (bounds.left + bounds.right) / 2;
    const worldY = isNpc ? object.y + object.height + NPC_SPRITE_OFFSET_Y - 2 : bounds.bottom;
    const screenX = (worldX * SCALE) - CAMERA_OFFSET_X;
    const screenY = (worldY * SCALE) - CAMERA_OFFSET_Y;

    ctx.save();
    if (isNpc) {
        ctx.globalAlpha = 0.7;
        ctx.strokeStyle = '#e2b94f';
        ctx.fillStyle = 'rgba(29, 44, 24, 0.22)';
        ctx.lineWidth = Math.max(1, SCALE);
        ctx.beginPath();
        ctx.ellipse(screenX, screenY, 6 * SCALE, 2.25 * SCALE, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    } else {
        const size = 3.5 * SCALE;
        ctx.globalAlpha = 0.82;
        ctx.fillStyle = '#f4efd9';
        ctx.strokeStyle = '#172536';
        ctx.lineWidth = Math.max(1, 1.2 * SCALE);
        ctx.beginPath();
        ctx.moveTo(screenX, screenY - size);
        ctx.lineTo(screenX + size, screenY);
        ctx.lineTo(screenX, screenY + size);
        ctx.lineTo(screenX - size, screenY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }
    ctx.restore();
}

function renderScene() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;

    // Restore the original map/entity/map pass order. Only layers explicitly
    // named Above or Foreground enter the final pass.
    drawMap(false);
    drawEntities();
    drawMap(true);
    prepareNextMapChunk();

    drawInteractableMarker(hoveredObject || nearbyObject);

    if (teleportFade.active) {
        ctx.fillStyle = `rgba(255, 255, 255, ${teleportFade.alpha})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
}

function startDialogue(dialogueLines, callback = null) {
    if (dialogueLines.length === 0) return;

    dialogueSystem.isActive = true;
    activeDirections.length = 0; 
    
    dialogueSystem.lines = dialogueLines;
    dialogueSystem.currentLineIndex = 0;
    dialogueSystem.onCompleteCallback = callback;

    const container = document.getElementById('global-dialogue-box');
    container.classList.remove('hidden');
    
    updateDialogueDOM();
}

function updateDialogueDOM() {
    const textElement = document.getElementById('dialogue-text-content');
    const arrowElement = document.getElementById('dialogue-arrow');
    
    let currentText = dialogueSystem.lines[dialogueSystem.currentLineIndex];

    // Only the first ": " separates the name, so lines may contain their own.
    const nameEnd = currentText.indexOf(": ");
    if (nameEnd >= 0) {
        currentText = `<span style="color: #d09020; font-weight: bold;">${currentText.slice(0, nameEnd)}</span>${currentText.slice(nameEnd)}`;
    }

    textElement.innerHTML = currentText;

    if (dialogueSystem.currentLineIndex === dialogueSystem.lines.length - 1) {
        arrowElement.classList.add('hidden');
    } else {
        arrowElement.classList.remove('hidden');
    }
}

function advanceDialogue() {
    playEventSound('dialogueAdvance');
    dialogueSystem.currentLineIndex++;

    if (dialogueSystem.currentLineIndex < dialogueSystem.lines.length) {
        updateDialogueDOM();
    } else {
        closeDialogue();
    }
}

function closeDialogue() {
    dialogueSystem.isActive = false;
    document.getElementById('global-dialogue-box').classList.add('hidden');
    
    if (dialogueSystem.onCompleteCallback) {
        dialogueSystem.onCompleteCallback();
    }
}

function getTileData(globalTileId, mapTilesets) {
    if (globalTileId === 0) return null; 
    for (let i = mapTilesets.length - 1; i >= 0; i--) {
        let ts = mapTilesets[i];
        if (globalTileId >= ts.firstgid) return { tilesetName: ts.name, localId: globalTileId - ts.firstgid, columns: ts.columns };
    }
    return null;
}

// The map has about 30 layers, so drawing it tile by tile took thousands of draws
// per frame. Instead it is painted once into square chunks, and each frame only
// draws the few chunks on screen.
const MAP_CHUNK_TILES = 20;
const mapChunks = new Map();

function getMapChunkSize() {
    return MAP_CHUNK_TILES * NATIVE_TILE_SIZE * SCALE;
}

// Paints one chunk. Returns null when nothing is drawn there.
function paintMapChunk(chunkCol, chunkRow, isForeground) {
    const { layers, tilesets, tilewidth: tileW, tileheight: tileH } = globalMapData;
    const chunk = document.createElement('canvas');
    chunk.width = chunk.height = getMapChunkSize();
    const chunkCtx = chunk.getContext('2d');
    chunkCtx.imageSmoothingEnabled = false;
    const firstCol = chunkCol * MAP_CHUNK_TILES;
    const firstRow = chunkRow * MAP_CHUNK_TILES;
    let isEmpty = true;

    layers.forEach((layer) => {
        if (layer.type !== 'tilelayer') return;
        const layerName = (layer.name || '').toLowerCase();
        if (layerName.includes('obstacle') || (layer.name || '').includes('Door_')) return;
        if ((layerName.includes('above') || layerName.includes('foreground')) !== isForeground) return;

        const offsetX = layer.offsetx || 0;
        const offsetY = layer.offsety || 0;
        // Shifted layers can reach in from the tiles just outside the chunk.
        const marginX = Math.ceil(Math.abs(offsetX) / tileW);
        const marginY = Math.ceil(Math.abs(offsetY) / tileH);
        const endCol = Math.min(layer.width, firstCol + MAP_CHUNK_TILES + marginX);
        const endRow = Math.min(layer.height, firstRow + MAP_CHUNK_TILES + marginY);

        for (let row = Math.max(0, firstRow - marginY); row < endRow; row++) {
            for (let col = Math.max(0, firstCol - marginX); col < endCol; col++) {
                const gid = layer.data[(row * layer.width) + col];
                const tileInfo = getTileData(gid, tilesets);
                const img = tileInfo && globalImages[tileInfo.tilesetName];
                if (!img) continue;

                chunkCtx.drawImage(
                    img,
                    (tileInfo.localId % tileInfo.columns) * tileW,
                    Math.floor(tileInfo.localId / tileInfo.columns) * tileH,
                    tileW, tileH,
                    (((col - firstCol) * tileW) + offsetX) * SCALE,
                    (((row - firstRow) * tileH) + offsetY) * SCALE,
                    tileW * SCALE, tileH * SCALE
                );
                isEmpty = false;
            }
        }
    });
    return isEmpty ? null : chunk;
}

function getMapChunk(chunkCol, chunkRow, isForeground) {
    const key = `${chunkCol},${chunkRow},${isForeground}`;
    if (!mapChunks.has(key)) mapChunks.set(key, paintMapChunk(chunkCol, chunkRow, isForeground));
    return mapChunks.get(key);
}

// Calls visit(chunkCol, chunkRow) for the chunks inside a screen-sized view,
// plus a margin of extra chunks. Stops early when visit returns true.
function visitMapChunks(viewX, viewY, margin, visit) {
    const size = getMapChunkSize();
    const lastCol = Math.min(Math.ceil(globalMapData.width / MAP_CHUNK_TILES) - 1, Math.floor((viewX + canvas.width) / size) + margin);
    const lastRow = Math.min(Math.ceil(globalMapData.height / MAP_CHUNK_TILES) - 1, Math.floor((viewY + canvas.height) / size) + margin);
    for (let row = Math.max(0, Math.floor(viewY / size) - margin); row <= lastRow; row++) {
        for (let col = Math.max(0, Math.floor(viewX / size) - margin); col <= lastCol; col++) {
            if (visit(col, row)) return;
        }
    }
}

function drawMap(isForeground) {
    const size = getMapChunkSize();
    visitMapChunks(CAMERA_OFFSET_X, CAMERA_OFFSET_Y, 0, (col, row) => {
        const chunk = getMapChunk(col, row, isForeground);
        if (chunk) ctx.drawImage(chunk, Math.floor((col * size) - CAMERA_OFFSET_X), Math.floor((row * size) - CAMERA_OFFSET_Y));
    });
}

// Paints at most one nearby chunk per frame, so walking never has to wait.
function prepareNextMapChunk() {
    visitMapChunks(CAMERA_OFFSET_X, CAMERA_OFFSET_Y, 1, (col, row) => {
        for (const isForeground of [false, true]) {
            if (mapChunks.has(`${col},${row},${isForeground}`)) continue;
            getMapChunk(col, row, isForeground);
            return true;
        }
        return false;
    });
}

// Paints everything the intro camera passes over while the loading bar is up.
function prepareStartingMapChunks() {
    const viewX = ((playerX + (PLAYER_WIDTH / 2)) * SCALE) - (canvas.width / 2);
    const endY = ((playerY + (PLAYER_HEIGHT / 2)) * SCALE) - (canvas.height / 2);
    for (const viewY of [getIntroCameraStartY(), endY]) {
        visitMapChunks(viewX, viewY, 0, (col, row) => {
            getMapChunk(col, row, false);
            getMapChunk(col, row, true);
        });
    }
}

init().catch((error) => {
    console.error('[Loading] The game could not start:', error);
    LoadingScreen.fail("Couldn't load the map. Please refresh the page.");
});