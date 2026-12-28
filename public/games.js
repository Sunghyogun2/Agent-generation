// Game store manifest — the single source of truth for the store page, the
// bot's /play button and the tests. To add an owner-made game:
//   1. Create public/<your-game>/index.html (static assets, no build step).
//   2. Append an entry here. The store shows it as a card automatically.
// Fields: id (unique), title, tagline, artwork (file under public/),
//         solo / multi / players (info badges), url (launch target, must be a
//         directory containing index.html), accent colour.
// The FIRST entry is the default: /play opens it and room-code links
// (t.me/<bot>?startapp=CODE and /?room=CODE) are forwarded to its join screen.
const GAMES=[{
 id:'summit-sprint',
 title:'Gift Drift · Summit Sprint',
 tagline:'Carve 600 metres of piste as a penguin courier. Follow the presents, boost on teal chevrons, jump the barriers and beat the 30-second gold run.',
 artwork:'resort.png',
 solo:'Solo ride',
 multi:'Race 2–4 friends',
 players:'1–4 players',
 url:'/play/',
 accent:'#1fbcda'
}]
if(typeof window!=='undefined')window.GAMES=GAMES
if(typeof module!=='undefined')module.exports=GAMES
