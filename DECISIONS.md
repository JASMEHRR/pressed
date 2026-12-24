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

## Cleaner edges and Iron it (23 Dec 2026)
- **BiRefNet lite was added next to SlimSAM, not in place of it.** Asked for as a swap. Alone it was twice as wrong on the owner's 12 photos (22.2% against 11.1%), because it keeps the bed, a foot or a second garment. SlimSAM says which object, BiRefNet draws the edge: 6.2%. Undo: make `strong()` in `src/cut.js` return false.
- **Computers only for BiRefNet.** It needs about 2 GB in a tab. Phones get the improved SlimSAM cut. If a page dies while it works, that device leaves it alone for a week.
- **Its weights come from Hugging Face, pinned to one version and checked.** 109 MB is too big to keep in this repo.
- **Iron it uses a community Space, not Qwen's own.** Qwen's Space asks for 360 seconds per picture and free accounts get about 300 a day. The one used takes about 10. If it goes away, change `SPACE` in `src/iron.js` and check the inputs.
- **Only the cut-out is sent, and only on a tap.** Never the room, never by itself.
- **The original is always kept**, with a switch between My photo and Ironed. Undo an ironing: choose My photo.
- **The ironed picture is cut out by the outline that was sent**, since the garment comes back in the same place. Colours are matched one by one, so a white stripe stays white.
- **The token stays in this browser.** Not in backups, not in the private copy, removed by Clear everything.

## Features people ask for (23 Dec 2026)
Asked for by the owner: add what wardrobe and packing app users want, then stop before it gets cluttered. What they want, with counts, is in `BUILD_STATE.md`.
- **Your choices survive planning again.** The "Your wardrobe changed, plan again" banner is gone. A swap marks that outfit as chosen, and everything else is planned around it. Undo: "Choose for me" on the outfit.
- **A change moves as little as possible.** Other days keep their outfits unless a piece would be worn too often. See `planAround()`.
- **Undo instead of "are you sure".** Every swap, removal and change can be taken back from the message at the bottom.
- **A formal evening after a casual day gets its own clothes and shoes.** Otherwise one set does the whole day and only the layers change.
- **At most two accessories in an outfit, plus swimwear.** Useful ones first.
- **Big wardrobes and long trips use a shorter search** (best jackets, then best sweaters, twice), so 120 pieces for 31 days takes about a second on a laptop.
- **Several places are one trip, not several trips.** On the day somebody moves on, hours up to 12 PM use the old place and the afternoon uses the new one.
- **The forecast refreshes itself** when a saved trip is opened, online, and the last check is over 3 hours old. Only days it really changes (2.5°C or rain) are planned again, and outfits somebody chose stay.
- **°F, pounds and month-first dates** are the default only when the browser is set to US English and the clock is in a place that uses °F. Many laptops in India are set to US English. One link on the Trip page switches, and the choice is remembered.
- **A week at home** is a 7 day trip without a packing list.
- **Kinds of clothes are guessed from the outline only, no AI model.** It is sure about things with legs and asks about the rest. A small image model would add 9 to 12 MB for every visitor, and people in the reviews dislike forced AI. See `src/guess.js`.
- **Many photos land in one list** and nothing is added until the end. One photo still opens the close-up sheet.
- **A typed list can hold anything.** Clothes become pieces, the rest goes to the packing list.
- **No Android share target.** It only works for people who installed the app, and picking many photos at once already covers it.
- **Packing list changes are remembered** for the next trip in `prefs.hide` and `prefs.set`, as "two more than suggested", so they still fit a longer trip.
- **Bag weight is an estimate** and says so. A plain piece in size M has a typical weight. Words in its name about the cut and the cloth (baggy, corduroy, faux leather), and the size somebody wears, move it. Where a maker prints the weight the guess is close: baggy jeans of 800 g come out at 780. The rest of the list and the bag itself are added, because the scale at the airport weighs those too. Anybody can type a real weight, and that always counts first. No airline is named, only that 7 to 10 kg is common, because the rules change. See `src/bag.js`.
- **What somebody travels in is not in the bag.** The first outfit hangs next to the case and does not land in it, and the last one on the way home. It does not count as weight.
- **A leather jacket is never packed.** Folded leather creases, faux leather too. If it comes along it is worn there and back, and it is the jacket of the first and the last outfit unless somebody chose another one. Asked for by the owner. To undo, drop `hide` in `journey()` and `leatherRides()` in `src/planner.js`.
- **A friend's link holds the place, dates and what is planned**, packed after the `#`, so it never reaches a server. Clothes and photos are never in it.
- **Several people on one device.** Each person has their own clothes, outfits, list and trips (`people` and one saved state each in `src/app.js`). A new person starts with a copy of the trip, and a change of trip asks whether it is for everyone.
- **Earlier trips are kept.** From 60 on, a new one takes the place of the oldest. Two devices put together can have more, and then none is dropped. Clothes and list changes are shared by all trips of a person. A reopened trip is planned again only when clothes were added or removed since.
- **"Wore it" is only offered from the day itself.** After the trip the page says what stayed in the bag. No charts and no cost per wear.
- **A backup holds everyone, every trip and the original photos.** Opening one saves the new wardrobe first and removes the old one after, and says beforehand what it replaces.
- **The backup reminder is one line on the Wardrobe page** from five pieces on, and goes away for 60 days after a backup. No pop-ups.
- **A saved copy that cannot be read is never overwritten.** It is kept under `rescue` and can be saved as a file.
- **One picture per outfit.** When the evening uses the same clothes, the day shows them once with both times beside it. The phone page of the example trip went from 9,600 to 7,200 pixels.
- **The shared picture draws each piece of a day once** and says when a jacket goes on. It used to stop at two outfits a day, so a third one was missing.
- **Lamp light is taken out of new photos** (`daylight` in `src/image.js`). It is measured from pale things around the garment, removes yellow only, and only two thirds of it. On the 12 test photos the right colour name went from 8 to 11. To undo, drop the call in `finish`.
- **Changing a jacket or sweater changes it for the whole day**, unless one part of the day is picked in the same box.
- **The travel tip is a swap.** When the first outfit already has a jacket, the tip says which one to wear instead and counts only the difference (`journey` in `src/bag.js`).
- **The line under an outfit admits when it is too thin.** A sweater is called warm enough only when it is within about 4 degrees of what the hour needs, otherwise it says cool or cold and that a layer would help (`why` in `src/planner.js`).
- **Left out on purpose:** a social feed, shopping links, cost per wear, AI try-on, live shared lists, sports outfits, splitting between two bags. Each adds a screen, and hardly anybody asked for them. Accounts were on this list until the owner asked for a login, see below.

## You decide what goes where (24 Dec 2026)
Asked for by the owner: the site cannot know what somebody takes or wears.
- **Every line on the Pack page has a choice**: In bag, On me, or Not taking. The planner only makes the first suggestion, and a choice always wins, also over the leather rule. Kept per trip (`put`), and carried between devices.
- **Clothes no outfit uses are listed under Not taking**, so any piece can come along. Taking one, or moving one between bag and body, leaves the outfits alone. Not taking a piece that is in an outfit plans that outfit again, with Undo.
- **The way home has its own choice**, because people travel back in something else.

## Adding from a shop's page (23 Dec 2026)
- **A screenshot, not a barcode.** No free service turns the code on a clothing label into a picture reliably. Shops also block apps from reading their pages, but anybody can take a screenshot.
- **The same Add photos button.** `src/shot.js` sees that a picture is a drawn page (one exact white, grey or black over a good part of it) and takes the largest photo in it. None of the 12 real test photos was mistaken for a page. "Use the whole picture" undoes a wrong guess.
- **Only the product picture is kept**, never the rest of the page, which can show a delivery address.
- **A shop's picture is not ironed or relit**, and the edge tool stays off, because it would take in the model too.
- **The kind is asked, not guessed.** The outline of clothes on a person looked like trousers.
- **The name is pasted, not read from the picture.** Phones can copy text from a screenshot. Reading it here would need a text reader of a few MB, which is not added yet. Undo all of this: let `shopPart` return null.

## The login (23 Dec 2026)
Asked for by the owner: a login, with Google.
- **It is optional.** Everything works without one, as before. The login code is only loaded where a login exists. Undo: empty `key` in `src/config.js`.
- **Google only, no passwords.** Nothing to forget, nothing to leak, no emails to send. Google is asked for the email address only, because the app has no use for a name. The first real sign-in showed that Google passes on the name and picture all the same, so the page says so.
- **Its own free Firebase project**, `pressed-wardrobe`, with its database in Mumbai. Not shared with another app, so a mistake in one cannot open the other. The free plan has no card, so it can run out for a day but never cost money: about 50,000 reads and 20,000 writes a day, and 1 GB in all. Somebody who really wants to could fill it. Then saving to accounts stops, and everything on the devices still works. The project sits inside the owner's own personal Google organisation, because the ordinary number of projects was used up.
- **No Firebase library.** It would need a popup, and the headers that make photo cutting fast block those. So the whole page goes to Google and comes back to `signin.html`, and six kinds of plain requests do the rest. What somebody had typed about a trip is still there afterwards.
- **The full photos stay on the device.** They show the room. Only the cut-outs go up, so an account also stays small. The backup file still has everything.
- **This device wins when two devices changed the same thing**, but nothing that was added is dropped, and a change beats a removal. The picture on show and the photo behind it always come from the same device, and a new photo beats ironing the old one.
- **A picture that is too big for an account is made smaller**, only when it is about to be saved there. One that cannot be made smaller stays on its device, and the piece is saved without it.
- **A device with clothes on it asks before it is put together with an account.** "Not now" signs out again and changes nothing.
- **Signing out clears the device**, because it may not be the owner's. "Keep a copy here" is next to it, and comes first when the last changes are not saved yet.
- **Clear everything also empties the account**, and says so. Deleting the account leaves the device as it is. When deleting stops halfway, that is remembered and finished later, and the page does not say it is deleted before it is.
- **Something new from another device waits** while a window is open, a form is half filled in, or Undo is still offered. A tab that waits asks the account nothing, so forgotten tabs do not use up the free plan.
- **The copy on GitHub Pages and the owner's private copy have no login.**
- **A stricter content policy** in `vercel.json` says which servers the page may talk to, now that a sign-in is kept in the browser. `tools/serve.mjs` sends the same headers in the checks.
