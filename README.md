[pi-cmd-btw](https://github.com/k03mad/pi-cmd-btw) · [pi-cmd-context](https://github.com/k03mad/pi-cmd-context) · **`pi-session-name`** · [pi-tool-background](https://github.com/k03mad/pi-tool-background) · [pi-tool-recall](https://github.com/k03mad/pi-tool-recall) · [pi-tool-todo](https://github.com/k03mad/pi-tool-todo) · [pi-ui-bell](https://github.com/k03mad/pi-ui-bell) · [pi-ui-edit](https://github.com/k03mad/pi-ui-edit) · [pi-ui-timer](https://github.com/k03mad/pi-ui-timer)

# Pi Session Name

[Pi](https://pi.dev) automatically names saved sessions in your language so you can find them again in `/resume`.

![Pi’s session picker showing nine sessions named after their tasks](./screenshot.png)

## Install

```bash
pi install npm:@k03mad/pi-session-name
```

## Features

- Pi sets a title in the background after two exchanges, or after the first reply if it took at least a minute.
- After five exchanges, Pi reviews the title and keeps it unless the main task has changed or become more specific. After `/resume`, it reviews the title after five new exchanges.
- Set your own title with `/name <title>` to stop automatic naming for that session.

Naming makes additional requests to the current model. Each request includes excerpts of user messages and assistant replies, not tool output or thinking blocks. Token usage is recorded in the session.
