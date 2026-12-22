# Pressed

Enter where you are going, your dates and your plan. Pressed gives you an outfit for every part of every day, made from the clothes you added. If something would help, it asks whether you have it.

Live: https://pressed-wardrobe.vercel.app/

- Free, no login. Clothes, photos and plans stay in your browser.
- Weather comes from [Open-Meteo](https://open-meteo.com). Only the place name, its coordinates and your dates are sent.
- No build step: plain HTML, CSS and JavaScript modules.

## How it decides
1. `src/weather.js` gets the temperature hour by hour: the live forecast up to about two weeks ahead, or the average of the last three years on the same dates.
2. `src/plan-text.js` reads a pasted plan ("Fri 25, 7 PM Dinner") into timed activities with simple rules. No AI.
3. `src/planner.js` splits each day into parts, works out how warm the outfit must be, and picks clothes. Warmth uses clo values rounded from the ISO 9920 and ASHRAE 55 garment tables. Puffer, coat and leather are estimates.
4. It also scores colours, formality and how many pieces you carry. Outfits use only what you added. Anything that would help becomes a question.

## Photos
Backgrounds are removed on your device with [SlimSAM](https://github.com/czg1225/SlimSAM). The first photo downloads about 27 MB. On a busy background you may need a tap or two to fix the cut, or you can trace by hand.

## Run it
`node tools/test.mjs` checks the planner. `node tools/look.mjs` opens the site in Chrome at three widths. Serve the folder with any static server.

## Credits
See `vendor/README.md` for the bundled model and runtime. Fonts: Familjen Grotesk and Figtree, SIL Open Font License. Ideas on outfit scoring came from studying [Vestiq](https://github.com/kamil-kucharski/vestiq) and [Sardrobe](https://github.com/omarkawach/sardrobe); no code was copied.

The clothes shown on the site are the author's own. Please do not reuse those photos.
