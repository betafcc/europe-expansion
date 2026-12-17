# Europe expansion

Open [europe-expansion.html](europe-expansion.html) directly in a modern browser. This single file is the full deployable. It includes the SVG paths, shaded relief, fonts, flags, timeline data, CSS and JavaScript. Only the optional source links need a connection.

Select EU, Euro, Schengen, EEA, EFTA or NATO. The selected year stays the same when switching views. Use the left and right arrows to move by year, Home and End to jump to the endpoints, or play the timeline. Select a member or candidate count to see entry years. Hover or tap countries for details. Zoom with the buttons or mouse wheel, then drag to pan.

Turn off **Member borders** to replace the members’ country names with a single group label and hide internal boundaries. New members stay gold and lie flat on the map. The switch keeps its setting as you change the year or group.

Hover over a country to see its figures for the selected year. For members, a blue column shows the country’s share of each group total. Click or tap to keep the card open while changing years or groups. Dismiss it with the close button, Escape or another tap on the same country.

The initial view is the EU in 2004. The timeline spans 1949–2026. NATO includes a North American inset for Canada and the United States. The information button explains the historical conventions, candidate definitions and sources. The map uses present-day outlines for comparison across years, with a separate treatment for Germany before 1990.

Population, real GDP (2015 US dollars) and land area follow the selected year’s members. NATO also shows military personnel. Year labels identify older observations, and estimates and projections have their own labels. The GDP series starts in 1950. NATO personnel definitions change in 2014.

Signed changes compare the current totals to the last group or year you viewed. Dragging compares with the start of the drag. Each world share bar shows the selected group in blue, the seven largest other countries and the remaining share. The largest segment among the ranked entries is on the right. Hover a bar for a scrollable ranking, or select it to keep it open while stepping through years. Press Escape to close it. The selected group counts as one entry.

Population, land and GDP shares use published world totals. GDP rankings start in 1960. Personnel shares use reporting countries through 2022. The information panel explains coverage and changes of source.

## Development

Use Bun to install packages and Node.js 22 or newer to run the build scripts. The first build uses curl and unzip to download Natural Earth datasets into the ignored `.cache/` directory.

```sh
bun install --frozen-lockfile
bun run build
bun run test
```

The test uses Playwright with installed Google Chrome and opens a copy of the output in an otherwise empty folder with networking disabled. It checks every year in all six views, keyboard and pointer controls, and multiple viewport sizes.

- `src/data.js` contains entry years, exits, pending status and notes. Years represent the state after the changes shown. An exit year is the first year outside the group.
- `src/totals.json` holds member totals and `src/world.json` holds country series and world totals. Population and personnel are in people, GDP in millions of 2015 US dollars and land area in km². After changing membership dates, run `uv run src/refresh_totals.py` before rebuilding. This optional step downloads the source series into `.cache/stats/` and checks coverage for each member. For a fresh download, move that cache aside first.
- `src/comparisons.js` calculates changes, world shares and ranks from the embedded data.
- `src/map.js` projects Natural Earth polygons and the relief grid into matching coordinates. Countries share simplified border arcs. Crimea uses the Ukrainian outline. The pre-1990 German divide follows the shared boundary between the eastern and western states.
- `src/build.js` embeds the map, assets, license notices and source files into `europe-expansion.html`. Edit the source files and rebuild to change the output.
- `src/template.html`, `src/about.html`, `src/style.css` and `src/app.js` define the interface and interactions.
