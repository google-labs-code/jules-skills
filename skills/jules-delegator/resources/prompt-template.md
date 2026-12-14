# Jules Prompt Template

Every mission sent to Jules follows this structure. Jules only sees this prompt and the repository, so it must stand on its own: name real files, commands and conventions instead of referring to "the conversation" or "what we discussed".

```markdown
# 🎭 Role
Expert [Language/Framework] engineer working in [repository purpose, e.g. "a TypeScript monorepo for a payments API"].

# 🚀 Mission
[One or two sentences: the high-level goal the user wants to achieve.]

# 🔍 Details
[Technical requirements and context:
- Relevant architecture and where the code lives (paths).
- Existing patterns to follow (e.g. "services live in src/services/*.service.ts and are registered in src/container.ts").
- Exact behavior expected, edge cases, error handling.
- UI/UX style requirements, if any.
- How to build and test (e.g. "npm test", "pnpm -r lint").]

# ✅ Acceptance Criteria
- [ ] [Verifiable criterion, e.g. "All tests in tests/unit pass with `npm test`"]
- [ ] [e.g. "No changes to public API signatures in src/index.ts"]
- [ ] [e.g. "New behavior covered by tests in tests/unit/feature.test.ts"]
- [ ] [e.g. "Documentation updated in docs/feature.md"]

# ⚠️ Constraints
- [e.g. "Do not add new runtime dependencies"]
- [e.g. "Maintain compatibility with Node 18"]
- [e.g. "Only modify files under packages/api/"]
```

## Writing Tips

- **Be concrete.** "Fix the login bug" is weak; "`POST /auth/login` returns 500 when the email has uppercase letters because `findUser` in `src/auth/repo.ts` compares case-sensitively" is strong.
- **Make every criterion checkable.** Prefer commands and file paths over adjectives.
- **Bound the scope.** List the directories Jules may change; say what must not change.
- **One mission per session.** Split unrelated work into separate sessions.
- **Never include secrets** (API keys, tokens, passwords) in a prompt.

## Example

```markdown
# 🎭 Role
Expert TypeScript and Express engineer working on a REST API for a todo app.

# 🚀 Mission
Add pagination to `GET /todos` so clients can fetch large lists in pages.

# 🔍 Details
- The route is defined in `src/routes/todos.ts` and reads from `TodoRepository.list()` in `src/repos/todo-repo.ts`.
- Accept `?limit` (default 20, max 100) and `?cursor` (opaque, base64-encoded id of the last item).
- Respond with `{ items, nextCursor }`; `nextCursor` is `null` on the last page.
- Validate query params with the existing `zod` schemas pattern in `src/validation/`.
- Run tests with `npm test`.

# ✅ Acceptance Criteria
- [ ] `npm test` passes.
- [ ] New tests in `tests/routes/todos.test.ts` cover default limit, max limit, invalid cursor and last page.
- [ ] `docs/api.md` documents the new parameters and response shape.

# ⚠️ Constraints
- Do not add new dependencies.
- Do not change the response of any other route.
```
