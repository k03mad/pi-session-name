[cmd-btw](https://github.com/k03mad/pi-cmd-btw/blob/master/README.md) · [cmd-context](https://github.com/k03mad/pi-cmd-context/blob/master/README.md)\
[prompt-code-audit](https://github.com/k03mad/pi-prompt-code-audit/blob/master/README.md) · [prompt-codex-image](https://github.com/k03mad/pi-prompt-codex-image/blob/master/README.md) · [prompt-deps-rollout](https://github.com/k03mad/pi-prompt-deps-rollout/blob/master/README.md)\
[tool-background](https://github.com/k03mad/pi-tool-background/blob/master/README.md) · [tool-recall](https://github.com/k03mad/pi-tool-recall/blob/master/README.md) · [tool-reload](https://github.com/k03mad/pi-tool-reload/blob/master/README.md) · [tool-todo](https://github.com/k03mad/pi-tool-todo/blob/master/README.md) · [tool-web](https://github.com/k03mad/pi-tool-web/blob/master/README.md)\
[ui-bell](https://github.com/k03mad/pi-ui-bell/blob/master/README.md) · [ui-clean-copy](https://github.com/k03mad/pi-ui-clean-copy/blob/master/README.md) · [ui-edit](https://github.com/k03mad/pi-ui-edit/blob/master/README.md) · [ui-footer](https://github.com/k03mad/pi-ui-footer/blob/master/README.md) · [ui-rounded](https://github.com/k03mad/pi-ui-rounded/blob/master/README.md) · [ui-shell](https://github.com/k03mad/pi-ui-shell/blob/master/README.md) · [ui-sidebar](https://github.com/k03mad/pi-ui-sidebar/blob/master/README.md) · [ui-timer](https://github.com/k03mad/pi-ui-timer/blob/master/README.md)\
**`session-name`** · [session-temp](https://github.com/k03mad/pi-session-temp/blob/master/README.md)\
[agents-md](https://github.com/k03mad/pi-agents-md/blob/master/README.md) · [config-backup](https://github.com/k03mad/pi-config-backup/blob/master/README.md) · [openai-fast](https://github.com/k03mad/pi-openai-fast/blob/master/README.md)

# [Pi Session Name](https://pi.dev/packages/@k03mad/pi-session-name)

[Pi](https://pi.dev) automatically names saved sessions in your language so you can find them again in `/resume`.

![Pi’s session picker showing nine sessions named after their tasks](https://raw.githubusercontent.com/k03mad/pi-session-name/master/screenshot.svg)

## Install

```bash
pi install npm:@k03mad/pi-session-name
```

## Features

- Pi sets a title in the background after two exchanges, or after the first reply if it took at least a minute.
- After five exchanges, Pi reviews the title and keeps it unless the main task has changed or become more specific. After `/resume`, it reviews the title after five new exchanges.
- Set your own title with `/name <title>` to stop automatic naming for that session.

Naming makes additional requests to the current model. Each request includes excerpts of user messages and assistant replies, not tool output or thinking blocks. Token usage is recorded in the session.
