# Contributing to Offcut

Everything here is released under the [MIT licence](LICENSE), and every contribution must be too. Pull requests
have a licence box to tick, and the check fails until it is ticked.

## Share a template (no code)

1. Open your design in Offcut and choose **Export**, then **Share as a template**.
2. Accept the MIT licence and save the file. Speaker notes, folder names and file names are left out of it.
3. Upload the file to the [`community`](community) folder. You need a free GitHub account.

Only share what you made or have the right to give away, photos and logos included. Anyone may then use it, also
commercially. Video, music and uploaded fonts can't be included, and a file can be up to 3 MB.

## Suggest an idea or report a fault

Open an issue. Add a 👍 to ideas you want: the "Most wanted" issue is re-sorted every day by those votes.

## Change the code

```
npm install
npm run dev
```

Before you open a pull request, run `npm run build`, `bash scripts/check.sh all` and `node scripts/templates.mjs`
(the last two need `npx playwright install chromium` once). Keep one change per pull request.

Offcut runs without a server, so features that need one (live collaboration, AI generation) don't fit for now.
