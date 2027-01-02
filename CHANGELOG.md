# Changelog

All notable changes to this package are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.4.0] - 2027-01-02

### Added

- **Settings → Input prediction** exposes the context budget and truncation:
  max context characters, max history messages, and the truncation mode
  (head + tail or head only), plus an Advanced settings section holding the
  head/tail character counts, max output tokens, candidate count, tool
  activity notes, request timeout and reasoning effort. Restore defaults resets
  the whole form.

### Changed

- Over-budget messages are trimmed by the chosen mode instead of keeping only
  their ending; slice boundaries snap to grapheme clusters so emoji and
  combining sequences never split. Defaults are unchanged.

### Fixed

- Apply the transcript budget to original messages so long replies can reach the
  model with their actual ending. Mark omitted context and instruct the model
  not to treat those omissions as an interrupted reply.
- Use the saved prediction options for the next request, including when a
  previous prediction for the same draft is cached.

## [1.3.8] - 2027-01-01

### Fixed

- **My Plugins → Latest release:** the Host version route now reads the installed
  `package.json` version on every request instead of the version captured when the
  Host module loaded, and a cached npm answer re-evaluates the status when that
  version changes. A version bump in a linked checkout — or a release published
  without reloading the plugin — no longer shows **Update available** for a copy
  that is already current.

## [1.3.7] - 2027-01-01

### Added

- **My Plugins → Composer predictions → Settings** now shows the same switch,
  model picker, and typing-pause form as Settings → Composer predictions.
- **Latest release** in the plugin page's right-hand **Version information**
  rail (below the native Current version, Code source and Package name facts)
  compares the installed version with the latest npm release, shows the
  latest version and the time of the last check, links to a newer GitHub
  release, and has **Check again**. It stays beside the settings form instead
  of scrolling below it; the card is mounted into the rail with a React
  portal because DSH exposes no slot inside that rail. The Host route
  `GET /composer-prediction/version` reads the npm
  registry (with npm's mainland mirror as fallback), caches a successful
  answer for five minutes, and reports unpublished and unreachable states
  instead of failing the page. `?refresh=1` bypasses the cache.

## [1.3.6] - 2026-12-29

### Fixed

- Install and activation on DeepSeek Harness 0.4.0-rc.1: `engines.dsh` now
  accepts `>=0.4.0-rc.1 <0.5.0-0` instead of rejecting every 0.4 release
  ([#13](https://github.com/Stijnus/dsh-composer-predictions/issues/13)).
- The Host injects the renamed `connection:authentication` sub-service key.
  Cordis 0.4 associated service keys use `:` instead of `.`, so the old key
  would stop working once the compatibility normalization is removed.

### Changed

- Verified against the 0.4.0-rc.1 upgrade guides and runtime: the
  `conversation.input.overlay` slot and its props, the composer DOM markers
  (`[data-composer-card]`, editor, placeholder), and `ctx.llm.prepareCall` are
  unchanged, so both prediction modes and ghost anchoring keep working.
- Requires Harness `>=0.4.0-rc.1`; users still on 0.3.x stay on 1.3.5.

## [1.3.5] - 2026-12-23

### Fixed

- The empty-composer next-message ghost no longer disappears under
  dsh-claude-style: both ghosts now stack at `z-index: 3`, above the theme's
  `[data-input-scroll]` wrapper at `z-index: 2` ([#12](https://github.com/Stijnus/dsh-composer-predictions/issues/12)).
- The ghost background is transparent instead of
  `--dsw-specific-input-major`, so the active theme's composer surface shows
  through and the suggestion no longer paints a differently coloured box in
  dark themes or under skins ([#10](https://github.com/Stijnus/dsh-composer-predictions/issues/10)).

## [1.3.4] - 2026-12-13

### Fixed

- Predictions work again on DeepSeek Harness 0.3.0-rc.1, which moved the
  credential verifier into its own `connection.authentication` service.
  `connection.admit()` resolves the verifier through that service, so the Host
  half must inject it; without the inject every prediction request failed with
  `cannot get property "connection.authentication" without inject`, the
  streaming endpoint answered `500`, and the settings endpoint answered `400`.

### Changed

- `engines.dsh` now requires `>=0.3.0-rc.1`, because
  `connection.authentication` does not exist on earlier Hosts.

## [1.3.3] - 2026-12-07

### Changed

- Documentation only; no runtime change. The README's suite-index table no
  longer lists this package's own row, so a published tarball cannot state a
  version its own release contradicts. The six sibling entries, including
  `dsh-skills-studio` 0.2.5, remain.

## [1.3.2] - 2026-12-07

### Changed

- Documentation only; no runtime change. The README documents the suite market
  index and the version each entry pins — including `dsh-skills-studio` 0.2.5 —
  and lists Snippets and Skills Studio in the suite. `RELEASING.md` now
  explains bumping the released package's own index entry instead of
  `plugins[0]`.

## [1.3.1] - 2026-12-06

### Added

- The **Composer predictions** Settings section detects Codex UI's built-in
  prediction overlay and shows the `codex-ui-composer` profile override, so a
  second predictor does not silently compete for the composer
  ([MichengAI/dsh-codex-ui#130](https://github.com/MichengAI/dsh-codex-ui/issues/130)).

### Fixed

- Documented how to run alongside Codex UI. Its bundled copy of this plugin
  registers a second ghost on `conversation.input.overlay`, which can cover this
  plugin's suggestion and make `Tab` accept the other text; disabling one
  predictor removes the overlap.

### Changed

- README (English and Chinese) explains the Codex UI coexistence override.

## [1.3.0] - 2026-12-05

### Added

- **Ctrl+Alt+Enter** asks for a prediction at once: it continues the draft with
  the caret at its end or, with an empty composer, suggests the next message,
  without waiting for the typing pause. The Settings switch stays the only
  on/off switch.
- **⌘⌥⏎** does the same on a Mac, where Control is not the habit; both combos
  work on every platform, so an external PC keyboard keeps its shortcut.
- Documented that **Option+↑/↓** are only claimed while a ghost with more than
  one candidate is visible, leaving macOS's paragraph navigation untouched
  otherwise.

### Fixed

- A continuation prompt now asks the model to keep the conversation's language,
  so a Chinese thread no longer receives an English continuation.
- A candidate that merely quotes the agent's last reply back is dropped instead
  of being offered as the user's next message.
- The suggestion painted over the draft no longer swallows pointer input:
  clicking where the ghost sits now places the caret in the composer instead of
  doing nothing.

## [1.2.10] - 2026-11-22

### Fixed

- A saved prediction model or typing pause takes effect at once, without relying
  on the Harness to reload the plugin after a config edit.
- Changing the prediction model now asks again for a next-message suggestion in
  an empty composer, instead of clearing the old one and leaving it blank.

### Changed

- Identical prediction requests that are still running share one model call,
  so two views of the same session no longer pay for the same suggestion twice.
  A late request catches up on the text streamed so far; one view leaving does
  not cancel the others, and the call stops once every view has left.

## [1.2.9] - 2026-11-22

### Added

- **Settings → Composer predictions** holds the prediction switch and a
  theme-aware model picker. Follow the conversation model or choose a fixed
  model for predictions in the active profile.
- The typing pause before a draft continuation is configurable as any whole
  number from 1 to 60 seconds, saved to the active profile.

### Changed

- The default typing pause before a draft continuation is now 1 second (was
  500 ms). If the settings cannot be loaded, the default still applies.

### Fixed

- The ghost no longer weaves into the composer's placeholder. The overlay paints
  exactly where the placeholder sits, using `--dsw-specific-input-major` as its
  background; a theme that makes that token translucent (dream-skin sets it to
  about 7% alpha) let the placeholder show through the suggestion, so both texts
  superimposed and neither was readable. The placeholder is now hidden while a
  ghost is on screen, which also covers the streaming preview. One test added.

## [1.2.8] - 2026-10-28

### Changed

- Replaced the timed, one-time "star the suite" overlay prompt with a quiet,
  user-initiated star link in the plugin's own UI. It never interrupts or
  auto-opens; it links to the Stijnus DSH plugin suite on GitHub.

## [1.2.7] - 2026-10-28

### Added

- A one-time, dismissible "star the suite" prompt in the app overlay links to
  the five Stijnus plugin repositories. It shows at most once per browser and
  the whole suite shares the marker, so installing all five cannot stack five
  prompts.

## [1.2.6] - 2026-10-26

### Changed

- Declare `dsh.catalog` (English/Chinese summary, `ui` category) so plugin
  markets place the plugin under UI with a real summary instead of guessing.

## [1.2.5] - 2026-10-25

### Changed

- The **Settings → General** row draws its own switch instead of loading
  `@deepseek-ai/dsh-client-ui-primitives`. A harness-side change to that package
  could previously fail the whole plugin at load; the markup, theme tokens and
  behaviour are unchanged.
- The README comparison table names the Settings switch.


## [1.2.4] - 2026-10-25

### Fixed

- The ghost is anchored to the composer card that owns the overlay, found
  through the overlay's own DOM ancestry. It previously measured the first
  `[data-composer-card]` in the document, so with more than one composer
  mounted (another panel, a transition, a second window) the suggestion could
  paint over another conversation and Tab would consult the wrong card.
- Switching Sessions also clears the measured box, not just the suggestion.

## [1.2.3] - 2026-10-25

### Changed

- Narrowed package keywords to the six core terms. Runtime behaviour is
  unchanged; this release tests whether npm search indexes the package.

## [1.2.2] - 2026-10-25

### Fixed

- Both prediction routes require Harness connection admission and owner access,
  including the app's Host/Origin checks, before reading sessions or using tokens.
- Reject non-JSON, malformed, oversized and invalid-mode requests without model work.
- Simultaneous requests from different views no longer cancel each other; disabling
  the host plugin cancels outstanding model calls and clears its cache.
- Cache draft text exactly, preventing one draft from reusing a hash collision's suggestion.
- Disconnected or cancelled calls never cache partial output; token-limited output
  offers only complete lines.
- Clear a refused insertion's ghost and resume predictions after IME composition ends.

### Changed

- Declare Harness compatibility `>=0.2.1-rc.3 <0.3.0-0` (tested on `0.2.1-rc.3`).
- Add HTTP admission, input validation, cancellation, cache and IME regressions.
- The manual probe now requires an authenticated cookie and fails on HTTP errors.

## [1.2.1] - 2026-10-25

### Changed

- Publish desktop/web installation guidance and Chinese usage instructions on npm.
- Expand package search terms for ghost text and inline autocomplete.
- Release verification waits for npm's asynchronous publication to become visible.
- Validate GitHub Actions trusted publishing with provenance. Runtime behavior is
  unchanged from 1.2.0.

## [1.2.0] - 2026-10-24

### Added

- Settings → General switch to pause both modes, remembered on this device.
- Accessible announcement of final candidates and keyboard controls.
- Regression tests for real overlay behavior, split UTF-8 streams and preferences.

### Fixed

- Tab accepts only final, normalized candidates, avoiding duplicated draft text
  and prompt echoes while a response is still streaming.
- A stream without a terminal event clears the partial suggestion.
- Continuations keep their caret position and hide when there is no room.
- Joining a continuation no longer doubles a draft's trailing space.
- A refused editor insertion never falls back to replacing the entire draft.
- Comparison copy describes the actual differences between prediction plugins.

## [1.1.3] - 2026-10-23

### Changed

- README leads with what makes this plugin different: caret continuation plus
  keyboard-only candidate cycling, in a comparison table against the other
  composer-prediction plugins.
- npm description now names both modes.


### Added

- A demo GIF in the README showing the continuation ghost and Tab acceptance.

## [1.1.2] - 2026-10-23

### Changed

- README screenshots use absolute GitHub URLs so they render on the npm package page.
- README links to the changelog on GitHub.
- Package metadata points at the repository, homepage, and issue tracker.

## [1.1.1] - 2026-10-23

### Changed

- Ship `CHANGELOG.md` in the published tarball.

## [1.1.0] - 2026-10-23

First public release. (`1.0.0` was prepared locally and never published; the
first registry version is `1.1.0`.)

### Added

- **Next-message ghost** — after a turn settles, the empty composer streams a
  suggestion for the likely next message. `Tab` accepts it as an editable draft
  and never sends it.
- **Inline continuation** — pausing mid-draft with the caret at the end completes
  the sentence at the caret.
- **Multiple candidates** — up to three per request, cycled with
  `Alt+Down` / `Alt+Up`, dismissed with `Escape`; typing aborts in-flight
  requests and hides the ghost.
- **Tool-aware context** — the prompt includes a short list of recent tool calls
  and their outcomes (`maxToolNotes`).
- **Streaming transport** — `POST /composer-prediction/v2` emits
  `meta` / `delta` / `done` over Server-Sent Events; the original JSON
  `POST /composer-prediction` is kept for older clients.
- **Caching** — results are cached per Session sequence, and per draft for
  continuations, so an unchanged context costs no model call.
- **Configuration** — `maxOutputTokens`, `timeoutMs`, `maxMessages`,
  `maxChars`, `maxSuggestions`, `maxToolNotes`, plus an optional fixed
  `provider` / `model` / `reasoningEffort` route.
- **Tests and tooling** — host and client unit tests (`node --test`) and
  `tools/live-probe.mjs` for watching the stream against a running GUI.

### Notes

- Uses the Session's own provider/model at the model's lowest reasoning effort
  unless a route is configured.
- Nothing is written to the Session log, and predictions do not appear in the
  token meter.
- Requires a Harness build that provides `conversation.input.overlay`,
  `ctx.llm`, and `sessions.deriveMessages()`.

[Unreleased]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.4.0...HEAD
[1.4.0]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.3.8...v1.4.0
[1.3.6]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.3.5...v1.3.6
[1.3.5]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.3.4...v1.3.5
[1.3.4]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.3.3...v1.3.4
[1.3.3]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.3.2...v1.3.3
[1.3.2]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.3.1...v1.3.2
[1.3.1]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.2.10...v1.3.0
[1.2.10]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.2.9...v1.2.10
[1.2.9]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.2.8...v1.2.9
[1.2.8]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.2.7...v1.2.8
[1.2.7]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.2.6...v1.2.7
[1.2.6]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.2.5...v1.2.6
[1.2.5]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.2.4...v1.2.5
[1.2.4]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.2.3...v1.2.4
[1.2.3]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.2.2...v1.2.3
[1.2.2]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.2.1...v1.2.2
[1.2.1]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.1.3...v1.2.0
[1.1.3]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.1.2...v1.1.3
[1.1.2]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/Stijnus/dsh-composer-predictions/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/Stijnus/dsh-composer-predictions/releases/tag/v1.1.0
