<!-- ─── ORCHESTRATOR APPENDIX ───
     This file is appended to your existing CLAUDE.md by the
     /orchestrate command. Do NOT replace your CLAUDE.md with this.
     Copy this content and paste at the bottom of your CLAUDE.md,
     or let the orchestrator do it automatically.
-->

## Orchestrator Protocol
- Agent comms via comms/*.md (concise, <500 tokens each)
- Code in packages/ following pnpm workspace conventions
- Tests via pnpm test (vitest)
- Git commit after each dev→test→review iteration
- Features developed sequentially in dependency order
- Sub-agents use context: fork (isolated context windows)

## Agent Communication
- comms/00-prompt.md — user request
- comms/01-plan.md — starter plan
- comms/02-features.md — feature list + order
- comms/03-design.md — UI design system (palette, typography, theming, motion)
- comms/features/{slug}/dev.md — dev output
- comms/features/{slug}/test.md — test results
- comms/features/{slug}/review.md — Opus reviewer output
- comms/features/{slug}/feedback.md — loop feedback
- comms/07-integration.md — integration test
- comms/09-docs.md — documentation summary
- comms/08-final.md — final Opus review

## Conventions
- All .md files: under 500 tokens, no prose, bullets only
- Packages: @claude-replay/shared, @claude-replay/server, @claude-replay/client
- TypeScript strict mode, no `any`
- Functional React components, hooks only
- SQLite prepared statements, parameterized queries
- Zustand for state, TanStack Query for server data
