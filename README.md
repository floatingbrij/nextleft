# nextleft.floatingbrij.com

The website for Nextleft, a handlebar display that shows the next turn. Plain HTML, CSS and JavaScript with no build step. Any static file server will run it, for example `python3 -m http.server`.

`display.js` redraws the device's screen from its firmware. `app.js` plays the firmware's demo ride.

## How it moves, and why

Things people touch run on springs (`motion.js`), so they can be interrupted at any moment. Text and layout never bounce. Visitors who ask for less motion get the same page without it, and the demo ride stands still.

| Principle | Where |
|---|---|
| Exaggeration | The arrow in the logo shoots past its mark, then returns |
| Origin awareness | The settings menu grows out of the button |
| Staggering | Steps and rules arrive in reading order |
| Squash and stretch | The button, the receiving display and the final pin |
| Rubber banding | The throttle stretches past its stop |
| Doherty threshold | A tap changes the screen on the next frame |
| Anticipation | The display dips the other way before a turn, and a ring fills during a hold |
| Fitts's law | A 72-pixel button and a grip as wide as the device |
| Slow in, slow out | A shared place eases out of the phone and into the display |
| Hick's law | One button with two actions, and the answers folded away |
| Follow through | The display rocks and settles after a tap or a turn |
| Arcs | A shared place travels on a curve |
| Von Restorff effect | Yellow only ever means "press this" or "now" |
| Timing | Taps are instant, the menu takes about 300 ms, a hold 650 ms |
| Interruptible motion | The menu, throttle and lean can all change direction midway |
| Secondary action | The display leans while the map does the talking |
| Solid drawing | The grip is a cylinder, the button a dome, the case has depth |
| Frequency of use | The logo's arrow plays once a visit |
| Peak-end rule | Rolling the throttle is the high point, and a pin drops at the end of the page |

Overpass, drawn from American road-sign lettering, is in `fonts/` under the SIL Open Font License. The logo is the letter n, whose top-left serif is a left-turn arrow. Files are in `brand/`.
