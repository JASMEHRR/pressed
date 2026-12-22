# Decisions

- **Real photo first, drawing as fallback.** Tap an outline and the photo is cut out and creases are softened on the device. Drawings stay for pieces without a good photo. Undo: remove `cutPhoto()` in `src/app.js`.
- **No AI model in the browser.** Type is one tap and colour is one tap, which is faster than a 26 MB or larger download.
- **Everything stays on the device (IndexedDB).** No accounts, no server bill. Backup is a JSON file.
- **Planner rules:** tops once, bottoms up to 3 days, layers and shoes without limit, first use of any piece costs extra so it reuses what is already packed. See `src/planner.js`.
- **GitHub Pages** for hosting: free, and there is nothing to build.
- **Installable and offline (`sw.js`, `app.webmanifest`).** Network first, so updates arrive at once when online. Undo: delete both and the last line of `src/app.js`.
- **The example clothes are the owner's real ones, at his request.** Real trip dates and plans never go in this repo; they are opened from a backup file.
