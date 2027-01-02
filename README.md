# dsh-composer-predictions

[English](./README.md) · [中文](./README.zh-CN.md)

[![npm](https://img.shields.io/npm/v/dsh-composer-predictions)](https://www.npmjs.com/package/dsh-composer-predictions)
[![license](https://img.shields.io/npm/l/dsh-composer-predictions)](LICENSE)
[![topic](https://img.shields.io/badge/topic-dsh--plugin-blue)](https://github.com/topics/dsh-plugin)

AI autocomplete and ghost-text suggestions for the composer in **DeepSeek
Harness desktop and the Web GUI**.

**Current release: [latest on npm](https://www.npmjs.com/package/dsh-composer-predictions)** · [Install or update](#install) · [中文说明](#中文说明)

- **Next message** — after the agent replies, the empty composer shows a
  streamed suggestion for your likely next message. **Tab** accepts it as an
  editable draft.
- **Inline continuation** — while you pause mid-draft with the caret at the end,
  the composer completes that sentence where the caret is. **Tab** accepts the
  completion without sending anything.

Up to three candidates are requested per call. **Alt+Down / Alt+Up** cycle them,
**Escape** dismisses the suggestions, and typing aborts any in-flight request
and hides the ghost. Streaming text is a preview: `Tab` becomes available when
the final candidates are ready.

## Demo

The recording below shows draft continuation. To try both modes after installation, follow [Use](#use). Suggestions call your configured model and consume tokens; accepting a suggestion only edits the draft.

![Typing a draft, the continuation ghost appearing, and Tab accepting it](https://raw.githubusercontent.com/Stijnus/dsh-composer-predictions/main/docs/demo.gif)

[Install and compatibility](#install) · [Usage](#use) · [How it works](#how-it-works) · [Changelog](CHANGELOG.md)

## Quick start

```sh
dsh plugin --profile web add dsh-composer-predictions
```

Restart the Harness (or refresh the Web UI). Ghost-text suggestions start appearing in the composer.

<sub>More from this suite: [Moodboard](https://github.com/Stijnus/dsh-moodboard) · [Composer Predictions](https://github.com/Stijnus/dsh-composer-predictions) · [Move to Workspace](https://github.com/Stijnus/dsh-move-to-workspace) · [Workspace Status](https://github.com/Stijnus/dsh-workspace-status) · [Prompt Rewrite](https://github.com/Stijnus/dsh-prompt-optimizer) · [Snippets](https://github.com/Stijnus/dsh-composer-snippets) · [Skills Studio](https://github.com/Stijnus/dsh-skills-studio)</sub>

<sub>⭐ If this saves you a step, a star helps the next DSH user find it.</sub>

## How this differs from the other prediction plugins

This plugin combines next-message suggestions and draft continuation with
multiple ghost-text candidates and keyboard cycling: `Tab` accepts into
an editable draft, `Alt+Down`/`Alt+Up` cycle candidates, and nothing is ever sent
for you.

| | this plugin | [dsh-composer-prediction](https://www.npmjs.com/package/dsh-composer-prediction) | [dsh-input-prediction](https://www.npmjs.com/package/dsh-input-prediction) | [dsh-ghost-prompt](https://www.npmjs.com/package/dsh-ghost-prompt) |
|---|---|---|---|---|
| Suggests the next message after a reply | ✅ | ✅ | ✅ | ✅ |
| Completes the draft while you type, at the caret | ✅ | — | ✅ | — |
| Several candidates per request | ✅ 3, inline | — | ✅ 1–3 chips | — |
| Cycle candidates without leaving the keyboard | ✅ `Alt+↓` / `Alt+↑` | — | — (click a chip) | — |
| Accepts as an editable draft, never sends | ✅ | ✅ | Tab edits the draft; recommendation chips send on click | ✅ |
| Streamed rendering | ✅ SSE (`/v2`) | not documented | ✅ | ✅ |
| Recent tool calls and outcomes in the prompt | ✅ | — | — | — |
| Cache | ✅ per turn + per draft | ✅ | ✅ | not documented |
| Switch off in Settings, no uninstall | ✅ Settings → Composer predictions | ✅ Settings section | not documented | not documented |

"—" means the feature is not mentioned in that package's README as of
2026-10-25, not that it is impossible. If all you want is an after-turn
suggestion, `dsh-composer-prediction` is a perfectly good, more established
choice — this plugin is for people who also want the caret continuation and
keyboard-only candidate switching.

In Settings, open **Composer predictions** just below **Personalization** to switch
both modes on or off for this device. Predictions follow the conversation model by default. To use a dedicated
model, select it from the picker. Draft continuation starts after a one-second
typing pause by default. Choose a delay from 1 to 60 seconds and click **Save**
to apply the model and delay to the active Harness profile.

On **My Plugins → Composer predictions → Settings**, the same switch, model
picker, and typing-pause form is available from the plugin page itself. In
the right-hand **Version information** rail, below the native Current
version, Code source, and Package name block, a **Latest release** card
compares the installed version with the latest npm release and offers
**Check again**, so it stays beside the settings instead of scrolling below
the form. When a newer release exists it shows the version and a link to its
GitHub release. A copy installed with `link:`
or from a local checkout is never replaced by that check, so update the
checkout or install the new release from npm. The Host asks the npm registry
and caches a successful answer for five minutes; **Check again** asks again
immediately.

## Install

Requires Harness `>=0.4.0-rc.1 <0.5.0-0`; desktop and web are tested on
`0.4.0-rc.1`. Predictions use the same authenticated owner access as the app.

In the **DeepSeek Harness desktop app or Web GUI**: **Plugins → Install**, then enter

```
dsh-composer-predictions
```

Or from a terminal with a DSH profile:

```bash
dsh plugin --profile <name> add dsh-composer-predictions
```

Then restart the Harness (a profile addition is applied at boot). A linked
source checkout is picked up again when the profile recomposes.

Or add the plugin market index to Discover (**Plugins → Discover → Index
sources**):

```
https://raw.githubusercontent.com/Stijnus/dsh-composer-predictions/main/market-index.json
```

That index is the Stijnus suite index: the same Discover source lists the
sibling plugins, one pinned version per entry, grouped as **UI & Experience**
and **Skills**:

| Plugin | Version |
| --- | --- |
| `dsh-prompt-rewrite` | 0.2.13 |
| `dsh-composer-snippets` | 0.3.7 |
| `dsh-moodboard` | 0.4.10 |
| `dsh-workspace-status` | 0.5.4 |
| `dsh-workspace-studio` | 0.3.16 |
| `dsh-skills-studio` | 0.3.2 |
| `dsh-rev-eng` | 0.2.8 |
| `dsh-ds-kanban` | 0.4.9 |
| `dsh-local-router` | 0.1.5 |
| `dsh-update-watch` | 0.4.5 |

This package's own entry is left out on purpose: its version is the npm badge
above, so no published README can contradict the release carrying it.

## Use

1. Send a message and let the agent finish — a dimmed next-message suggestion
   streams in with a `Tab` keycap.
2. Or type anything and pause with the caret at the end of the draft — a
   continuation ghost appears right after the caret.
3. When the `Tab` hint appears, **Tab** turns the current candidate into an editable draft.
   **Alt+Down** shows the next candidate, **Alt+Up** the previous one.
   **Escape** dismisses, and typing hides the ghost without sending anything.
   **Ctrl+Alt+Enter** (⌘⌥⏎ on a Mac) asks at once instead of waiting for the
   pause: it continues the draft (caret at the end) or, with an empty composer,
   suggests the next message.
   **Option+↑/↓** (macOS's paragraph navigation) is only claimed while a ghost
   with more than one candidate is on screen; otherwise the composer keeps the
   system behaviour.
4. Accepting never submits the message; edit it or press Enter yourself.

![Next-message ghost](https://raw.githubusercontent.com/Stijnus/dsh-composer-predictions/main/docs/next-message-ghost.png)

![Inline continuation ghost](https://raw.githubusercontent.com/Stijnus/dsh-composer-predictions/main/docs/continuation-ghost.png)

## 中文说明

**DeepSeek Harness 桌面端 / Web 的 Tab 自动补全与输入预测。** 回复结束后，
空输入框显示下一条消息的灰字建议；输入停顿时，续写光标末尾的草稿。
`Tab` 采纳已完成的候选为可编辑草稿，不会自动发送；`Alt+↓/↑` 切换最多三个候选，
`Esc` 关闭。在「设置 → 输入预测」中可开关预测、选择模型和调整续写延迟。开关保存在当前设备，模型和延迟保存在当前 DSH 配置。

安装或更新：**插件 → 安装 → `dsh-composer-predictions`**，然后重启 Harness。
CLI 用户可运行 `dsh plugin --profile web add dsh-composer-predictions`，
把 `web` 换成自己的 profile。预测会调用所选模型并消耗 token，虽然不会出现在会话日志和 token 统计中。

也可以把上方 [Install](#install) 中的市场索引添加到「插件 → 发现」。
演示、完整配置与限制见本页；[最新发布说明](https://github.com/Stijnus/dsh-composer-predictions/releases/latest)。

## How it works

- The **Host half** serves predictions and owner-only preferences on the Harness web server.
  - `POST /composer-prediction` — JSON (`suggestion` plus `suggestions`), kept
    for compatibility with older clients.
  - `POST /composer-prediction/v2` — Server-Sent Events: `meta`, `delta`
    (streamed text), then `done` with the final candidate list.
  - `GET /composer-prediction/settings` reads the model and delay. `POST` saves them.
  - `GET /composer-prediction/models` lists available providers and models for the picker.
- A prediction request carries `{ sessionId, mode, draft }`, where `mode` is `next` or
  `continue`. The Host reads the Session tail (`deriveMessages()`), adds a short
  list of recent tool calls and their outcomes, and renders one bounded prompt.
  `next` declines when the agent has not produced a reply; `continue` includes
  the draft text that ends at the caret.
- One small auxiliary model call runs through `ctx.llm` over that prompt. The
  suggestion uses the Session's own provider/model at the model's lowest
  reasoning effort unless `provider`/`model` are configured. Model output is
  split into up to `maxSuggestions` clean one-line candidates: numbering,
  bullets and quotes are stripped, `NONE` produces no suggestion, and drafts the
  model restated are trimmed. A continuation keeps the model's leading
  separator space; the Client adds one only when a non-CJK draft and
  continuation would otherwise glue two words together.
- Completed results are cached per model route and Session sequence (and per draft for
  continuations), so a repeated request reuses the cached result. Simultaneous
  requests from different views have independent cancellation and may each call the model.
- The **Client half** registers into `conversation.input.overlay`, debounces
  requests (600 ms after a turn settles, or one second after typing stops by default),
  also asks immediately on Ctrl+Alt+Enter or ⌘⌥⏎, aborts superseded requests, and
  renders the ghost over the empty composer or at the caret. It measures the resident editor, so the ghost follows its padding,
  line height, and scroll position.
- While a ghost is on screen the composer's own placeholder is hidden
  (`[data-composer-card]:has([data-composer-prediction]) [data-composer-placeholder]`).
  The ghost has a transparent background, so the active theme's own composer
  surface shows through instead of a token the theme may not repaint. The rule
  is what keeps the placeholder from showing through the suggestion and the two
  texts superimposing. Both ghosts stack at `z-index: 3`, above theme wrappers
  such as dsh-claude-style's `[data-input-scroll]` layer at `z-index: 2`.
- Nothing is written to the Session log, and predictions are not counted as
  conversation turns.

## Configuration

Override the row in your profile's `cordis.patch.yml`:

```yaml
- id: composer-predictions
  name: dsh-composer-predictions
  config:
    delaySeconds: 1        # 1..60 seconds before continuing a draft
    maxOutputTokens: 220   # 16..4096
    timeoutMs: 20000       # 1000..120000
    maxMessages: 10        # 2..40 messages of transcript
    maxChars: 8000         # 500..40000 characters of transcript
    truncation: head-tail  # head-tail | head
    headChars: 0           # 0..20000; 0 uses the opening's budget share
    tailChars: 0           # 0..20000; 0 uses the ending's budget share
    maxSuggestions: 3      # 1..5 candidates per request
    maxToolNotes: 6        # 0..20 recent tool calls in the prompt
    provider: deepseek-account   # optional fixed route; both keys or neither
    model: deepseek-flash
    reasoningEffort: off   # off | low | high | max; omitted = first supported effort
```

A route override is a pair: half a pair is ignored and the Session route wins.
These options are also available in the settings form. The transcript budget
counts original message text newest first, without a per-message cap. Only an
over-budget message is trimmed. Head + tail uses the original opening and ending;
their shares split the remaining budget evenly (the ending gets the odd unit).
Head only uses the entire remaining budget for the opening and ignores `tailChars`.
Omission markers, tool notes and draft text are outside the transcript budget.
A suggestion longer than 240 characters is cut at a word boundary.

### Running alongside Codex UI

`@michengai/dsh-codex-ui` bundles its own copy of this predictor (currently the
1.2.8 client) and registers a second ghost on `conversation.input.overlay`. With
both active, the ghosts paint over each other and `Tab` can accept the other
plugin's text. Keep one predictor by turning Codex UI's copy off in your
profile:

```yaml
- id: codex-ui-composer
  config:
    prediction: false
```

Restart the Harness after saving. Codex UI's theme, composer and history
features stay enabled; only its built-in prediction engine stops. The
**Composer predictions** Settings section also detects this conflict and shows
the same override. Tracked upstream in
[MichengAI/dsh-codex-ui#130](https://github.com/MichengAI/dsh-codex-ui/issues/130).

## Privacy and limits

- The conversation tail, recent tool activity and (in continuation mode) the
  draft are sent to the configured model route, just like a normal turn.
  Nothing else leaves the machine.
- Predictions are suggestions only; they never run tools or change the Session.
- Accepting a suggestion and then editing it is a normal draft: it is only sent
  when you submit it.
- Prediction calls consume model tokens and may incur provider charges even
  though they do not appear in the Session log or its token meter.
- Only final candidates can be accepted. A disconnected stream is discarded.
- A continuation is hidden when there is too little room after the caret; it
  never shifts left over your draft.
- Final suggestions are announced through an accessible status message.
- Requires a compatible Harness build with `conversation.input.overlay`,
  `settings.section`, `connection.admit()`, `ctx.llm` and `session.deriveMessages()`.
  Saving profile preferences uses the Harness config editor.

## Test

```bash
node --test
```

Probe a running GUI to watch the stream and cache timing. First set `DSH_COOKIE`
to an authenticated Harness cookie in your environment; treat it as a secret
and never commit or include it in logs.

```bash
DSH_URL='http://127.0.0.1:<port>' node tools/live-probe.mjs <sessionId> continue "Can you also"
```

The tests cover sidebar registration, model and delay preferences, and Host prediction
requests against a fake Session and LLM service:
prompt contents (including tool activity), candidate normalization and spacing,
streaming events, per-turn and per-draft caching, route and effort selection,
failure reporting, HTTP authentication/owner checks, cancellation and request validation. Client helpers (continuation
joining, SSE parsing, streaming candidates) are unit-tested through the bundle's
internal `__testing` export. Component regression tests cover streaming acceptance,
refused insertions, right-edge placement, truncated streams and accessible copy.

## Uninstall

Open **Settings → Composer predictions** and turn off the switch to pause suggestions.
To uninstall, remove the bundle with
`dsh plugin --profile <name> remove dsh-composer-predictions`.

## Changelog

See [CHANGELOG.md](https://github.com/Stijnus/dsh-composer-predictions/blob/main/CHANGELOG.md).

## Contributing

Issues and pull requests are welcome. If this saves you time in the composer, a
star is a welcome way to show support. For bug reports, include your Harness
version, plugin version, and steps to reproduce; omit API keys and private conversation content.

## More DSH plugins by Stijnus

Install any of these the same way: `dsh plugin add <name>`.

| Plugin | What it does |
| --- | --- |
| [`dsh-composer-predictions`](https://github.com/Stijnus/dsh-composer-predictions) | Tab autocomplete in the composer: next-message ghost text, inline draft continuation, candidate cycling. |
| [`dsh-composer-snippets`](https://github.com/Stijnus/dsh-composer-snippets) | Reusable prompt, command and example snippets, inserted from the `/` menu or a trigger word. |
| [`dsh-prompt-rewrite`](https://github.com/Stijnus/dsh-prompt-rewrite) | Rewrites the composer draft into a structured prompt, with a preview before it replaces anything. |
| [`dsh-workspace-studio`](https://github.com/Stijnus/dsh-workspace-studio) | Collapsible sidebar sections, a background AI organizer, and conversation moves between workspaces. |
| [`dsh-workspace-status`](https://github.com/Stijnus/dsh-workspace-status) | Status marks on workspace rows, a pinned-conversation section, and pinned-only notifications. |
| [`dsh-skills-studio`](https://github.com/Stijnus/dsh-skills-studio) | A Skills page in Settings: inspect what the registry serves, install, edit and validate `SKILL.md` files. |
| [`dsh-rev-eng`](https://github.com/Stijnus/dsh-rev-eng) | The REA and BAMA agent skill packs for reverse engineering apps and building native Mac apps. |
| [`dsh-moodboard`](https://github.com/Stijnus/dsh-moodboard) | Visual reference boards and pinned style guides the agent reads before it generates or restyles UI. |
| [`dsh-ds-kanban`](https://github.com/Stijnus/dsh-ds-kanban) | A live Kanban board over the sessions, goals and subagents Harness already tracks. |
| [`dsh-local-router`](https://github.com/Stijnus/dsh-local-router) | Local-first provider routing: cloud by default, a local model only when a rule matches. |
| [`dsh-update-watch`](https://github.com/Stijnus/dsh-update-watch) | Background update checks for installed plugins: floating notice, Update all, progress, build-script approval and a Desktop DeepSeek Harness updater mirror. |

## License

MIT
