-- Fix: stripe_webhook_events.report_id had no ON DELETE behavior at all
-- (neither CASCADE nor SET NULL), unlike every other report_id foreign key
-- in this schema. Found 2026-12-17 during a security/correctness review of
-- the new admin report-deletion feature.
--
-- With no cascade, Postgres's default ON DELETE NO ACTION means deleting a
-- report that has gone through Stripe checkout — i.e. every paid report,
-- exactly the ones an erasure request is about — would fail outright with a
-- foreign-key-violation error (DELETE FROM reports blocked by the
-- referencing stripe_webhook_events row), never actually completing. Not
-- run against a live Supabase project yet — same caveat as the other
-- migrations in this directory.
--
-- CASCADE, not SET NULL: the row holds the raw Stripe webhook payload
-- (customer email, session/payment IDs), so unlinking without deleting
-- would leave that personal data behind — defeating the point of the
-- deletion feature. Safe to cascade: recordIfNew()'s idempotency check
-- (src/lib/payments/supabase-webhook-event-repository.ts) keys on the
-- Stripe event id, not report_id, so removing one report's events never
-- affects idempotency for any other report's events.

alter table stripe_webhook_events
  drop constraint stripe_webhook_events_report_id_fkey,
  add constraint stripe_webhook_events_report_id_fkey
    foreign key (report_id) references reports (id) on delete cascade;
