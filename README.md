# Europe expansion

Open [index.html](index.html) directly in a modern browser. This single file is the full deployable. It includes the SVG paths, shaded relief, fonts, flags, timeline data, CSS and JavaScript. Only the optional source links need a connection.

Select EU, Euro, Schengen, EEA, EFTA or NATO. The selected year stays the same when switching views. Use the left and right arrows to move by year, Home and End to jump to the endpoints, or play the timeline. Select a member or candidate count to see entry years. Hover or tap countries for details. Zoom with the buttons or mouse wheel, then drag to pan.

The initial view is the EU in 2004. The timeline spans 1949–2026. NATO includes a North American inset for Canada and the United States. The information button explains the historical conventions, candidate definitions and sources. The map uses present-day outlines for comparison across years, with a separate treatment for Germany before 1990.

## Development

Use Bun to install packages and Node.js 22 or newer to run the build scripts. The first build uses curl and unzip to download Natural Earth datasets into the ignored `.cache/` directory.

```sh
bun install --frozen-lockfile
bun run build
bun run test
```

The test uses Playwright with installed Google Chrome and opens a copy of the output in an otherwise empty folder with networking disabled. It checks every year in all six views, keyboard and pointer controls, and multiple viewport sizes.

- `src/data.js` contains entry years, exits, pending status and notes. Years represent the state after the changes shown. An exit year is the first year outside the group.
- `src/map.js` projects Natural Earth polygons and the relief grid into matching coordinates. Countries share simplified border arcs. Crimea uses the Ukrainian outline. The pre-1990 German divide follows the shared boundary between the eastern and western states.
- `src/build.js` embeds the map, assets, license notices and source files into `index.html`. Edit the source files and rebuild to change the output.
- `src/template.html`, `src/about.html`, `src/style.css` and `src/app.js` define the interface and interactions.
