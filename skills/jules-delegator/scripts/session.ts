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
 * Supervises a delegated Jules session.
 *
 *   npx tsx session.ts status  <id>             Print state, URL and PR (if any)
 *   npx tsx session.ts plan    <id>             Wait for the plan and print its steps
 *   npx tsx session.ts approve <id>             Approve the pending plan
 *   npx tsx session.ts send    <id> "<msg>"     Send a message or feedback to Jules
 *   npx tsx session.ts result  <id>             Wait for completion and print the outcome
 *
 * Set JULES_WAIT_TIMEOUT_MS to change how long `plan` and `result` wait (default: 30 minutes).
 */

import { jules } from "@google/jules-sdk";

const USAGE = `Usage: npx tsx session.ts <status|plan|approve|send|result> <session-id> [message]`;
const timeoutMs = Number(process.env.JULES_WAIT_TIMEOUT_MS ?? 30 * 60 * 1000);

function fail(message: string): never {
  console.error(`❌ ${message}`);
  process.exit(1);
}

/** Rejects if `promise` does not settle within `ms` milliseconds. */
async function withTimeout<T>(promise: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timed out after ${ms} ms waiting for ${what}.`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

const [command, id, ...rest] = process.argv.slice(2);
if (!command || !id) fail(USAGE);
if (!process.env.JULES_API_KEY) fail("JULES_API_KEY is not set.");

const session = jules.session(id);

async function printStatus(): Promise<void> {
  const info = await session.info();
  const pr = info.outputs?.find((o) => o.type === "pullRequest");
  console.log(
    JSON.stringify(
      {
        id: info.id,
        title: info.title,
        state: info.state,
        url: info.url,
        pullRequest: pr && pr.type === "pullRequest" ? pr.pullRequest.url : null,
      },
      null,
      2,
    ),
  );
}

switch (command) {
  case "status": {
    await printStatus();
    break;
  }

  case "plan": {
    // waitFor also returns early if the session reaches a terminal state.
    try {
      await withTimeout(session.waitFor("awaitingPlanApproval"), timeoutMs, "the plan");
    } catch (err) {
      await printStatus();
      fail((err as Error).message);
    }
    const { state } = await session.info();
    if (state !== "awaitingPlanApproval") {
      console.error(`⚠️  Session is in state "${state}", not awaiting plan approval.`);
    }
    await session.activities.hydrate();
    let plan: { steps: { index: number; title: string; description?: string }[] } | null = null;
    for await (const activity of session.history()) {
      if (activity.type === "planGenerated") plan = activity.plan;
    }
    if (!plan) {
      await printStatus();
      fail("No plan found for this session.");
    }
    const steps = [...plan.steps].sort((a, b) => a.index - b.index);
    console.log(`📋 Plan (${steps.length} steps):`);
    for (const step of steps) {
      console.log(`${step.index + 1}. ${step.title}`);
      if (step.description) console.log(`   ${step.description.replaceAll("\n", "\n   ")}`);
    }
    console.log(`\nApprove with: npx tsx session.ts approve ${id}`);
    break;
  }

  case "approve": {
    const info = await session.info();
    if (info.state !== "awaitingPlanApproval") {
      fail(`Session is in state "${info.state}", not awaiting plan approval.`);
    }
    await session.approve();
    console.log(`✅ Plan approved. Track progress at ${info.url}`);
    break;
  }

  case "send": {
    const message = rest.join(" ").trim();
    if (!message) fail(USAGE);
    await session.send(message);
    console.log("📨 Message sent.");
    break;
  }

  case "result": {
    try {
      const outcome = await withTimeout(session.result(), timeoutMs, "the session to finish");
      console.log(
        JSON.stringify(
          {
            id: outcome.sessionId,
            title: outcome.title,
            state: outcome.state,
            pullRequest: outcome.pullRequest?.url ?? null,
          },
          null,
          2,
        ),
      );
    } catch (err) {
      await printStatus();
      fail((err as Error).message);
    }
    break;
  }

  default:
    fail(USAGE);
}
process.exit(0);
