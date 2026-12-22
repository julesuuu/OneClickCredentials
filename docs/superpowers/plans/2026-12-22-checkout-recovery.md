# Checkout recovery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Recover interrupted payments without duplicating charges.

**Architecture:** Use the existing checkout reconciliation and payment event log.
Serialize manual decisions with webhook updates via the payment lock.

**Tech Stack:** Next.js, Prisma, Vitest

**Spec:** docs/superpowers/specs/2026-12-22-checkout-recovery-design.md

## Global Constraints

Never unlock on elapsed time alone or retry creation during verification.

## Review Focus

- Missing ID: show registrar instructions.
- Wrong owner: reject the check.
- Webhook race: refuse stale release.
- Bound session: prevent manual release.
- Provider timeout: retain the lock.

---

### Student payment step

- [ ] Test missing ID and owned status queries in request-flow and flow-actions tests.
- [ ] Add `refreshCheckout(requestId: string)` and pass session availability from flow-data.
- [ ] Check provider error diagnostics in checkout-attempts tests.

### Admin payments

- [ ] Test stale releases, bound sessions and administrator audit events.
- [ ] Add recovery to PaymentDetails and the payment queue using a guarded server action.
- [ ] Run Vitest, TypeScript and lint, then update the graph.
