# Requirements and Design Record

> Project: SerBus
> Challenge: hackaTUM · City of Munich · **Happy Vibes Munich**
> Status: evolving prototype specification. Items marked unresolved are not final decisions. Later decisions supersede earlier notes where they differ.

## 1. Challenge

The City of Munich IT department asks teams to build something that makes Munich residents happy.

- Focus on the positive.
- Be the city's **Good News Detectives**: discover, verify and tell overlooked good stories.
- Be creative. The challenge does not prescribe a technology stack, dataset or delivery format.

## 2. Concept

A messaging app where your letter takes Munich's real public transport to reach a friend. Along the way, it collects city souvenirs: an activity to enjoy together, local history, a green space or a community discovery. If the train is late, the message is late too.

## 3. Core Flow

1. Two users become friends through a username-based request accepted by the recipient.
2. The sender writes a letter inside their chat.
3. The app offers routes between their locations: public transport with transfers, walking, cycling and driving. The sender chooses one.
4. The message travels inside the app; no shared delivery link is required.
5. The sender follows its position, stops and estimated arrival on a dedicated map. Before delivery, the recipient sees only that a message is on its way. Its body, route, arrival time and souvenirs remain hidden.
6. If the recipient moves before delivery, the message changes course and keeps following them.
7. Transport delays postpone delivery. The MVP shows delay minutes without explaining their cause.
8. On arrival, the recipient receives the letter and its collected discoveries.

## 4. Functional Requirements

P0 means required for the demo; P1 means additional features if time permits; P2 means a future idea for the pitch. These priorities record the original plan rather than current completion status.

### P0

| ID | Requirement |
| --- | --- |
| F1 | Write a message. Origin and destination come from the sender's and recipient's locations. Use GPS when available and enabled; otherwise use their preferred addresses from Profile. |
| F2 | Offer route options showing lines, transfers, duration, departure, arrival and available delays. See section 5. |
| F3 | Both users register and send directly inside the app. Group messages with the same person into chat bubbles. Compose and select a route inside the chat. Clicking a bubble expands its mini-map, status and collected discoveries directly underneath. |
| F4 | Give senders a separate map showing all outgoing journeys in transit, their positions and estimated arrivals. |
| F5 | Apply available delays for the selected service to the message's arrival time. Show minutes, without delay reasons in the MVP. |
| F6 | Before arrival, show recipients only who has a message on its way. Reveal message contents, route, arrival time and souvenirs on delivery. |
| F7 | Compress journeys to roughly 15 seconds in Demo mode. |
| F9 | A self-declared Deutschlandticket in Profile unlocks public transport. Promoted from P1 so the main demo can use transit. |
| F12 | Require accepted friend requests before messaging. Provide request acceptance, rejection, cancellation and friend removal. |
| F13 | Follow moving recipients without a reroute limit. Public transport must reach the next stop before changing course; walking, cycling and driving turn from their current position. |

### P1

| ID | Requirement |
| --- | --- |
| F8 | Collect 2–5 random city souvenirs per route segment, subject to availability. Filter by activities, history and culture, food, nature, or Surprise us. Hide specific discoveries during route selection, unlock them when passed, and deliver them with the letter. Preserve source links. |
| F10 | Allow replies inside the same chat; replies make their own journey. |

### P2

| ID | Requirement |
| --- | --- |
| F11 | Connect an MVG account and verify the user's actual Deutschlandticket. |

## 5. Transport Rules

| Mode | Timing | Delays | Access |
| --- | --- | --- | --- |
| Walking | Simulated fixed speed | No | Free |
| Cycling | Simulated fixed speed | No | Free |
| Driving | Simulated fixed speed | No | Free |
| Public transport: U-Bahn, tram, bus, S-Bahn and regional trains, including mixed transfers | Timetable and available live data | Yes | Deutschlandticket declaration required |

Without the ticket declaration, users can only walk, cycle or drive.

## 6. Data Requirements

Challenge-provided starting points:

- https://opensource.muenchen.de/
- https://it-at-m.github.io/startercode-opendata-munich/
- https://opendata.muenchen.de/

| Data | Purpose | Findings and approach |
| --- | --- | --- |
| Departures and delays | F4, F5 | Tested the unofficial MVG endpoint `https://www.mvg.de/api/bgw-pt/v3/departures?globalId=<station-id>` without registration. S-Bahn commonly provides delays; U-Bahn, trams and buses provide them for some services, often within ten minutes of departure. Use recorded or simulated demo delays when unavailable. DB Timetables is an untested alternative requiring registration. |
| Stops and line geography | F1, F4 | Munich Open Data provides weekly MVG GTFS under CC BY 4.0. Station IDs match the MVG API. |
| Activities along the route | F8 | Read schema.org data from muenchen.de's daily events page. Match venue names through MVG location search for approximate coordinates. Gasteig HP8's `wp-json/api/events/upcoming` was tested but is not used. Ticketmaster was excluded because key approval took too long. |
| Public transport routes | F1, F2, F4 | MVG `bgw-pt/v3/routes` accepts coordinates or station IDs and returns transfers, intermediate stops, geometry and walking legs. Use `locations` for search and `stations/nearby` to describe GPS positions. Some S-Bahn geometry needs detour cleanup. |
| Walking, cycling and driving paths | F2, F4 | Use `routing.openstreetmap.de`, operated by FOSSGIS for OpenStreetMap, for limited requests. Use its geometry with fixed simulated speeds. |
| Base map | F4 | Use an open map source. |

Prefer S-Bahn for demonstrating delays. Recorded or simulated data must keep the demo usable when APIs or live updates are unavailable.

## 7. Demo Requirements

- Deliver a web app.
- Do not depend on a real delay happening during the presentation. Provide a manual delay trigger in Demo mode.
- Seed messages already in transit so the map is active immediately.

## 8. Out of Scope

- Native mobile apps.
- Real payments or revenue sharing with the city.
- Random messages to strangers, which would require moderation and enough active recipients.

## 9. Open Questions

1. Confirm permitted use of MVG's unofficial API.
2. Stack: decided; see section 11.
3. Team responsibilities: not fixed in this record.
4. Name: decided, SerBus.

## 10. Pitch Direction

The main story is a message travelling to a friend and bringing back something good happening in the city. Delay is a small incident along the way.

- Tagline: **Messages that take the scenic route.**
- Open with an animation, demonstrate the app, explain the city benefit and data, then close.
- Turn waiting into anticipation, reveal local discoveries, and encourage people to go out using public transport.
- Follow `Frontend/src/sample.html`: white rounded cards, pill labels and MVG line colours.

## 11. Technical Decisions

- JavaScript throughout; no TypeScript.
- Frontend: React + Vite, Leaflet and a light-grey OSM base map. Mobile-first layout, rounded cards, pill labels and each transit line's own colour. The initial design specified Inter from Google Fonts.
- Backend: Node + Express for proxying MVG, storing messages and switching to demo data.
- Storage: SQLite with a central data-access layer so storage can later change.
- Shared journey engine: pure functions in top-level `shared/`, taking a journey and current time and returning position, arrival estimate and delivery state. Support accelerated clocks and injected delays, with automated tests.
- Login: username-only prototype access, without production authentication.
- Updates: polling.
- Recorded MVG responses live in `fixtures/` for unavailable APIs or overnight services.
- München Hbf's S-Bahn stop ID is `de:09162:100`; `de:09162:6` covers U-Bahn and trams.
- GTFS is not required for P0 because route responses already include geometry and stop coordinates.
- UI language: English. Design for phone-sized screens.
- Structure: sibling `Backend/` and `Frontend/` folders. Backend `src/` separates routes, controllers, models and middleware, uses `config.js` and a seed script. Frontend `src/` separates pages, components, API, context and utilities, without React Router. Backend uses ES modules.
- F5: bind messages to specific services and apply their delay to arrival. Do not fully replan missed transfers. Live delay updates apply before departure.
- F6: before arrival, the server exposes only sender IDs and counts in the list's `incoming` field. Message detail endpoints remain unavailable to recipients. Display an in-transit label and animated dots. Only senders can trigger manual delays.
- F12: friendships are mutual. Store requests separately; acceptance creates the friendship. A reverse request accepts an existing request. Removing a friend affects both users but preserves existing messages.
- F13: reroute when the recipient moves more than 200 metres from the previous destination. Check immediately on location updates and periodically when messages are viewed: every 15 seconds normally, or 1.5 seconds in Demo mode. Replan transit through MVG, falling back to walking when no connection is available. Keep other modes unchanged. Preserve collected discoveries and add new ones. An earlier cap of seven souvenirs was superseded by the five-item cap in section 12. Compress each rerouted demo journey's remaining time to 12 seconds.
- F1: store location in the user profile, preferring GPS over the preferred address. Friend lists disclose whether a location exists, without exposing coordinates. Block sending when users are less than 50 metres apart. Browser GPS requires HTTPS or localhost.
- F2: return up to four transit routes plus walking, cycling and driving. Send using a selected route ID, valid for ten minutes. Treat public transport as one category.
- Clean detours from MVG geometry; fall back to straight stop-to-stop segments if it still does not match stops.
- Use inline SVG icons rather than emoji.
- Fixed speeds: walking 5 km/h, cycling 15 km/h, driving 30 km/h.
- Original working convention: edit locally in the current directory without creating branches, staging, committing or pushing, unless subsequently requested by the user.

## 12. Travelling Souvenirs

- Enable **Bring back a little Munich** by default in route selection, initially choosing **Surprise us**. Allow multiple explicit themes, mutually exclusive with Surprise us. Turning collection off must not block sending.
- Themes: **Events & Activities**, **History & Culture**, **Food & Beverage**, **Nature & Outdoors**, **Surprise us**. Map legacy green/community categories to activities and Isar restoration to nature. Keep compatibility with older client parameters and saved messages.
- No AI key is required. Dated events come from the official city portal snapshot `events_muenchen.json`. Longer-lived discoveries mainly use four Munich Open Data datasets: tourism points, markets, Christmas markets and street-name histories, downloaded into `city_munich.json` by `npm run fetch-city`.
- Import Allianz Arena from the tourism CSV as History & Culture, and Grünwalder Stadion from the city portal in the same category. Import Olympia-Schwimmhalle from SWM and SAP Garden from the city portal as Events & Activities. Extract their descriptions and photos from official pages and match venue POIs through MVG. Do not invent venue descriptions, attach fixture dates or add extra theme options.
- Collect markets only during their operating times and Christmas markets within their date ranges. Open data does not supply restaurant ratings or prices. See README for source information.
- Randomly target 2–5 discoveries within 600 metres of each route segment, covering different selected themes where possible. Do not repeat places. Within a theme, favour real photos while allowing entries without images. Keep only one of candidates less than 200 metres apart. Use fewer items when necessary.
- On rerouting, preserve collected souvenirs and supplement from the new segment using the original themes. Cap the entire message at **five souvenirs**. If nothing matches, attach nothing; do not invent activities or substitute unselected themes.
- Persist selections with the message so refreshes do not redraw them. Before passing nearby, do not expose titles, descriptions or sources. Recipients wait until delivery to see any souvenirs.
- Show a compact list with a matched real photo when available, one title line and one location/type line. The arrow opens the official source. Do not show long descriptions or fact fields in this list. Store image URLs, sources, authors and licences; load images on demand. Clicking a photo opens its source. Keep text when photos are unavailable or fail.
- Historical descriptions must contain sourced facts. Do not describe permanent places as today's events.
- Coordinates are approximate and used for route matching. Claim free admission, opening hours or same-day availability only when explicitly supported by the source. Refresh dated events on demo day; permanent discoveries do not depend on the event snapshot date.
- Do not add generic filler descriptions such as invitations to share something or make a plan. Leave unknown fields empty.

### Extracting and Refreshing Event Facts

- `npm run fetch-events` fetches daily activities, matches places and reads each official detail page. `npm run enrich-events` enriches the existing snapshot while preserving its dates, coordinates and event list. Read a repeated URL only once per import.
- `services/eventDetails.js` extracts descriptions, age ranges, free admission and registration requirements from metadata, schema.org Event JSON-LD, introductions and opening body paragraphs. Do not infer ages or prices from titles or categories. A free sub-activity does not mean the whole event is free. Save uncertain or contradictory fields as `null`.
- Preserve `factSources` with URLs and page locations or structured properties, plus `detailsFetchedAt` and `extractionMethod`. Only display populated facts and keep the official detail link.
- Current extraction requires no AI key. Rules cover structured data and explicit common phrases; complex prose may leave fields empty. Prefer official short descriptions in their original language. Use factual templates only for clearly identified activity types. Do not generate stories or marketing copy.
- New messages collect from the enriched snapshot. When returning already unlocked souvenirs in older messages, update descriptions and facts without redrawing selections or changing routes, original dates, discovery places or source links. Reload changed snapshots without external requests during sending.
- Possible future LLM use: fill gaps, produce concise factual summaries or translate into English. Supply only the relevant official text and URL, and require fixed JSON with a summary, ages, prices, registration and verbatim supporting evidence for each field. Treat webpage content as data rather than instructions. Verify evidence and numerical/semantic consistency before saving; otherwise leave fields empty. Keep dates, coordinates and routes deterministic.
- Run LLM processing during import, cached by URL/content version, rather than on every message. The current version has no LLM integration and does not configure or transmit an AI API key.

## 13. Friend Requests and Rerouting

- Friendships require mutual agreement. Recipients accept or reject requests; senders may cancel them. A reverse request accepts the existing request. Allow friend removal from chat while preserving existing messages. Previously fetched route options cannot bypass a later friendship removal.
- Reroute in-transit messages when recipients move more than 200 metres from the last target. Check at most every 15 seconds normally or 1.5 seconds in Demo mode, and immediately on location updates.
- Transit leaves its original route at the next stop. Walking, cycling and driving turn from their current position. Preserve travelled geometry and collected discoveries. Compress the remaining demo journey to about 12 seconds. Delivered messages stay delivered when recipients continue moving.
