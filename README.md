# Flynn Code for Daintree

`digitalfrontier.flynn` registers Flynn Code as a named agent alongside Pi. It provides the Flynn F icon, terminal state detection, context injection, interactive and one-shot initial prompts, and session resume.

Requires Daintree 0.50 or later and the `flynn` CLI from `@digitalfrontier/flynn-code`. Daintree can discover Flynn on PATH, via the npm package name, or in `~/.local/bin`.

1. In Daintree, open **Settings → Plugins → Install from file**, select `digitalfrontier.flynn-0.1.0.dntr`, and approve agent registration.
2. Choose **Flynn Code** in Daintree's agent picker.
3. If prompted to connect Flynn, run `/login` in the pane. Sign in at https://flynn.digitalfrontier.so/keys, create a key, then paste it at the prompt.

Flynn Code runs in the regular terminal pane. It discovers models through Flynn's public catalog and reuses the saved key across panes. For unattended runs, provide `FLYNN_API_KEY` in the launch environment.

## Release and catalog listing

1. Publish `@digitalfrontier/flynn-code` to npm and verify a clean install. Follow the [npm release runbook](https://github.com/Digital-Frontier-LDA/flynn-code/issues/1).
2. In this directory, build and test the release files:

   ```sh
   npm run package
   unzip -t digitalfrontier.flynn-0.1.0.dntr
   shasum -a 256 digitalfrontier.flynn-0.1.0.dntr > SHA256SUMS
   shasum -a 256 -c SHA256SUMS
   ```

3. Use a public plugin distribution repository so Daintree can fetch the asset without credentials. Include the manifest, icon, skill, README, and applicable license. Attach the exact `.dntr` and `SHA256SUMS` to its published `v0.1.0` GitHub release. Install the release URL in Daintree and verify that Flynn launches in a regular pane.
4. Open a PR to Daintree's `develop` branch adding an entry to `plugins/catalog.json`. Use `id: digitalfrontier.flynn`, `version: 0.1.0`, and `capabilities: ["agent:register"]` from the archive. Set `repo` to the public distribution repository, `url` to the versioned release asset URL, and `sha256` to the digest of the published bytes. [Daintree listing guide](https://github.com/daintreehq/daintree/blob/develop/plugins/README.md#proposing-a-listing)
