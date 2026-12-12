# Last Harbor localization

Choose **简体中文** or **English** in the top right of the loading screen or title. The same preference is available in **Settings → Language**, including while paused. On the first visit, a Chinese browser locale selects Simplified Chinese. Other locales select English. The preference lives in `lastharbor.settings.v1` in the browser. If local storage is unavailable, the current tab retains the choice until reload.

Language changes take effect in the current scene. The player interface and map read the same preference as the legacy HUD. Switching languages preserves the current story page and the progress of partially revealed lines. Text for radio transmissions comes from the campaign cues. This release adds no voice recordings.

## Editing the catalog

The modules live in `scripts/harbor/`. The exported `dictionary` in `i18n.mjs` maps a semantic key to a pair of Simplified Chinese and English strings. Use `translate(key, language)` in a pure function or `i18n.translate(key)` with the active language. An unknown key throws. Keep campaign events, interactions, equipment IDs, chapter progression and saves independent of displayed text.

| Module | Contents |
| --- | --- |
| `i18n-ui.mjs` | Boot text, menus, accessibility labels, controls, stats and retry screens |
| `i18n-campaign.mjs` | Objectives, equipment, interaction prompts, facilities, signs and ending |
| `i18n-story.mjs` | Card headings, body text, radio lines, testimony paragraphs and dossier fields |
| `i18n.mjs` | Lookup, dynamic phrases, live language changes, texture registration and layout overrides |
| `i18n-adapters.mjs` | Build-time validation and insertion points for the native HUD and early labels |

To add a story card, edit the original chapter cue and add its English counterpart in the matching group. Each page gets keys such as `ch3.testimony.1.body` and `ch3.testimony.1.speaker`. Use a vertical bar between translated paragraphs. Cue and paragraph counts are checked when loading the catalog. The dossier also checks its field separators. Keep the translated cue order aligned with the source.

The native menu and campaign builders still emit source text. The compatibility lookup `i18n.t(source)` accepts those exact strings. Dynamic phrases such as countdowns use anchored patterns in `format`. Cover each new form in `i18n.check.mjs`. Unrecognized legacy text stays visible. To diagnose untranslated Chinese in the English interface, read `window.__lastHarborI18n.snapshot().missing` in the browser console. This bounded list stays in memory and is never uploaded.

## Rendering

A mutation observer adapts text leaves and accessibility attributes. It remembers their original values and skips unchanged writes. Custom settings, loading and map components supply their own bilingual copy and mark self-managed containers with `data-harbor-ui` or `data-harbor-map`. Test those components directly. They bypass the legacy text observer.

Two native typewriters translate full objective and radio lines before revealing a fraction of the translated text. A third source adapter retains references to signs produced before startup. The build checks the expected locations and rejects duplicates or drift. The original HTML remains untouched.

Live sign changes reuse the original geometry and materials. The native label factory caches alternate textures. The evacuation manifest and waste warnings repaint their existing canvases and unregister on texture disposal. Small decorative marks baked into original art may retain their source lettering. Functional directions and interactions also appear in localized objectives, map markers and HUD prompts.

## Verification

From the repository root, run the following after installing dependencies.

```sh
node --test scripts/harbor/i18n.check.mjs scripts/harbor/aftermath.check.mjs
npm run build
node scripts/release/localization-browser.mjs
```

Set `CHROME_BIN` to a Chromium executable if Google Chrome is unavailable. The Node checks cover both values of every dictionary entry, dialogue structure, sample dynamic values, shipped legacy source literals and build adapter boundaries. Asset paths and developer-only trials are excluded. The aftermath checks exercise prop placement, drawing and resource ownership.

The isolated Chromium fixture loads the built template, styles, localization modules and campaign dialogue builders. It checks the title at seven viewport sizes, loading progress, accessibility labels, typewriter progress, sign switching and texture disposal. It switches English → Chinese → English on all 75 dialogue pages and checks for untranslated Chinese. It uses stand-ins for the game and input systems. Run the gameplay smoke and manual campaign checks separately for WebGL rendering, navigation, combat and save continuity.
