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

export type Risk = "low" | "medium" | "high";
export type Mode = "autonomous" | "interactive";

const RISKS: readonly Risk[] = ["low", "medium", "high"];
const MODES: readonly Mode[] = ["autonomous", "interactive"];

/**
 * Picks the session mode for a risk level.
 * Low risk defaults to autonomous; medium and high default to interactive
 * (the plan must be approved before Jules writes files).
 * High risk can never run autonomously.
 */
export function resolveMode(risk: Risk | undefined, mode?: Mode): Mode {
  if (!risk || !RISKS.includes(risk)) {
    throw new Error(`--risk must be one of: ${RISKS.join(", ")}.`);
  }
  if (mode !== undefined && !MODES.includes(mode)) {
    throw new Error(`--mode must be one of: ${MODES.join(", ")}.`);
  }
  if (risk === "high" && mode === "autonomous") {
    throw new Error("High-risk tasks require interactive mode so the plan is reviewed before any file writes.");
  }
  return mode ?? (risk === "low" ? "autonomous" : "interactive");
}
