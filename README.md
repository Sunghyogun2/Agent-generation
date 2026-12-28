# Gift Drift · Summit Sprint

A penguin courier has 600 metres of ski resort left before the lifts close. Carve across three lanes, follow the presents, boost on teal chevrons and jump the striped barriers. Finish in under 30 s with 15 gifts for gold, race friends in rooms of 2–4 riders, and unlock snow trails with the stars you earn. The design brief lives in [GAME-DESIGN.md](GAME-DESIGN.md).

Runs anywhere Node 18+ runs, with zero packages. Plays token-free in any browser; Telegram support is an optional, server-side opt-in.

## Quick start (no Telegram, no tokens)

```bash
node server.js        # serves the game store on http://localhost:8087/
```

`/` is the **game store** — a claymorphism home page listing every published game, currently Gift Drift · Summit Sprint. Its Play button opens the game at [`/play/`](http://localhost:8087/play/); the game's store button and Telegram back navigation return to `/`. Open the printed address on any device on your Wi-Fi. On Windows you can double-click `Start Game.cmd` instead. With no environment variables set, no Telegram code runs at all — this is the token-free local play mode.

## Automated tests

```bash
node test.js          # shared course simulation: straight ≈ 32.57 s, gold ≈ 26.04 s
node test-bot.js      # Telegram bot against a mocked transport (no network)
node test-room.js     # 2-player room race on a pinned clock: countdown, inputs, consistent results, rematch + the 4-player limit
node test-server.js   # real HTTP layer: store, game pages, room API, guards, token secrecy
node test-store.js    # store manifest, safe-area insets (76 px content case), bot wiring
npm test              # runs all five
```

## The game store

The store is a static page (`public/index.html` + `store.css` + `store.js`) rendered from one editable manifest, `public/games.js` — the single source of truth used by the store page, the bot and the tests:

```js
{
 id:'summit-sprint',          // unique game id
 title:'Gift Drift · Summit Sprint',
 tagline:'…',                 // one-line pitch on the card
 artwork:'resort.png',        // image under public/
 solo:'Solo ride',            // info badges (any may be omitted)
 multi:'Race 2–4 friends',
 players:'1–4 players',
 url:'/play/',                // launch target: a folder with index.html
 accent:'#1fbcda'
}
```

**How to add a game** (owner-made only — nothing is paid or faked):

1. Create `public/<your-game>/index.html` as a static page (assets alongside it, no build step). Serve everything with relative paths; shared helpers `../rules.js` and `../safe-area.js` are available.
2. Append one entry to `public/games.js` with the fields above.
3. Restart `node server.js`. The store shows the new card automatically, `/play` launches the **first** entry, and room-code deep links (`?startapp=CODE`, `?room=CODE`) forward to the first entry's Join screen.

Six-character room links keep working end to end: `t.me/<bot>?startapp=CODE` opens the Main Mini App (the store), which immediately redirects to the first game's Join confirmation screen; plain `https://…/?room=CODE` behaves the same, and `/play/?room=CODE` lands on the Join screen directly. The rider always confirms the seat by pressing **Join** — launch parameters are untrusted hints and identity is never asserted from them.

## Configuration

Copy `.env.example` to `.env` (it is gitignored) or export real environment variables — real variables always win.

| Variable | Who sees it | Purpose |
| --- | --- | --- |
| `PORT` | server | Listen port, default `8087`. `HOST` narrows the bind address (e.g. `127.0.0.1` behind a proxy). |
| `BOT_USERNAME` | public | Bot handle without `@`. Served from `/config.json` so the client can build public `t.me/…?startapp=CODE` invite links. Setting it alone still works in local play. |
| `BOT_TOKEN` | server only | Token from @BotFather. Used solely for `api.telegram.org` requests by `bot.js`; never placed in any message, button, log line, `/config.json` or public file. |
| `APP_URL` | public | The HTTPS origin where this app is hosted; the URL the bot's store button opens. Must be `https://` — validated at startup, refused otherwise. |

The bot starts only when `BOT_TOKEN` **and** `BOT_USERNAME` **and** `APP_URL` are all set; if any is missing or malformed the server logs `Telegram bot disabled: …` and local play continues.

Bot behaviour with the store enabled:

- **Menu button and `/start`** open the **store** (`APP_URL`).
- **`/play`** opens the **first manifest game** directly (`APP_URL` + its launch target).
- **`/start CODE`** replies with the `t.me/…?startapp=CODE` invite plus a *Join in the Mini App* button (`APP_URL/play/?room=CODE`).

## Manual Telegram setup (BotFather)

1. In Telegram, open [@BotFather](https://t.me/BotFather) → `/newbot`. Choose a display name and a username (must end in `bot`). Copy the token it prints.
2. Put the token in `.env` as `BOT_TOKEN=1234567890:AA…`, plus `BOT_USERNAME` (without `@`) and `APP_URL=https://your.domain`.
3. Host the app on public HTTPS (below) and run `node server.js`. On boot the bot registers the `/start` and `/play` commands (`setMyCommands`) and points the chat menu button at `APP_URL` (`setChatMenuButton`) — no BotFather menu configuration needed for that.
4. **Configure the Main Mini App** once so `?startapp=CODE` deep links resolve: in BotFather send `/newapp` (or *Bot Settings → Mini App → Configure Mini App*), pick your bot, and set the Mini App URL to exactly `APP_URL` — the store root. Upload/choose the resort artwork as the cover if asked. This "Main Mini App" is the URL Telegram opens for every `t.me/<bot>?startapp=…` link, which is why the store routes room codes to the game. Keep the domain identical to `APP_URL`; Telegram also requires the domain to be set there before `web_app` buttons will open it.
5. Open `t.me/YourBot` → **Start** → the store appears; tap **Play** on Summit Sprint. `/play` skips straight into the game.
6. Room invites: create a room in the game → **Invite in Telegram** → the link is `t.me/YourBot?startapp=CODE`. Opening it launches the Main Mini App with the six-character code and lands on the Join confirmation screen; the rider confirms by pressing **Join** — nobody is ever seated without pressing it. Sending `/start CODE` to the bot produces the same buttons for chat rooms.

## HTTPS hosting requirements

Telegram only opens Mini Apps over HTTPS, so the bot buttons refuse anything else (`bot.js` validates `APP_URL` at startup):

- A valid TLS certificate for the `APP_URL` hostname (Let's Encrypt via Caddy/nginx/certbot, or a host that terminates TLS for you: Fly.io, Render, Railway, Cloudflare Tunnel, …).
- The same origin must serve the static files **and** the `/room` API — the client uses relative URLs. Proxy both to the Node process.
- Keep the process running (systemd, Docker, pm2…). The server simulates rooms for ten minutes of idleness before expiring them.
- The bot polls `api.telegram.org` (long polling, `getUpdates`), so the host needs outbound HTTPS to that domain. No webhook or public inbound endpoint is required.
- Set `HOST=127.0.0.1` when a reverse proxy fronts the Node process.

## How rooms work

Create a room (share the six-character code or the invite link), 2–4 riders join, the host starts, everyone gets the same 3.5 s countdown, and the authoritative simulation runs on the server at 60 ticks/s from lane and jump inputs only. Riders pass through each other; results arrive as snapshots, so every client sees identical times and placings; the host can call a rematch. The server never learns who anyone "really" is — launch parameters are untrusted hints, room codes are validated before use, and everyone keeps their guest alias (Pip, Coco, Lulu, Rudy).

## Security notes

- `BOT_TOKEN` lives in `.env`/environment on the server. `test-server.js` and `test-bot.js` both assert it never appears in a client-facing payload.
- `initData`, `start_param` and URL parameters are treated as hints only: a valid six-character code prefills the join screen, and identity is never asserted from unverified data.
- Origin checks and input size limits guard `/room`; static files are served from a fixed allowlist.

## Remaining manual device checks

Automated tests cannot cover real hardware. Before announcing a public link, verify on physical devices:

1. **iOS + Android Telegram**: the Mini App opens, `ready`/`expand` fire, vertical swipes are disabled on 7.7+, and the game canvas fills the viewport in both portrait orientations of the Telegram UI (with and without the keyboard).
2. **Safe areas**: on notch/Dynamic Island and home-indicator devices the stage scales and shifts inside the combined `safeAreaInset`/`contentSafeAreaInset` (watch the expanded-header case: ~76 px content inset with zero device inset); no HUD element sits under Telegram's header or the home bar, on the store and in the game.
3. **Back navigation**: from the store, Play → game → Telegram back returns home-by-home to the store; inside a race, back pauses first. The store hides the back button (it is the entry screen).
4. **Haptics**: light impact on gift/boost/barrier events and success/warning/error notification on the results screen feel right (and are absent in ordinary browsers).
5. **Invite flow**: tapping `t.me/…?startapp=CODE` from a chat opens the store and hops to the Join confirmation screen, Join confirms, and the share sheet works from the lobby.
6. **Store on small screens**: the card list scrolls, the penguin hero and snow render, and the Play button is comfortably reachable one-handed.
7. **Race over cellular**: two real devices on different networks join by code, finish, and rematch.
