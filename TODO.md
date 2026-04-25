# TODO

## Active

- [ ] Implement support for the Trefle API for plant species autocomplete: https://docs.trefle.io/
- [ ] Mobile UX polish — sidebar drawer works but mobile experience deserves a review pass (bottom-tab nav? collapsed sidebar with icons?)

## Roadmap / future sessions

- [ ] **Projects** — phase timeline, budget tracking, linked tasks/docs/contractors (scoped out of the design-facelift pass, placeholder card shown on dashboard)
- [ ] **Home Pulse score** — aspirational health metric combining completion rate, on-time %, warranty runway, overdue items. Needs a proper spec (weighting, thresholds, how it's surfaced)
- [ ] **Weather integration** — research APIs (Open-Meteo, Tomorrow.io, NWS) for "Today" strip on dashboard. Cloudflare Workers compatibility + caching strategy needed
- [ ] **Mobile companion app** — native or PWA for quick capture (receipts, photos, contractor cards), offline-first sync
- [ ] **Activity timeline** — cross-entity audit log derived from existing timestamps
- [ ] **Plumbing page** — same concept as Electrical, different entities (water shutoffs, fixtures, water softener, water heater service log, etc)
- [ ] **Electrical follow-ups** — circuit→room multi-select FK, control-system keypads table, AV runs (speaker wire from amp to speakers), real Control4/Loxone integration
- [ ] **Panel layout polish** — explicit `slotCount` field on panel (currently inferred), drag-to-reorder breakers, validation when two same-poles circuits collide on a slot
