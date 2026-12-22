# Pressed

Turn photos of your clothes into clean, ironed-looking pictures, plan an outfit for every day of a trip, and pack only what you will wear.

- Free, no login. Photos and wardrobe stay in your browser.
- Weather comes from [Open-Meteo](https://open-meteo.com). Only the place name, its coordinates and your dates are sent.
- No build step: plain HTML, CSS and JavaScript modules.

## How the pictures work
Tap around the piece in your photo. The browser cuts it out, evens the light and softens creases (`src/image.js`). Deep folds still show, so lay clothes flat. No good photo? Skip the outline and `src/garment.js` draws the piece from its type, fabric, colour and logo.

## Run it
Serve this folder with any static server. `node tools/test.mjs` checks the planner.

Fonts: Familjen Grotesk and Figtree, SIL Open Font License (see `fonts/`).

The clothes shown on the site are the author's own. Please do not reuse those photos.
