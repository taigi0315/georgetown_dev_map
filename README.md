# Georgetown Development Map

A static, interactive map of openings, construction, and proposals in and around Georgetown, Texas. The project catalog starts with the research snapshot dated November 28, 2026.

## Research and editorial rules

- Search the City of Georgetown capital-project map, planning cases and City Council records. Cross-check regional routes with Williamson County and TxDOT. Use Georgetown ISD for school schedules and boundary changes, and check Texas Department of Licensing and Regulation filings, operator announcements and local reporting for businesses.
- Follow Williams Drive, D.B. Wood Road, Lakeway Drive and nearby shopping areas closely. Include Georgetown and selected projects just beyond city limits where they materially affect local trips or amenities.
- Publish the location, latest documented milestone, public impact and source links for each item. Retain alternate timelines in the notes where they explain a change, such as school building delivery versus the first school year.
- Mark a project open or complete after an opening or completion report. A state filing gives a construction target. Proposals, bids, approvals and work underway each require evidence of their stage.
- Use approximate positions for sites and representative points for corridors and citywide services. Distance is straight-line from the public Williams Drive H‑E‑B. The quick filter uses a three-mile radius.
- Keep confirmed completed projects in the live UI for a rolling year. Month-only dates remain eligible through the anniversary month. Keep relevant active and future entries visible.
- Use provider schedules for after-school programs, music and arts lessons, and ninja classes. Use organizer calendars for events. Include dates and practical enrollment or attendance details where available.
- Set `starts` and `ends` to the first and last local calendar days for events. The event remains visible through its last day in Georgetown. The Local events category shows the soonest dates first by default.

## Website design and implementation

1. Provide a status overview and an interactive map paired with a result list. On small screens the map and list stack. List view is available without the map.
2. Filter the shared catalog with category, status and area buttons above the project list, plus keyword and proximity controls. Sort by last update, distance or name.
3. Use Google Maps for the basemap, labels, zoom and panning. The map has its own zoom buttons and follows a selected project or shows the city or Williams Drive. With Google Maps Platform configured, matching projects appear as category-colored pins. Nearby and shared-location pins open a list in the sidebar.
4. Ship plain HTML, CSS and JavaScript with relative paths. Store project content in `data.js`. A project card expands in the list and includes source records, a map shortcut and a shareable link.

## Quick start

Open `index.html` in a browser, or serve the directory over HTTP for local development. From the project directory:

```text
python -m http.server 8765 --bind 127.0.0.1
```

Open [http://127.0.0.1:8765/](http://127.0.0.1:8765/).

## Enable all project pins on Google Maps

The default version uses a Google Maps location embed and a direct Google Maps link. Selecting a project with a published street address sends that address to Google Maps. The detail view identifies reference points used for corridors or broader planning areas.

1. In your Google Cloud project, enable the Maps JavaScript API and attach billing. Google charges for eligible Dynamic Maps usage according to your plan.
2. Create a browser API key. Restrict it to the Maps JavaScript API and the website origins you will use. For the example GitHub Pages account, the website rule is `https://taigi0315.github.io/*`. Add a separate rule for a permitted local test origin if needed.
3. Create a JavaScript Map ID in Google Maps Platform. Put the restricted browser key and Map ID in `maps-config.js` on your deployment copy. Serve that copy over HTTP or HTTPS using an allowed origin.
4. Load Map view and verify that a category filter changes the set of pins. If authentication fails, readers can still use the location embed and Google Maps links.

[Google Maps setup and Advanced Markers](https://developers.google.com/maps/documentation/javascript/advanced-markers/start) · [Maps JavaScript billing](https://developers.google.com/maps/documentation/javascript/usage-and-billing)

## Test plan

1. Run `node tests/validate.cjs` for record IDs, categories, statuses, reviewed dates, coordinates, sources and static asset paths. Run `node tests/interaction.cjs` to exercise event handling and the rolling window without a browser.
2. Confirm the map and list load together. Combine keyword, category and status filters. Test area and distance filters, sorting, reset, and the empty state.
3. Select a project and verify the Google Maps location. Check the source links, deep link, and external Google Maps link. With the API configured, zoom, pan, reset to results, expand the legend, and open a cluster at a shared address.
4. Check a narrow viewport, keyboard focus and that Escape closes an expanded card. Test both zoom buttons with and without the API key. Check that assets load when the project is hosted below a GitHub Pages repository path.

## GitHub Pages

Copy the contents of this folder to the publish root of a new repository, or copy the whole folder into the publish root of an existing Pages site to serve it at `/development-map/`. The root can be the repository root or its existing `docs` folder, depending on the Pages settings. Keep the HTML, CSS, JavaScript files and `assets/` together. The site works as ordinary static files. For a new repository, use **Settings → Pages → Deploy from a branch** and choose the publishing branch and folder. [GitHub Pages publishing-source documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Future update plan

- **Weekly** — Check the city and county project lists, school bond dashboard, TxDOT updates, development hearings, TDLR filings, operator posts and local opening reports. Prioritize active traffic changes and near-term openings around Williams Drive.
- **When a milestone passes** — Look for an opening, revised estimate or documented delay. Update the evidence and timing. Keep an expired estimate labeled as such while confirmation is pending.
- **Monthly** — Audit source links, approximate pins and duplicate projects. Check under-review items for approvals or withdrawal and compare the catalog against the city’s official list.
- **To publish an update** — Edit `data.js`, keep existing IDs stable for shared links, advance the research date after review, run both tests, and review the GitHub Pages preview before updating the public page.
"# georgetown_dev_map" 
