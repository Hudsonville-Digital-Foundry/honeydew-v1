# Honeydew Maintenance Knowledge Base

This knowledge base defines the gold-standard home care routine that powers Honeydew's default schedules, recommendation engine, and Care Plans feature. Each document covers one home system category with task-level detail including rationale, frequency, cost, and consequence of neglect.

## Source Standards

Recommendations in this knowledge base are grounded in the following authoritative sources:

- **ASHRAE 62.1 / 62.2** — Ventilation and indoor air quality standards
- **NFPA 72** — National Fire Alarm and Signaling Code (detector requirements)
- **NFPA 211** — Standard for Chimneys, Fireplaces, Vents
- **EPA Indoor Air Quality guidelines** — Radon, mold, combustion pollutants
- **DOE / ENERGY STAR** — Appliance efficiency and water heating guidelines
- **ICC International Residential Code (IRC)** — General construction and maintenance baselines
- **Manufacturer guidelines** — Water heater (AO Smith, Rheem), HVAC (Carrier, Trane, Lennox), appliance OEMs
- **Insurance industry loss data** — Claims frequency by maintenance failure type (Insurance Information Institute)

---

## Systems Index

| System | File | Task Count | Primary Risk if Neglected |
|---|---|---|---|
| HVAC | [hvac.md](hvac.md) | 9 | Premature equipment failure, high energy costs, poor air quality |
| Plumbing | [plumbing.md](plumbing.md) | 9 | Water damage, flooding, reduced hot water efficiency |
| Electrical | [electrical.md](electrical.md) | 6 | Fire hazard, electrocution risk, code violations |
| Exterior | [exterior.md](exterior.md) | 10 | Structural damage, water intrusion, foundation failure |
| Interior | [interior.md](interior.md) | 8 | Safety hazards, moisture damage, indoor air quality |
| Appliances | [appliances.md](appliances.md) | 10 | Fire hazard, flooding, shortened appliance lifespan |
| Seasonal Prep | [seasonal.md](seasonal.md) | 8 | Freeze damage, storm damage, system shock failures |
| Lawn & Landscape | [lawn.md](lawn.md) | 8 | Turf loss, pest infestation, irrigation failure |

**Total catalog items: 68**

---

## Priority Tiers

Tasks are informally tiered by consequence severity:

**Tier 1 — Safety Critical** (skip at serious risk to life/property)
- Smoke and CO detector testing
- Dryer vent cleaning
- Chimney inspection
- GFCI outlet testing
- Fire extinguisher inspection
- Radon testing

**Tier 2 — Damage Prevention** (skip risks expensive repairs)
- HVAC filter replacement
- Gutter cleaning
- Water heater maintenance
- Sump pump testing
- Exterior caulking and seals
- Roof inspection

**Tier 3 — Efficiency and Longevity** (skip accelerates wear and raises operating costs)
- Refrigerator coil cleaning
- Dryer exhaust cleaning
- Irrigation system service
- Lawn aeration
- Water softener maintenance

---

## Frequency Summary

| Frequency | Tasks |
|---|---|
| Monthly | HVAC filter check, smoke/CO test |
| Every 3 months | Range hood filter, unused fixture flush, GFCI test, sump pump test |
| Every 6 months | Smoke/CO battery replacement, fire extinguisher check, water softener salt |
| Annual | Water heater flush, dryer vent, chimney, fridge coils, electrical panel check, irrigation backflow, radon test, garage door safety |
| Spring | A/C service, gutters, roof inspection, exterior caulk, irrigation startup, lawn fertilizer, aeration |
| Fall | Furnace service, gutters, winterize faucets, door/window seals, irrigation shutdown, lawn overseeding |
| Every 3-5 years | Duct cleaning, air sealing audit, whole-home pest inspection, driveway sealing |

---

## Using This Knowledge Base

### For Seeding
The `packages/core/src/data/maintenance-catalog.ts` file exports a typed array of all catalog items. Use this to seed new home onboarding schedules, replacing or augmenting the 16-item default set.

### For Recommendations
Filter catalog items by `category`, `tags`, and `optional` flag to surface relevant recommendations based on home profile data (age, HVAC type, basement/no-basement, climate zone, etc.).

### For Care Plans
Group catalog items by theme (e.g., all `["safety"]`-tagged items form a "Home Safety Audit" plan; all `["energy"]` items form an "Energy Efficiency" plan).
