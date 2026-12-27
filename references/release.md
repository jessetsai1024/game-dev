# Release: putting it online without breaking it for somebody

1. [Where](#1-where)
2. [Test address and public address](#2-test-address-and-public-address)
3. [The build](#3-the-build)
4. [Upload in two steps](#4-upload-in-two-steps)
5. [Last round before "it is out"](#5-last-round-before-it-is-out)
6. [The link in a post](#6-the-link-in-a-post)
7. [The text that goes with it](#7-the-text-that-goes-with-it)

## 1. Where

Any static host does (Cloudflare Pages, Netlify, GitHub Pages, itch.io, your own server). Before you build for it, look up: largest file, number of files, which content types get compressed, whether it answers range requests, whether a missing file gives a real 404 (one host answered with the index page and status 200 until we shipped a `404.html`).

Uploading publishes. So it needs the user's yes, and so does deleting. Do it while they are there; an upload at night waits for a click that nobody makes.

## 2. Test address and public address

From the first playable hour on, give the user a link that opens on any device, never a file path or `localhost`. They test on a phone, on a sofa.

| | test build | public build |
|---|---|---|
| all levels selectable | yes | as designed; locked ones shown as "?" |
| debug entrances, invulnerability | yes | **not in the code** |
| frame times sent home | yes, and the user knows what is sent | **not in the code** |
| listed by search engines | `noindex` | yes |

Remove debug code when building, with a constant that the bundler folds, not with a switch. Progress is saved per address: after the move we were asked whether one has to clear everything before levels can be chosen. Say it before.

## 3. The build

- Every build goes into a folder named by its content (`v3f9a1c/`), cached for ever; only `index.html` is always fetched fresh.
- **Keep the last three builds online.** Somebody has the page open. When the old files vanished, levels they had not visited yet could not be loaded, while the menu already showed the new name; it looked like a bug in the menu.
- The page compares its own build id with the one online before it loads a level, and reloads itself if they differ. Name and picture of a level change together or not at all.
- Fail the build when a local function has the name of an imported one (this once made every text disappear for twenty minutes, without an error), when two asset files contain the same name, when a listed sound or model does not exist.

```bash
node scripts/preflight.mjs dist --url https://your-game.example --forbid "names,that,must,not,appear"
```

It looks for keys, personal paths, calls to paid services from the page, missing files, share tags and sizes. Give it the words that are private in your case: user names, e-mail, test addresses, names of surprises.

## 4. Upload in two steps

On a CDN the new `index.html` can be visible before all new files are, for up to two minutes. Whoever opens the page in that moment gets a hero without a body. We did.

```bash
node scripts/two_step_deploy.mjs dist https://your-game.example --keep .cache/releases -- your-upload-command {dir}
```

First everything new together with the *old* index page, then it waits until every file is there and identical, then the new index page.

## 5. Last round before "it is out"

On the public address, with the public build:

- [ ] as a first visitor on a phone-sized and a desktop-sized window: no status 400 or above, no error, a picture that looks right
- [ ] through title, menus and settings by hand, not through a debug entrance (one last run hung at once, because "computer plays" plus a later level had never been combined)
- [ ] wait 30 seconds on the title, start the computer player, choose another level, go back, play twice
- [ ] sound after the first input, with keyboard, mouse, touch and pad as that first input
- [ ] every requested address belongs to the game itself
- [ ] title, menu and result at 320 x 492, 568 x 320, 844 x 390 and on a wide screen
- [ ] the page file is under 2 MB
- [ ] the user opened it once on their own phone

Tell the user what was *not* tested, in one sentence: "Windows and Android were only checked by a program, never by a person."

## 6. The link in a post

- `og:image` and `twitter:image` need the full address (`https://...`), and `twitter:card` has to be `summary_large_image`. A relative path shows no picture and no error.
- **The page file must be small.** At 12 MB in a single file, X showed no picture at all; its crawler gives up at about 2 MB. Page small, data beside it.
- The picture: 1200 x 630 or 1600 x 840, under 1 MB, taken from a real moment in the game (let a bot play, freeze the best frame, try three low camera angles), title in the empty corner.
- Put a content hash into the file name of the picture: networks keep the first one they saw. The first post may take a minute to show it.
- Test it by pasting the real link once, not by reading the tags.

## 7. The text that goes with it

Have it ready on the day of the release, without being asked. A short one for a post, a longer one for friends or colleagues. What people want to know: what it is in one sentence, where to play, whether it runs on a phone, how it was made, how long it took. Count the hours from the log, and say if sleep is not included.

Say that it is a tribute, and to what. Do not give away the ending. Nothing in it that has not been checked, no "works everywhere".
