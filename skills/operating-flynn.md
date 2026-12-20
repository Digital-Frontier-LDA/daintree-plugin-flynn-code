---
description: Launch Flynn Code with a Flynn API key, run one-shot prompts, and resume sessions from Daintree.
---

# Operating Flynn Code

Run `/login` in a Flynn pane or `flynn auth login` in a terminal. Sign in at https://flynn.digitalfrontier.so/keys, create a key, then paste it at the prompt. For automation, set `FLYNN_API_KEY` in the environment launching Flynn. Keep the key out of prompts and command arguments.

```sh
flynn --list-models
flynn -- 'Review this repository'
flynn --print -- 'Summarize this repository'
flynn --continue
flynn --session SESSION_ID
```

`--print` exits after the reply. The interactive CLI uses `/quit` to end the session and prints its resume command. Keep the same working directory when resuming by ID. Daintree assigns the session ID when it launches a pane.
