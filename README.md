<p align="center">
  <a href="https://github.com/k03mad/pi-cmd-btw">btw</a>
  <a href="https://github.com/k03mad/pi-cmd-context">context</a>&thinsp;│&thinsp;<a href="https://github.com/k03mad/pi-tool-background">background</a>
  <a href="https://github.com/k03mad/pi-tool-recall">recall</a>
  <a href="https://github.com/k03mad/pi-tool-todo">todo</a>
  <a href="https://github.com/k03mad/pi-tool-web">web</a>&thinsp;│&thinsp;<a href="https://github.com/k03mad/pi-ui-bell">bell</a>
  <a href="https://github.com/k03mad/pi-ui-clean-copy">copy</a>
  <a href="https://github.com/k03mad/pi-ui-edit">edit</a>
  <a href="https://github.com/k03mad/pi-ui-footer">footer</a>
  <a href="https://github.com/k03mad/pi-ui-timer">timer</a>&thinsp;│&thinsp;<strong><code>name</code></strong>
  <a href="https://github.com/k03mad/pi-session-temp">temp</a>&thinsp;│&thinsp;<a href="https://github.com/k03mad/pi-openai-fast">fast</a>&thinsp;│&thinsp;<a href="https://github.com/k03mad/pi-config-backup">backup</a>&thinsp;│&thinsp;<a href="https://github.com/k03mad/pi-prompt-code-audit">audit</a>
  <a href="https://github.com/k03mad/pi-prompt-codex-image">image</a>
</p>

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
