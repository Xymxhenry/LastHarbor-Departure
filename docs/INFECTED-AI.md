# Infected behavior and CPU measurements

## What changed

In the yard, the three original groups each contain nine ordinary infected and three special trackers. Health, damage, reach, contact timing and movement speeds retain their original tuning. Difficulty changes come from perception, pursuit and the removal of repeated hit interruptions. These values still need human difficulty testing.

| Player cue | Clear range | Occluded range |
| --- | ---: | ---: |
| Crouched footstep | 6 m | 1.98 m |
| Walking footstep | 20 m | 6.6 m |
| Sprinting footstep | 31 m | 10.23 m |
| Landing above 4 m/s | 20 m | 6.6 m |
| Gunfire | 54 m | 38.88 m |

- Footsteps require native cadence, ground contact and actual displacement. A single occlusion ray reduces the effective distance. This approximation treats one and several obstacles alike. A valid queued sound wakes an idle actor even beyond its normal sleep threshold.
- Hearing records the position at emission. A direct observation can alert two nearby peers within 8 m. Those peers investigate the caller, their clue expires after 3.5 s, and they cannot relay it. Sender and receiver cooldowns are four seconds.
- Ordinary actors pursue visible targets, investigate the last cue, then spend about five seconds checking legal nearby lanes. Their reaction and planning delays vary deterministically by actor ID. The pre-existing special trackers start with private tracking. Entering a booth revokes this ability for the rest of that chapter run, including on actors awaiting activation. Leaving a cohort's territory also breaks its lock. A new target requires fresh sight, a sound, or a credible local alert.
- Shelter protection clears pending sounds, shared alerts, current pursuit, contact, attack audio, movement paths and reserved approaches before the next checkpoint. Nearby actors walk away toward distinct legal exterior points. Distant actors can return to their own posts. Capsule collision, shutter geometry and section constraints still apply. A saved retreat cannot replay an old attack.
- Each chapter-two update permits two high-level plans across all cohorts, of which at most one has a goal farther than 24 m. Short plans can still need corridor repair. All sections together may use at most eight native path queries per update. If a plan needs more, the actor retries on a later update, retaining completed queries on the same grid. A deferred query cannot mark an edge as blocked. The cache holds at most 256 exact native query results per planner and expires on grid rebuild. The overlay reports native query count and total planner duration. Rotating actor order, temporary approach reservations, two-second congestion penalties, direct clear chords and per-grid edge caching spread the work. The planner falls back to queuing when a single aisle is available. Invalid endpoints and blocked legs cannot authorize direct movement. If the player can stand closer to a wall than the infected grid permits, the planner checks physical sight to nearby walkable slots. The infected still travels to the selected slot through the grid and capsule solver.
- Chapter four shares the ordinary controller. Chapter five receives observations via its faction registry only. The shared damage bridge preserves the combat pose and timing through ordinary damage. Death, pause, target changes and shelter protection still cancel contact.

## Elevated targets and the Berth 7 stairs

Jumping and landing can move a player across the observer’s field of view between two perception samples. An infected actor can reacquire a previously detected player nearby and retain an elevated observation for up to eight seconds. The actor still needs a sight or sound cue to learn a new position. A solid obstacle can block the view. When the player stands on an isolated crate, the pursuer looks for a reachable point near its edge.

The ground grid stores one cell per horizontal location, so it cannot distinguish the bridge from the passage below. In Chapter 5, the infected controller uses the ground planner to reach a stair entrance and the physical capsule to climb each tread. It checks vertical separation before deciding it has arrived. Both the container yard and the warehouse support descent along the same stairs.

Run `node --test scripts/harbor/campaign-ch5-pursuit.check.mjs` to exercise both ascents and descents, jumping, the crate edge and a player directly above an infected actor under the bridge.

## Reproduction

Use Node 24 or later for per-thread timing. Run these commands from the updated checkout after installing dependencies in both it and a separate checkout of `1223af9`. The positional argument selects that baseline. The last invocation disables only the new collision index in the updated diagnostic.

```sh
node scripts/harbor/campaign-ch2-benchmark.mjs ../LastHarbor-before
node scripts/harbor/campaign-ch2-benchmark.mjs
HARBOR_NATIVE_SCAN=1 node scripts/harbor/campaign-ch2-benchmark.mjs
node --test --test-concurrency=2 scripts/harbor/campaign-ch2-{infected,director,navigation,safe-rooms}.check.mjs
```

The fixture uses native Three.js, the yard geometry, collision solver, navigation, live GLB animation mixers and the director with 12 active actors. Materials, audio, image decoding and the player are doubles. After 30 warm-up ticks at a fixed 1/60 s interval, a stationary player at (-120.5, 0, -275.5) emits four evenly spaced impulses over 120 ticks. The test then places the player at the centre of Safe A for another 120 ticks. Door animation, walking into the booth, graphics, scene submission, GPU work and browser loading are outside the measurement. Both builds use seed 4207 and the same positions. The two geometries contain 11,777 and 11,759 colliders respectively.

## Results on Linux, Node 24.24.0

Each entry is the median of the indicated statistic across three fresh-process runs. The baseline ran earlier on the same shared host. The updated runs include the final planner budget and wall approach fix. The CPU column uses the main thread only. Elapsed times include scheduling and concurrent work. Thread counters can be coarse for very short ticks. [Raw run summaries](ch2-ai-benchmark.json) include the individual measurements, percentiles and path counts.

| Phase | Build | Mean CPU ms/tick | Mean elapsed ms/tick | Elapsed p50 / p95 / p99 ms | Total / peak native path queries |
| --- | --- | ---: | ---: | --- | --- |
| Outside | 1223af9 | 32.380 | 46.298 | 36.933 / 97.494 / 138.747 | 0 / 0 |
| Outside | Updated | 3.573 | 5.200 | 3.862 / 11.424 / 14.926 | 13 / 7 |
| Inside | 1223af9 | 2.666 | 4.963 | 1.831 / 10.591 / 77.254 | 168 / 56 |
| Inside | Updated | 3.321 | 5.324 | 3.642 / 10.352 / 20.773 | 3 / 2 |

The outside stimulus reached nine actors, up from one. Three private tracking positions persisted inside the old shelter and zero persisted in the updated run. The first two seconds inside **cost more mean CPU time** because actors physically retreat. The peak number of native path queries in a shelter tick fell from 56 to two.

The updated run includes the release collision index. Its broad phase considered 3,889,513 of 64,745,054 possible box visits including warm-up. One additional full-scan diagnostic on the updated behavior used 80.597 and 78.654 ms of mean thread time per tick outside and inside. The new behavior alone is more expensive. Keep the index enabled and verify the actual game separately. These CPU diagnostics cannot establish a browser frame rate or predict the Windows GPU experience.

The updated checks exercise the old stun, hearing, exact shared-coordinate and door-wait cases under their new contracts. They additionally verify repeated nonlethal hits during a lunge, death cancellation, real crouch and sprint cadence, waking through an obstacle, a time-limited moving search, a busy alternative maintenance route, planner deferral across frames, a visible player in the nav clearance margin, physical retreat at all five cohort-facing doorways, both entrances on all three booths and post-restore tracker behavior. Diagnostic positions and direct event injection do not establish an uninterrupted player playthrough.
