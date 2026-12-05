# Hermes

Hermes Agent status from the search bar: model and gateway state, doctor findings, cron jobs and projects.

Output is human-formatted text, so each command collapses the useful lines of a response into one HUD line rather than showing a table.

| Command | What it does | Arguments |
| --- | --- | --- |
| Hermes · Status | Model, provider and gateway state | — |
| Hermes · Gateway Status | Whether the messaging gateway is running | — |
| Hermes · Doctor | Health checks and the first problem found | — |
| Hermes · Cron Jobs | Count scheduled jobs and name the first | — |
| Hermes · Projects | Count projects and name the first two | — |
| Hermes · Restart Gateway | Stop and start the gateway; in-flight turns are interrupted | — |

## Permissions

- `shell:spawn` — run `/bin/sh` and the `hermes` binary. The binary lives under `~/.hermes`, which the launcher does not auto-trust for a direct spawn, so calls go through `/bin/sh` with each argument quoted.

## Requires

- Hermes Agent installed, with its CLI at `~/.hermes/hermes-agent/.hermes/bin/hermes`.
