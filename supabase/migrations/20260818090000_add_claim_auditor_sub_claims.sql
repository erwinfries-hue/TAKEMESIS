-- Claim Auditor MVP (2026-12-17, LAUNCH_V2_PLAN.md PKG-10). Not run against
-- a live Supabase project yet — same caveat as the other migrations in this
-- directory (see 20260725220000_init_core_schema.sql's header).
--
-- Set only when a report originated from the Claim Auditor entry point
-- (the user typed a checkable claim instead of a direct question) — null
-- for the normal question flow. Carried through to report generation so
-- claim-verification.ts (PKG-1) can classify these specific sub-claims
-- against the studies found, reusing that existing classification pass
-- rather than building a new one.

alter table reports add column claim_auditor_sub_claims text[];
