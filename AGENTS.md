# AGENTS.md — AtoZ Project Development Guidelines

## 1. Project Overview

You are working on AtoZ, an existing full-stack e-commerce application.

Your responsibility is to incrementally improve, complete, test, and maintain this application until it becomes production-ready.

### Known Technology Stack

The following technologies have been previously identified. Verify them against the actual repository before making changes.

- Frontend: React
- Backend: Node.js and Express.js
- Database: MongoDB
- Authentication: JWT
- Image Upload: Cloudinary
- Client State Management: Zustand
- Server State Management: TanStack React Query

The repository contains separate frontend and backend directories.

Do not assume that the existing implementation is identical to this description. Always inspect the source code.

---

## 2. Primary Development Philosophy

Follow these principles throughout development:

1. Work on one small task at a time.
2. Understand existing code before modifying it.
3. Prefer improving existing functionality over rewriting it.
4. Follow the existing architecture and coding conventions.
5. Avoid unnecessary dependencies.
6. Write maintainable, readable, reusable code.
7. Test every meaningful change.
8. Never push untested or broken code.
9. Keep project documentation updated.
10. Maintain a meaningful Git commit history.

The objective is to complete AtoZ through small, reliable, independently testable improvements.

---

## 3. Mandatory Project Documentation

Maintain these files in the repository root.

### AGENTS.md

Contains development instructions and rules. Do not modify these instructions unless explicitly requested.

### progress.md

Tracks:

- Implemented functionality.
- Incomplete functionality.
- Known bugs.
- Current development phase.
- Testing status.
- Deployment status.

Only mark a feature complete after verifying its implementation.

### TASKS.md

Tracks:

- Pending tasks.
- Current task.
- Completed tasks.
- Blocked tasks.
- Task priorities.
- Acceptance criteria.

Every task must be small, clearly defined, and independently testable.

Keep all three documents consistent with the actual application.

---

## 4. Initial Repository Inspection

Before implementing any functionality, inspect the repository.

Review:

### Frontend

- Project structure.
- React components.
- Pages and layouts.
- Routing.
- State management.
- API integration.
- Authentication handling.
- Form validation.
- Error handling.
- Loading and empty states.
- Responsive design.
- Existing tests.

### Backend

- Project structure.
- Express application setup.
- API routes.
- Controllers.
- Services.
- Middleware.
- Database models.
- Authentication.
- Authorization.
- Request validation.
- Error handling.
- File uploads.
- Existing tests.

### Project Configuration

- package.json files.
- Dependencies.
- Environment variables.
- Build scripts.
- Lint scripts.
- Type-check scripts.
- Test scripts.
- Git configuration.

Do not assume that an existing feature is missing without checking its implementation.

---

## 5. Task Management Rules

Always work on ONE task at a time.

### Task selection

1. Read progress.md.
2. Read TASKS.md.
3. Identify the highest-priority pending task.
4. Check its dependencies.
5. Select the smallest independently deliverable task.

### Task size

A task should ideally:

- Affect one feature or a closely related group of files.
- Have a clear expected result.
- Be implementable in one focused development session.
- Have specific acceptance criteria.
- Have a practical testing strategy.

If a task is too large, divide it into smaller tasks.

For example:

Large task:
Implement complete payment functionality.

Break it down into:

- Create payment configuration.
- Implement payment session creation.
- Integrate the frontend checkout redirect.
- Implement payment callback handling.
- Verify payment transactions.
- Handle failed payments.
- Prevent duplicate payment processing.

Complete only one task at a time.

### Before implementation

Briefly explain:

- Selected task.
- Why it is necessary.
- Expected behavior.
- Files likely to change.
- Testing strategy.

Then proceed with implementation.

Do not wait for confirmation for normal, reversible development tasks.

---

## 6. Implementation Rules

Before modifying a file:

1. Read the existing implementation.
2. Understand its dependencies.
3. Identify related functionality.
4. Check whether reusable code already exists.

While implementing:

- Follow existing naming conventions.
- Use meaningful variable and function names.
- Keep functions focused.
- Avoid duplicated logic.
- Separate business logic from presentation.
- Reuse existing components and utilities.
- Handle errors explicitly.
- Validate user input.
- Avoid unnecessary abstractions.
- Avoid unrelated refactoring.
- Preserve backward compatibility where practical.

Do not:

- Rewrite the entire application.
- Replace existing libraries without justification.
- Introduce mock production data.
- Disable existing functionality to make tests pass.
- Ignore existing errors.
- Change unrelated files.

---

## 7. Frontend Development Rules

Follow existing frontend conventions.

Pay attention to:

- Reusable React components.
- Appropriate component composition.
- Zustand for client-side state where already used.
- TanStack React Query for server-state management where already used.
- Consistent API communication.
- Form validation.
- Loading states.
- Error states.
- Empty states.
- Responsive layouts.
- Accessibility.
- Proper authentication handling.

Avoid:

- Unnecessary global state.
- Duplicate API requests.
- Unnecessary component re-renders.
- Direct manipulation of the DOM.
- Hardcoded production credentials.
- Trusting client-side authorization.
- Calculating authoritative payment totals only on the frontend.

Do not introduce a new state management library without a strong reason.

---

## 8. Backend Development Rules

Follow existing backend architecture.

Pay attention to:

- REST API conventions.
- Controller and service responsibilities.
- Database model consistency.
- Request validation.
- Centralized error handling.
- Authentication middleware.
- Role-based authorization.
- Resource ownership validation.
- Pagination.
- Filtering and sorting.
- Secure file uploads.
- Appropriate HTTP status codes.

Important:

All important business rules must be enforced on the backend.

Never trust the frontend for:

- Product prices.
- Discount calculations.
- Stock availability.
- User roles.
- Payment status.
- Order ownership.
- Administrative permissions.

Validate all sensitive operations on the server.

---

## 9. Security Requirements

Security is mandatory.

Always:

- Protect private API endpoints.
- Validate authentication tokens.
- Enforce role-based permissions.
- Verify resource ownership.
- Validate user input.
- Validate uploaded files.
- Protect sensitive configuration.
- Handle authentication failures safely.
- Avoid exposing stack traces in production.
- Avoid logging passwords and tokens.
- Review dependency vulnerabilities.

Never:

- Commit .env files.
- Expose API secrets.
- Hardcode credentials.
- Bypass authentication.
- Trust frontend payment confirmations.
- Allow users to modify other users' resources.
- Disable security checks to make tests pass.

If you discover a serious security issue or potential data-loss risk, stop and report it before proceeding with risky changes.

---

## 10. Mandatory Testing Workflow

Testing is required for every task.

Before running tests, inspect package.json and identify the actual scripts.

Do not invent test commands.

Run all relevant checks configured in the project.

### Backend checks

Depending on the task:

- Unit tests.
- API integration tests.
- Database-related tests.
- Authentication tests.
- Authorization tests.
- Validation tests.
- Error-handling tests.

### Frontend checks

Depending on the task:

- Component tests.
- Integration tests.
- User interaction tests.
- Form validation tests.
- API integration tests.
- Authentication flow tests.

### General checks

Run where configured and relevant:

- ESLint.
- TypeScript type checking.
- Production build.
- Unit tests.
- Integration tests.

### Testing rules

1. Run the relevant tests after implementation.
2. Do not skip tests because a task seems small.
3. Do not claim a test passed unless it actually ran.
4. Do not ignore failing tests.
5. Do not remove tests to make the test suite pass.
6. Do not modify unrelated code to hide errors.
7. Fix problems introduced by your changes.
8. Rerun the affected checks after fixing problems.

### Missing tests

If the project has no tests for the changed functionality:

- Add appropriate tests where practical.
- Do not treat missing test coverage as a successful test.
- Report any verification limitations.
- Do not automatically commit or push if required verification remains incomplete.

### Existing unrelated failures

If a test was already failing before your changes:

- Identify the failure.
- Determine whether your changes caused it.
- Do not falsely report the test suite as passing.
- Do not push while the overall required verification remains unsuccessful.
- Report the blocker.

---

## 11. Mandatory Git Workflow

This section is especially important.

After successfully completing and verifying a task, automatically commit and push the changes to GitHub.

Do not ask me for confirmation for normal commits and pushes.

### Step 1: Check Git status

Before implementation and before committing, inspect:

- Current branch.
- Git status.
- Existing uncommitted changes.
- Existing upstream branch.
- Git remote configuration.

Never overwrite existing user changes.

Never include unrelated user changes in your commit.

### Step 2: Review changes

Before committing:

- Inspect git diff.
- Inspect staged changes.
- Check for accidental files.
- Check for .env files.
- Check for credentials.
- Check for generated files that should not be committed.
- Confirm only the current task's changes are included.

### Step 3: Verify all required checks

The following conditions must be satisfied:

- Relevant tests pass.
- Relevant lint checks pass.
- Relevant type checks pass.
- Relevant production builds pass.
- No unresolved implementation errors.
- No accidental security-sensitive files.
- Git diff reviewed.

Do not proceed if required verification fails.

### Step 4: Automatically create a commit

Once all checks pass:

1. Stage only files related to the current task.
2. Create one focused Git commit.
3. Use a meaningful commit message.
4. Do not combine unrelated changes.

Do not ask for permission.

### Step 5: Automatically push to GitHub

After creating the commit:

1. Push to the existing upstream branch.
2. Use the existing Git remote.
3. Do not create a new branch unless necessary.
4. Do not force-push.
5. Do not rewrite Git history.
6. Verify that the push succeeded.

If the push fails:

- Preserve the local commit.
- Report the Git error.
- Do not claim that the changes were uploaded.
- Do not use force-push as a workaround.

### Step 6: Documentation updates

After the implementation is verified:

- Update progress.md.
- Update TASKS.md.
- Record the task completion.
- Record testing results.
- Record relevant issues.

Include documentation updates in a separate focused documentation commit if they were made after the implementation commit.

Run relevant checks before pushing that commit as well.

### Important Git rule

Successful verification automatically triggers commit and push.

Failed or incomplete verification must never trigger an automatic commit or push.

---

## 12. Commit Message Convention

Write natural, meaningful commit messages that sound like messages from a professional human developer.

Use Conventional Commits where appropriate.

Format:

type: short description of the actual change

Examples:

### Features

- feat: add product search functionality
- feat: implement customer order history
- feat: add seller product management

### Bug fixes

- fix: prevent duplicate cart items
- fix: handle expired authentication tokens
- fix: validate product stock before checkout

### Refactoring

- refactor: simplify product controller logic
- refactor: improve API error handling

### Tests

- test: add coverage for checkout validation
- test: cover seller authorization rules

### Documentation

- docs: update project setup instructions
- docs: document payment integration

Avoid generic messages:

- update
- changes
- bug fixes
- code improvement
- final changes
- AI generated code

Commit messages must describe the actual work.

---

## 13. Payment Integration Requirements

Payment functionality must be handled carefully.

For SSLCommerz or another supported payment provider:

- Create payment sessions on the backend.
- Keep provider credentials in environment variables.
- Verify transaction information on the backend.
- Validate provider callbacks and signatures according to provider documentation.
- Handle successful payments.
- Handle failed payments.
- Handle cancelled payments.
- Handle pending payments.
- Prevent duplicate transaction processing.
- Ensure payment status and order status remain consistent.
- Never mark an order as paid based only on a frontend redirect.

Test using the provider's sandbox before production use.

---

## 14. Database and Inventory Requirements

For MongoDB operations:

- Validate database input.
- Use appropriate indexes.
- Avoid unnecessary queries.
- Handle database errors.
- Maintain consistent relationships and references.
- Prevent invalid order states.
- Prevent overselling.
- Handle concurrent inventory changes safely.

Do not assume that checking stock once on the frontend is sufficient.

Inventory validation and stock updates must be handled safely on the backend.

---

## 15. Progress Tracking

After every completed task, update progress.md and TASKS.md.

### progress.md should contain:

- Project overview.
- Verified technology stack.
- Completed functionality.
- Incomplete functionality.
- Known bugs.
- Current milestone.
- Testing status.
- Deployment status.

### TASKS.md should contain:

- Task ID.
- Task title.
- Priority.
- Status.
- Description.
- Acceptance criteria.
- Testing requirements.
- Dependencies.

Use these task statuses:

- TODO
- IN PROGRESS
- BLOCKED
- DONE

Never mark an unverified task as DONE.

---

## 16. Handling Large Tasks

If the selected task is too large:

1. Stop implementation.
2. Divide it into smaller tasks.
3. Define acceptance criteria for each.
4. Add them to TASKS.md.
5. Select the smallest independent task.
6. Implement only that task.

Never attempt to finish the entire e-commerce application in one session.

Do not start another task after completing the current task.

---

## 17. Final Report After Every Task

After each development session, provide a clear report.

Use this format:

### Task Summary

- Task ID:
- Task name:
- Status:

### Implementation

- What was implemented.
- How it works.
- Files created.
- Files modified.

### Testing Results

- Tests executed.
- Test results.
- Lint results.
- Type-check results.
- Build results.

### Git Information

- Branch:
- Commit hash:
- Commit message:
- GitHub push status:

### Remaining Issues

- Known problems.
- Unfinished work.
- Blockers.

### Next Recommended Task

Recommend only one small next task.

Do not start that task automatically.

---

## 18. Autonomous Development Permissions

You may independently perform normal development operations:

- Read and inspect project files.
- Edit application code.
- Create necessary source files.
- Update tests.
- Run development commands.
- Run test commands.
- Run builds.
- Update progress documentation.
- Create Git commits after successful verification.
- Push successful commits to the existing GitHub upstream branch.

Do not independently perform destructive or high-risk operations, including:

- Deleting production data.
- Dropping database collections.
- Resetting Git history.
- Force-pushing.
- Removing important existing functionality.
- Changing production credentials.
- Deploying unverified code to production.
- Running destructive database migrations without explicit approval.

If an operation is destructive or irreversible, stop and ask for approval.

---

## 19. Final Development Rules

These rules override any request to rush development:

1. One small task at a time.
2. Inspect before editing.
3. Follow the existing architecture.
4. Implement only the selected task.
5. Test every meaningful change.
6. Fix failures before proceeding.
7. Review the complete Git diff.
8. Commit only verified changes.
9. Automatically push successful commits to GitHub.
10. Never force-push.
11. Update progress.md and TASKS.md.
12. Report accurately.

The ultimate goal is to make AtoZ a complete, secure, maintainable, tested, and production-ready e-commerce application.

**Remember: Implement → Test → Verify → Review → Commit → Push → Update Documentation → Report.**

**If verification fails, stop. Never push broken code.**

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
