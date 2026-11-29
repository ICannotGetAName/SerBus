# SerBus

**Your message rides through Munich. If the train is late, your message is late too.**

Built for **hackaTUM · City of Munich · Happy Vibes Munich**. Send a letter to a friend, follow its journey, and discover activities, history, food and green spaces along the way. The message changes course if its recipient moves, and reveals its contents and collected souvenirs on arrival.

[Run locally](#run-locally) · [Try the demo](#try-the-demo) · [Presentation](#presentation) · [Data sources](#data-sources)

![SerBus demo: a message travels through Munich and collects nearby discoveries](docs/images/demo-overview.png)

## A message with a journey

- Choose public transport, walking, cycling or driving between you and a friend.
- Watch the envelope move on the map, with timetable-based progress and delay updates where available.
- Collect **Events & Activities**, **History & Culture**, **Food & Beverage**, and **Nature & Outdoors**, with photos and source links.
- Follow a moving recipient: public transport changes course at the next stop; other modes turn from their current position.
- Keep the surprise: recipients see **In transit** until the letter arrives.
- Compare transport options using estimated CO₂ emissions relative to driving the same route.
- Enable **Demo mode** to compress a journey into about 15 seconds and trigger a delay manually.

<table>
  <tr>
    <th>Choose a route</th>
    <th>Discover Munich</th>
    <th>Receive the letter</th>
  </tr>
  <tr>
    <td><img src="docs/images/choose-route.png" width="250" alt="Route selection with public transport, walking, cycling and driving options"></td>
    <td><img src="docs/images/discover-munich.png" width="250" alt="An envelope travelling past local discoveries on the Munich map"></td>
    <td><img src="docs/images/delivered-message.png" width="250" alt="A delivered letter with its route and collected souvenirs"></td>
  </tr>
</table>

Images are frames from an earlier version of the scripted walkthrough. The final presentation is [presentation/demo_09_00.html](presentation/demo_09_00.html). Follow the instructions below to run the interactive app.

## Run locally

### Requirements

- **Node.js 22.13 or later**, with npm. The backend uses the built-in `node:sqlite` module.
- A browser. Internet access is needed for live route requests, map tiles and remote place photos.
- No separate database installation or AI API key is required. SQLite is created automatically at `Backend/data/app.db`.

All commands below start from the **repository root**, the folder containing `Backend/`, `Frontend/` and `shared/`.

### 1. Install dependencies

```bash
npm --prefix Backend install
npm --prefix Frontend install
```

### 2. Start the backend

Open a terminal at the repository root:

```bash
cd Backend
npm run dev
```

The API runs at **http://localhost:5001**. You can check it at [http://localhost:5001/api/meta](http://localhost:5001/api/meta).

### 3. Start the frontend

Open a **second terminal** at the repository root, keeping the backend running:

```bash
cd Frontend
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**. Vite forwards `/api` requests to the backend on port 5001. Keep that backend port unchanged when using the default development configuration.

### Optional: load sample accounts

For a disposable demo database, run this from `Backend/`:

```bash
npm run seed
```

**This resets all existing users, friendships and messages in the local database.** It creates `anna`, `ben`, `clara` and `david`, preferred locations, friendships and sample letters. `clara` has no Deutschlandticket. Sample journeys use normal speed, so seed shortly before presenting if you want letters in transit.

You can also start with an empty database and create accounts by entering new usernames on the login screen.

## Try the demo

1. **Open two independent browser sessions**, such as a normal window and an incognito window. Log in as different users. Ordinary tabs share the same login.
2. **Set locations in Profile.** For a same-room demo, turn GPS off and choose different preferred stops, such as **Marienplatz** and **Ostbahnhof**. Sending requires locations at least 50 metres apart.
3. **Become friends.** In Friends, select **Add friend**, enter the other username, and accept the request in the receiving account. Seeded friends are already connected.
4. **Write a message.** Open a chat, enter a letter and choose its route. To use public transport, enable **I have a Deutschlandticket** in the sender's Profile; this is a demo declaration, not a linked ticket account.
5. **Choose souvenirs and enable Demo mode.** Select themes or **Surprise us**, then send. On the sender's Map, follow the envelope and open the collected discoveries.
6. **Show a delay or a moving recipient.** During a public-transport demo journey, open the envelope and choose **Make it 5 min late**. To demonstrate rerouting, change the recipient's preferred stop by more than 200 metres while the letter is travelling. A rerouted demo journey takes about 12 more seconds.
7. **Receive the surprise.** The recipient first sees **In transit**. On delivery, the message becomes readable; open its bubble to see the journey and collected souvenirs. Replies make their own journey.

Public transport follows available timetable and delay data. Movement between stops is calculated by the trip engine; it is not a live GPS feed from the vehicle. CO₂ figures compare transport scenarios and do not measure emissions physically avoided by sending a digital message.

## Refresh local discovery data

Data snapshots are included, so the app can start without downloading datasets first. Refresh events on the day of your demo; city landmarks change less frequently.

Run from `Backend/`:

```bash
npm run fetch-events
npm run fetch-city
```

| Additional command | Purpose |
| --- | --- |
| `npm run enrich-events` | Update official event descriptions and facts without replacing existing dates or coordinates. |
| `npm run fetch-page-photos` | Find event and venue images on their source pages. |
| `npm run fetch-place-photos` | Supplement place images using official tourism data and matched Wikipedia / Commons records. |

Each souvenir retains its original source link. Photo metadata retains attribution and rights information. The app selects discoveries from local snapshots; it does not scrape pages while sending a message.

### Recorded-data mode

To bypass external route requests, start the backend with `OFFLINE=1`.

**PowerShell**, from `Backend/`:

```powershell
$env:OFFLINE = "1"
npm run dev
```

**macOS / Linux**, from `Backend/`:

```bash
OFFLINE=1 npm run dev
```

Public transport then replays the recorded **Hbf → Ostbahnhof** connection; walking, cycling and driving use simplified paths. This mode does not provide live routes between arbitrary endpoints. Map tiles and remote photos still require internet access. In PowerShell, run `Remove-Item Env:OFFLINE` before restarting to return to live requests.

## Serve the built app from one address

From the repository root:

```bash
npm --prefix Frontend run build
npm --prefix Backend start
```

Open **http://localhost:5001**. Express serves both the built frontend and the API, so Vite is no longer needed.

For a phone on the same network, use `http://<your-computer-LAN-IP>:5001`. Allow the server through your local firewall if necessary. GPS requires HTTPS or localhost; on a plain HTTP LAN address, use a preferred stop in Profile.

## Presentation

Open [presentation/demo_09_00.html](presentation/demo_09_00.html) locally in your browser for the final, approximately three-minute walkthrough. Click **Play**, use **Space** to pause or resume, and use the progress slider to seek. Keep its adjacent `film/` folder with the HTML file. GitHub displays HTML source, so download or clone the repository to play it.

The walkthrough includes the opening joke, route selection, delayed delivery, discoveries, recipient movement and the reply. Its scripted scenes illustrate the product; the app itself runs with the backend and frontend described above.

## Project structure

```text
Backend/       Express API, SQLite storage, routing and data import services
Frontend/      React + Vite app, Leaflet maps and mobile interface
shared/        Shared trip engine, discovery themes and emissions calculations
fixtures/      Recorded transit responses and local discovery snapshots
presentation/  Final HTML presentation and its supporting assets
docs/images/   README images captured from the presentation
```

## Data sources

- **Routes, timetables and available delay updates:** MVG's unofficial API. No API key is used; production access and usage terms need separate review.
- **City discoveries:** [Munich Open Data](https://opendata.muenchen.de), including tourism points of interest, markets, Christmas markets and street-name explanations.
- **Dated events:** [muenchen.de](https://www.muenchen.de/veranstaltungen), with additional venue details from official publishers.
- **Maps and non-transit paths:** [OpenStreetMap](https://www.openstreetmap.org) and the FOSSGIS-operated routing service used by openstreetmap.org.
- **Emissions estimates:** [Umweltbundesamt transport emission factors](https://www.umweltbundesamt.de/themen/verkehr/emissionsdaten), reference year 2024.
- **Place photos:** official source pages and individually attributed Wikipedia / Wikimedia Commons records. Rights vary by image; source attribution is preserved.

## Tests and demo limitations

From the repository root:

```bash
npm --prefix Backend test
```

Tests cover the shared trip engine and HTTP API, including delivery visibility, rerouting and discovery data handling. They use in-memory or temporary databases and recorded fixtures, without external API requests.

This is a hackathon prototype. Login is username-only, message updates are polled, and live data availability varies. On an initial route request failure, transit falls back to the recorded Hbf → Ostbahnhof trip. During rerouting, unavailable transit connections fall back to walking from the diversion stop. Missed connections are not fully replanned from live delay updates.
