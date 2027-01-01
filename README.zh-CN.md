# dsh-composer-predictions · 输入框补全

[English](./README.md) · [中文](./README.zh-CN.md)

给输入框加上**幽灵文本补全**：智能体回复后提示你下一条消息，输入时补全当前句子，**Tab** 接受为可编辑草稿。

## 快速开始

```sh
dsh plugin --profile web add dsh-composer-predictions
```

重启 Harness（或刷新 Web 界面）。输入框开始出现幽灵文本建议。

## 设置

在设置侧栏点击「个性化」下方的「输入预测」，可以开关预测、选择模型和调整草稿续写延迟。默认跟随当前会话模型，停止输入 1 秒后请求续写，延迟可设为 1–60 秒。开关在当前设备生效，点击「保存」会将模型和延迟写入当前 DSH 配置。

在「我的插件 → 输入预测 → 设置」中也会显示同一份开关、模型与停顿时间表单。右侧的「版本信息」栏会在原生的当前版本、代码来源与包名下方显示「最新发布」卡片，把已安装版本与 npm 最新发布版本比较，并提供「重新检查」，因此它会一直显示在设置旁边，而不是排在表单下方。有新版本时会显示版本号和 GitHub 发布链接。通过 `link:` 或本地检出安装的副本不会被自动替换，请更新检出或从 npm 安装新版本。版本检查由 Host 请求 npm registry，并缓存成功结果五分钟；「重新检查」会立即重新请求。

## 与 Codex UI 共存

`@michengai/dsh-codex-ui` 内置了一份本插件的旧副本（目前是 1.2.8 客户端），并会在 `conversation.input.overlay` 上再注册一个提示。两者同时启用时，提示会互相遮挡，`Tab` 可能采纳另一个插件的文本。请在当前配置中关闭 Codex UI 的副本，只保留一个预测器：

```yaml
- id: codex-ui-composer
  config:
    prediction: false
```

保存后重启 Harness。Codex UI 的主题、输入框和历史功能不受影响，只关闭它的内置预测。本插件的「输入预测」设置页检测到冲突时也会显示同样的修复方法。上游问题跟踪：[MichengAI/dsh-codex-ui#130](https://github.com/MichengAI/dsh-codex-ui/issues/130)。

## 功能

- **下一条消息**：一轮结束后，空输入框流式给出下一条消息的草稿，Tab 接受。
- **行内补全**：打字过程中补全当前句子，保持你的语气与上下文。
- **Ctrl+Alt+Enter（Mac 上为 ⌘⌥⏎）立即请求**：不必等停顿，续写光标末尾的草稿；空输入框则预测下一条消息。
- **Alt+↑/↓ 仅在候选多于一个时切换**；单个候选时不拦截按键，保留 macOS 的按段移动。
- **Tab 接受 / Esc 忽略**，接受后是普通草稿，不会自动发送。
- **不改动会话历史**，只在你接受时写入输入框。

## 要求

DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0`，Web profile（桌面版或 Web 界面）

## 相关链接

- 英文说明（完整细节）：[README.md](./README.md)
- npm：<https://www.npmjs.com/package/dsh-composer-predictions>
- 更新记录：[CHANGELOG.md](./CHANGELOG.md)

<sub>同系列插件：[情绪板](https://github.com/Stijnus/dsh-moodboard) · [输入补全](https://github.com/Stijnus/dsh-composer-predictions) · [移动到工作区](https://github.com/Stijnus/dsh-move-to-workspace) · [工作区状态](https://github.com/Stijnus/dsh-workspace-status) · [提示词改写](https://github.com/Stijnus/dsh-prompt-optimizer) · [快捷片段](https://github.com/Stijnus/dsh-composer-snippets) · [技能工作室](https://github.com/Stijnus/dsh-skills-studio)</sub>

<sub>⭐ 如果它帮你省了一步，点个 star 能让更多 DSH 用户发现它。</sub>
