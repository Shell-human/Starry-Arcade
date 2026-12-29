# Split Kart (pitparty)

**English** · [简体中文](../../../games/pitparty/README.md) · [Game Index](../../README.md)

1–4 karts per room, bots optional. Each player drives one kart from their own device while split-screen shows opponents' views. The host picks the track, mode, and lap count in the lobby. The garage offers 6 kart frames and 9 drivers; drivers cannot be duplicated.

## Manual Driving

| Action | Keyboard | Touch |
| --- | --- | --- |
| Accelerate | Hold ↑ or W | Hold Gas |
| Steer | ← → or A D | Tap/hold Left & Right buttons, or drag sideways on the track to adjust steering angle |
| Brake & Reverse | ↓ or S | Brake button; keep holding after stopping to reverse |
| Drift | Hold Shift while turning after accelerating; release once a charge bar fills | Steer with the left hand; slide the right thumb from Gas to Drift to keep accelerating, then slide back to Gas to release the drift |
| Item & Reset | Space to use item, R to return to the last checkpoint | Tap Item or Return to track |

Every start defaults to manual control. You can toggle Auto gas during a match, while steering, braking, and drifting stay manual. Losing focus, switching to the background, opening a modal, rotating the screen, or rejoining releases all inputs and turns Auto gas off. Holding gas alone sends you off-track or into guard rails. Barriers on tracks such as Lava Works slow the kart while keeping heading under player control. In reverse, steering follows the rear's direction of travel, causing the nose to swing the opposite way.

## Racing & Time Trials

| Room Option | Gameplay |
| --- | --- |
| `map` | Sunset Canyon `kiln`, Moonlit Bay `islet`, Autumn Vale `glen`, Lava Works `sprue`, Neon Skyway `neon`, Ember Mine `ember`, Stardust Loop `prism`. |
| `trial=false` | Item race. Set `laps` to 1–3 and `pace` to Casual `club` or Pro `pro`. The first kart across the line earns 1 room point. |
| `trial=true` | Solo only; fixed layout, one lap, no item boxes. The referee records three sector splits. Finishing a full lap unlocks your fastest local ghost for future runs. |

Each lap is limited to 105 seconds. A race also ends once all humans finish or 15 seconds after the first kart finishes. Only `time>0` counts as finishing. Remaining karts are ordered by track progress, shown as "DNF" on the results page and shared race report, receive no rank or points, and do not set records.

New records are stored per track in the current browser under `star.kart.clock.2.<map>`. If only a legacy `clock.1` record exists, the garage displays that old time for reference, while split comparisons and ghost playback use only v2 records. If inputs drop or you rejoin mid-run, the trajectory may be incomplete and the run is not saved as a personal best. Legacy auto-gas and steering-assist preferences are cleared on load.

## From Input to Referee

- `PitPartyGame` in [room logic](../../../../games/partyplus.py) validates options, rosters, room points, and inputs. Starting requires an executable Node binary and the [referee bundle](../../../../vendors/partyplus/race.cjs). Each race runs in its own process communicating exclusively over stdin/stdout. Each lobby process supports at most six concurrent races. If all humans remain offline for more than 25 seconds, the race ends and the child process is reaped.
- The [race UI](../../../../static/js/g_kart.js) and [responsive styles](../../../../static/css/kart.css) manage controls and viewports. The lobby uses `Hub.sendAction("garage",{cartId:"drifter",charId:"fern"})`. During a race, `Hub.sendRaw({type:"drive",seed:g.seed,s:-1,g:true,b:false,d:true,item:false,reset:false})` accelerates and drifts left, where `g` is `Hub.getState().game`. Left is −1 and right is +1. The [referee](../../../../vendors/partyplus/worker.ts) converts this to world-space yaw sign at the entry point. Legacy clients' `assist` field is ignored.
- The browser resends state every 150 ms. The room samples at 20 Hz, preserving at most one brief press per tick. On an explicit `release`, disconnect, or more than 750 ms without input updates, the seat stays human while the kart releases gas, centers steering, and coasts to a stop. Only seats assigned as bots at match start use [CPU driving logic](../../../../vendors/partyplus/virgilvox/pit-party/sim/ai.ts).
- [Kart physics](../../../../vendors/partyplus/virgilvox/pit-party/sim/physics.ts) runs at 60 Hz. Clients drop stale frames using `seed` and `seq`. `cars` keeps the original `roster` order; split-screen only reorders viewport panes, highlighting your own kart inside a cyan border. Any field change must be synced with the [wire schema](../../../../vendors/partyplus/wire.ts).
- The [WebGL2 renderer](../../../../vendors/partyplus/virgilvox/pit-party/engine/scene.ts) and [lightweight Canvas renderer](../../../../vendors/partyplus/road.ts) share the [chase camera](../../../../vendors/partyplus/virgilvox/pit-party/engine/chase.ts), with each split pane independently tracking its kart's heading. Graphics context loss falls back to the lightweight perspective renderer while preserving the room and kart positions.
- Per the [build guide](../../../../vendors/partyplus/README.md), run `npm ci --ignore-scripts` and `node build.cjs` inside `vendors/partyplus`. Keep the referee bundle and [client bundle](../../../../static/packs/partyplus/race.js) updated together, bump the import version in `g_kart.js`, and retain the [license](../../../../static/packs/partyplus/LICENSE.txt).

## Verification

Run from the project root. Browser tests require Playwright Core and local Chrome, with `python3 run.py 15929` running in another terminal. Use `HOST` to specify another loopback port and `OUT` to set the evidence directory.

```sh
python3 -m unittest discover -s tests -p 'test_kart_trial.py'
N=4 PACE=pro MODES=left,right,backLeft,backRight,reverse,reset,lost,release,counter,cpu,idle,straight,pedal,trial,rejoin,race,drift,lap node qa/test_kart_engine.cjs
WEBGL=1 node qa/kart_controls.cjs
FLAT=1 DEVICE=phone node qa/kart_controls.cjs
KEYS=1 DEVICE=side node qa/kart_view.cjs sprue neon ember islet glen kiln prism
RECONNECT=1 node qa/kart_play.cjs trial
LOSS=1 node qa/kart_play.cjs race
FLAT=1 node qa/kart_play.cjs grip
FLAT=1 node qa/kart_timeout.cjs trial players cpu
```

[Referee tests](../../../../qa/test_kart_engine.cjs) run 7 tracks × 4 driver configurations × 18 scenarios. Gas-only, idle, and interrupted driving scenarios are expected to DNF. The [test driving policy](../../../../qa/kart_driver.cjs) used to finish laps is used exclusively inside the QA directory.

[Steering & camera tests](../../../../qa/kart_controls.cjs) check forward/reverse left-right steering, barriers, and multi-view projection, and accept `BROWSER=webkit` or `BROWSER=firefox`. `KEYS=1` in the [landscape road test](../../../../qa/kart_view.cjs) uses real key presses to clear the opening turn. [Browser live-play tests](../../../../qa/kart_play.cjs) verify time trials, ghosts, split-screen, items, two-finger drifting, portrait/landscape layouts, and rejoining; `LOSS=1` requires WebGL2 and simulates rendering context loss mid-race. The [timeout road test](../../../../qa/kart_timeout.cjs) runs solo time trial, four independent human seats, and vs-CPU with gas only, checking DNF markers, scores, records, and downloaded PNG race reports.

[Back to Game Index](../../README.md)
