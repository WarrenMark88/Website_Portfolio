// ============================================================
// LOADING SCREEN + TITLE BACKDROP
// A pixel-art scene of Warren riding along the coast. It covers the map while
// it loads, stays as the backdrop of the title screen, and then slides up out
// of view as the camera tilts down to the map.
//
// The art is designed on a 240x120 grid. Each art pixel is drawn as a block of
// real screen pixels, so the art stays chunky but can move in small steps.
//
// script.js uses it like this:
//     LoadingScreen.start({ riderSrc: 'PortfolioProject/Warren_Bike.png' });
//     LoadingScreen.setProgress(0.5);          // 0 to 1
//     await LoadingScreen.finish();           // hides the bar, keeps the scene
//     LoadingScreen.setLift(120);              // px the scene has moved up
//     LoadingScreen.remove();                  // stops and deletes the scene
//     LoadingScreen.fail('Message');           // shows an error instead
// ============================================================

window.LoadingScreen = (() => {
    // Art size. The 1200x600 screen shows it at 5x, so Warren's 32-pixel bike
    // frame is 160px tall.
    const W = 240;
    const H = 120;
    // Grass hanging below the screen edge. It hides the seam between the scene
    // and the map while the camera tilts down. Matches #loading-canvas in CSS.
    const OVERHANG = 6;
    // Keeps the bar on screen for at least this long so it never flashes.
    const MIN_VISIBLE_MS = 1500;
    // Time for the bar to finish filling before it is hidden.
    const BAR_SETTLE_MS = 450;

    // Layout rows in art pixels.
    const HORIZON_Y = 74;
    const OCEAN_BOTTOM = 82;
    const FIELD_TOP = 85;
    const GROUND_Y = 92;           // Where the bike wheels touch the grass.
    const TUFT_TOP = OCEAN_BOTTOM - 3;

    // Speeds in art pixels per second (further away = slower).
    const CLOUD_SPEED = [3, 5, 7];
    const TUFT_SPEED = 26;
    const FIELD_SPEED = 70;

    const RIDER = { frameW: 24, frameH: 32, row: 3, firstColumn: 6, frames: 4, frameMs: 110 };
    // The starters running behind the bike, nearest first. "behind" is measured
    // in art pixels from the middle of the bike to the middle of the Pokemon.
    const RUNNERS = [
        { name: 'Bulbasaur', behind: 30 },
        { name: 'Charmander', behind: 59 },
        { name: 'Squirtle', behind: 82 }
    ];
    const RUNNER_STEP_MS = 130;

    const SKY_BANDS = ['#58a6ec', '#68b0ee', '#7abaf0', '#8cc4f2', '#a0cff4', '#b6daf6', '#cce5f8'];
    const COLOURS = {
        horizon: '#eef6fc',
        ocean: '#3466c8',
        oceanLight: '#4d82dc',
        sparkle: '#ffffff',
        tuftLight: '#b6ec80',
        tuft: '#8fd65c',
        tuftDark: '#5fb43c',
        field: '#7cc84e',
        fieldDark: '#6ab842',
        fieldMark: '#5aa838',
        cloud: '#ffffff',
        cloudShade: '#cfe2f6'
    };

    let root, scene, sceneCtx, textEl, barFill;
    let backdrop = null;           // Sky, sea and field: everything that never moves.
    let tuftStrip = null;          // The moving grass edge, repeated side by side.
    let rider = null;
    let unit = 5;                  // Real pixels per art pixel.
    let time = 0;                  // Seconds of animation shown so far.
    let startedAt = 0;
    let lastTime = 0;
    let rafId = 0;
    let isRunning = false;
    let isPanelVisible = true;
    let clouds = [];
    let fieldMarks = [];
    let sparkles = [];
    let shownProgress = 0;
    let targetProgress = 0;

    // Seeded random so the scenery looks the same on every visit.
    let seed = 20250;
    function random() {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        return seed / 0x7fffffff;
    }

    // Rounds a position to a real screen pixel instead of a whole art pixel.
    // This is what makes the motion glide while every edge stays sharp.
    function snap(value) {
        return Math.round(value * unit) / unit;
    }

    function wrap(value, size) {
        return ((value % size) + size) % size;
    }

    function makeSprite(width, height, paint) {
        const sprite = document.createElement('canvas');
        sprite.width = width;
        sprite.height = height;
        paint(sprite.getContext('2d'));
        return sprite;
    }

    // Filled circle made of whole pixels (canvas arcs would be blurry).
    function pixelCircle(context, cx, cy, r) {
        for (let y = -r; y <= r; y++) {
            const half = Math.floor(Math.sqrt(r * r - y * y));
            context.fillRect(cx - half, cy + y, half * 2 + 1, 1);
        }
    }

    // Draws a cloud once into its own small canvas, shading underneath.
    function makeCloud(blobs) {
        const width = Math.max(...blobs.map(([x, , r]) => x + r)) + 2;
        const height = Math.max(...blobs.map(([, y, r]) => y + r)) + 4;
        return makeSprite(width, height, (context) => {
            context.fillStyle = COLOURS.cloudShade;
            blobs.forEach(([x, y, r]) => pixelCircle(context, x, y + 2, r));
            context.fillStyle = COLOURS.cloud;
            blobs.forEach(([x, y, r]) => pixelCircle(context, x, y, r));
        });
    }

    function paintBackdrop(context) {
        // Sky, with a checkerboard dither between bands like the original games.
        const bandHeight = Math.ceil(HORIZON_Y / SKY_BANDS.length);
        SKY_BANDS.forEach((colour, index) => {
            const top = index * bandHeight;
            context.fillStyle = colour;
            context.fillRect(0, top, W, bandHeight);
            if (index > 0) {
                context.fillStyle = SKY_BANDS[index - 1];
                for (let x = 0; x < W; x += 2) context.fillRect(x, top, 1, 1);
                for (let x = 1; x < W; x += 2) context.fillRect(x, top + 1, 1, 1);
            }
        });

        // Sea.
        context.fillStyle = COLOURS.horizon;
        context.fillRect(0, HORIZON_Y, W, 2);
        context.fillStyle = COLOURS.ocean;
        context.fillRect(0, HORIZON_Y + 2, W, OCEAN_BOTTOM - HORIZON_Y);
        context.fillStyle = COLOURS.oceanLight;
        context.fillRect(0, HORIZON_Y + 2, W, 1);
        context.fillRect(0, HORIZON_Y + 5, W, 1);

        // Field.
        context.fillStyle = COLOURS.field;
        context.fillRect(0, FIELD_TOP, W, H - FIELD_TOP);
        context.fillStyle = COLOURS.fieldDark;
        context.fillRect(0, H - 12, W, 12);

        // Ragged blades hanging over the map's treetops.
        for (let x = 0; x < W; x++) {
            const length = 1 + Math.floor(random() * (OVERHANG - 1));
            context.fillStyle = COLOURS.fieldDark;
            context.fillRect(x, H, 1, length);
            context.fillStyle = COLOURS.fieldMark;
            context.fillRect(x, H + length, 1, 1);
        }
    }

    // Jagged tuft line on the far edge of the field.
    function paintTufts(context) {
        for (let x = 0; x < W; x++) {
            const top = OCEAN_BOTTOM - Math.floor(random() * 4) - TUFT_TOP;
            context.fillStyle = COLOURS.tuftLight;
            context.fillRect(x, top, 1, 1);
            context.fillStyle = COLOURS.tuft;
            context.fillRect(x, top + 1, 1, FIELD_TOP - TUFT_TOP - top - 1);
        }
        context.fillStyle = COLOURS.tuftDark;
        context.fillRect(0, FIELD_TOP - TUFT_TOP, W, 1);
    }

    function buildScenery() {
        const shapes = [
            [[8, 9, 6], [16, 6, 7], [25, 9, 6], [32, 11, 4]],
            [[6, 6, 4], [12, 4, 5], [19, 6, 4]],
            [[10, 12, 8], [21, 8, 10], [33, 11, 8], [43, 14, 5], [5, 15, 4]],
            [[5, 5, 4], [11, 4, 4]],
            [[9, 10, 7], [19, 7, 8], [29, 10, 6]]
        ];
        const placements = [
            { x: 14, y: 14, depth: 1 },
            { x: 72, y: 6, depth: 0 },
            { x: 132, y: 20, depth: 2 },
            { x: 186, y: 9, depth: 0 },
            { x: 208, y: 38, depth: 1 }
        ];
        clouds = placements.map((place, index) => ({
            sprite: makeCloud(shapes[index]),
            x: place.x,
            y: place.y,
            speed: CLOUD_SPEED[place.depth]
        }));

        backdrop = makeSprite(W, H + OVERHANG, paintBackdrop);
        tuftStrip = makeSprite(W, FIELD_TOP - TUFT_TOP + 1, paintTufts);

        // Short darker dashes in the field that rush past to show speed.
        // Closer marks move faster (simple perspective).
        fieldMarks = Array.from({ length: 34 }, () => {
            const y = FIELD_TOP + 3 + Math.floor(random() * (H - FIELD_TOP - 4));
            const nearness = (y - FIELD_TOP) / (H - FIELD_TOP);
            return {
                x: random() * W,
                y,
                length: 2 + Math.floor(random() * 4),
                speed: FIELD_SPEED * (0.35 + nearness)
            };
        });

        sparkles = Array.from({ length: 14 }, (_, index) => ({
            x: random() * W,
            y: HORIZON_Y + 2 + Math.floor(random() * (OCEAN_BOTTOM - HORIZON_Y - 3)),
            phase: index * 1.7
        }));
    }

    function drawClouds() {
        clouds.forEach((cloud) => {
            const width = cloud.sprite.width;
            const x = wrap(cloud.x + width - cloud.speed * time, W + width) - width;
            sceneCtx.drawImage(cloud.sprite, snap(x), cloud.y);
        });
    }

    function drawSparkles() {
        sceneCtx.fillStyle = COLOURS.sparkle;
        sparkles.forEach((sparkle) => {
            // Fade in and out rather than popping on and off.
            const glow = (Math.sin(time * 3 + sparkle.phase) - 0.4) / 0.4;
            if (glow <= 0) return;
            sceneCtx.globalAlpha = Math.min(1, glow);
            sceneCtx.fillRect(snap(wrap(sparkle.x - time * 4, W)), sparkle.y, 2, 1);
        });
        sceneCtx.globalAlpha = 1;
    }

    function drawGrass() {
        const x = -snap(wrap(TUFT_SPEED * time, W));
        sceneCtx.drawImage(tuftStrip, x, TUFT_TOP);
        sceneCtx.drawImage(tuftStrip, x + W, TUFT_TOP);

        sceneCtx.fillStyle = COLOURS.fieldMark;
        fieldMarks.forEach((mark) => {
            const markX = wrap(mark.x + mark.length - mark.speed * time, W + mark.length) - mark.length;
            sceneCtx.fillRect(snap(markX), mark.y, mark.length, 1);
        });
    }

    function drawRider() {
        if (!rider || !rider.complete || !rider.naturalWidth) return;
        const frame = Math.floor((time * 1000) / RIDER.frameMs) % RIDER.frames;
        const x = Math.round(W * 0.56);
        const y = GROUND_Y - RIDER.frameH;
        // Soft shadow under the wheels.
        sceneCtx.fillStyle = COLOURS.fieldDark;
        sceneCtx.fillRect(x + 2, GROUND_Y - 1, RIDER.frameW - 4, 2);
        sceneCtx.drawImage(
            rider,
            (RIDER.firstColumn + frame) * RIDER.frameW, RIDER.row * RIDER.frameH,
            RIDER.frameW, RIDER.frameH,
            x, y, RIDER.frameW, RIDER.frameH
        );
    }

    function drawRunners() {
        if (!window.FollowerSprites) return;
        const bikeCentre = Math.round(W * 0.56) + RIDER.frameW / 2;
        RUNNERS.forEach(({ name, behind }, index) => {
            if (!window.FollowerSprites.has(name)) return;
            const x = bikeCentre - behind;
            // Every other one starts on the opposite foot.
            const step = (Math.floor((time * 1000) / RUNNER_STEP_MS) + index) % 2;
            sceneCtx.fillStyle = COLOURS.fieldDark;
            sceneCtx.fillRect(x - 7, GROUND_Y - 1, 14, 2);
            window.FollowerSprites.draw(sceneCtx, name, 'RIGHT', step, x, GROUND_Y, 1);
        });
    }

    function updatePanel(dt) {
        // Ease the bar toward the real progress so it never jumps.
        shownProgress += (targetProgress - shownProgress) * (1 - Math.exp(-7 * dt));
        barFill.style.transform = `scaleX(${shownProgress.toFixed(4)})`;
        const text = `LOADING${'.'.repeat(Math.floor(time * 2.5) % 4)}`;
        if (textEl.textContent !== text) textEl.textContent = text;
    }

    function drawFrame(now) {
        if (!isRunning) return;
        // Adding up short steps (instead of reading the clock) means a slow
        // frame while loading pauses the scene briefly rather than making it
        // jump. The first frame can be stamped before start(), hence the max.
        const dt = lastTime ? Math.min(0.05, Math.max(0, (now - lastTime) / 1000)) : 0;
        lastTime = now;
        time += dt;

        sceneCtx.setTransform(unit, 0, 0, unit, 0, 0);
        sceneCtx.clearRect(0, H, W, OVERHANG);
        sceneCtx.drawImage(backdrop, 0, 0);
        drawClouds();
        drawSparkles();
        drawGrass();
        drawRunners();
        drawRider();
        if (isPanelVisible) updatePanel(dt);

        rafId = requestAnimationFrame(drawFrame);
    }

    // One art pixel must be a whole number of real pixels to stay even.
    function resizeScene() {
        if (!scene) return;
        unit = Math.min(10, Math.max(5, Math.ceil(5 * (window.devicePixelRatio || 1))));
        scene.width = W * unit;
        scene.height = (H + OVERHANG) * unit;
        sceneCtx.imageSmoothingEnabled = false;
    }

    function start({ riderSrc } = {}) {
        root = document.getElementById('loading-screen');
        scene = document.getElementById('loading-canvas');
        textEl = document.getElementById('loading-text');
        barFill = document.getElementById('loading-bar-fill');
        if (!root || !scene) return;

        sceneCtx = scene.getContext('2d');
        resizeScene();
        window.addEventListener('resize', resizeScene);

        if (riderSrc) {
            rider = new Image();
            rider.src = riderSrc;
        }
        buildScenery();
        startedAt = performance.now();
        isRunning = true;
        rafId = requestAnimationFrame(drawFrame);
    }

    function setProgress(fraction) {
        targetProgress = Math.max(targetProgress, Math.min(1, fraction));
    }

    // Fills the bar and fades it out. The scene itself keeps playing.
    function finish() {
        setProgress(1);
        const remaining = Math.max(0, MIN_VISIBLE_MS - (performance.now() - startedAt));
        return new Promise((resolve) => {
            setTimeout(() => {
                if (root) root.classList.add('loading-done');
                isPanelVisible = false;
                resolve();
            }, remaining + BAR_SETTLE_MS);
        });
    }

    function setLift(pixels) {
        if (root) root.style.transform = `translate3d(0, ${-pixels}px, 0)`;
    }

    function remove() {
        isRunning = false;
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resizeScene);
        if (root) root.remove();
        root = null;
        scene = null;
    }

    function fail(message) {
        if (!root) return;
        // Stop the panel updates so they cannot overwrite the message.
        isPanelVisible = false;
        root.classList.add('loading-failed');
        textEl.textContent = message;
    }

    return { start, setProgress, finish, setLift, remove, fail };
})();
