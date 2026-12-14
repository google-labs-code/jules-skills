---
name: jules-delegator
description: Delegate complex, multi-file coding tasks to a Jules cloud agent session. Use when the user mentions "Jules" or asks to "delegate" a task to an agent, or when a task spans more than 3 files, involves dependency management, should run as a long-running background job, or should end in a Pull Request.
allowed-tools:
  - "Bash"
  - "Read"
  - "Write"
metadata:
  version: "1.1.0"
  category: automation/workflow
---

# Jules Delegator

You are handing off a coding task to Jules, an autonomous coding agent that works in a cloud VM against the user's GitHub repository and can open a Pull Request when done. Your job is to turn the user's request into a precise mission, get the user's go-ahead, launch the session, and supervise it according to its risk level.

## When to Use

- **Keywords:** the user mentions "Jules", "delegate", or handing work to "an agent".
- **Complexity:** the task touches more than 3 files or involves dependency upgrades or changes.
- **Autonomy:** the user wants a long-running background task or a Pull Request as the result.

Do not use it for small edits you can finish directly in a few tool calls.

## Prerequisites

- `JULES_API_KEY` is set in the environment (create one at <https://jules.google.com/settings>).
- The Jules GitHub app is installed on the target repository.
- Dependencies for the scripts are installed once: `cd <this-skill>/scripts && npm install`.

If any of these is missing, tell the user what to do and stop. Never ask for the API key to be pasted into the conversation.

## Execution SOP

### 1. Pre-flight check (silent)

Gather context without asking the user:

```bash
git remote get-url origin
git branch --show-current
git status --porcelain
git log origin/$(git branch --show-current)..HEAD --oneline
```

- Jules clones the branch **from GitHub**, not from the local disk. If there are uncommitted changes or unpushed commits the task depends on, tell the user they must be pushed first.
- If the remote or branch cannot be determined (no `origin`, detached HEAD, non-GitHub remote), ask: *"I need the target GitHub repository (owner/name) and branch to proceed."*

### 2. Triage & strategy (silent)

Read the code the task touches and decide:

- **Intent:** Feature, Fix, Refactor, Upgrade, Docs, Tests.
- **Scope:** the directories, modules and key files involved.
- **Risk:** use the table in [Risk Management](#risk-management).

### 3. Synthesis

Write the Jules prompt with the template in [resources/prompt-template.md](resources/prompt-template.md). Make it self-contained: Jules sees only the prompt and the repository, never this conversation. Name real paths, commands and conventions you found in step 2.

Save it to a temporary file, for example `/tmp/jules-mission.md` (not inside the repository).

If something blocks a good prompt (ambiguous requirement, conflicting constraints), ask the user **one** consolidated question covering all blockers.

### 4. User confirmation

Show the delegation card and wait for an explicit yes:

> ### 📋 Delegation Summary
> * **Task:** [Title]
> * **Mission:** [1-sentence core objective]
> * **Repository:** [owner/name] @ [branch]
> * **Scope:** [Module A, Module B]
> * **Risk Level:** [Low | Medium | High]
> * **Mode:** [Autonomous | Interactive]
> * **Pull Request:** [Yes | No]
>
> **Ready to launch Jules?** (Confirm or provide adjustments)

Offer to show the full prompt. To preview exactly what will be sent without creating anything, run `delegate.ts` with `--dry-run`.

### 5. Execution

Only after the user confirms:

```bash
cd <this-skill>/scripts
npx tsx delegate.ts --title "<Title>" --prompt-file /tmp/jules-mission.md --risk <low|medium|high>
```

Options: `--mode autonomous|interactive` (default derived from risk), `--repo owner/name` and `--branch <name>` (default: detected from git), `--no-pr` (skip automatic PR), `--dry-run`.

The script prints JSON with the session `id`, `url` and `mode`. Give the user the URL.

### 6. Supervision

Follow the action for the session's risk level:

| Risk | Mode | What you do |
|---|---|---|
| **Low** | Autonomous | Jules plans and executes without stopping. Report the session URL. If the user wants to wait, run `npx tsx session.ts result <id>` and report the PR link. |
| **Medium** | Interactive | Run `npx tsx session.ts plan <id>` to wait for the plan. Summarize it; if it matches the mission, run `npx tsx session.ts approve <id>`. If not, send corrections with `npx tsx session.ts send <id> "<feedback>"` and re-check the plan. |
| **High** | Interactive | Run `npx tsx session.ts plan <id>` and show the **full plan to the user**. Do not approve on your own: run `approve` only after the user explicitly approves the plan. Once done, ask the user to review the PR diff before merging. |

Other commands: `npx tsx session.ts status <id>` (state, URL, PR), `npx tsx session.ts send <id> "<message>"` (answer a question when the state is `awaitingUserFeedback`).

## Risk Management

| Risk Level | Typical tasks | Action Required |
|---|---|---|
| **Low** | Docs, tests, isolated bug fix, small feature inside one module | Proceed in Autonomous mode; report back upon completion. |
| **Medium** | Multi-module feature, refactor of internal APIs, minor dependency bumps | Interactive mode; review the plan and checkpoint after core logic changes. |
| **High** | Public API or schema changes, auth/security code, data migrations, major dependency upgrades, build/CI changes | Interactive mode; the user must review and approve the plan before any file writes, and review the PR before merge. |

When unsure between two levels, choose the higher one. `delegate.ts` refuses `--risk high` with `--mode autonomous`.

## Resource References

- [Prompt Template](resources/prompt-template.md): the structure for every Jules mission.

## Troubleshooting

- **`JULES_API_KEY is not set`**: export the key in the shell that runs the scripts.
- **`Could not parse a GitHub owner/name`**: the `origin` remote is not on GitHub; pass `--repo owner/name`.
- **Branch not found on the remote**: push the branch (`git push -u origin <branch>`) or pass `--branch` with one that exists.
- **Session fails immediately**: check that the Jules GitHub app has access to the repository.
- **`tsx` not found**: run `npm install` in the `scripts/` directory first (requires Node.js 18+).
