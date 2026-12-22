# Pressed

Enter where you are going, your dates and your plan. Pressed gives you an outfit for every part of every day, made from the clothes you added. If something would help, it asks whether you have it.

Live: https://pressed-wardrobe.vercel.app/

- Free, no login. Clothes, photos and plans stay in your browser, unless you tap Iron it on a piece.
- Weather comes from [Open-Meteo](https://open-meteo.com). Only the place name, its coordinates and your dates are sent.
- No build step: plain HTML, CSS and JavaScript modules.

## How it decides
1. `src/weather.js` gets the temperature hour by hour: the live forecast up to about two weeks ahead, or the average of the last three years on the same dates.
2. `src/plan-text.js` reads a pasted plan ("Fri 25, 7 PM Dinner") into timed activities with simple rules. No AI.
3. `src/planner.js` splits each day into parts, works out how warm the outfit must be, and picks clothes. Warmth uses clo values rounded from the ISO 9920 and ASHRAE 55 garment tables. Puffer, coat and leather are estimates.
4. It also scores colours, formality and how many pieces you carry. Outfits use only what you added. Anything that would help becomes a question.

## Photos
Backgrounds are removed on your own device, by two free models that work together.
- [SlimSAM](https://github.com/czg1225/SlimSAM) works out which thing in the photo is the garment, from a tap. About 27 MB, first photo only.
- [BiRefNet lite](https://huggingface.co/onnx-community/BiRefNet_lite-ONNX) then draws the exact edge. About 109 MB, first photo only. It needs about 2 GB of memory, so it runs on computers. Phones use the first model alone.

BiRefNet lite is not used alone because it cannot know which thing you mean. On 12 real bedroom photos, one tap each, against outlines checked by hand (extra background plus missing cloth, as a share of the garment):

| Method | Wrong area |
|---|---|
| SlimSAM, as it was before | 11.1% |
| BiRefNet lite alone | 22.2% |
| SlimSAM with the new clean-up (phones) | 8.8% |
| Both together (computers) | 6.2% |

You can still tap to fix a cut, or trace by hand. The original photo is kept, so a cut-out can be fixed later.

### Iron it
Iron it sends one cut-out, never the room behind it, to a free public [Hugging Face Space](https://huggingface.co/spaces/prithivMLmods/Qwen-Image-Edit-2511-LoRAs-Fast) and brings back an ironed picture. The Space is run by its author, not by this project. It uses a sped-up community build of [Qwen Image Edit 2511](https://huggingface.co/Qwen/Qwen-Image-Edit-2511) (Apache 2.0). Qwen's own Space asks for more time per picture than free accounts get.
- Your own photo is always kept next to the ironed one, because the model can change small print such as neck labels.
- Without an account you get a few tries a day. A free Hugging Face read token gives more. It stays in your browser and goes only to huggingface.co, which swaps it for a one-day pass for that one Space.
- The colours are matched back to your photo, and a picture that no longer looks like the same garment is refused.

## Run it
`node tools/test.mjs` checks the planner, the cut-out joining and the ironing client. `node tools/look.mjs` opens the site in Chrome at three widths. Serve the folder with any static server.

## Credits
See `vendor/README.md` for the bundled model and runtime. Fonts: Familjen Grotesk and Figtree, SIL Open Font License. Ideas on outfit scoring came from studying [Vestiq](https://github.com/kamil-kucharski/vestiq) and [Sardrobe](https://github.com/omarkawach/sardrobe); no code was copied.

The clothes shown on the site are the author's own. Please do not reuse those photos.
