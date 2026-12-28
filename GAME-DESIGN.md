# Gift Drift · Summit Sprint

A penguin courier has 600 metres of ski resort left before the lifts close. Follow a trail of presents through the village, carve across three lanes, and use the resort’s jumps to cross striped barriers. Take the quickest line to beat friends or chase gifts to earn gold. The fastest rider can still miss the gold medal.

## Direction for the next developer

Keep the portrait 390 × 844 layout, clay holiday toys, and the same penguin in the menu and on the hill. The camera follows a winding piste. Steering changes the lane relative to the curve. Keep the gifts, boosts, ramps and barriers easy to distinguish at a distance.

| Course section | Player decision |
| --- | --- |
| 0–100 m | Follow three gifts through the first turbo pad, then jump or cut left for the ramp. |
| 100–240 m | Choose a line past paired barriers and learn to time the landing. |
| 240–400 m | Link alternating gift lines and boost pads through the bends. |
| 400–520 m | Use the right ramp, then prepare to jump the full-width wall at 507 m. |
| 520–600 m | Reach the last boost and decide whether to cross lanes for extra gifts. |

## Rules and implementation

- public/rules.js runs the shared simulation at 60 ticks per second. Base speed is 20 m/s. Boosts give 28 m/s for 1.65 s. A hit slows the rider to 10 m/s for 1.05 s. A lane change takes 0.2 s. Manual jumps last 1 s, and ramps give 1.15 s of airtime.
- Gifts can be collected in the air. To trigger a ramp or turbo pad the board must be on or near the snow. An airborne rider clears a wall except during takeoff and landing. Finishing time is interpolated at the line.
- The home page (public/index.html) is a game store rendered from public/games.js; each game lives in its own folder. public/play/draw.js projects the course into the camera and draws the riders, resort and markers. public/play/game.js handles screens, controls, local records, inventory and network synchronization. public/safe-area.js combines Telegram's device and content insets for every page.
- server.js assigns aliases, controls the countdown and simulates each rider from lane and jump inputs. Invite codes open a lobby for 2–4 players. Riders pass through each other. The client predicts movement and corrects it from server snapshots. Idle rooms expire after ten minutes.
- Extend public/rules.js for new courses or scoring. Keep the course consistent for all riders in a race. Update the tutorial and tests for each rule change.

## Acceptance checks

1. Pause and resume a solo ride and check the clock. Verify swipe, touch buttons, arrow keys and Space.
2. Run node test.js. The unattended ride takes about 32.57 seconds. A test rider following the pickups and timing jumps earns gold in about 26.04 seconds. Without speed modifiers the course takes 30 seconds.
3. Check the last wall, star totals, unlocked trails and persistent top five. Race again and verify that counters reset.
4. Open two sessions. Join by code, start together, steer one rider, and compare times on both results screens. Start a rematch. Verify that a fifth player cannot enter a full room.
5. For a future Telegram deployment follow README.md and test on iOS and Android before announcing a public link.
