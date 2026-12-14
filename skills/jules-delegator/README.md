# Jules Delegator

A skill that lets your coding agent hand off large tasks (multi-file features, refactors, dependency upgrades, long-running fixes) to a [Jules](https://jules.google.com) cloud session, with a confirmation step and risk-based supervision. Jules works against your GitHub repository and can open a Pull Request when done.

## What It Does

1. **Pre-flight**: detects the GitHub repository and branch from git and warns about work Jules cannot see (uncommitted or unpushed changes).
2. **Triage**: classifies the task's intent, scope and risk.
3. **Synthesis**: writes a self-contained mission with the [prompt template](resources/prompt-template.md).
4. **Confirmation**: shows a delegation card and waits for your go-ahead.
5. **Execution**: launches the session with `scripts/delegate.ts`.
6. **Supervision**: follows the risk level, using `scripts/session.ts` to review and approve plans, answer questions and fetch the PR.

```mermaid
flowchart TD
    A["User asks to delegate a task"] --> B["Pre-flight: repo, branch, unpushed work"]
    B --> C["Triage: intent, scope, risk"]
    C --> D["Write mission prompt"]
    D --> E{"User confirms<br/>delegation card?"}
    E -- Adjust --> D
    E -- Yes --> F["delegate.ts creates Jules session"]
    F --> G{"Risk level"}
    G -- Low --> H["Autonomous: Jules plans and executes"]
    G -- Medium --> I["Agent reviews and approves plan"]
    G -- High --> J["User reviews and approves plan"]
    I --> K["Jules executes"]
    J --> K
    H --> L["Pull Request"]
    K --> L
```

## Risk Levels

| Risk | Mode | Plan approval |
|---|---|---|
| **Low** | Autonomous | Not required; Jules proceeds and reports back. |
| **Medium** | Interactive | The agent reviews the plan and approves it, or sends corrections. |
| **High** | Interactive | You review and approve the plan; autonomous mode is refused. |

## Setup

```bash
npx skills add google-labs-code/jules-skills --skill jules-delegator --global
```

Then, once:

1. Create a Jules API key at <https://jules.google.com/settings> and export it: `export JULES_API_KEY=...`
2. Install the Jules GitHub app on the repositories you want to delegate work in.
3. Install the script dependencies: `cd <skill-dir>/scripts && npm install` (Node.js 18+).

## Usage

Ask your agent, for example:

- *"Delegate to Jules: migrate the API routes in `src/routes` from Express to Hono."*
- *"Have Jules upgrade React to v19 and fix whatever breaks, and open a PR."*

The scripts can also be used directly:

```bash
cd scripts

# Preview the request without creating a session
npx tsx delegate.ts --title "Add pagination" --prompt-file mission.md --risk medium --dry-run

# Launch
npx tsx delegate.ts --title "Add pagination" --prompt-file mission.md --risk medium

# Supervise
npx tsx session.ts plan    <session-id>
npx tsx session.ts approve <session-id>
npx tsx session.ts send    <session-id> "Use the existing zod schemas for validation."
npx tsx session.ts result  <session-id>
npx tsx session.ts status  <session-id>
```

## Limitations

- Jules clones from GitHub: changes must be pushed before delegation.
- `session.ts plan` and `result` wait up to 30 minutes by default (`JULES_WAIT_TIMEOUT_MS` to change).

This is not an officially supported Google product.
