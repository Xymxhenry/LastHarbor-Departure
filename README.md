# Last Harbor: Departure

English | [简体中文](README.zh-CN.md)

> One harbor. One last boat. No rescue is coming.

**A five-chapter first-person survival horror game set in a rain-soaked industrial harbor. Survive infected workers and hostile security forces, restore the port's infrastructure, and find a way out before dawn.**

**[Play online · All five chapters](https://lastharbor.zhuiguang.tech/)** · [Gameplay](#gameplay-video) · [Run locally](#getting-started) · [Controls](#controls) · [Release notes](CHANGELOG.md)

Use a desktop browser with WebGL 2 and hardware acceleration, a keyboard and a mouse. Choose **New game** or **Continue** from your last chapter entrance. Playing online requires no installation.

[![Last Harbor: Departure — the game's title screen over a rain-soaked container yard](docs/media/last-harbor-title.jpg)](docs/media/last-harbor-title.png)

## New in v1.1

- **Choose your route.** Press **M** for the map and objective log. Gold diamonds mark destinations and blue crosses mark supplies. The path is up to you.
- **Time to prepare.** The first group in Chapter 2 wakes as you enter the lanes. You can double back for supplies and bypass any of the three guard booths.
- **Pursuit across levels.** Infected can follow you up the yard and warehouse stairs at Berth 7. They also keep track of you when you jump or climb onto a crate.
- **Language and performance settings.** Switch between English and Simplified Chinese, change guidance and mouse look, or set a 30 or 60 FPS target for adaptive graphics.

## About the game

Last Harbor: Departure is a complete, single-player story about surviving a night inside a sealed cargo port. Move between cramped container lanes, exposed loading yards and industrial control corridors, with limited ammunition and machinery that still answers to somebody.

The five chapters form one continuous campaign. Chapter briefings, dialogue, radio transmissions and HUD messages carry the story through to its conclusion. Choose **English** or **简体中文** in Settings on the title or pause screen. Language changes take effect immediately.

The game expands on **Saltline**, the game from [Felix Rieseberg's](https://github.com/felixrieseberg) Claude Fable 5.2 experiment. Its harbor environment and core rendering and game technology remain the foundation of this adaptation. See [Credits](CREDITS.md) for the original game, Chinese localization and added assets.

## Story

**Zijin Harbor, 2029.** A cargo ship returns from the open sea after losing contact. Soon, reports of infection spread through the docks. Emergency restrictions become a full lockdown. The evacuation stops before everyone can leave.

Seven days later, at 23:47, you are an emergency maintenance technician separated from your team. Rain beats against abandoned containers. The radios offer little but static. Somewhere beyond the darkened yards, a port announcement keeps repeating: the last boat is leaving from Berth 7.

Reaching the waterfront means crossing a harbor whose power, gates and fuel systems no longer work as they should. You know how to repair the machinery. You do not know whether the voice on the loudspeakers is guiding you toward safety. Before dawn, you will have to find out.

### Five chapters

| Chapter | A glimpse of the night |
| --- | --- |
| **01 — Berth 5: The Last Guard** | Familiar loading lanes feel different after the evacuation. A few lights still cut through the rain. |
| **02 — Blackbox Yard: A Road Without Light** | Container walls close around a path that is easy to lose. Beyond each turn, darkness erases the distance. |
| **03 — Berth 6: Clearance Order** | Open concrete offers little shelter beneath the floodlights. Every stretch of exposed ground feels longer than it should. |
| **04 — Lockdown: Sector 7 Control Center** | Fences and industrial corridors narrow the way toward the waterfront. The port's machinery is quieter here, but never quite silent. |
| **05 — Berth 7: Departure Tonight** | Warehouses and rain obscure the edge of the harbor. Somewhere beyond them lies the possibility of open water. |

## Features

- **First-person survival.** Manage a rifle, P12 pistol and knife, watch your ammunition, and use solid containers, vehicles and industrial cover. Equipment and controls are operated at close range.
- **A harbor in the rain.** Container stacks, cranes, warehouses and working machinery sit beneath rain, floodlights and reflected light on wet ground, beside a moving sea.
- **A complete five-chapter campaign.** Briefings, dialogue, corporate radio and HUD storytelling carry the journey from the darkened yards to the harbor’s edge.
- **Different threats.** Infected workers, armed clearance personnel, robotic hounds, drones and snipers call for different use of space and cover.
- **Faction combat.** In later encounters, infected and security forces can attack one another. A changing fight can create a brief opening to move.
- **Infrastructure as a way out.** Power, warehouse access, authorization overrides and fuel transfer make the harbor's facilities part of survival.
- **Play in a desktop browser.** Three.js and WebGL 2 power the game. Use a keyboard and mouse. No separate game client is required.

## Gameplay video

[Watch the gameplay video — 1 min 14 sec](docs/media/gameplay.mp4)

## Getting started

Install **Git, Node.js 20 or later and npm**. From a terminal, run the following commands.

```sh
git clone https://github.com/zhuiguang49/LastHarbor-Departure.git
cd LastHarbor-Departure
npm ci
npm run dev
```

Open [the local game](http://127.0.0.1:4181/) or [the campaign entry](http://127.0.0.1:4181/campaign/). Both lead to the title screen. Leave the terminal open and press **Ctrl+C** to stop the server. If the port is busy, run `HARBOR_PORT=4182 npm run dev` on macOS or Linux and open [port 4182](http://127.0.0.1:4182/).

`npm run dev` builds once and starts the preview. Stop and rerun it after editing the source. Use `npm start` to serve an existing build. Saves are separate for the public site, localhost and each port.

### Returning to the harbor

The game automatically saves the start of each chapter in this browser. **Continue** shows the chapter and save time. After a death, **Retry** restores your equipment, ammunition and mission progress at that entrance. Changes made later in the chapter are lost. Starting a new campaign asks before replacing an existing save. Settings are stored separately. Clearing site data or leaving a private session can remove the save.

Press **M** for the map and objective log. Standard guidance shows your bearing. Assisted guidance adds the straight-line distance to the objective. Immersive mode hides the minimap and world marker. You choose your own path. Exploration is rediscovered on retry or reload.

At the entrance to the Blackbox Yard, you can return to the gate for supplies before venturing into the first aisle. Look for white guard booths with green crosses. Press **E** to open the sliding doors and walk inside. The three booths provide shelter and supplies. You can bypass all of them. Infected lose your trail inside and must detect you again after you leave.

Auto graphics adjusts quality during play toward a 30 or 60 FPS target. Reload after changing texture or wet ground mask resolution. Press **F3** for diagnostics and export a local JSON report from Advanced graphics. See [Graphics and performance](docs/GRAPHICS.md).

### Static hosting

Choose one build for your server. Each command replaces `dist/`. Run `npm start` to preview the most recent build.

| Destination | Build | Mount path |
| --- | --- | --- |
| Local preview or your own static host | `npm run build` | `/` |
| This project's custom domain | `npm run build:pages` | `/`, includes the `CNAME` for `lastharbor.zhuiguang.tech` |
| GitHub Pages project site | `npm run build:pages:project` | `/LastHarbor-Departure/` |

Serve the entire contents of `dist/` at the matching path, including hidden files. Preserve the directory structure and serve `.mjs` as JavaScript. Use HTTP or HTTPS. Opening the built HTML directly from disk can block modules and assets.

This repository keeps source on `main` and publishes static files from `gh-pages`. See the [deployment and verification guide](docs/DEPLOYMENT.md).

## Controls

| Input | Action |
| --- | --- |
| W / A / S / D | Move |
| Mouse | Look |
| Left click | Shoot / attack |
| Right click | Aim |
| 1 / 2 / 3 | Rifle / P12 pistol / knife |
| R | Reload |
| Shift | Sprint |
| Ctrl or C | Crouch |
| Space | Jump |
| Q | Toggle flashlight |
| E | Interact |
| P / Esc | Pause |
| M | Open or close the tactical map and objective log |
| N, [ and ] | Toggle or zoom the minimap |
| Drag or arrow keys on the map | Pan |
| Wheel or + / − on the map | Zoom |
| Space / Esc on the map | Recenter / return to the game |
| F3 | Toggle performance diagnostics |
| ← / → or Space during story screens | Previous / next page. Space advances. |
| Enter on the final story page | Confirm / continue |

Weapons must be picked up separately. Follow the on-screen confirmation prompt for briefings and dialogue.

In Settings, Mouse look defaults to Auto. It uses a free cursor on detected software renderers and pointer lock on supported hardware-accelerated browsers. Choose Free cursor or Capture to override it. With the cursor free, hold it at the edge of the screen to keep turning. Press M for the map and Esc to return to play.

## Development and verification

Run `npm ci`, `npm run build`, `npm test` and `npm run test:release`. For browser checks, leave `npm start` running in another terminal and run `npm run test:browser` with Chrome installed. Use `npm run benchmark` for the repeatable Chapter 1 sample.

With the local preview running, use `node scripts/release/campaign-browser.mjs` for a continuous input replay. Set `HARBOR_LANG=zh-CN` for Chinese. It runs on a fixed clock and skips intermediate 3D draws. See the [RC3 test report](docs/V1.1-QA.md) for the conditions and manual checks.

- [v1.1 release notes](CHANGELOG.md) · [Campaign QA](docs/V1.1-QA.md) · [Map and encounter checks](docs/V1.1-RC4.md)
- [Blackbox Yard](docs/CH2-GAMEPLAY.md) · [Infected AI](docs/INFECTED-AI.md) · [Combat](docs/COMBAT.md)
- [Navigation](docs/NAVIGATION.md) · [Localization](docs/LOCALIZATION.md) · [Performance comparison](docs/PERFORMANCE.md)

## Credits

- **Original game: [Saltline](https://saltline.games/play/index.html), from [Felix Rieseberg's](https://github.com/felixrieseberg) Claude Fable 5.2 experiment.** Thank you for the harbor environment, rendering and core game technology that made this adaptation possible.
- **Chinese localization: 几猫汉化版.** Thank you for the Chinese localization used in this project.
- **[Tripo AI](https://www.tripo3d.ai/).** Selected character, equipment and environment assets were created or processed with its assistance.
- **[ElevenLabs](https://elevenlabs.io/).** AI-generated infected sound effects complement Saltline's procedural audio and the project's synthesized effects.

<p><a href="https://threejs.org/"><img src="docs/media/tech-threejs.svg" width="28" height="28" alt="Three.js"></a> Three.js &nbsp; <a href="https://www.khronos.org/webgl/"><img src="docs/media/tech-webgl.svg" width="28" height="28" alt="WebGL"></a> WebGL &nbsp; <a href="https://developer.mozilla.org/en-US/docs/Web/JavaScript"><img src="docs/media/tech-javascript.svg" width="28" height="28" alt="JavaScript"></a> JavaScript</p>

Full acknowledgments and technology credits: **[CREDITS.md](CREDITS.md)**.

## License & attribution

Original LastHarbor contributions use the **[PolyForm Noncommercial License 1.0.0](LICENSE)**. Modification and noncommercial redistribution are permitted with project attribution; commercial use requires separate permission. Full terms and attribution requirements are in [NOTICE](NOTICE), with third-party notices in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
