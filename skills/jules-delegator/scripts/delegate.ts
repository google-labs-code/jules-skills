// Copyright 2026 Google LLC
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

/**
 * Launches a Jules session for a delegated task.
 *
 *   npx tsx delegate.ts --title "Add pagination" --prompt-file /tmp/jules-mission.md --risk medium
 *
 * Options:
 *   --title <text>          Session title shown in the Jules UI (required)
 *   --prompt-file <path>    File containing the mission prompt (required)
 *   --risk <level>          low | medium | high (required)
 *   --mode <mode>           autonomous | interactive (default: autonomous for low, interactive otherwise)
 *   --repo <owner/name>     GitHub repository (default: parsed from the origin remote)
 *   --branch <name>         Base branch (default: the current branch)
 *   --no-pr                 Do not open a Pull Request automatically
 *   --dry-run               Print the session request without creating it
 */

import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import {
  branchExistsOnRemote,
  detectBranch,
  detectRepo,
  hasUncommittedChanges,
  unpushedCommitCount,
} from "./git.js";
import { type Mode, type Risk, resolveMode } from "./risk.js";

function fail(message: string): never {
  console.error(`❌ ${message}`);
  process.exit(1);
}

const { values } = parseArgs({
  options: {
    title: { type: "string" },
    "prompt-file": { type: "string" },
    risk: { type: "string" },
    mode: { type: "string" },
    repo: { type: "string" },
    branch: { type: "string" },
    "no-pr": { type: "boolean", default: false },
    "dry-run": { type: "boolean", default: false },
  },
  strict: true,
});

const title = values.title?.trim();
if (!title) fail("--title is required.");

const promptFile = values["prompt-file"];
if (!promptFile) fail("--prompt-file is required.");
let prompt: string;
try {
  prompt = readFileSync(promptFile, "utf8").trim();
} catch {
  fail(`Cannot read prompt file: ${promptFile}`);
}
if (!prompt) fail(`Prompt file is empty: ${promptFile}`);

let mode: Mode;
try {
  mode = resolveMode(values.risk as Risk, values.mode as Mode | undefined);
} catch (err) {
  fail((err as Error).message);
}
const risk = values.risk as Risk;

const repo = values.repo ?? detectRepo();
if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) {
  fail("Could not parse a GitHub owner/name from the origin remote. Pass --repo owner/name.");
}

const branch = values.branch ?? detectBranch();
if (!branch) fail("Could not detect the current branch (detached HEAD?). Pass --branch <name>.");

// Jules clones from GitHub, so warn about work that only exists locally.
const warnings: string[] = [];
if (!values.repo && !values.branch) {
  if (hasUncommittedChanges()) {
    warnings.push("The working tree has uncommitted changes; Jules will not see them.");
  }
  const onRemote = branchExistsOnRemote(branch);
  if (onRemote === false) {
    fail(`Branch "${branch}" does not exist on origin. Push it first: git push -u origin ${branch}`);
  }
  const unpushed = onRemote ? unpushedCommitCount(branch) : null;
  if (unpushed) {
    warnings.push(`${unpushed} local commit(s) on "${branch}" are not pushed; Jules will not see them.`);
  }
}
for (const warning of warnings) console.error(`⚠️  ${warning}`);

const request = {
  title,
  prompt,
  source: { github: repo, baseBranch: branch },
  requireApproval: mode === "interactive",
  autoPr: !values["no-pr"],
};

if (values["dry-run"]) {
  console.log(JSON.stringify({ dryRun: true, risk, mode, request }, null, 2));
  process.exit(0);
}

if (!process.env.JULES_API_KEY) {
  fail("JULES_API_KEY is not set. Create a key at https://jules.google.com/settings and export it.");
}

const { jules } = await import("@google/jules-sdk");
const session = await jules.session(request);
const info = await session.info();

console.log(
  JSON.stringify(
    {
      id: session.id,
      url: info.url,
      state: info.state,
      repo,
      branch,
      risk,
      mode,
      autoPr: request.autoPr,
      next:
        mode === "interactive"
          ? `npx tsx session.ts plan ${session.id}`
          : `npx tsx session.ts result ${session.id}`,
    },
    null,
    2,
  ),
);
