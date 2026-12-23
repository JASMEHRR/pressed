# Pressed

Enter where you are going, your dates and your plan. Pressed gives you an outfit for every part of every day, made from the clothes you added. If something would help, it asks whether you have it.

Live: https://pressed-wardrobe.vercel.app/

- Free, and no sign-in needed. Clothes, photos and plans then stay in your browser, unless you tap Iron it on a piece. Sign in with Google if you want the same wardrobe on every phone and laptop.
- Weather comes from [Open-Meteo](https://open-meteo.com). Only the place name, its coordinates and your dates are sent.
- No build step: plain HTML, CSS and JavaScript modules.

## What it does
- **Outfits** for each part of each day, from the hourly weather: rain, wind on a scooter, a temple, a dressy evening. Swap a piece, ask for other ideas while keeping one piece on, or change only the evening. What you choose stays.
- **Several places in one trip**, or a week at home. The forecast is checked again by itself, and only days that really changed get new outfits.
- **Adding clothes quickly:** many photos at once, several pieces from one photo, paste or drop, or just type "3 white T-shirts, blue jeans".
- **A packing list you can edit.** Your changes are kept for the next trip. It also covers the last checks before you leave, and packing again to come home.
- **Sharing:** a picture of the outfits, plain text, a calendar file with a reminder to pack, print, or a link that gives a friend the same trip to plan with their own clothes.
- **More than one person** on a device, earlier trips, and what you wore against what stayed in the bag.
- **Backups** in one file, with everyone, every trip and the original photos.
- **An optional account.** The same clothes, trips and lists on every device, also after changes on two of them without internet.

What was built and what was left out on purpose is in `DECISIONS.md`.

## How it decides
1. `src/weather.js` gets the temperature hour by hour: the live forecast up to about two weeks ahead, or the average of the last three years on the same dates.
2. `src/plan-text.js` reads a pasted plan ("Fri 25, 7 PM Dinner") into timed activities with simple rules. No AI.
3. `src/planner.js` splits each day into parts, works out how warm the outfit must be, and picks clothes. Warmth uses clo values rounded from the ISO 9920 and ASHRAE 55 garment tables. Puffer, coat and leather are estimates. `src/bag.js` decides what goes in the bag and what is worn on the way, and what it weighs.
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

Lamp light is measured from the pale things around the garment and mostly taken out, so grey cloth stays grey and blue jeans stay blue.

You can still tap to fix a cut, or trace by hand. The original photo is kept, so a cut-out can be fixed later.

### Iron it
Iron it sends one cut-out, never the room behind it, to a free public [Hugging Face Space](https://huggingface.co/spaces/prithivMLmods/Qwen-Image-Edit-2511-LoRAs-Fast) and brings back an ironed picture. The Space is run by its author, not by this project. It uses a sped-up community build of [Qwen Image Edit 2511](https://huggingface.co/Qwen/Qwen-Image-Edit-2511) (Apache 2.0). Qwen's own Space asks for more time per picture than free accounts get.
- Your own photo is always kept next to the ironed one, because the model can change small print such as neck labels.
- Without an account you get a few tries a day. A free Hugging Face read token gives more. It stays in your browser and goes only to huggingface.co, which swaps it for a one-day pass for that one Space.
- The colours are matched back to your photo, and a picture that no longer looks like the same garment is refused.

## Signing in
It is optional. `src/config.js` names the Firebase project behind it, and with an empty key there is no login and nothing else changes. The copy on GitHub Pages has none, because a login belongs to one address.
- Google says who somebody is, and a private box in Firestore keeps what they have. Plain requests, no library (`src/cloud.js`). The page Google sends people back to is `signin.html`.
- One packed document per person holds clothes, trips and lists. Every cut-out is a document of its own, named after a hash of the picture. The full photos never leave the device.
- `src/merge.js` puts two devices together, starting from the copy both last agreed on. What changed on one side is taken from that side, and a piece that was removed on one device but changed on the other stays.
- `src/sync.js` decides when to fetch and send. It never counts something as removed only because a copy is missing or old, and it waits while somebody is in the middle of something.
- `firestore.rules` lets nobody but the Google login a box belongs to open it.
- For a copy of your own: make a Firebase project, switch on Google sign-in with `https://your.address/signin.html` as a redirect address, add `your.address` to the authorised domains, make a Firestore database, deploy the rules and indexes, and fill in `src/config.js`.

## Run it
Serve the folder with any static server.
- `npm test` checks the planner, the list reader, sharing, the cut-out joining, the ironing client, and joining two devices. No internet needed.
- `node tools/account.mjs [stories] [first]` runs many random stories with 2 or 3 devices, dropped lines and closed tabs, and checks that nothing is lost.
- `node tools/use.mjs [part ...]` uses the app like a visitor at phone and desktop size, with stand-ins for the weather, the photo cutter and Google.
- `node tools/look.mjs` opens every page at three widths and saves screenshots.
- `node tools/photos.mjs <folder>` runs the real photo cutter on your own photos.

## Credits
See `vendor/README.md` for the bundled model and runtime. Fonts: Familjen Grotesk and Figtree, SIL Open Font License. Ideas on outfit scoring came from studying [Vestiq](https://github.com/kamil-kucharski/vestiq) and [Sardrobe](https://github.com/omarkawach/sardrobe); no code was copied.

The clothes shown on the site are the author's own. Please do not reuse those photos.
