# Color Together

A two-player adult coloring book that runs in the browser. The host picks one of 27 pages and gets a private room key; their partner joins with the key and both color the same page live, or each colors their own copy side by side while watching the other.

Made for tablets and stylus: Apple Pencil and other pens draw with pressure, while your finger moves and zooms the page.

## Features

- **27 pages**, every one drawn from code, so there are no image files.
  - **12 illustrated scenes**: Mushroom cottage, Reading nook, Fox in the woods, Little dragon, Corner bakery, Plant shelf, Owl at night, Koi pond, Hot air balloons, Tea party, Treehouse, Coral reef.
  - **15 patterns**, roughly 150 to 950 shapes each: Lotus mandala, Sunburst mandala, Snow crystal, Rose window, Stained glass, Butterfly mosaic, Kaleidoscope, Patchwork quilt, Dragon scales, Star tiles, Sunflower, Ocean waves, Tumbling blocks, Dreamcatcher, Truchet loops.
- **Clean outlines**: shapes are layered like a real drawing, and only the edges you can see are drawn, so lines never cross through other shapes.
- **Coloring tools**
  - **Fill**: tap a shape to color it. **Symmetry fill** colors every matching shape in the pattern at once.
  - **Pen**: fine lines that follow pen pressure.
  - **Brush**: broad strokes that follow pen pressure.
  - **Marker**: see-through ink that layers like a real marker.
  - **Pencil**: grainy texture that follows pen pressure.
  - **Eraser**: drag to erase strokes, or tap a shape to clear its fill.
  - **Eyedropper**: tap a shape to pick up its color.
  - **Stay inside lines**: strokes are clipped to the shape you start in.
- **60 shades**, a custom color picker and recently used colors.
- **Zoom** up to 800% with the buttons, a two-finger pinch or Ctrl + scroll wheel. **Undo** with the button or Ctrl+Z.
- **Two-player live play** with a shareable key, in two modes the host picks with the page:
  - **Together**: both color the same page. You see each other's colors, strokes and cursors.
  - **Side by side**: each player colors their own copy of the page, and the partner's copy updates live next to yours. Clear only wipes your own copy. The gallery keeps both copies.
  - A third person who joins can watch.
- **Saving**
  - Rooms autosave to your gallery in the browser.
  - **Save to gallery** keeps a copy.
  - **Download PNG** saves a 2000 × 2000 picture.
  - **Save file** exports a `.json` file that you can open on another device.

## Tech stack

Plain HTML, CSS and JavaScript. There's no framework, no build step and no server of your own.

| Part | How |
|---|---|
| Hosting | Any static host: GitHub Pages, Netlify, Vercel, Cloudflare Pages (all free) |
| Live play | [PeerJS](https://peerjs.com) over WebRTC for a direct link, with [MQTT.js](https://github.com/mqttjs/MQTT.js) through free public brokers as a relay when the direct link can't open |
| Saving | IndexedDB in the browser, plus PNG and JSON downloads |
| Fonts | Google Fonts (Outfit) |

## Run it locally

Open `index.html` in a browser, or serve the folder with any static server, for example:

```
npx serve .
```

To try live play on one computer, open the page in two browser windows. Host a room in one window and join with the key in the other.

## Publish free on GitHub Pages

1. Push this folder to a GitHub repository. `index.html` must be at the top level.
2. In the repository, go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, then press **Save**.
4. After a minute, the site is live at `https://<your-username>.github.io/<repository-name>/`.

The empty `.nojekyll` file tells GitHub Pages to serve the files as they are.

## How live play works

- The host's browser listens two ways: it registers the room key with the PeerJS broker for a direct WebRTC link, and it subscribes to a relay topic on free public MQTT brokers (EMQX, HiveMQ and Mosquitto test brokers).
- The partner's browser tries the direct link first. Devices on different networks (for example one on mobile data) often can't link directly, so after a few seconds it switches to the relay, which works on any network.
- The host keeps the master copy of the page. It sends the full page to anyone who joins, then relays every fill and stroke between players.
- In side-by-side mode the host keeps both copies and tags each fill and stroke with the copy it belongs to. Side by side is offered on the web version only.
- The first person to join can color. Anyone after that can watch.
- If the host closes the page, the room ends. Both players keep their copy in their own gallery, and the host can reopen it from there with the same key.
- The key is how you find each other. Anyone who has the key can join while the room is open. Relay messages go through public brokers, so don't put anything private in your artwork's live session.
- Both players need the same version of the app. If one has an older copy cached, the partner is asked to reload. When you change pages, raise `VERSION` in `js/pages.js` and the `?v=` numbers in `index.html`.
- The host's page needs to stay open and on screen. On a phone or tablet, switching to another app can pause the page.

## Project layout

```
index.html               page markup
css/style.css            styles
js/pages.js              the 15 pattern pages (seeded, so both players get identical shapes)
js/scenes.js             the first 6 illustrated scenes
js/scenes2.js            6 more illustrated scenes
js/ink.js                drawing tools, stroke rendering, SVG building
js/app.js                lobby, page chooser, studio, input, sync and saving logic
js/platform-web.js       live play (PeerJS), gallery (IndexedDB), downloads
js/platform-claude.js    optional: adapter used when published as a Claude artifact
tools/build-artifact.mjs optional: bundles everything into one HTML file for that
```

### Adding a page

Write a generator in `js/pages.js` (patterns) or `js/scenes2.js` (illustrations) that returns `{ regs, deco }`. Each item in `regs` is a fillable shape, either `{ d: svgPath, g: group }` or `{ c: [cx, cy, r], g: group }`, drawn in order on a 600 × 600 page, back to front: a later shape covers earlier ones, and covered edges are hidden. `deco` holds extra lines drawn on top that can't be filled, such as whiskers. Shapes with the same `g` are filled together by symmetry fill. Add the generator at the **end** of `PICS` or `SCENES`.

Don't change or reorder an existing page: a shape's position is its id, so saved artwork would stop lining up.

## License

[MIT](LICENSE)
