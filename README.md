# ParkMobile · Cornell Commute

A mobile webapp for finding a Cornell parking lot before you arrive. It follows the ParkMobile Cornell commute redesign: pick a destination and permit, compare lots, pay for a simulated session, and manage the timer.

Availability, prices, and permits are dummy data. Lot outlines and the base map are real.

## Run it

```bash
npm install
npm run dev
```

Open the local URL Vite prints. The app opens in a centered, phone-width layout on desktop and fills the screen on a phone.

```bash
npm run build
npm run preview
```

`node scripts/check-lots.mjs` checks the featured-lot rules, permit eligibility, walk times, and early-exit credit.

## What you can do

- Choose a destination: Morrill Hall, Gates Hall, Duffield Hall, Uris Library, or Statler Hall.
- Choose a permit: A, Orange, Yellow, ParkMobile Daily Pay, or ADA.
- Find the closest eligible lot, or tap a lot on the map.
- Read status as full, nearly full (85% or more), open, or unknown.
- Compare other lots, ranked by permit eligibility, then fullness, then walk time.
- Compare estimated drive times to nearby lots or open a lot's driving directions to preview its route. Routes start at the selected campus destination until you choose **Use my location**. Turn-by-turn navigation opens in Google Maps.
- Pay with simulated Apple Pay for 1, 2, or 3 hours. The sample vehicle is ABC1234, Morgan Johnson, Pennsylvania. A $0.45 service fee is added.
- Watch the countdown, extend it by 30 minutes, or end early. Early exit returns 50% of the unused parking value as ParkMobile credit.
- Switch between peak hours (9 AM–3 PM) and off-peak. Peak uses the higher dummy occupancy.
- Turn on stale data. Counts are hidden, the Recommended badge is removed, and permit rules stay visible.

Destination, permit, credit, and the active session are stored in `localStorage` under `parkmobile-cornell`.

## Featured lots

These four lots keep the zones, capacities, peak occupancy, and rates from the redesign. Only their shapes come from the map.

| Lot | Zone | Permit tier | Peak occupancy | Rate |
| --- | --- | --- | --- | --- |
| A Lot, Garden Ave | 4140 | A | 80 / 80 | $4.00/hr |
| Hoy Road Garage | 4131 | Orange | 95 / 100 | $3.55/hr |
| Forest Home Garage | 4118 | Yellow | 39 / 50 | $3.55/hr |
| Peterson Lot | 4125 | Yellow | 43 / 85 | $2.55/hr |

A permit is valid in A, Orange, and Yellow lots. An Orange permit is valid in Orange and Yellow lots. A Yellow permit is valid in Yellow lots. Daily Pay covers visitor and hourly lots plus Orange and Yellow lots. ADA is valid in every lot.

There is no OpenStreetMap feature named “A Lot.” That record is attached to the unnamed Garden Avenue surface lot nearest central campus (way `1118675684`). Forest Home Garage is not named in OpenStreetMap either. That record is attached to the parking polygon nearest 37 Forest Home Drive (way `1133976835`). Hoy Road Garage is way `117133783`. Peterson Lot is way `107643120`.

## Other lots

`src/data/parking.geojson` holds 49 parking outlines for central campus, from about 42.442 to 42.455 latitude and -76.492 to -76.468 longitude. Loading docks, private lots, and outlines smaller than 200 square meters are left out.

Every lot that is not one of the four above gets stable dummy values derived from its OpenStreetMap id: a space count from the polygon area, peak and off-peak occupancy, a permit tier, a rate, a few ADA stalls, and a zone number. The same lot always shows the same numbers. Walk minutes are the straight-line distance to the chosen building, with a path factor, at a campus walking pace.

Nothing here reserves a space. Posted signs govern.

## Map credit

Driving routes and estimates use the [OSRM demo service](https://map.project-osrm.org/about.html) with OpenStreetMap road data and require internet access. Estimates exclude live traffic. Choosing **Use my location** shares your coordinates with the routing service for the requested directions.

Lot outlines are © OpenStreetMap contributors, licensed under the [Open Database License](https://www.openstreetmap.org/copyright). The map tiles are also from OpenStreetMap. Building coordinates for the five destinations come from Cornell’s public campus building dataset.

To rebuild the GeoJSON from an OSM map extract:

```bash
node scripts/build-parking-geojson.mjs path/to/campus.osm
```

The extract used for the committed file came from the OpenStreetMap map API for that campus bounding box.

## Stack

React 18, Vite, Tailwind CSS 4, Leaflet, and lucide-react. Tailwind’s Windows native packages are listed as optional dependencies so a Mac install of those binaries is not required to build on Windows.
