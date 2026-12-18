-- Critical, live-production bug found 2026-12-18 while verifying migrations
-- against a real local Postgres for the first time (previously only ever
-- checked by reading SQL, never actually applied).
--
-- reports.locale's CHECK constraint only ever allowed ('de', 'en') — but
-- src/lib/i18n/config.ts has defined French ('fr') as a fully supported
-- locale (locales = ["de", "en", "fr"]) since path-based i18n was added,
-- with real /fr routes and dictionaries. Every report creation for a
-- French-language visitor (src/app/search/page.tsx's
-- reportRepository.create({ ..., locale: "fr", ... })) would have been
-- rejected by this constraint. The call site wraps report creation in
-- try/catch and fails soft (the free teaser still renders), so this
-- produced no visible crash — just a permanently unavailable checkout for
-- every French-speaking visitor, logged server-side only as "Failed to
-- create the report row for this teaser", easy to miss without a live
-- database to actually hit the constraint.
--
-- Not run against a live Supabase project yet — same caveat as the other
-- migrations in this directory. Verified locally: applying this against a
-- real Postgres with the full migration chain already applied, then
-- inserting a report with locale='fr', succeeds after this change and
-- fails (as expected) before it.

alter table reports drop constraint reports_locale_check;
alter table reports add constraint reports_locale_check check (locale in ('de', 'en', 'fr'));
