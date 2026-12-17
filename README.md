# Europe expansion

[Open the interactive map](https://betafcc.github.io/europe-expansion/) or download [europe-expansion.html](https://github.com/betafcc/europe-expansion/raw/refs/heads/main/europe-expansion.html) and open it directly in a modern browser. The standalone file includes the SVG paths, shaded relief, fonts, flags, timeline data, CSS and JavaScript. Only the optional source links need a connection.

## Explore

Select EU, Euro, Schengen, EEA, EFTA or NATO. The selected year stays the same when switching views. Use the left and right arrows to move by year, Shift with an arrow to jump between membership changes, Home and End to jump to the endpoints, or Space to play the timeline. Select a member or candidate count to see entry years. Hover or tap countries for details. Zoom with the buttons or mouse wheel, then drag to pan.

The stepped timeline tracks membership, scaled to the peak for each group. Gold dots mark entries, red rings mark departures, and a gold dot inside a ring shows a simultaneous entry and exit. During playback the map pauses longer on the years with changes.

Turn off **Member borders** to replace the members’ country names with a single group label and hide internal boundaries. New members stay gold and lie flat on the map. The switch keeps its setting as you change the year or group.

Hover over a country to see its figures for the selected year. Each member’s card shows its share of each group total and its rank among members with data. Equal values share a rank, calculated before rounding. Click or tap to keep the card open while changing years or groups. Select a group in the pinned card to visit its entry year. Dismiss it with the close button, Escape or another tap on the same country.

The initial view is the EU in 2004. The timeline spans 1949–2026. NATO includes a North American inset for Canada and the United States. The information button explains the historical conventions, candidate definitions and sources.

European borders follow major changes at year-end, including German reunification and the breakup of the USSR, Czechoslovakia and Yugoslavia. The map approximates smaller territories such as Trieste, Saar and West Berlin. It omits minor land exchanges and military front lines. Comparisons across a split or reunification use the finer outlines. When a historical state splits, its pinned card closes if it has no unique successor.

World comparisons group the corresponding country series and exclude incomplete aggregates from the ranking. The first seven outside countries and the selected group get individual segments. National series use the source geography, which may differ from small historical territories.

Population, real GDP (2015 US dollars) and land area follow the selected year’s members. NATO also shows military personnel. Year labels identify older observations, and estimates and projections have their own labels. The GDP series starts in 1950. NATO personnel definitions change in 2014.

Signed changes compare the current totals to the last group or year you viewed. Dragging compares with the start of the drag. Each world share bar shows the selected group in blue, the seven largest other countries and the remaining share. The largest segment among the ranked entries is on the right. Hover a bar for a scrollable ranking, or select it to keep it open while stepping through years. Press Escape to close it. The selected group counts as one entry.

Population, land and GDP shares use published world totals. GDP rankings start in 1960. Personnel shares use reporting countries through 2022. The information panel explains coverage and changes of source.

## Compare

Select **Compare** to put two groups on one map. Each has its own picker and timeline. The timelines share a scale and move together by default. Turn off **Link years** to move either timeline independently. Keyboard controls follow the last timeline you used. Turning **Link years** back on applies that timeline’s year to both groups.

To compare a group with its past, choose it in both pickers. If the years are linked, the picker you just changed moves back one year and the timelines unlink. At the start of the timeline it moves forward one year instead.

Slate marks members in both selections, blue the first only and teal the second only. Select any count for the list of countries. Compare shows full members only. Turn off **Member borders** to hide country names and internal boundaries within each category. Select **Compare** again to return to the first group.

## Save or share a view

The address updates as you explore. Bookmark it or copy it from the address bar to reopen the same view. For a local file, share the HTML and the part starting with `?` so others can append it to their own copy. Older `#group=…` links still open and migrate to the query string.

- [Spain in the EU in 2014](https://betafcc.github.io/europe-expansion/?group=EU&year=2014&borders=on&country=ESP) uses `group`, `year` and `borders` (`on` or `off`). The optional `country` pins a country card.
- [EU and Schengen in 2025](https://betafcc.github.io/europe-expansion/?group=EU&year=2025&vs=Schengen) uses `vs` for the second group. Add `at` for an independent second year, as in [the EU in 2004 and 2003](https://betafcc.github.io/europe-expansion/?group=EU&year=2004&vs=EU&at=2003).
- [EU population in 2004 compared with 1995](https://betafcc.github.io/europe-expansion/?group=EU&year=2004&from=EU-1995&rank=pop) uses `from=group-year` for the change baseline and `rank` for a pinned world ranking (`pop`, `gdp`, `land` or `personnel`).
- When zoomed in, `zoom`, `x` and `y` preserve the scale and map position.

## Development

Use Bun to install packages and Node.js 22 or newer to run the build scripts. The first build uses curl and unzip to download Natural Earth datasets into the ignored `.cache/` directory.

```sh
bun install --frozen-lockfile
bun run build
bun run test
```

The test uses Playwright with installed Google Chrome and opens a copy of the output in an otherwise empty folder with networking disabled. It checks every year in all six views, keyboard and pointer controls, and multiple viewport sizes.

Commit the rebuilt HTML with source changes. The [Pages workflow](.github/workflows/pages.yml) publishes the checked-in HTML as `index.html` and the link preview as `preview.jpg` when either file or the workflow changes on `main`.

- `src/data.js` contains entry years, exits, pending status and notes. Years represent the state after the changes shown. An exit year is the first year outside the group.
- `src/totals.json` holds member totals and `src/world.json` holds country series and world totals. Population and personnel are in people, GDP in millions of 2015 US dollars and land area in km². After changing membership dates, run `uv run src/refresh_totals.py` before rebuilding. This optional step downloads the source series into `.cache/stats/` and checks coverage for each member. For a fresh download, move that cache aside first.
- `src/comparisons.js` calculates changes, country figures, member ranks and world rankings. `src/compare.js` handles paired views. `src/timeline.js` draws membership histories and controls playback. `src/url.js` reads and updates the address.
- `src/map.js` projects Natural Earth polygons and the relief grid into matching coordinates. Countries share simplified border arcs. Crimea uses the Ukrainian outline. `src/historical-map.js` creates historical paths at build time. `src/history.js` selects boundaries and names and drives grouping for world ranks and country cards.
- `src/build.js` embeds the map, assets, license notices and source files into `europe-expansion.html`. Edit the source files and rebuild to change the output.
- `src/template.html`, `src/about.html`, `src/style.css`, `src/atlas.css` and `src/app.js` define the interface and interactions.
