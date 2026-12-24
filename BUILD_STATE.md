# Build state

**Goal:** add what people actually ask wardrobe and packing apps for, in rounds, and stop when the next thing would only add clutter.
**Finish line:** every stage below is done or crossed out with a reason, `npm test` and `node tools/look.mjs` pass, the live site is checked, the private copy is rebuilt.

## What people ask for (read 23 Dec 2026)
70 App Store reviews of 8 apps (Packing List, Packr, PackParty, Pack Repeat, Whering, Acloset, PackPoint, Cladwell), reviews of 4 more, one forum thread of 17 posts. Reddit and most travel forums refuse automated reading, so they are not in here.

| Ask | People | Stage |
|---|---|---|
| Never lose my data (crashes, lost lists, new phone) | 14 | 9 |
| Reuse my list, do not start from scratch | 17 | 6, 8 |
| Outfits that do not repeat, and respect weather, colour and what I like | 15 | 1, 2 |
| Free, no paywall, no item limit | 12 | already |
| Edit the suggested list: add, remove, count, rename | 11 | 6 |
| Adding clothes is too slow | 10 | 4, 5 |
| Share a list, or pack for family | 8 | 7, 8 |
| Accessories in the outfits | 8 | 1 |
| Several places in one trip | 5 | 3 |
| See what was worn and what was not | 5 | 8 |
| Choose what to take first, then combine. Mark a piece as not for this trip | 3 | 1 |
| Before-you-leave list, reminder the day before | 3 | 6, 7 |
| Shuffle, but keep the piece I love | 3 | 2 |

## Stages
1. done: planner knows rain, who feels the cold, day and evening shoes, accessories, wash days, pieces you must take or leave out, and keeps outfits you chose
2. done: Other ideas for an outfit, change what you are doing, change for the evening only
3. done: several stops, forecast keeps itself fresh, Fahrenheit, a week at home
4. done: type your clothes, add the photo later, paste and drop, several pieces from one photo
5. done: many photos at once with the kind guessed
6. done: edit the packing list, before you leave, coming home, weight
7. done: share as a picture or text, print, calendar, send the trip to a friend
8. done: more than one person, earlier trips, what you did not wear, today
9. done: storage safety and backup reminder
10. done: one picture per outfit, shorter pages, lamp light taken out of photos, README, private copy, live check
11. done, one part unverified: an optional login with Google, the same wardrobe on every device. Live on https://pressed-wardrobe.vercel.app with the Firebase project `pressed-wardrobe`. Rules, saving, reading and deleting were tried against the real database. Unverified: a whole sign-in by a real person, because only the owner of a Google account can do that
12. done: what somebody travels in stays out of the case, a leather jacket always does, and weights by cut, cloth and size with a sheet to type real ones
13. done: adding a piece from a screenshot of a shop's page, with the name pasted from it. Tried with the real cutter on six pictures of a jacket on a model: the picture was found six times, and the cut-out is good when the whole piece is shown from the front
14. done: the person chooses for each thing whether it goes in the bag, on them, or not at all
15. todo: read the text in a screenshot or on a tag, if the owner agrees to add a text reader

## Now
Nothing in progress.

## Blocked
Stage 15 waits for a yes to downloading a text reader. Still untested: a sign-in by somebody other than the owner.

## Run and test
`npm test` (no internet), `node tools/use.mjs [part]` (uses the app like a visitor, stand-in weather and photo cutter, about two minutes for everything), `node tools/look.mjs` (three widths, screenshots in `out/look`), `node tools/photos.mjs <folder>` (the real cutter on your own photos, slow). Set `TEMP` and `TMP` to a folder on E first. Pushing to `main` deploys to Vercel.
