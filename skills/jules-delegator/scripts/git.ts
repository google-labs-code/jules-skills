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

import { execFileSync } from "node:child_process";

function git(args: string[]): string | null {
  try {
    return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

/**
 * Extracts "owner/name" from a GitHub remote URL.
 * Supports https://github.com/o/r(.git), git@github.com:o/r(.git) and ssh://git@github.com/o/r(.git).
 */
export function parseGitHubRepo(remoteUrl: string): string | null {
  const match = remoteUrl
    .trim()
    .match(/github\.com[:/]+([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/);
  return match ? `${match[1]}/${match[2]}` : null;
}

/** "owner/name" of the origin remote, or null if it is missing or not on GitHub. */
export function detectRepo(): string | null {
  const url = git(["remote", "get-url", "origin"]);
  return url ? parseGitHubRepo(url) : null;
}

/** The checked-out branch, or null on a detached HEAD or outside a repository. */
export function detectBranch(): string | null {
  return git(["branch", "--show-current"]) || null;
}

/** Whether the branch exists on origin. Null when the remote cannot be reached. */
export function branchExistsOnRemote(branch: string): boolean | null {
  const out = git(["ls-remote", "--heads", "origin", branch]);
  return out === null ? null : out.length > 0;
}

/** Number of local commits on the branch not yet pushed to origin, or null if unknown. */
export function unpushedCommitCount(branch: string): number | null {
  const out = git(["rev-list", "--count", `origin/${branch}..${branch}`]);
  return out === null ? null : Number(out);
}

/** Whether the working tree has uncommitted changes. */
export function hasUncommittedChanges(): boolean {
  return (git(["status", "--porcelain"]) ?? "").length > 0;
}
