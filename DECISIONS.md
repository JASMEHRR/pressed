# Decisions

- **Real photo first, drawing as fallback.** Tap an outline and the photo is cut out and creases are softened on the device. Drawings stay for pieces without a good photo. Undo: remove `cutPhoto()` in `src/app.js`.
- **No AI model in the browser.** Type is one tap and colour is one tap, which is faster than a 26 MB or larger download.
- **Everything stays on the device (IndexedDB).** No accounts, no server bill. Backup is a JSON file.
- **Planner rules:** tops once, bottoms up to 3 days, layers and shoes without limit, first use of any piece costs extra so it reuses what is already packed. See `src/planner.js`.
- **GitHub Pages** for hosting: free, and there is nothing to build.
- **Installable and offline (`sw.js`, `app.webmanifest`).** Network first, so updates arrive at once when online. Undo: delete both and the last line of `src/app.js`.
- **The example clothes are the owner's real ones, at his request.** Real trip dates and plans never go in this repo; they are opened from a backup file.

## Rebuild around the trip
These replace the older notes above about drawings, no model and the old planner rules.
- **Trip first.** The first screen asks place, dates and plan. It works with an empty wardrobe and gives a full list of what to bring.
- **Only real clothes in the wardrobe.** Missing pieces show as separate suggestions with a reason. Drawn garments (`garment.js`) are gone.
- **Real shape, real cloth.** Photos are cut out, lit evenly and creases calmed. No reshaping, because that looked fake.
- **A small model on the device (SlimSAM, about 27 MB, only when adding photos).** Tracing by hand stays as the fallback. Undo: always call `hand('')` in `photoSheet()`.
- **Ask when a place name is unclear.** "Manali" matches two towns, so the site asks. Well-known regions such as Goa point at their main town, because the place search only knows towns.
- **The service worker adds isolation headers** so the cutter can use several cores. They apply from the second visit.
- **Outfits use only the clothes given.** No "leave at home" list. Unused pieces get a ready outfit under More outfits. Missing things are asked as a question with a photo upload (owner's request, Dec 2026).
- **Main address is Vercel (pressed-wardrobe.vercel.app), free plan.** It sends the isolation headers itself, so photo cutting is fast from the first visit. GitHub Pages stays up as a copy, so wardrobes saved there are not lost.
