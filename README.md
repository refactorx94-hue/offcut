# Offcut

**Offcut is a design editor that stays on your device.** Make posters, social posts, slides, logos, videos and print files in your browser. There's no account to create, nothing is locked behind a plan, and your designs aren't uploaded anywhere unless you choose to share them.

## What makes it different

- **Private by design.** Background removal, object erasing and video export all run on your own device.
- **Works offline.** After the first visit, the editor opens without a connection.
- **Ready for a print shop.** Export a CMYK PDF with bleed and crop marks, after checks that flag problems and a preview of how the inks may look.
- **Remix.** Change a template's colours, fonts and layout in one go. Offcut corrects the text contrast so it stays readable.
- **Templates with their own character.** The 62 designs use different techniques, including knitted, engraved, stitched, chalked and neon looks.
- **Your own templates.** Save a design as a private template, mark the photo and headline as placeholders, and each use opens a fresh copy with just those parts to swap. Back templates up as a file, or move them to another computer.
- **Open to everyone.** Anyone can share a template or improve the code under the [MIT licence](LICENSE). See [CONTRIBUTING.md](CONTRIBUTING.md).

## Problems it addresses

| What people complain about | What Offcut does |
|---|---|
| Useful features sit behind a paywall, and cancelling is hard | Everything is free, with no account or billing |
| Designs get lost | Autosave, version history, a bin and backup files |
| Printed colours look wrong | CMYK export, print checks and an ink preview |
| Layers are weak and there's no pen tool | Full layers list, exact positions, pen tool and SVG export |
| The editor is slow or needs internet | Runs on your device; drag-tested with 320 layers |
| Templates look like everyone else's | Remix, plus varied template styles |
| Text controls are too basic | Style part of a text box, adjust spacing, upload your own fonts |
| Designs are hard to find | Folders, plus search that reads the words inside designs |
| Lining things up is fiddly | Rulers, guides, column grid and snapping |
| Longer text breaks a saved template | Placeholder text shrinks to fit the space you designed, and says so if it's too long |
| Template parts get moved by accident | Copies open with everything except the placeholders locked, until you unlock them |
| Your own templates are hard to find | Search, sorting and folders for saved templates |
| Editing on a phone is awkward | Pinch to zoom and a quick-edit bar |

## What it doesn't do

There's no live collaboration, cloud sync, AI generation or stock photo library. Designs stay in one browser unless you export them. More under [Known limits](#known-limits).

## Run it yourself

The editor is `app.html` and its website is `index.html`.

```
npm install
npm run dev        # website at /, editor at /app.html
npm run build      # static site in dist/, host it anywhere over https
bash scripts/check.sh all   # build, then the end-to-end checks (needs: npx playwright install chromium)
```

## How it is hosted

GitHub Pages serves the built site, and GitHub Actions checks each change before it goes live. Both cost nothing for a
public repository. A daily run repeats the checks, re-sorts the "Most wanted" ideas by votes, and opens an issue if
something broke; Dependabot proposes library updates. GitHub pauses daily runs after 60 days without any activity.

## How the features were chosen

**Five competitors:** Adobe Express, VistaCreate, Visme, Kittl, Figma Buzz. Their common ground became the ten core tools, then five more.

| # | Tool | Seen in |
|---|---|---|
| 1 | Templates | all five |
| 2 | Drag-and-drop editing with snapping | baseline for the category |
| 3 | Text styling and effects | Kittl, VistaCreate, Visme |
| 4 | Photo edits, crop, masks | Adobe Express, Visme |
| 5 | Shapes and graphics library | Adobe Express, VistaCreate, Visme |
| 6 | Background removal | Adobe Express, VistaCreate, Visme, Kittl |
| 7 | Brand kits | Adobe Express, VistaCreate, Visme, Kittl |
| 8 | Resize to other formats | Adobe Express, VistaCreate, Visme, Figma Buzz |
| 9 | Pages, animation, presenting | Adobe Express, VistaCreate, Visme |
| 10 | Export to several formats | all five |
| 11 | Charts | Adobe Express |
| 12 | Tables | Adobe Express |
| 13 | QR codes | Adobe Express |
| 14 | Bulk create from a spreadsheet | Adobe Express (through an add-on) |
| 15 | Video and GIF export | Adobe Express |
| 16 | Photo grids and frames | Canva, VistaCreate, Picsart |
| 17 | Photo filters and auto fix | VistaCreate, Picsart, Visme |
| 18 | Object eraser | Canva |
| 19 | Two-colour blends (gradients) | baseline for the category |
| 20 | Freehand drawing | baseline for the category |
| 21 | Icon library | Visme, VistaCreate |
| 22 | Mockups | Canva, Kittl, Visme |
| 23 | Video clips with trim | VistaCreate, Picsart, Visme, Kittl |
| 24 | Music | Picsart |
| 25 | Presenter window with speaker notes | baseline for slide tools |
| 26 | My templates: private, reusable, with placeholders | requested by a user |

Tools 16 to 25 were picked by how heavily rivals promote a feature that Offcut did not have. No vendor publishes
a ranking of what people use most, so this is a reading of their feature pages, not usage data.

Rows 11 to 15 were only confirmed for Adobe Express. Choosing them as the next five is a judgement: no published ranking of feature use was found.

**The complaints** are in the table under [Problems it addresses](#problems-it-addresses). Reddit blocks automated reading, so these come from summaries of public reviews on Trustpilot, Capterra and G2, plus articles. The order is a judgement, not a count.

The three about saved templates come from a handful of threads on other tools, so they show that the problem exists, not how common it is: [shrinking text to fit](https://community.adobe.com/t5/photoshop-ecosystem-discussions/automatically-resize-text-based-on-text-box/m-p/9142509) (Photoshop), [locking parts in place](https://forum.figma.com/suggest-a-feature-11/locking-or-pin-elements-on-slides-27347) (Figma Slides), and [searching your own templates](https://community.adobe.com/questions-329/help-how-do-i-search-my-template-name-on-adobe-express-on-ipad-1220900) and [sorting them into folders](https://community.adobe.com/t5/adobe-express-discussions/brands-templates-amp-sub-folders/td-p/14948947) (Adobe Express).

## Templates

62 originals: 2 in `src/core/templates.ts`, 60 in `src/core/templates-more.ts`. They cover the kinds of design people most often make. No reliable ranking of individual templates is public, so the list is a judgement. `node scripts/templates.mjs` draws them all and checks the lettering.

Each design is made its own way (knitted, engraved, stitched, inked, chalked, blueprint, neon, pixels). The patterns are drawn by rule in `src/core/art.ts`: they're seeded, recolourable, and draw more when stretched instead of distorting. They also sit in the Elements panel. The checker fails if two designs share both a main typeface and a main drawing.

Fonts are open-licence families from Fontsource (28). Text effects: shadow, outline, echo, block, 3D, misprint, hollow, neon and slices.

## Known limits

- Background removal follows colour from the edges inward. It suits plain backgrounds, not busy ones; there is a brush for touch-ups.
- CMYK conversion is a direct formula without an ICC profile, and print PDFs hold a picture of each page, not live vectors. SVG stays vector.
- Designs live in one browser on one device. Project files move them. Live collaboration, cloud sync, stock photos and AI generation are not included; each needs a server or a paid service.
- Video is recorded in real time by the browser and comes out as MP4 or WebM depending on the browser. Keep the tab in front while it records. GIFs are silent, capped at 640 px, and cut long clips at 15 seconds.
- On video clips, brightness, contrast, saturation, hue and blur are kept in exports. Warmth, grain, sharpening, dark corners and two-colour filters only show on the still.
- The object eraser copies texture from the rest of the photo. It suits grass, sky, walls and water, not faces or lettering.
- Mockups are drawn scenes, not photographs.
- Music and video files stay in the browser's storage. Only use tracks you have the rights to.
- Icons come from Lucide under the ISC licence; the notice ships in `licences.txt`.
- Checked in Chromium only. Safari, Firefox and real phones have not been tested.
- A bulk list makes up to 300 pages at a time.
- Bundled fonts cover Latin scripts. Other scripts need an uploaded font.
- "Offcut" is a working name. Check trademarks before launching with it.
