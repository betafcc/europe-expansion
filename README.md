# Europe expansion

Open [europe-expansion.html](europe-expansion.html) directly in a modern browser. This single file is the full deployable. It includes the SVG paths, shaded relief, fonts, flags, timeline data, CSS and JavaScript. Only the optional source links need a connection.

## Explore

Select EU, Euro, Schengen, EEA, EFTA or NATO. The selected year stays the same when switching views. Use the left and right arrows to move by year, Shift with an arrow to jump between membership changes, Home and End to jump to the endpoints, or Space to play the timeline. Select a member or candidate count to see entry years. Hover or tap countries for details. Zoom with the buttons or mouse wheel, then drag to pan.

The stepped timeline tracks membership, scaled to the peak for each group. Gold dots mark entries, red rings mark departures, and a gold dot inside a ring shows a simultaneous entry and exit. During playback the map pauses longer on the years with changes.

Turn off **Member borders** to replace the members’ country names with a single group label and hide internal boundaries. New members stay gold and lie flat on the map. The switch keeps its setting as you change the year or group.

Hover over a country to see its figures for the selected year. For members, a blue column shows the country’s share of each group total. Click or tap to keep the card open while changing years or groups. Select a group in the pinned card to visit its entry year. Dismiss it with the close button, Escape or another tap on the same country.

The initial view is the EU in 2004. The timeline spans 1949–2026. NATO includes a North American inset for Canada and the United States. The information button explains the historical conventions, candidate definitions and sources. The map uses present-day outlines for comparison across years, with a separate treatment for Germany before 1990.

Population, real GDP (2015 US dollars) and land area follow the selected year’s members. NATO also shows military personnel. Year labels identify older observations, and estimates and projections have their own labels. The GDP series starts in 1950. NATO personnel definitions change in 2014.

Signed changes compare the current totals to the last group or year you viewed. Dragging compares with the start of the drag. Each world share bar shows the selected group in blue, the seven largest other countries and the remaining share. The largest segment among the ranked entries is on the right. Hover a bar for a scrollable ranking, or select it to keep it open while stepping through years. Press Escape to close it. The selected group counts as one entry.

Population, land and GDP shares use published world totals. GDP rankings start in 1960. Personnel shares use reporting countries through 2022. The information panel explains coverage and changes of source.

In enlargement years, select the gold new members label to see the entrants’ share of the enlarged group. This compares members in the same year. The signed change alongside each total still uses the previous view as its baseline.

## Compare

Compare shows the members of two groups on one map. Blue means both, gold means the first group only, and teal means the second group only. Select a count for the corresponding list. Select the same group twice to compare it with its own past. The year selector can hold the second view fixed or move with the first. The timeline uses one scale for both lines. Compare temporarily shows member borders and hides candidates.

## Present

Open Present from either view. Choose Wide or Portrait, play through membership milestones, or scrub to any year. The restart control begins at the first group’s founding, or the earlier founding for two synchronized groups.

- PNG downloads the current frame at 2880 × 1800 or 2160 × 2700.
- Video records the full sequence at 1440 × 900 or 1080 × 1350 in browsers that support canvas recording. The encoder selects MP4 or WebM depending on browser support. Keep the tab visible until recording finishes.
- Copy link saves the groups, years, member borders and bar selection in a URL fragment. When the file is opened locally only the fragment is copied, so the path on your computer stays private. Example views are [2004 entrants](europe-expansion.html#group=EU&year=2004&bars=new), [EU and Schengen](europe-expansion.html#group=EU&year=2025&vs=Schengen) and [EU before and after the 2004 enlargement](europe-expansion.html#group=EU&year=2004&vs=EU&at=2003).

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
- `src/comparisons.js` calculates changes, country figures, new member shares and world rankings. `src/compare.js` handles paired views. `src/timeline.js` draws the membership history.
- `src/poster.js` composes the presentation SVG from the embedded map and statistics. `src/present.js` controls playback, links and exports.
- `src/map.js` projects Natural Earth polygons and the relief grid into matching coordinates. Countries share simplified border arcs. Crimea uses the Ukrainian outline. The pre-1990 German divide follows the shared boundary between the eastern and western states.
- `src/build.js` embeds the map, assets, license notices and source files into `europe-expansion.html`. Edit the source files and rebuild to change the output.
- `src/template.html`, `src/about.html`, `src/style.css`, `src/atlas.css` and `src/app.js` define the interface and interactions.
