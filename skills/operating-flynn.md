---
description: Launch and sign in to Flynn Code from Daintree, send it prompts, run one-shot tasks, resume sessions, and close panes you own.
---

# Operating Flynn Code from Daintree

## Sign in

Flynn Code needs a Flynn account. In a Flynn pane, run `/login` and choose **Sign in with Flynn** to use the browser, or choose to paste an API key from https://flynn.digitalfrontier.so/keys. The person who owns the account completes this step. An opening prompt waits until sign-in is done.

From a shell, `flynn auth check` reports whether a key is configured and `flynn auth login` starts the browser sign-in. For automation, set `FLYNN_API_KEY` in the environment that launches Flynn. Never put a key in a prompt, task text or command argument.

## Launch

Launch the `flynn` agent from Daintree. It assigns the session ID.

From a shell:

```sh
flynn -msg 'Review this repository'
flynn --print -msg 'Summarize this repository'
flynn --list-models
```

`-msg` takes the next argument as literal text, including a leading `-` or `@`. For a headless launch with an opening prompt, Daintree uses `--print -msg` as in the second example. Flynn Code runs in print mode and exits after the reply.

Older versions of Flynn Code stop with `Error: Unknown option: -msg` when you supply an opening prompt.

## Resume

```sh
flynn --session SESSION_ID
flynn --continue
```

`--session` opens one saved session and exits with an error if there is none with that ID. `--continue` opens the latest session in the current directory, which may not be the one you mean. Use the same working directory as before.

Daintree uses `--session-id` both to launch a pane and to reopen it. That flag opens the current directory's session with that ID and creates an empty one if none was saved, so a reopened pane without its history means the session was not found. Do not combine `--session-id` with `--session` or `--continue`.

## Send and collect

Send a task only when the pane is waiting for input. Do not type over a draft, a question or an approval prompt.

Treat work as done only when the latest reply answers your latest task and nothing is pending. An unknown state is not done: keep the pane open and check again.

## Close

Close only a pane you launched. Before closing, check that its terminal ID matches your launch record and that it appears in `terminal.list({ owned: true })`. Close it with `terminal.closeOwned`. If that is unavailable or refused, leave the pane for the person to close.

In the pane itself, `/quit` ends the session and prints the command that resumes it.
