// ============================================================
// POKEMON THAT WALK BEHIND WARREN
// Used by the bike scene (loading-screen.js) and by the map (script.js).
//
// Each picture is one row of 32x32 frames: down, down, up, up, left, left.
// The solid background colour is removed here, and the left frames are flipped
// to make the right ones. If a picture is missing, that Pokemon is not shown.
// ============================================================

window.FollowerSprites = (() => {
    const FRAME = 32;
    const FILES = {
        Bulbasaur: 'assets/bulbasaur.png',
        Charmander: 'assets/charmander.png',
        Squirtle: 'assets/squirtle.png'
    };
    const ROWS = { DOWN: 0, UP: 1, LEFT: 2, RIGHT: 3 };
    const sheets = {};

    // Builds a sheet with one row per direction and two walking frames in each.
    function buildSheet(img) {
        const strip = document.createElement('canvas');
        strip.width = FRAME * 6;
        strip.height = FRAME;
        const stripCtx = strip.getContext('2d', { willReadFrequently: true });
        stripCtx.drawImage(img, 0, 0);

        const pixels = stripCtx.getImageData(0, 0, strip.width, strip.height);
        const data = pixels.data;
        const [r, g, b] = data;
        let feet = FRAME;
        for (let i = 0; i < data.length; i += 4) {
            if (data[i] === r && data[i + 1] === g && data[i + 2] === b) data[i + 3] = 0;
            else if (data[i + 3] > 0) feet = Math.floor(i / 4 / strip.width) + 1;
        }
        stripCtx.putImageData(pixels, 0, 0);

        const image = document.createElement('canvas');
        image.width = FRAME * 2;
        image.height = FRAME * 4;
        const sheetCtx = image.getContext('2d');
        for (let step = 0; step < 2; step++) {
            for (let row = 0; row < 3; row++) {
                sheetCtx.drawImage(strip, (row * 2 + step) * FRAME, 0, FRAME, FRAME, step * FRAME, row * FRAME, FRAME, FRAME);
            }
            sheetCtx.save();
            sheetCtx.translate((step + 1) * FRAME, ROWS.RIGHT * FRAME);
            sheetCtx.scale(-1, 1);
            sheetCtx.drawImage(strip, (4 + step) * FRAME, 0, FRAME, FRAME, 0, 0, FRAME, FRAME);
            sheetCtx.restore();
        }
        // "feet" is the row just under the lowest drawn pixel.
        return { image, feet };
    }

    for (const [name, src] of Object.entries(FILES)) {
        const img = new Image();
        img.onload = () => { sheets[name] = buildSheet(img); };
        img.onerror = () => console.warn(`[Follower] ${src} is missing, so ${name} will not be shown.`);
        img.src = src;
    }

    // Draws one frame with the middle of its feet at (x, y).
    function draw(target, name, facing, step, x, y, scale) {
        const sheet = sheets[name];
        if (!sheet) return;
        const size = Math.ceil(FRAME * scale);
        target.drawImage(
            sheet.image,
            step * FRAME, ROWS[facing] * FRAME, FRAME, FRAME,
            Math.floor(x - (FRAME * scale) / 2), Math.floor(y - sheet.feet * scale), size, size
        );
    }

    return { draw, has: (name) => Boolean(sheets[name]) };
})();
