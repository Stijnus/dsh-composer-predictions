/**
 * Browser half of composer predictions.
 *
 * Two modes share one overlay:
 * - `next`: after a turn settles and the composer is empty, the Host streams
 *   candidate follow-up messages as ghost text over the placeholder.
 * - `continue`: while the user pauses mid-draft with the caret at the end, the
 *   Host streams continuations of that draft and the ghost follows the caret.
 *
 * Tab accepts the current candidate as an editable draft, Alt+Down / Alt+Up
 * cycle between candidates, Escape dismisses one. Typing aborts in-flight work
 * and hides the ghost; nothing is ever sent to the agent by accepting.
 *
 * The overlay seat is anchored to the composer card, so the ghost measures the
 * resident editor and follows its padding, line height, and scroll position.
 */

window.__ModuleLoader__.load({
  id: 'dsh-composer-predictions',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const ReactDOM = require('react-dom')

    /**
     * Local switch button. The host's own switch is a harness Client package,
     * which a bundle must not load: it can change without notice, and a throw
     * would take the whole plugin down. This reproduces its markup, CSS and
     * behaviour with plugin-owned classes and theme tokens only.
     */
    const SETTINGS_CSS = [
      '.cp-setting-row{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 16px;padding-inline:12px}',
      '.cp-settings :is(label.cp-setting-row,.cp-setting-row--toggle){display:grid;grid-template-columns:minmax(0,1fr) minmax(5rem,min(42%,19rem));align-items:start}',
      '.cp-settings :is(label.cp-setting-row,.cp-setting-row--toggle)>:first-child{min-width:0;overflow-wrap:anywhere}',
      '.cp-settings :is(label.cp-setting-row,.cp-setting-row--toggle)>:last-child{justify-self:end;max-width:100%;min-width:0}',
      '.cp-settings{display:grid;gap:12px;padding:16px 0}',
      '.cp-setting-note{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '.cp-conflict{display:grid;gap:4px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l2);border-left:3px solid var(--dsw-alias-state-warning-primary,var(--dsw-alias-brand-primary));border-radius:8px;background:var(--dsw-alias-bg-layer-2)}',
      '.cp-conflict__title{font-size:12px;line-height:18px;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.cp-conflict__fix{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary);white-space:pre-wrap;word-break:break-word}',
      '.cp-settings :is(select,input,button.cp-save){box-sizing:border-box;min-height:32px;padding:4px 8px;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;background:var(--dsw-alias-fill-l3);color:var(--dsw-alias-label-primary);font:inherit}',
      '.cp-settings select{width:min(100%,19rem);color-scheme:light}.cp-settings input{width:5rem}',
      'body[data-ds-dark-theme] .cp-settings select{color-scheme:dark}',
      // Opt into Chromium's styleable picker so the open menu uses the DSH palette.
      '@supports (appearance:base-select) and selector(::picker(select)){',
      '.cp-settings select,.cp-settings select::picker(select){appearance:base-select}',
      '.cp-settings select::picker(select){box-sizing:border-box;margin-block:4px;padding:4px;max-block-size:min(22rem,55dvh);overflow:auto;border:0;border-radius:8px;background:var(--dsw-specific-menu);backdrop-filter:var(--dsw-menu-backdrop-filter);box-shadow:var(--dsw-elevation-panel);color:var(--dsw-alias-label-primary);font:inherit}',
      '.cp-settings select::picker-icon{color:var(--dsw-alias-menu-icon)}',
      '.cp-settings optgroup{color:var(--dsw-alias-label-secondary);font-weight:600}',
      '.cp-settings option{min-block-size:30px;padding:5px 8px;border-radius:6px;color:var(--dsw-alias-label-primary);font-weight:400}',
      '.cp-settings option:checked{background:var(--dsw-alias-interactive-bg-active)}',
      '.cp-settings option:is(:hover,:focus-visible){background:var(--dsw-alias-interactive-bg-hover)}',
      '.cp-settings option::checkmark{color:var(--dsw-alias-brand-primary)}',
      '}',
      '@supports not (appearance:base-select){.cp-settings :is(option,optgroup){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}}',
      '.cp-settings :is(select,input,button.cp-save):focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.cp-adv{min-width:0;border-radius:8px;padding-block:10px;box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l2)}',
      '.cp-adv[open]>label{margin-block-start:12px}',
      '.cp-adv>summary{margin-inline:12px;cursor:pointer;font-size:13px;font-weight:600;line-height:20px;color:var(--dsw-alias-label-primary)}',
      '.cp-adv>summary:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.cp-save:disabled{opacity:.5}.cp-save:not(:disabled){cursor:pointer}',
    ].join('')

    const SWITCH_CSS = [
      '.cp-switch{box-sizing:border-box;position:relative;flex:0 0 auto;width:36px;height:20px;padding:2px;border:0;border-radius:999px;background:var(--dsw-alias-border-l3);cursor:pointer}',
      '.cp-switch[aria-checked="true"]{background:var(--dsw-alias-brand-primary)}',
      '.cp-switch:disabled{cursor:default;opacity:.5}',
      '.cp-switch:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}',
      '.cp-switch__thumb{display:block;width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-label-primary-foreground);transition:transform .12s}',
      '.cp-switch[aria-checked="false"] .cp-switch__thumb{background:var(--dsw-alias-switch-thumb)}',
      '.cp-switch[aria-checked="true"] .cp-switch__thumb{transform:translate(16px)}',
    ].join('')

    function Switch({ checked, label, onChange, disabled }) {
      return h(
        'button',
        {
          type: 'button',
          role: 'switch',
          'aria-checked': checked === true ? 'true' : 'false',
          'aria-label': label,
          className: 'cp-switch',
          disabled: disabled === true,
          onClick: () => onChange(checked !== true),
        },
        h('span', { className: 'cp-switch__thumb', 'aria-hidden': 'true' }),
      )
    }

    const NS = 'composer-predictions'
    const ENDPOINT = '/composer-prediction/v2'
    const SETTINGS_ENDPOINT = '/composer-prediction/settings'
    const MODELS_ENDPOINT = '/composer-prediction/models'
    const VERSION_ENDPOINT = '/composer-prediction/version'
    const PACKAGE_NAME = 'dsh-composer-predictions'
    /** Codex UI owns this status route; it is absent unless that bundle is installed. */
    const CODEX_UI_STATUS_ENDPOINT = '/api/michengai/dsh-codex-ui/composer'
    /** The profile override that turns Codex UI's duplicate predictor off. */
    const CODEX_UI_FIX = '- id: codex-ui-composer\n  config:\n    prediction: false'
    const SLOT = 'conversation.input.overlay'

    /** Wait for the settled UI before asking, so a fresh turn is fully committed. */
    const SETTLE_MS = 600
    /** A continuation needs enough text to continue from. */
    const CONTINUE_MIN_CHARS = 3
    /** Typing pause before a continuation when the saved settings cannot be loaded. */
    const DEFAULT_DELAY_SECONDS = 1
    /** The Host bounds the draft too; this keeps the request body small. */
    const MAX_DRAFT_CHARS = 4_000
    /** Ignore the first characters of a streaming answer to avoid flicker. */
    const STREAM_MIN_CHARS = 3

    /** Editor text insets from the resident composer styles. */
    const EDITOR_INSET_TOP = 4
    const EDITOR_INSET_LEFT = 14
    const EDITOR_INSET_RIGHT = 8
    /** The editable scroll container's right margin, outside the text column. */
    const EDITOR_SCROLL_MARGIN = 4
    const FALLBACK_LINE_HEIGHT = 24

    const DICTIONARIES = {
      en: {
        label: 'Composer prediction',
        accept: 'Press Tab to accept this suggestion',
        more: 'Alt+Down for the next suggestion',
        enabled: 'Composer predictions',
        description: 'Suggest your next message and continue drafts using model tokens. The switch applies to this device; the model and pause are saved to the active profile. Ctrl+Alt+Enter (⌘⌥⏎ on Mac) asks at once.',
        conflictTitle: 'Another predictor is active',
        conflictBody: 'Codex UI bundles an older copy of this plugin, so both ghosts compete for the composer and Tab can accept the wrong text. Turn off Inline prediction in Codex UI settings, or add this to your profile cordis.patch.yml and restart the Harness:',
        starSuite: 'Star the suite',
        starSuiteTitle: 'Star the Stijnus DSH plugin suite on GitHub',
        predictionModel: 'Prediction model',
        followSession: 'Follow the conversation model',
        unavailableModel: 'Unavailable model',
        delay: 'Typing pause (seconds)',
        delayNote: 'Applies to draft continuation. Enter 1–60 seconds.',
        maxChars: 'Max context characters',
        maxCharsNote: 'Total budget for original message text, newest first. No per-message cap. Omission markers, tool notes and draft text are separate. Allowed 500–40000.',
        maxMessages: 'Max history messages',
        maxMessagesNote: 'How many of the most recent messages enter the budget at all; the character budget then trims them newest-first. Allowed 2–40.',
        truncation: 'Truncation',
        truncationNote: 'If a message exceeds the remaining budget, keep its original opening and ending, or only its opening. The model sees an omission marker; older messages are skipped.',
        truncHeadTail: 'Head + tail',
        truncHead: 'Head only',
        resetDefaults: 'Fill in defaults',
        defaultsFilled: 'Defaults filled in. Save settings to apply them.',
        advanced: 'Advanced settings',
        headChars: 'Head characters',
        headCharsNote: 'Caps the opening of a trimmed message. Empty or 0 uses the opening share: half the remaining budget in head + tail, all of it in head only. Allowed 0–20000.',
        tailChars: 'Tail characters',
        tailCharsNote: 'Caps the original ending of a trimmed message. Empty or 0 uses the other half of the remaining budget, regardless of the opening cap. Unused in head only. Allowed 0–20000.',
        reasoningEffort: 'Prediction reasoning effort',
        reasoningEffortNote: 'If the selected effort is unavailable, the model uses its first supported effort. Models without effort controls ignore this setting.',
        reasoningAuto: 'Automatic',
        reasoningOff: 'Off',
        reasoningLow: 'Low',
        reasoningHigh: 'High',
        reasoningMax: 'Maximum',
        maxOutputTokens: 'Max output tokens',
        maxOutputTokensNote: 'Token limit for the entire prediction response, shared by all candidates. Allowed 16–4096, default 220.',
        maxSuggestions: 'Candidate count',
        maxSuggestionsNote: 'How many candidates one request returns. Allowed 1–5, default 3.',
        maxToolNotes: 'Tool activity notes',
        maxToolNotesNote: 'Recent tool calls attached to the context. Allowed 0–20, default 6.',
        timeoutMs: 'Request timeout (ms)',
        timeoutMsNote: 'Per-request prediction timeout. Allowed 1000–120000, default 20000.',
        loading: 'Loading prediction settings…',
        loadFailed: 'Prediction settings could not be loaded.',
        modelsFailed: 'Model list could not be loaded.',
        retry: 'Retry',
        save: 'Save',
        saving: 'Saving…',
        saved: 'Saved',
        saveFailed: 'Could not save. Check your selection and try again.',
        summary: 'Suggestion model, context budget, typing pause, and version status.',
        versionTitle: 'Version information',
        versionRailTitle: 'Latest release',
        versionCheck: 'Check again',
        versionChecking: 'Checking…',
        versionUpToDate: 'Up to date',
        versionAvailable: 'Update available: {version}',
        versionAhead: 'Ahead of npm',
        versionAheadDetail: 'This local copy ({current}) is newer than the latest release ({latest}).',
        versionUnpublished: 'Not published on npm',
        versionUnpublishedDetail: 'There is no release to compare with this build.',
        versionUnreachable: 'Couldn’t check for updates',
        versionUnreachableDetail: 'The npm registry could not be reached. Try again later.',
        versionUnknown: 'Couldn’t compare versions',
        versionUnknownDetail: 'Installed {current}, latest {latest}.',
        versionLastChecked: 'Last checked at {time}',
        versionCurrent: 'Current version',
        versionLatest: 'Latest version',
        versionRelease: 'View release',
        versionLinkedNote: 'This copy is linked from a local folder. Update its git checkout to pick up a new release.',
        ready: 'Suggestion: {text}. Press Tab to accept. Alt+Down or Alt+Up changes candidates. Escape dismisses.',
      },
      zh: {
        label: '输入预测',
        accept: '按 Tab 采纳该建议',
        more: '按 Alt+↓ 查看下一条建议',
        enabled: '输入预测',
        description: '预测下一条消息和续写草稿会消耗模型用量。开关仅对当前设备生效，模型和停顿时间保存到当前配置。Ctrl+Alt+Enter（Mac 为 ⌘⌥⏎）可立即请求。',
        conflictTitle: '另一个输入预测已启用',
        conflictBody: 'Codex UI 内置了本插件的旧副本，两个提示会争用输入框，Tab 可能采纳错误的文本。请在 Codex UI 设置中关闭“内联预测”，或在当前配置的 cordis.patch.yml 中加入以下内容并重启 Harness：',
        starSuite: '为插件套件点星',
        starSuiteTitle: '在 GitHub 上为 Stijnus 的 DSH 插件套件点星',
        predictionModel: '预测模型',
        followSession: '跟随当前会话模型',
        unavailableModel: '模型当前不可用',
        delay: '输入停顿（秒）',
        delayNote: '适用于草稿续写，可设为 1–60 秒。',
        maxChars: '最大上下文字符数',
        maxCharsNote: '从最新消息起扣减原始正文的总字符预算，单条消息没有独立上限。省略标记、工具摘要和输入草稿不计入此预算。可设 500–40000。',
        maxMessages: '最大历史消息数',
        maxMessagesNote: '进入预算计算的最近消息条数上限，先按条数取尾部，再按字符预算从新到旧裁剪。可设 2–40。',
        truncation: '截断方式',
        truncationNote: '消息超出剩余预算时，从原始正文保留开头与真实结尾，或仅保留开头。模型会收到省略标记；更早的消息不再加入。',
        truncHeadTail: '截取头尾',
        truncHead: '仅从头取',
        resetDefaults: '填入默认值',
        defaultsFilled: '已填入默认值，保存设置后生效。',
        advanced: '高级设置',
        headChars: '头字符数',
        headCharsNote: '裁剪时的开头长度上限。留空或 0 则使用默认份额：截取头尾用剩余预算的一半，仅从头取用全部剩余预算。可设 0–20000。',
        tailChars: '尾字符数',
        tailCharsNote: '裁剪时的真实结尾长度上限。留空或 0 则使用剩余预算的另一半，不随头部上限变化。仅从头取时不使用。可设 0–20000。',
        reasoningEffort: '预测推理强度',
        reasoningEffortNote: '所选强度不可用时，采用模型支持的第一档。不支持调节强度的模型会忽略此设置。',
        reasoningAuto: '自动',
        reasoningOff: '关闭',
        reasoningLow: '低',
        reasoningHigh: '高',
        reasoningMax: '最高',
        maxOutputTokens: '最大输出 token 数',
        maxOutputTokensNote: '一次预测请求的总输出上限，由所有候选建议共享。可设 16–4096，默认 220。',
        maxSuggestions: '候选建议条数',
        maxSuggestionsNote: '一次请求返回的候选上限。可设 1–5，默认 3。',
        maxToolNotes: '工具活动条数',
        maxToolNotesNote: '上下文附带的最近工具调用记录条数。可设 0–20，默认 6。',
        timeoutMs: '请求超时（毫秒）',
        timeoutMsNote: '单次预测请求的超时。可设 1000–120000，默认 20000。',
        loading: '正在加载输入预测设置…',
        loadFailed: '无法加载输入预测设置。',
        modelsFailed: '无法加载模型列表。',
        retry: '重试',
        save: '保存',
        saving: '正在保存…',
        saved: '已保存',
        saveFailed: '保存失败。请检查所选模型和停顿时间后重试。',
        summary: '补全模型、上下文预算与版本状态。',
        versionTitle: '版本信息',
        versionRailTitle: '最新发布',
        versionCheck: '重新检查',
        versionChecking: '正在检查…',
        versionUpToDate: '已是最新版本',
        versionAvailable: '有新版本：{version}',
        versionAhead: '领先于 npm 版本',
        versionAheadDetail: '本地副本（{current}）比最新发布版本（{latest}）更新。',
        versionUnpublished: '尚未发布到 npm',
        versionUnpublishedDetail: '没有可与此构建比较的发布版本。',
        versionUnreachable: '无法检查更新',
        versionUnreachableDetail: '无法连接 npm registry，请稍后重试。',
        versionUnknown: '无法比较版本',
        versionUnknownDetail: '已安装 {current}，最新 {latest}。',
        versionLastChecked: '上次检查于 {time}',
        versionCurrent: '当前版本',
        versionLatest: '最新版本',
        versionRelease: '查看发布',
        versionLinkedNote: '此副本从本地文件夹链接。请更新其 git 检出以获取新版本。',
        ready: '建议：{text}。按 Tab 采纳，Alt+↓ 或 Alt+↑ 切换，Escape 关闭。',
      },
    }

    const PREFERENCE_KEY = 'dsh-composer-predictions.enabled'
    const SETTINGS_CHANGED_KEY = 'dsh-composer-predictions.settings-changed'
    const STAR_SUITE_URL = 'https://github.com/Stijnus?tab=repositories&q=dsh'
    let enabled = true
    try {
      enabled = window.localStorage.getItem(PREFERENCE_KEY) !== 'false'
    } catch {
      // Restricted storage keeps the preference in memory for this window.
    }
    const preferenceListeners = new Set()
    const subscribePreference = (listener) => {
      preferenceListeners.add(listener)
      return () => preferenceListeners.delete(listener)
    }
    const readEnabled = () => enabled
    function setEnabled(value) {
      enabled = value
      try {
        window.localStorage.setItem(PREFERENCE_KEY, String(value))
      } catch {
        // The switch still works for this window when storage is unavailable.
      }
      for (const listener of preferenceListeners) listener()
    }
    function useEnabled() {
      return React.useSyncExternalStore(subscribePreference, readEnabled, readEnabled)
    }
    let settings = null
    let settingsRevision = 0
    let savingSettings = false
    const readSettings = () => settings
    const readSaving = () => savingSettings
    function setSaving(value) {
      savingSettings = value
      for (const listener of preferenceListeners) listener()
    }
    function publishSettings(value) {
      settings = value
      for (const listener of preferenceListeners) listener()
    }
    function useSettings() {
      return React.useSyncExternalStore(subscribePreference, readSettings, readSettings)
    }
    async function fetchJson(path, options) {
      const response = await fetch(path, options)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return await response.json()
    }
    /**
     * Codex UI ships its own copy of this predictor and registers a second ghost
     * on the composer overlay. Probe its status route once per page load so the
     * Settings section can point at the profile override instead of leaving the
     * user with two competing suggestions.
     */
    let codexUiProbe = null
    /** Codex UI has its own device switch; respect it instead of warning about a predictor already turned off. */
    function codexUiDisabledByUser() {
      try {
        const mode = window.localStorage.getItem('codex-ui.composer.prediction')
        return mode === 'off' || mode === 'false' || mode === '0'
      } catch {
        return false
      }
    }
    function probeCodexUi() {
      if (codexUiProbe !== null) return codexUiProbe
      codexUiProbe = (async () => {
        try {
          const response = await fetch(CODEX_UI_STATUS_ENDPOINT)
          if (!response.ok) return false
          const value = await response.json()
          return value !== null && typeof value === 'object' && value.prediction === true &&
            value.enabled !== false && !codexUiDisabledByUser()
        } catch {
          // Codex UI is not installed, or the status route is unavailable.
          return false
        }
      })()
      return codexUiProbe
    }
    async function loadSettings(signal) {
      if (savingSettings) return
      const revision = ++settingsRevision
      try {
        const value = await fetchJson(SETTINGS_ENDPOINT, { signal })
        if (!signal?.aborted && revision === settingsRevision) publishSettings(value)
      } catch {
        if (!signal?.aborted && revision === settingsRevision && settings === null) publishSettings(false)
      }
    }
    const modelKey = ({ provider, model }) => JSON.stringify([provider, model])
    const followSessionKey = modelKey({ provider: '', model: '' })

    function PredictionsSetting({ t }) {
      const checked = useEnabled()
      const current = useSettings()
      const [catalog, setCatalog] = React.useState(null)
      const [catalogAttempt, retryCatalog] = React.useReducer((count) => count + 1, 0)
      const [selectedModel, setSelectedModel] = React.useState(null)
      const [delayInput, setDelayInput] = React.useState(null)
      const [charsInput, setCharsInput] = React.useState(null)
      const [messagesInput, setMessagesInput] = React.useState(null)
      const [truncationPick, setTruncationPick] = React.useState(null)
      const [headInput, setHeadInput] = React.useState(null)
      const [tailInput, setTailInput] = React.useState(null)
      const [outTokensInput, setOutTokensInput] = React.useState(null)
      const [suggInput, setSuggInput] = React.useState(null)
      const [toolNotesInput, setToolNotesInput] = React.useState(null)
      const [timeoutInput, setTimeoutInput] = React.useState(null)
      const [effortPick, setEffortPick] = React.useState(null)
      const [status, setStatus] = React.useState('')
      const saving = React.useSyncExternalStore(subscribePreference, readSaving, readSaving)
      const [codexConflict, setCodexConflict] = React.useState(false)
      React.useEffect(() => {
        if (!checked) return undefined
        let cancelled = false
        void probeCodexUi().then((conflict) => {
          if (!cancelled && conflict) setCodexConflict(true)
        })
        return () => { cancelled = true }
      }, [checked])
      React.useEffect(() => {
        if (settings !== null) void loadSettings()
      }, [])
      React.useEffect(() => {
        const controller = new AbortController()
        fetchJson(MODELS_ENDPOINT, { signal: controller.signal }).then(
          (groups) => { if (!controller.signal.aborted) setCatalog(groups) },
          () => { if (!controller.signal.aborted) setCatalog(false) },
        )
        return () => controller.abort()
      }, [catalogAttempt])

      const showFields = current && typeof current === 'object'
      const savedModel = showFields ? modelKey(current) : followSessionKey
      const route = selectedModel ?? savedModel
      const delay = delayInput ?? String(current?.delaySeconds ?? '')
      const seconds = Number(delay)
      const chars = charsInput ?? String(current?.maxChars ?? '')
      const messages = messagesInput ?? String(current?.maxMessages ?? '')
      const truncation = truncationPick ?? current?.truncation ?? 'head-tail'
      const head = headInput ?? (current?.headChars ? String(current.headChars) : '')
      const tail = tailInput ?? (current?.tailChars ? String(current.tailChars) : '')
      const outTokens = outTokensInput ?? String(current?.maxOutputTokens ?? '')
      const suggestions = suggInput ?? String(current?.maxSuggestions ?? '')
      const toolNotes = toolNotesInput ?? String(current?.maxToolNotes ?? '')
      const timeout = timeoutInput ?? String(current?.timeoutMs ?? '')
      const savedEffort = current?.reasoningEffort ?? ''
      const effort = effortPick ?? savedEffort
      const charsNum = Number(chars)
      const messagesNum = Number(messages)
      const headNum = head === '' ? 0 : Number(head)
      const tailNum = tail === '' ? 0 : Number(tail)
      const outNum = Number(outTokens)
      const suggNum = Number(suggestions)
      const notesNum = Number(toolNotes)
      const timeoutNum = Number(timeout)
      const dirty = showFields && (route !== savedModel || seconds !== current.delaySeconds ||
        charsNum !== current.maxChars || messagesNum !== current.maxMessages || truncation !== current.truncation ||
        headNum !== current.headChars || tailNum !== current.tailChars ||
        outNum !== current.maxOutputTokens || suggNum !== current.maxSuggestions ||
        notesNum !== current.maxToolNotes || timeoutNum !== current.timeoutMs || effort !== savedEffort)
      const validDelay = Number.isInteger(seconds) && seconds >= 1 && seconds <= 60
      const validChars = Number.isInteger(charsNum) && charsNum >= 500 && charsNum <= 40_000
      const validMessages = Number.isInteger(messagesNum) && messagesNum >= 2 && messagesNum <= 40
      const validSizes = Number.isInteger(headNum) && headNum >= 0 && headNum <= 20_000 &&
        Number.isInteger(tailNum) && tailNum >= 0 && tailNum <= 20_000
      const validAdvanced = Number.isInteger(outNum) && outNum >= 16 && outNum <= 4_096 &&
        Number.isInteger(suggNum) && suggNum >= 1 && suggNum <= 5 &&
        Number.isInteger(notesNum) && notesNum >= 0 && notesNum <= 20 &&
        Number.isInteger(timeoutNum) && timeoutNum >= 1_000 && timeoutNum <= 120_000
      const valid = validDelay && validChars && validMessages && validSizes && validAdvanced
      const groups = Array.isArray(catalog) ? catalog : []
      const savedModelListed = groups.some((group) => group.models.some((model) =>
        modelKey({ provider: group.id, model: model.id }) === savedModel))

      async function save(event) {
        event.preventDefault()
        if (!dirty || savingSettings || !valid) return
        const changes = {}
        if (seconds !== current.delaySeconds) changes.delaySeconds = seconds
        if (charsNum !== current.maxChars) changes.maxChars = charsNum
        if (messagesNum !== current.maxMessages) changes.maxMessages = messagesNum
        if (truncation !== current.truncation) changes.truncation = truncation
        if (headNum !== current.headChars) changes.headChars = headNum
        if (tailNum !== current.tailChars) changes.tailChars = tailNum
        if (outNum !== current.maxOutputTokens) changes.maxOutputTokens = outNum
        if (suggNum !== current.maxSuggestions) changes.maxSuggestions = suggNum
        if (notesNum !== current.maxToolNotes) changes.maxToolNotes = notesNum
        if (timeoutNum !== current.timeoutMs) changes.timeoutMs = timeoutNum
        if (effort !== savedEffort) changes.reasoningEffort = effort
        if (route !== savedModel) {
          const [provider, model] = JSON.parse(route)
          Object.assign(changes, { provider, model })
        }
        settingsRevision += 1
        setSaving(true)
        setStatus('saving')
        try {
          const saved = await fetchJson(SETTINGS_ENDPOINT, {
            method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(changes),
          })
          publishSettings(saved)
          try { window.localStorage.setItem(SETTINGS_CHANGED_KEY, String(Date.now())) } catch { /* Other windows refresh on focus. */ }
          setSelectedModel(null)
          setDelayInput(null)
          setCharsInput(null)
          setMessagesInput(null)
          setTruncationPick(null)
          setHeadInput(null)
          setTailInput(null)
          setOutTokensInput(null)
          setSuggInput(null)
          setToolNotesInput(null)
          setTimeoutInput(null)
          setEffortPick(null)
          setStatus('saved')
        } catch {
          setStatus('saveFailed')
        } finally {
          setSaving(false)
        }
      }

      function resetDefaults(event) {
        event.preventDefault()
        setSelectedModel(followSessionKey)
        setDelayInput(String(DEFAULT_DELAY_SECONDS))
        setCharsInput('8000')
        setMessagesInput('10')
        setTruncationPick('head-tail')
        setHeadInput('')
        setTailInput('')
        setOutTokensInput('220')
        setSuggInput('3')
        setToolNotesInput('6')
        setTimeoutInput('20000')
        setEffortPick('')
        setStatus('defaultsFilled')
      }

      return h('div', { className: 'cp-settings' },
        h('style', null, SWITCH_CSS + SETTINGS_CSS),
        h('div', { className: 'cp-setting-row cp-setting-row--toggle' },
          h('div', null, t('enabled'), h('div', { className: 'cp-setting-note' }, t('description'))),
          h(Switch, { checked, label: t('enabled'), onChange: setEnabled }),
        ),
        codexConflict && checked && h('div', { className: 'cp-conflict', role: 'status' },
          h('div', { className: 'cp-conflict__title' }, t('conflictTitle')),
          h('div', { className: 'cp-setting-note' }, t('conflictBody')),
          h('code', { className: 'cp-conflict__fix' }, CODEX_UI_FIX),
        ),
        current === null && h('div', { role: 'status' }, t('loading')),
        current === false && h('div', { className: 'cp-setting-row', role: 'status' }, t('loadFailed'),
          h('button', { type: 'button', className: 'cp-save', onClick: () => { publishSettings(null); void loadSettings() } }, t('retry'))),
        showFields && h('form', { onSubmit: save, style: { display: 'grid', gap: 12 } },
          h('label', { className: 'cp-setting-row' }, h('span', null, t('predictionModel')),
            h('select', { value: route, disabled: saving || catalog === null, onChange: (event) => { setSelectedModel(event.target.value); setStatus('') } },
              h('option', { value: followSessionKey }, t('followSession')),
              savedModel !== followSessionKey && !savedModelListed && h('option', { value: savedModel }, `${t('unavailableModel')} (${current.model})`),
              groups.map((group) => h('optgroup', { key: group.id, label: group.name },
                group.models.map((model) => {
                  const key = modelKey({ provider: group.id, model: model.id })
                  return h('option', { key, value: key }, `${model.name} (${group.name})`)
                }))),
            ),
          ),
          catalog === false && h('div', { className: 'cp-setting-row', role: 'status' }, t('modelsFailed'),
            h('button', { type: 'button', className: 'cp-save', onClick: () => { setCatalog(null); retryCatalog() } }, t('retry'))),
          h('label', { className: 'cp-setting-row' },
            h('span', null, t('delay'), h('span', { className: 'cp-setting-note', style: { display: 'block' } }, t('delayNote'))),
            h('input', { type: 'number', min: 1, max: 60, step: 1, required: true, value: delay, disabled: saving,
              onChange: (event) => { setDelayInput(event.target.value); setStatus('') } }),
          ),
          h('label', { className: 'cp-setting-row' },
            h('span', null, t('maxChars'), h('span', { className: 'cp-setting-note', style: { display: 'block' } }, t('maxCharsNote'))),
            h('input', { type: 'number', min: 500, max: 40000, step: 1, required: true, value: chars, disabled: saving,
              onChange: (event) => { setCharsInput(event.target.value); setStatus('') } }),
          ),
          h('label', { className: 'cp-setting-row' },
            h('span', null, t('maxMessages'), h('span', { className: 'cp-setting-note', style: { display: 'block' } }, t('maxMessagesNote'))),
            h('input', { type: 'number', min: 2, max: 40, step: 1, required: true, value: messages, disabled: saving,
              onChange: (event) => { setMessagesInput(event.target.value); setStatus('') } }),
          ),
          h('label', { className: 'cp-setting-row' },
            h('span', null, t('truncation'), h('span', { className: 'cp-setting-note', style: { display: 'block' } }, t('truncationNote'))),
            h('select', { value: truncation, disabled: saving, onChange: (event) => {
              const mode = event.target.value
              setTruncationPick(mode)
              if (mode === 'head') setTailInput(null)
              setStatus('')
            } },
              h('option', { value: 'head-tail' }, t('truncHeadTail')),
              h('option', { value: 'head' }, t('truncHead')),
            ),
          ),
          h('details', { className: 'cp-adv' },
            h('summary', null, t('advanced')),
          h('label', { className: 'cp-setting-row' },
            h('span', null, t('headChars'), h('span', { className: 'cp-setting-note', style: { display: 'block' } }, t('headCharsNote'))),
            h('input', { type: 'number', min: 0, max: 20000, step: 1, value: head, disabled: saving,
              onChange: (event) => { setHeadInput(event.target.value); setStatus('') } }),
          ),
          h('label', { className: 'cp-setting-row' },
            h('span', null, t('tailChars'), h('span', { className: 'cp-setting-note', style: { display: 'block' } }, t('tailCharsNote'))),
            h('input', { type: 'number', min: 0, max: 20000, step: 1, value: tail, disabled: saving || truncation === 'head',
              onChange: (event) => { setTailInput(event.target.value); setStatus('') } }),
          ),
          h('label', { className: 'cp-setting-row' },
            h('span', null, t('maxOutputTokens'), h('span', { className: 'cp-setting-note', style: { display: 'block' } }, t('maxOutputTokensNote'))),
            h('input', { type: 'number', min: 16, max: 4096, step: 1, required: true, value: outTokens, disabled: saving,
              onChange: (event) => { setOutTokensInput(event.target.value); setStatus('') } }),
          ),
          h('label', { className: 'cp-setting-row' },
            h('span', null, t('maxSuggestions'), h('span', { className: 'cp-setting-note', style: { display: 'block' } }, t('maxSuggestionsNote'))),
            h('input', { type: 'number', min: 1, max: 5, step: 1, required: true, value: suggestions, disabled: saving,
              onChange: (event) => { setSuggInput(event.target.value); setStatus('') } }),
          ),
          h('label', { className: 'cp-setting-row' },
            h('span', null, t('maxToolNotes'), h('span', { className: 'cp-setting-note', style: { display: 'block' } }, t('maxToolNotesNote'))),
            h('input', { type: 'number', min: 0, max: 20, step: 1, required: true, value: toolNotes, disabled: saving,
              onChange: (event) => { setToolNotesInput(event.target.value); setStatus('') } }),
          ),
          h('label', { className: 'cp-setting-row' },
            h('span', null, t('timeoutMs'), h('span', { className: 'cp-setting-note', style: { display: 'block' } }, t('timeoutMsNote'))),
            h('input', { type: 'number', min: 1000, max: 120000, step: 1, required: true, value: timeout, disabled: saving,
              onChange: (event) => { setTimeoutInput(event.target.value); setStatus('') } }),
          ),
          h('label', { className: 'cp-setting-row' },
            h('span', null, t('reasoningEffort'), h('span', { className: 'cp-setting-note', style: { display: 'block' } }, t('reasoningEffortNote'))),
            h('select', { value: effort, disabled: saving, onChange: (event) => { setEffortPick(event.target.value); setStatus('') } },
              h('option', { value: '' }, t('reasoningAuto')),
              h('option', { value: 'off' }, t('reasoningOff')),
              h('option', { value: 'low' }, t('reasoningLow')),
              h('option', { value: 'high' }, t('reasoningHigh')),
              h('option', { value: 'max' }, t('reasoningMax')),
            ),
          ),
          ),
          h('div', { className: 'cp-setting-row' },
            h('div', { role: 'status', className: 'cp-setting-note' }, status && t(status)),
            h('div', { style: { display: 'flex', gap: 8 } },
              h('button', { type: 'button', className: 'cp-save', disabled: saving, onClick: resetDefaults }, t('resetDefaults')),
              h('button', { type: 'submit', className: 'cp-save', disabled: !dirty || !valid || saving }, t('save')),
            ),
          ),
        ),
        h('a', { href: STAR_SUITE_URL, target: '_blank', rel: 'noopener noreferrer', title: t('starSuiteTitle'),
          style: { justifySelf: 'start', fontSize: 12, lineHeight: '18px', color: 'var(--dsw-alias-link)', textDecoration: 'none' } },
          '★ ' + t('starSuite')),
      )
    }

    const VERSION_CSS = [
      '.cp-version{display:flex;flex-direction:column;gap:12px;min-width:0;max-width:720px;margin-top:24px;padding-top:20px;border-top:.5px solid var(--dsw-alias-border-l2)}',
      '.cp-version__head{display:flex;align-items:center;justify-content:space-between;gap:12px}',
      '.cp-version__title{margin:0;font-size:13px;font-weight:600;line-height:20px;color:var(--dsw-alias-label-primary)}',
      '.cp-version__check{display:inline-flex;align-items:center;gap:6px;flex:0 0 auto;padding:4px 8px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:18px;cursor:pointer}',
      '.cp-version__check:disabled{opacity:.5;cursor:default}',
      '.cp-version__check:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.cp-version__panel{display:flex;align-items:center;gap:12px;padding:12px 14px;border:.5px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-2)}',
      '.cp-version__glyph{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;width:28px;height:28px;border-radius:50%;background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 14%,transparent);color:var(--dsw-alias-state-success-primary)}',
      '.cp-version__glyph[data-tone="info"]{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,transparent);color:var(--dsw-alias-brand-primary)}',
      '.cp-version__glyph[data-tone="warn"]{background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 16%,transparent);color:var(--dsw-alias-state-warn-primary)}',
      '.cp-version__glyph[data-tone="error"]{background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 14%,transparent);color:var(--dsw-alias-state-error-primary)}',
      '.cp-version__text{display:grid;gap:2px;min-width:0}',
      '.cp-version__status{font-size:13px;font-weight:500;line-height:20px;color:var(--dsw-alias-label-primary)}',
      '.cp-version__sub{font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary)}',
      '.cp-version__facts{display:flex;flex-wrap:wrap;gap:12px 40px;margin:0}',
      '.cp-version__fact{display:grid;gap:2px}',
      '.cp-version__fact dt{font-size:11px;line-height:16px;color:var(--dsw-alias-label-secondary)}',
      '.cp-version__fact dd{margin:0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums}',
      '.cp-version__footer{display:grid;gap:6px}',
      '.cp-version__link{justify-self:start;font-size:12px;line-height:18px;color:var(--dsw-alias-brand-primary);text-decoration:none}',
      '.cp-version__note{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '.cp-version__spinner{box-sizing:border-box;width:14px;height:14px;border:2px solid var(--dsw-alias-state-idle-primary,var(--dsw-alias-border-l2));border-top-color:var(--dsw-alias-label-primary);border-radius:50%;animation:cp-version-spin .8s linear infinite}',
      '@keyframes cp-version-spin{to{transform:rotate(360deg)}}',
      '@media (hover:hover){.cp-version__check:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}.cp-version__link:hover{text-decoration:underline}}',
      '@media (prefers-reduced-motion:reduce){.cp-version__spinner{animation:none}}',
      '.cp-version--rail{max-width:none;margin-top:0;padding-top:0;border-top:0;gap:10px}',
    ].join('')

    function pad2(value) {
      return String(value).padStart(2, '0')
    }

    /** Local wall-clock time of a check, as 24-hour HH:MM. */
    function formatCheckedAt(milliseconds) {
      const date = new Date(milliseconds)
      return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`
    }

    /** Fill `{name}` placeholders in one localized message. */
    function localized(t, key, values) {
      let message = t(key)
      for (const name of Object.keys(values ?? {})) message = message.replace(`{${name}}`, String(values[name]))
      return message
    }

    /** Inline refresh glyph; built when rendered so the module factory never calls h at load time. */
    function RefreshGlyph() {
      return h('svg', { viewBox: '0 0 16 16', width: 13, height: 13, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        h('path', { d: 'M13 8a5 5 0 1 1-1.5-3.6' }),
        h('path', { d: 'M13.4 2.8v3h-3' }),
      )
    }

    const VERSION_GLYPH_PATHS = {
      ok: [['path', { key: 'check', d: 'M3.2 8.4l3 3 6.6-6.8' }]],
      info: [
        ['path', { key: 'shaft', d: 'M8 2.6v8.2' }],
        ['path', { key: 'head', d: 'M4.8 7.6L8 10.8l3.2-3.2' }],
        ['path', { key: 'base', d: 'M3 13.4h10' }],
      ],
      warn: [
        ['path', { key: 'triangle', d: 'M8 2.4l6 10.4H2z' }],
        ['path', { key: 'mark', d: 'M8 6.2v3.4' }],
        ['circle', { key: 'dot', cx: 8, cy: 11.6, r: 0.6, fill: 'currentColor', stroke: 'none' }],
      ],
      error: [
        ['circle', { key: 'circle', cx: 8, cy: 8, r: 5.6 }],
        ['path', { key: 'x1', d: 'M5.8 5.8l4.4 4.4' }],
        ['path', { key: 'x2', d: 'M10.2 5.8l-4.4 4.4' }],
      ],
    }

    function VersionGlyph({ tone }) {
      const paths = VERSION_GLYPH_PATHS[tone] ?? VERSION_GLYPH_PATHS.warn
      return h('span', { className: 'cp-version__glyph', 'data-tone': tone, 'aria-hidden': 'true' },
        h('svg', { viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' },
          ...paths.map(([type, props]) => h(type, props))),
      )
    }

    /**
     * Version information on the bundle's Plugins page. The Host asks npm for
     * the latest release; this card compares it with the running package and
     * lets the user ask again. A linked local copy is never replaced here.
     */
    function VersionInformation({ t, variant }) {
      const rail = variant === 'rail'
      const [result, setResult] = React.useState(null)
      const [failed, setFailed] = React.useState(false)
      const [busy, setBusy] = React.useState(true)
      const sequence = React.useRef(0)

      async function load(refresh) {
        const current = ++sequence.current
        setBusy(true)
        setFailed(false)
        try {
          const response = await fetch(VERSION_ENDPOINT + (refresh ? '?refresh=1' : ''), { headers: { accept: 'application/json' } })
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          const value = await response.json()
          if (current !== sequence.current) return
          setResult(value)
        } catch {
          if (current !== sequence.current) return
          setFailed(true)
        } finally {
          if (current === sequence.current) setBusy(false)
        }
      }

      React.useEffect(() => {
        void load(false)
        return () => { sequence.current += 1 }
      }, [])

      let tone = 'ok'
      let title = t('versionChecking')
      let sub = null
      const checkedAt = result !== null && typeof result === 'object' && Number.isFinite(result.checkedAt)
        ? formatCheckedAt(result.checkedAt)
        : null
      if (failed) {
        tone = 'error'
        title = t('versionUnreachable')
        sub = t('versionUnreachableDetail')
      } else if (result !== null && typeof result === 'object') {
        if (result.status === 'update-available') {
          tone = 'info'
          title = localized(t, 'versionAvailable', { version: result.latest })
          sub = checkedAt === null ? null : localized(t, 'versionLastChecked', { time: checkedAt })
        } else if (result.status === 'ahead') {
          tone = 'info'
          title = t('versionAhead')
          sub = localized(t, 'versionAheadDetail', { current: result.current, latest: result.latest })
        } else if (result.status === 'unpublished') {
          tone = 'warn'
          title = t('versionUnpublished')
          sub = t('versionUnpublishedDetail')
        } else if (result.status === 'unknown') {
          tone = 'warn'
          title = t('versionUnknown')
          sub = localized(t, 'versionUnknownDetail', { current: result.current, latest: result.latest })
        } else if (result.status === 'unreachable') {
          tone = 'error'
          title = t('versionUnreachable')
          sub = t('versionUnreachableDetail')
        } else {
          title = t('versionUpToDate')
          sub = checkedAt === null ? null : localized(t, 'versionLastChecked', { time: checkedAt })
        }
      }

      const facts = result !== null && typeof result === 'object'
        && (rail ? typeof result.latest === 'string' : typeof result.current === 'string')
        ? h('dl', { className: 'cp-version__facts' },
          rail ? null : h('div', { className: 'cp-version__fact' }, h('dt', null, t('versionCurrent')), h('dd', null, result.current)),
          typeof result.latest === 'string'
            ? h('div', { className: 'cp-version__fact' }, h('dt', null, t('versionLatest')), h('dd', null, result.latest))
            : null,
          )
        : null
      const footer = result !== null && typeof result === 'object' && result.status === 'update-available'
        ? h('div', { className: 'cp-version__footer' },
          typeof result.releaseUrl === 'string'
            ? h('a', { className: 'cp-version__link', href: result.releaseUrl, target: '_blank', rel: 'noopener noreferrer' }, t('versionRelease'))
            : null,
          h('p', { className: 'cp-version__note' }, t('versionLinkedNote')),
          )
        : null

      return h('div', {
        className: rail ? 'cp-version cp-version--rail' : 'cp-version',
        'data-plugin-version-check': busy && result === null ? 'checking' : failed ? 'error' : (result?.status ?? 'unknown'),
      },
        h('style', null, VERSION_CSS),
        h('div', { className: 'cp-version__head' },
          h('h4', { className: 'cp-version__title' }, t(rail ? 'versionRailTitle' : 'versionTitle')),
          h('button', { type: 'button', className: 'cp-version__check', disabled: busy, onClick: () => { void load(true) } },
            h(RefreshGlyph),
            h('span', null, busy ? t('versionChecking') : t('versionCheck')),
          ),
        ),
        h('div', { className: 'cp-version__panel', role: 'status', 'aria-live': 'polite' },
          busy && result === null
            ? h('span', { className: 'cp-version__spinner', 'aria-hidden': 'true' })
            : h(VersionGlyph, { tone }),
          h('div', { className: 'cp-version__text' },
            h('span', { className: 'cp-version__status' }, title),
            sub === null ? null : h('span', { className: 'cp-version__sub' }, sub),
          ),
        ),
        facts,
        footer,
      )
    }

    const VERSION_RAIL_SELECTOR = `[data-plugin-detail="${PACKAGE_NAME}"] [data-package-info]`

    /**
     * The plugin page owns the right-hand version rail but declares no slot inside
     * it. Mount the status card as the rail's last child, after the native version
     * facts, so it stays beside the settings instead of scrolling below the form.
     */
    function VersionRail({ t }) {
      const [mount, setMount] = React.useState(null)
      React.useEffect(() => {
        if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return undefined
        const aside = document.querySelector(VERSION_RAIL_SELECTOR)
        if (aside === null || typeof aside.append !== 'function') return undefined
        const container = document.createElement('div')
        container.className = 'cp-version-rail'
        container.setAttribute('data-plugin-version-rail', '')
        aside.append(container)
        setMount(container)
        return () => { container.remove() }
      }, [])
      if (mount === null) return null
      return ReactDOM.createPortal(h(VersionInformation, { t, variant: 'rail' }), mount)
    }

    /**
     * The ghost is painted exactly on top of the composer's placeholder with a
     * transparent background, so whatever surface the active theme paints behind
     * it shows through. The theme cannot be relied on to repaint
     * `--dsw-specific-input-major` to match; a translucent token (dream-skin) or
     * a mismatched dark surface would otherwise show behind the suggestion. The
     * host's placeholder gives way instead of the ghost.
     */
    const GHOST_CSS = '[data-composer-card]:has([data-composer-prediction]) [data-composer-placeholder]{visibility:hidden !important}'

    const NO_GHOST = { mode: 'next', items: [], index: 0, stream: '', active: false }

    const NEXT_GHOST_STYLE = {
      position: 'absolute',
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      boxSizing: 'border-box',
      fontFamily: 'inherit',
      fontSize: 'inherit',
      lineHeight: 'inherit',
      color: 'var(--dsw-alias-label-caption)',
      background: 'transparent',
      overflow: 'hidden',
      whiteSpace: 'nowrap',
      pointerEvents: 'none',
      userSelect: 'none',
      // Above theme wrappers such as dsh-claude-style's opaque
      // `[data-input-scroll]` layer, which also sits at z-index 2.
      zIndex: 3,
    }

    /** The continuation ghost hugs its text and sits where the caret is. */
    const CONTINUE_GHOST_STYLE = {
      ...NEXT_GHOST_STYLE,
      gap: '6px',
      padding: '0 4px',
      borderRadius: '4px',
    }

    const TEXT_STYLE = {
      flex: '1 1 auto',
      minWidth: 0,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      opacity: 0.9,
    }

    const CONTINUE_TEXT_STYLE = {
      ...TEXT_STYLE,
      flex: '0 1 auto',
    }

    const KEYCAP_STYLE = {
      flex: 'none',
      fontSize: '11px',
      lineHeight: '16px',
      padding: '0 5px',
      borderRadius: '4px',
      border: '1px solid var(--dsw-alias-border-l2)',
      color: 'var(--dsw-alias-label-tertiary)',
      background: 'transparent',
    }

    const BADGE_STYLE = {
      flex: 'none',
      fontSize: '10px',
      lineHeight: '14px',
      color: 'var(--dsw-alias-label-tertiary)',
      opacity: 0.8,
    }

    /**
     * Locate the composer card this overlay actually belongs to.
     *
     * The seat is rendered inside the resident composer card, so the anchor node
     * is an ancestor-scoped key: a global `querySelector` would pick whichever
     * card happens to be first in the document and paint that conversation's
     * ghost over another one.
     */
    function composerElementsNear(anchor) {
      if (typeof document === 'undefined') return null
      if (anchor === null || anchor === undefined || !anchor.isConnected) return null
      const card = anchor.closest('[data-composer-card]')
      if (card === null) return null
      const editor = card.querySelector('[contenteditable="true"]') || card.querySelector('[role="textbox"]')
      return editor === null ? null : { card, editor }
    }

    /** The collapsed selection inside the editor, when it is there at all. */
    function readCaret(editor) {
      if (typeof window === 'undefined' || typeof document === 'undefined') return null
      const selection = window.getSelection()
      if (selection === null || selection.rangeCount === 0) return null
      const range = selection.getRangeAt(0)
      if (range === null || !range.collapsed) return null
      if (!editor.contains(range.startContainer)) return null

      const prefixRange = document.createRange()
      prefixRange.selectNodeContents(editor)
      prefixRange.setEnd(range.startContainer, range.startOffset)
      const prefix = prefixRange.toString()

      const rect = caretRect(range)
      if (rect === null) return null
      return { prefix, left: rect.left, top: rect.top, height: rect.height }
    }

    function caretRect(range) {
      let rect = range.getBoundingClientRect()
      if (rect.width === 0 && rect.height === 0) {
        const rects = range.getClientRects()
        if (rects.length > 0) rect = rects[0]
      }
      if ((rect.width === 0 && rect.height === 0) || rect.top === 0 && rect.left === 0) {
        const fallback = rectBeforeCaret(range)
        if (fallback !== null) return fallback
      }
      if (rect.width === 0 && rect.height === 0) return null
      return { left: rect.left, top: rect.top, height: rect.height }
    }

    /** Measure the character before the caret when the collapsed range is empty. */
    function rectBeforeCaret(range) {
      const node = range.startContainer
      const offset = range.startOffset
      if (typeof Node === 'undefined' || node === null || node.nodeType !== Node.TEXT_NODE || offset <= 0) return null
      const probe = document.createRange()
      probe.setStart(node, offset - 1)
      probe.setEnd(node, offset)
      const rect = probe.getBoundingClientRect()
      if (rect.width === 0 && rect.height === 0) return null
      return { left: rect.right, top: rect.top, height: rect.height }
    }

    /** Whether the caret is at the effective end of the draft. */
    function caretAtEnd(editor, draft) {
      const caret = readCaret(editor)
      if (caret === null) return null
      const draftText = collapse(draft.trimEnd())
      const prefix = collapse(caret.prefix.trimEnd())
      if (prefix === '') return null
      // Strict equality: a prefix that also happens to be a suffix must not
      // pass, or the ghost targets (and later inserts at) a mid-draft caret.
      return draftText === prefix ? caret : null
    }

    function collapse(text) {
      return text.replace(/\s+/gu, ' ').trim()
    }

    /** A half-typed `/command` or `@reference` is not a message continuation. */
    function isTriggerToken(draft) {
      return /(?:^|\s)\/[^\s]*$/u.test(draft) || /(?:^|\s)@"?[^\s]*$/u.test(draft)
    }

    /** Show the model's first line while it is still streaming. */
    function streamingCandidate(stream) {
      if (stream.trim().length < STREAM_MIN_CHARS) return ''
      for (const raw of stream.split(/\r?\n/u)) {
        let line = raw.trim()
        if (line === '') continue
        if (/^none$/iu.test(line)) return ''
        line = cleanLine(line)
        if (line === '') continue
        return line.length > 240 ? line.slice(0, 240) : line
      }
      return ''
    }

    function cleanLine(line) {
      return line
        .replace(/^(?:[-*•]|\d+[.)])\s+/u, '')
        .replace(/^["'`\u201c\u201d]+|["'`\u201c\u201d]+$/gu, '')
        .replace(/\s+/gu, ' ')
        .trim()
    }

    /**
     * Join a continuation onto the draft without gluing words together.
     * Avoid repeating a separator already present in the exact draft.
     */
    function joinContinuation(draft, value) {
      if (draft === '' || value === '') return value
      if (/\s$/u.test(draft)) return value.replace(/^\s+/u, '')
      if (/^\s/u.test(value)) return value
      const last = draft.slice(-1)
      const first = value.slice(0, 1)
      // CJK text does not use a word separator; never invent one there.
      if (isCjk(last) || isCjk(first)) return value
      if (/[([{/\-—"'`]$/u.test(last)) return value
      if (/^[,.;:!?)\]}%]/u.test(first)) return value
      return ` ${value}`
    }

    function isCjk(character) {
      return /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/u.test(character)
    }

    function sameBox(left, right) {
      return (
        left !== null &&
        left !== undefined &&
        left.top === right.top &&
        left.left === right.left &&
        left.height === right.height &&
        left.right === right.right &&
        left.maxWidth === right.maxWidth
      )
    }

    /** Parse a fully buffered SSE body, for shells that cannot stream fetch bodies. */
    function parseSseText(text) {
      const events = []
      for (const frame of text.split('\n\n')) {
        for (const line of frame.split('\n')) {
          if (!line.startsWith('data:')) continue
          const payload = line.slice(5).trim()
          if (payload === '') continue
          try {
            events.push(JSON.parse(payload))
          } catch {
            // Ignore a malformed frame.
          }
        }
      }
      return events
    }

    /** Read one SSE body and hand every `data:` payload to the callback. */
    async function consumeStream(body, signal, onEvent) {
      const reader = body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let terminal = false
      try {
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          if (signal.aborted) break
          buffer += decoder.decode(value, { stream: true })
          let boundary = buffer.indexOf('\n\n')
          while (boundary >= 0) {
            const frame = buffer.slice(0, boundary)
            buffer = buffer.slice(boundary + 2)
            for (const line of frame.split('\n')) {
              if (!line.startsWith('data:')) continue
              const payload = line.slice(5).trim()
              if (payload === '') continue
              try {
                const event = JSON.parse(payload)
                if (event.type === 'done' || event.type === 'error') terminal = true
                onEvent(event)
              } catch {
                // A malformed frame is ignored; the draft keeps working.
              }
            }
            boundary = buffer.indexOf('\n\n')
          }
        }
        return terminal
      } finally {
        if (signal.aborted) {
          try {
            await reader.cancel()
          } catch {
            // Cancelling a finished stream is harmless.
          }
        }
        reader.releaseLock()
      }
    }

    function ComposerPrediction(props) {
      const { sessionId, useInput, useSessionStatus, inputActions, t } = props
      const predictionsEnabled = useEnabled()
      const settings = useSettings()
      // Settings that failed to load fall back to the default pause rather than disabling continuation.
      const delaySeconds = settings === false ? DEFAULT_DELAY_SECONDS : settings?.delaySeconds
      const settingsKey = settings ? JSON.stringify(settings) : null
      const draft = useInput((state) => (state === undefined ? '' : state.draft || ''))
      const running = useSessionStatus((state) => (state === undefined ? false : state.get(sessionId)?.running === true))
      const [ghost, setGhost] = React.useState(NO_GHOST)
      const [box, setBox] = React.useState(null)
      const [compositionEnd, setCompositionEnd] = React.useState(0)

      const anchorRef = React.useRef(null)
      const elements = () => composerElementsNear(anchorRef.current)
      const abortRef = React.useRef(null)
      const composingRef = React.useRef(false)
      const dismissedRef = React.useRef(null)
      const acceptRef = React.useRef(null)
      const cycleRef = React.useRef(null)
      const currentRef = React.useRef('')

      const request = React.useCallback(
        async (mode, draftText) => {
          if (sessionId === undefined || sessionId === null) return
          if (typeof document !== 'undefined' && document.hidden) return
          abortRef.current?.abort()
          const controller = new AbortController()
          abortRef.current = controller
          setGhost({ mode, items: [], index: 0, stream: '', active: true })

          const settle = (items) => {
            if (controller.signal.aborted) return
            setGhost((previous) => {
              if (previous.mode !== mode) return previous
              if (items.length === 0) return NO_GHOST
              return { mode, items, index: 0, stream: '', active: false }
            })
          }

          try {
            const response = await fetch(ENDPOINT, {
              method: 'POST',
              headers: { 'content-type': 'application/json', accept: 'text/event-stream' },
              body: JSON.stringify({ sessionId, mode, draft: draftText }),
              signal: controller.signal,
            })
            if (!response.ok || controller.signal.aborted) {
              settle([])
              return
            }

            const contentType = response.headers.get('content-type') || ''
            if (!contentType.includes('text/event-stream')) {
              // Compatibility path: an older Host answers one JSON prediction.
              const payload = await response.json().catch(() => null)
              const items = Array.isArray(payload?.suggestions)
                ? payload.suggestions.filter((item) => typeof item === 'string' && item !== '')
                : typeof payload?.suggestion === 'string' && payload.suggestion !== ''
                  ? [payload.suggestion]
                  : []
              settle(items)
              return
            }

            if (response.body === null) {
              // Some desktop shells buffer the fetch body; parse the whole stream.
              const text = await response.text().catch(() => '')
              const done = parseSseText(text).find((event) => event.type === 'done')
              settle(
                Array.isArray(done?.items)
                  ? done.items.filter((item) => typeof item === 'string' && item !== '')
                  : [],
              )
              return
            }

            const terminal = await consumeStream(response.body, controller.signal, (event) => {
              if (controller.signal.aborted) return
              if (event.type === 'delta' && typeof event.text === 'string') {
                setGhost((previous) =>
                  previous.active && previous.mode === mode
                    ? { ...previous, stream: previous.stream + event.text }
                    : previous,
                )
              } else if (event.type === 'done') {
                const items = Array.isArray(event.items)
                  ? event.items.filter((item) => typeof item === 'string' && item !== '')
                  : []
                settle(items)
              } else if (event.type === 'error') {
                settle([])
              }
            })
            if (!terminal) settle([])
          } catch {
            // An aborted or failed prediction is silent: the composer keeps working.
            if (!controller.signal.aborted) settle([])
          }
        },
        [sessionId],
      )

      React.useEffect(() => {
        if (predictionsEnabled) return
        abortRef.current?.abort()
        setGhost(NO_GHOST)
        setBox(null)
      }, [predictionsEnabled])

      // IME composition owns the draft until it commits: no prediction work.
      React.useEffect(() => {
        const onCompositionStart = () => {
          composingRef.current = true
          abortRef.current?.abort()
          setGhost(NO_GHOST)
          setBox(null)
        }
        const onCompositionEnd = () => {
          composingRef.current = false
          setCompositionEnd(value => value + 1)
        }
        document.addEventListener('compositionstart', onCompositionStart, true)
        document.addEventListener('compositionend', onCompositionEnd, true)
        return () => {
          document.removeEventListener('compositionstart', onCompositionStart, true)
          document.removeEventListener('compositionend', onCompositionEnd, true)
        }
      }, [])

      // A different Session starts from a clean slate.
      React.useEffect(() => {
        dismissedRef.current = null
        abortRef.current?.abort()
        setGhost(NO_GHOST)
        setBox(null)
        return () => abortRef.current?.abort()
      }, [sessionId])

      const priorSettings = React.useRef(null)
      // Loading the same values again should leave the current prediction alone.
      const [predictionRevision, setPredictionRevision] = React.useState(0)
      React.useEffect(() => {
        if (settingsKey === null) return
        if (priorSettings.current !== null && priorSettings.current !== settingsKey) {
          abortRef.current?.abort()
          setGhost(NO_GHOST)
          dismissedRef.current = null
          setPredictionRevision((value) => value + 1)
        }
        priorSettings.current = settingsKey
      }, [settingsKey])

      // Typing invalidates what was predicted for the previous text.
      React.useEffect(() => {
        abortRef.current?.abort()
        setGhost(NO_GHOST)
        if (dismissedRef.current !== null && dismissedRef.current.draft !== draft) {
          dismissedRef.current = null
        }
      }, [draft])

      // A starting turn drops the ghost and re-arms a dismissed prediction.
      React.useEffect(() => {
        if (!running) return
        abortRef.current?.abort()
        setGhost(NO_GHOST)
        dismissedRef.current = null
      }, [running])

      // `next`: ask once the turn has settled and the composer is empty.
      React.useEffect(() => {
        if (sessionId === undefined || sessionId === null) return undefined
        if (!predictionsEnabled || running || draft !== '') return undefined
        if (dismissedRef.current !== null && dismissedRef.current.draft === draft) return undefined
        const timer = setTimeout(() => {
          if (composingRef.current) return
          void request('next', '')
        }, SETTLE_MS)
        return () => clearTimeout(timer)
      }, [sessionId, running, draft, request, predictionsEnabled, compositionEnd, predictionRevision])

      // `continue`: ask after a pause, only with the caret at the draft's end.
      React.useEffect(() => {
        if (sessionId === undefined || sessionId === null) return undefined
        if (!predictionsEnabled || delaySeconds === undefined || draft.trim() === '' || draft.length < CONTINUE_MIN_CHARS) return undefined
        if (isTriggerToken(draft)) return undefined
        if (dismissedRef.current !== null && dismissedRef.current.draft === draft) return undefined
        const timer = setTimeout(() => {
          if (composingRef.current) return
          const found = elements()
          if (found === null) return
          if (caretAtEnd(found.editor, draft) === null) return
          void request('continue', draft.slice(-MAX_DRAFT_CHARS))
        }, delaySeconds * 1000)
        return () => clearTimeout(timer)
      }, [sessionId, draft, request, predictionsEnabled, compositionEnd, delaySeconds, predictionRevision])

      // Ctrl+Alt+Enter (⌘⌥⏎ on a Mac) asks at once instead of waiting for the
      // pause: a continuation when the caret ends a draft, otherwise the next
      // message. The Settings switch stays the only on/off switch.
      React.useEffect(() => {
        const onKeyDown = (event) => {
          // Command is the Mac counterpart of Control; either one works so an
          // external PC keyboard keeps its habit.
          if (!event.altKey || (!event.ctrlKey && !event.metaKey) || event.key !== 'Enter') return
          if (!predictionsEnabled || event.defaultPrevented) return
          // An IME candidate window owns the keyboard while composing.
          if (event.isComposing === true || event.keyCode === 229 || composingRef.current) return
          if (sessionId === undefined || sessionId === null) return
          if (document.hidden) return
          const found = elements()
          if (found === null) return
          const target = typeof Node !== 'undefined' && event.target instanceof Node ? event.target : null
          const inCard =
            found.card.contains(document.activeElement) || (target !== null && found.card.contains(target))
          if (!inCard) return
          if (draft === '') {
            // A next message during a running turn would be hidden anyway.
            if (running) return
            event.preventDefault()
            event.stopPropagation()
            dismissedRef.current = null
            void request('next', '')
            return
          }
          // Continuations run from the end of the draft; a mid-draft caret has no anchor.
          if (caretAtEnd(found.editor, draft) === null) return
          if (isTriggerToken(draft)) return
          event.preventDefault()
          event.stopPropagation()
          dismissedRef.current = null
          void request('continue', draft.slice(-MAX_DRAFT_CHARS))
        }
        document.addEventListener('keydown', onKeyDown, true)
        return () => document.removeEventListener('keydown', onKeyDown, true)
      }, [sessionId, draft, running, request, predictionsEnabled])

      // A prediction skipped while the page was hidden is retried on return.
      React.useEffect(() => {
        const onVisibility = () => {
          if (!predictionsEnabled || document.hidden) return
          if (draft !== '' || running) return
          if (currentRef.current !== '' || dismissedRef.current !== null) return
          if (sessionId === undefined || sessionId === null) return
          void request('next', '')
        }
        document.addEventListener('visibilitychange', onVisibility)
        return () => document.removeEventListener('visibilitychange', onVisibility)
      }, [draft, running, sessionId, request, predictionsEnabled])

      const rawCandidate = ghost.items.length > 0
        ? ghost.items[Math.min(ghost.index, ghost.items.length - 1)] ?? ''
        : streamingCandidate(ghost.stream)
      const current = ghost.mode === 'continue' ? joinContinuation(draft, rawCandidate) : rawCandidate
      currentRef.current = current
      const hasCandidate = current !== ''

      const visible =
        predictionsEnabled &&
        current !== '' &&
        box !== null &&
        (ghost.mode === 'next'
          ? draft === '' && !running
          : draft.trim() !== '' && !isTriggerToken(draft))

      // `next` ghost spans the editor's text column.
      React.useLayoutEffect(() => {
        if (ghost.mode !== 'next') return undefined
        const measure = () => {
          const found = elements()
          if (found === null) {
            setBox((previous) => (previous === null ? previous : null))
            return
          }
          const cardRect = found.card.getBoundingClientRect()
          const editorRect = found.editor.getBoundingClientRect()
          if (editorRect.width <= 0 || editorRect.height <= 0) {
            setBox((previous) => (previous === null ? previous : null))
            return
          }
          const computed = window.getComputedStyle(found.editor)
          const lineHeight = Number.parseFloat(computed.lineHeight)
          const paddingTop = Number.parseFloat(computed.paddingTop)
          const paddingLeft = Number.parseFloat(computed.paddingLeft)
          const topInset = Number.isFinite(paddingTop) ? paddingTop : EDITOR_INSET_TOP
          const leftInset = Number.isFinite(paddingLeft) ? paddingLeft : EDITOR_INSET_LEFT
          const next = {
            top: Math.max(0, Math.round(editorRect.top - cardRect.top + topInset)),
            left: Math.max(0, Math.round(editorRect.left - cardRect.left + leftInset)),
            right: Math.max(EDITOR_INSET_RIGHT, Math.round(cardRect.right - editorRect.right + EDITOR_SCROLL_MARGIN)),
            height: Number.isFinite(lineHeight) && lineHeight > 0 ? Math.round(lineHeight) : FALLBACK_LINE_HEIGHT,
          }
          setBox((previous) => (sameBox(previous, next) ? previous : next))
        }
        measure()
        const found = elements()
        let observer
        if (found !== null && typeof ResizeObserver === 'function') {
          observer = new ResizeObserver(measure)
          observer.observe(found.card)
          observer.observe(found.editor)
        }
        window.addEventListener('resize', measure)
        return () => {
          observer?.disconnect()
          window.removeEventListener('resize', measure)
        }
      }, [ghost.mode, draft, sessionId, running, hasCandidate])

      // `continue` ghost follows the caret.
      React.useLayoutEffect(() => {
        if (ghost.mode !== 'continue') return undefined
        let frame = 0
        const measure = () => {
          frame = 0
          const found = elements()
          if (found === null) {
            setBox((previous) => (previous === null ? previous : null))
            return
          }
          const caret = caretAtEnd(found.editor, draft)
          if (caret === null) {
            setBox((previous) => (previous === null ? previous : null))
            return
          }
          const editorRect = found.editor.getBoundingClientRect()
          if (editorRect.width <= 0 || editorRect.height <= 0) {
            setBox((previous) => (previous === null ? previous : null))
            return
          }
          const cardRect = found.card.getBoundingClientRect()
          const computed = window.getComputedStyle(found.editor)
          const lineHeight = Number.parseFloat(computed.lineHeight)
          const height =
            Number.isFinite(caret.height) && caret.height > 0
              ? Math.round(caret.height)
              : Number.isFinite(lineHeight) && lineHeight > 0
                ? Math.round(lineHeight)
                : FALLBACK_LINE_HEIGHT
          const desired = caret.left - cardRect.left
          const left = Math.max(0, desired)
          const maxWidth = cardRect.right - (cardRect.left + left) - 16
          if (maxWidth < 48) {
            setBox((previous) => (previous === null ? previous : null))
            return
          }
          const top = caret.top - cardRect.top
          // A caret scrolled above or below the card has no honest place to draw.
          if (top < 0 || top > cardRect.height - 8) {
            setBox((previous) => (previous === null ? previous : null))
            return
          }
          const next = {
            top: Math.round(top),
            left: Math.round(left),
            maxWidth: Math.round(maxWidth),
            height,
          }
          setBox((previous) => (sameBox(previous, next) ? previous : next))
        }
        const schedule = () => {
          if (frame === 0) frame = requestAnimationFrame(measure)
        }
        measure()
        document.addEventListener('selectionchange', schedule)
        document.addEventListener('scroll', schedule, true)
        const found = elements()
        window.addEventListener('resize', schedule)
        let observer
        if (found !== null && typeof ResizeObserver === 'function') {
          observer = new ResizeObserver(schedule)
          observer.observe(found.card)
          observer.observe(found.editor)
        }
        return () => {
          if (frame !== 0) cancelAnimationFrame(frame)
          document.removeEventListener('selectionchange', schedule)
          document.removeEventListener('scroll', schedule, true)
          window.removeEventListener('resize', schedule)
          observer?.disconnect()
        }
      }, [ghost.mode, draft, sessionId, running, hasCandidate])

      const accept = () => {
        const value = currentRef.current
        if (value === '' || ghost.active) return
        const expected = ghost.mode === 'continue' ? draft + value : value
        dismissedRef.current = { draft: expected }
        abortRef.current?.abort()
        setGhost(NO_GHOST)
        setBox(null)
        try {
          // A refused insertion must never be bypassed by replacing the draft.
          if (inputActions.insertText(value, inputActions.captureInsertion()) !== true) return
        } catch {
          return
        }
        // Accepting leaves an editable draft: hand the keyboard back to the editor.
        try {
          const found = elements()
          if (found !== null && !found.card.contains(document.activeElement)) found.editor.focus()
        } catch {
          // Focus is a courtesy, never a failure.
        }
      }
      acceptRef.current = accept

      const cycle = (delta) => {
        setGhost((previous) => {
          if (previous.items.length <= 1) return previous
          const index = (previous.index + delta + previous.items.length) % previous.items.length
          return { ...previous, index }
        })
      }
      cycleRef.current = cycle

      React.useEffect(() => {
        if (!visible) return undefined
        const onKeyDown = (event) => {
          if (event.defaultPrevented) return
          // An IME candidate window owns the keyboard while composing.
          if (event.isComposing === true || event.keyCode === 229) return
          const found = elements()
          if (found === null) return
          const target = typeof Node !== 'undefined' && event.target instanceof Node ? event.target : null
          const inEditor = found.editor.contains(document.activeElement)
          const inCard =
            found.card.contains(document.activeElement) || (target !== null && found.card.contains(target))
          if (!inCard) return
          if (event.key === 'Escape') {
            // Dismiss only this suggestion: keep the gesture away from the
            // composer's own Escape handling (the Esc-Esc stop sequence).
            event.preventDefault()
            event.stopPropagation()
            dismissedRef.current = { draft }
            abortRef.current?.abort()
            setGhost(NO_GHOST)
            setBox(null)
            return
          }
          if (event.altKey && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            if (ghost.items.length <= 1) return
            event.preventDefault()
            event.stopPropagation()
            cycleRef.current?.(event.key === 'ArrowDown' ? 1 : -1)
            return
          }
          if (event.key !== 'Tab' || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return
          // Tab belongs to the editor only; on composer controls it must keep
          // its normal focus-traversal behavior.
          if (!inEditor || ghost.active) return
          if (ghost.mode === 'continue' && caretAtEnd(found.editor, draft) === null) return
          event.preventDefault()
          event.stopPropagation()
          acceptRef.current?.()
        }
        document.addEventListener('keydown', onKeyDown, true)
        return () => document.removeEventListener('keydown', onKeyDown, true)
      }, [visible, draft, ghost.items.length, ghost.active, ghost.mode])

      const anchor = h('span', {
        ref: anchorRef,
        'data-composer-prediction-anchor': '',
        'aria-hidden': 'true',
        style: { display: 'none' },
      })

      if (!visible || box === null) return anchor

      const continuation = ghost.mode === 'continue'
      const style = continuation ? CONTINUE_GHOST_STYLE : NEXT_GHOST_STYLE
      const showKeycap = !ghost.active && (!continuation || (box.maxWidth ?? 0) >= 96)
      const showBadge = ghost.items.length > 1

      return h(React.Fragment, null,
        h('span', { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true', style: { position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' } }, ghost.active ? '' : t('ready').replace('{text}', current)),
        h('div',
          {
            // Painted over the draft: a click there belongs to the editor, not
            // to the suggestion, or the caret cannot be placed under it.
            style: { ...style, ...box, pointerEvents: 'none' },
            'aria-hidden': 'true',
            'data-composer-prediction': ghost.mode,
            title: current,
          },
          h('span', { style: continuation ? CONTINUE_TEXT_STYLE : TEXT_STYLE }, current),
          showBadge ? h('span', { style: BADGE_STYLE, title: t('more') }, `${ghost.index + 1}/${ghost.items.length}`) : null,
          showKeycap ? h('kbd', { style: KEYCAP_STYLE, title: t('accept') }, 'Tab') : null,
        ),
        // Rendered with the ghost and removed with it: no host DOM is touched.
        h('style', null, GHOST_CSS),
        anchor,
      )
    }


    return {
      inject: ['slots', 'locale'],
      __testing: { joinContinuation, parseSseText, streamingCandidate, cleanLine, consumeStream, setEnabled, readEnabled },
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, DICTIONARIES))
        ctx.effect(() => {
          const controller = new AbortController()
          const refresh = () => void loadSettings(controller.signal)
          const onStorage = (event) => {
            if (event.key === SETTINGS_CHANGED_KEY || event.key === null) refresh()
            if (event.key !== PREFERENCE_KEY && event.key !== null) return
            enabled = event.newValue !== 'false'
            for (const listener of preferenceListeners) listener()
          }
          refresh()
          window.addEventListener('storage', onStorage)
          window.addEventListener('focus', refresh)
          return () => {
            controller.abort()
            window.removeEventListener('storage', onStorage)
            window.removeEventListener('focus', refresh)
          }
        })
        ctx.slots.inject('settings.section', () => ctx.slots.register(
          { name: 'settings.section', id: 'composer-predictions', order: 51, label: () => t('enabled') },
          () => h(PredictionsSetting, { t }),
        ))
        // The same form on My Plugins -> Composer predictions -> Settings.
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register(
          { name: 'plugins.bundle.config', key: PACKAGE_NAME },
          (props) => props?.view === 'summary' ? h('span', null, t('summary')) : h(PredictionsSetting, { t }),
        ))
        // Version check beside the settings for this locally linked bundle.
        ctx.slots.inject('plugins.bundle.settings', () => ctx.slots.register(
          { name: 'plugins.bundle.settings', id: 'composer-predictions-version', order: 60, label: () => t('versionTitle') },
          (props) => props?.subject?.pkg?.name === PACKAGE_NAME ? h(VersionRail, { t }) : null,
        ))
        ctx.slots.inject(SLOT, () =>
          ctx.slots.register(
            {
              name: SLOT,
              id: 'composer-predictions',
              order: 10,
              label: () => t('label'),
            },
            (slotProps) => h(ComposerPrediction, { ...slotProps, t }),
          ),
        )
      },
    }
  },
})
