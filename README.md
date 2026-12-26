# DOMINO — Personal Project Counterfactual Agent

A read-only personal planning assistant built for Fly.io Hack-mas (December 26, 2026 – January 1, 2027). DOMINO analyzes issue estimates and explicitly declared dependencies, simulates a delay and resource reduction, then evaluates recovery alternatives and produces an advisory decision plus a verifiable report.

**What is shipped:** a deterministic algorithmic agent designed with AI assistance; it does not use a paid language-model API at runtime. The cloud capture and connector architecture were exercised in a private demonstration. This distribution removes the original account configuration. The separate Sprite-side decision runner was copied to a real Sprite and executed successfully on December 26, 2026, according to the project operator’s terminal output (see VALIDATION.md). The initial live decision was INITIALIZE; the offline tests demonstrate subsequent REVIEW_DELAY and NO_CHANGE decisions. No external independent attestation is claimed. A live result is labelled `LIVE_GATEWAY_UNATTESTED` because its provenance is declared by the report, not externally authenticated.

## Architecture

- `pilot.cjs`: read-only capture and planning engine, with GitHub CLI, Fly Sprite connector or explicit offline fixture.
- `agent.cjs`: bounded autonomous Sprite-side decision loop. It keeps local state, classifies changes, writes JSON decisions and never edits GitHub issues. One cycle is the default; at most three per invocation.
- `station.cjs`: optional local watcher, synchronizes a browser dashboard and avoids waking the Sprite if the normalized task input is unchanged. Cloud attempts are opt-in and capped per session.
- `dashboard.html`: local report viewer with Gantt chart, dependencies, recovery candidates, risk distribution, history and consistency checks.
- `fixtures/`: invented tasks for offline rehearsal. No customer information or account credentials.
- `test.cjs`: reproducible offline regression test.

## Run without GitHub, Fly.io or model costs

Node.js 22+; no dependencies to install.

```sh
node test.cjs
node pilot.cjs --fixture fixtures/before.json --out fixture-before.json
node pilot.cjs --fixture fixtures/after.json --previous fixture-before.json --out fixture-after.json
node agent.cjs --fixture fixtures/before.json --state ./agent-fixture
node agent.cjs --fixture fixtures/after.json --state ./agent-fixture
```

Open `dashboard.html` in a browser and import both files. In these synthetic fixtures:
- baseline 14 days; stress 18; preferred recovery 16; 67 alternatives evaluated.
- changing one estimate from 5 to 8 days produces a 17-day baseline, stress 21 and recovery 19.
- scheduling constraints are checked; these are not empirical forecasts or proof of realized savings.

## Live workflow (authorized private test repository only)

Use one private test repository owned by the authenticated GitHub user. Give issues `effort:Nd` labels (1–30 days), optional `priority:high` / `priority:low`, and explicit dependency lines such as `Depends on: #1, #2`. Missing effort defaults to two days and is disclosed. Closed dependencies are considered completed; ambiguous or unresolved dependencies stop the run.

Configure a GitHub fine-grained token for **the chosen repository only**, Issues and Metadata read-only. Put it in a Fly **Custom API connector** named `domino-github`, base URL `https://api.github.com`, Authorization header with `Bearer` prefix. Grant access only to Sprite name prefix `domino-demo` **and** label `project:domino-demo`; do not grant all Sprites access. Never put the token in source files, the Sprite, a report or the demo.

Create or use your own Sprite satisfying that prefix and label. Upload `pilot.cjs` and `agent.cjs` into a dedicated directory, e.g. `/home/sprite/domino/`. See Fly docs for the installed CLI version. If its file API cannot transfer files, an ASCII base64 stream to `base64 -di` via `fly sprites exec --stdin` can be used instead.

On the Sprite, replace OWNER/PRIVATE-DEMO with your authorized repository:

```sh
node /home/sprite/domino/pilot.cjs --sprite --repo OWNER/PRIVATE-DEMO --confirm-read-only --out /home/sprite/DOMINO-cloud-20261226-120000.json
node /home/sprite/domino/agent.cjs --repo OWNER/PRIVATE-DEMO --state /home/sprite/domino/agent-state --previous /home/sprite/DOMINO-cloud-20261226-120000.json
```

The agent reads the GitHub API through the configured connector, compares input hashes, and produces one advisory action: INITIALIZE, NO_CHANGE, REVIEW_DELAY, REVIEW_IMPROVEMENT, or REVIEW_SCOPE_CHANGE. It stores its report, decision and a local pointer in the state directory. No code changes or tickets are automatically applied. An optional `--cycles 2 --interval 60` performs two bounded rounds; it uses compute, so check credit before enabling it. A shared local state directory must not be used by concurrent processes.

To run the optional Station, first copy a genuine cloud report from the Sprite to your computer with its original basename. Use a separate directory for each repository. Example (substitute YOUR_ORG, PRIVATE-DEMO and the actual path):

```sh
node station.cjs --repo OWNER/PRIVATE-DEMO --port 8775 --minutes 60 --interval 300 --cloud-budget 0 --baseline /path/to/DOMINO-cloud-20261226-120000.json
```

Browse http://127.0.0.1:8775. For one opt-in cloud capture on change, add `--cloud-budget 1 --org YOUR_ORG --sprite domino-demo --remote-script /home/sprite/domino/pilot.cjs`. Only enable this with known credit. The Station counts attempts, not dollars; an attempted calculation can fail or incur usage. It stops after the configured session and never writes to GitHub.

## Boundaries and reproducibility

- No write operations against GitHub; the human changes an issue only deliberately.
- Heuristic scheduler, not globally optimal. The stochastic model uses assumed frequencies; no historical calibration.
- Report hash covers normalized task data, not source authenticity. The viewer rechecks schedules and input hash where browser crypto is available.
- Raw issue titles and estimates can be private. Keep real reports, state, tokens, user/org settings and your recording's private UI out of a public repo. The included demo fixtures are safe to publish.
- Do not claim competition acceptance, a guaranteed prize, or empirical savings.
- Fly.io rules and submission: https://fly.io/hackmas/

## Public browser demonstration

Open `index.html` locally or host it with GitHub Pages (public repository, `main` branch, root folder). This interactive page uses only the two synthetic fixtures, not a live Sprite connection. It reproduces the scheduling outputs, shows a change comparison and offers three Gantt views. It is not proof of a live cloud run; accompany it with the actual privacy-reviewed video. Whether the organizer accepts a static replay in place of a publicly reachable Sprite is not established. Do not put private reports, credentials or the original private repository in this public release.
