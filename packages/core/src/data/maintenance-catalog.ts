/**
 * Honeydew Maintenance Catalog
 *
 * A typed, machine-readable reference of well-established home maintenance
 * tasks. This catalog serves as the source of truth for:
 *   - Seeding default maintenance schedules at onboarding
 *   - Driving in-app recommendations based on home profile
 *   - Powering "Care Plans" (curated multi-step maintenance programs)
 *
 * Research basis: ASHRAE 62.1/62.2, NFPA 72, NFPA 10, NFPA 211, EPA indoor air
 * quality guidelines, DOE/ENERGY STAR, ICC International Residential Code,
 * manufacturer guidelines, and insurance industry loss data.
 *
 * Items are universally applicable to owner-occupied single-family homes unless
 * `optional: true`, which indicates the task only applies to homes with specific
 * features (sump pump, water softener, fireplace, generator, etc.).
 */

export type MaintenanceCategory =
  | "hvac"
  | "plumbing"
  | "electrical"
  | "exterior"
  | "interior"
  | "appliances"
  | "seasonal"
  | "lawn";

export interface MaintenanceCatalogItem {
  /** Kebab-case slug, unique across the entire catalog. */
  id: string;
  title: string;
  category: MaintenanceCategory;
  /** What to do and why — 1-2 sentences for UI display. */
  description: string;
  intervalType: "days" | "weeks" | "months" | "seasonal";
  intervalValue: number;
  /** Only set when intervalType is "seasonal" or the task is season-specific. */
  season?: "spring" | "summer" | "fall" | "winter";
  /** True = most homeowners can do this without professional help. */
  diyFriendly: boolean;
  /** Rough minutes to complete the task when done by a homeowner. */
  estimatedMinutes?: number;
  /**
   * Searchable tags for filtering and Care Plan grouping.
   * Common values: "safety", "energy", "water", "fire", "hvac", "structural",
   * "appliance", "plumbing", "seasonal", "lawn", "pest"
   */
  tags: string[];
  /** What goes wrong if the task is skipped long-term. */
  consequenceIfSkipped?: string;
  /** True if the task only applies to some homes (specific equipment/features). */
  optional?: boolean;
}

export const MAINTENANCE_CATALOG: MaintenanceCatalogItem[] = [
  // ─── HVAC ─────────────────────────────────────────────────────────────────

  {
    id: "hvac-filter-replacement",
    title: "Replace HVAC Air Filter",
    category: "hvac",
    description:
      "Check the air handler filter and replace when dirty. Use MERV 8–13 filters for best balance of air quality and airflow. 1-inch filters need monthly replacement; 4–5 inch media filters last 6–12 months.",
    intervalType: "months",
    intervalValue: 1,
    diyFriendly: true,
    estimatedMinutes: 10,
    tags: ["hvac", "energy", "air-quality"],
    consequenceIfSkipped:
      "Clogged filter forces blower motor to work harder, increases energy use up to 15%, and can cause evaporator coil icing that floods the drain pan.",
  },
  {
    id: "hvac-ac-tune-up",
    title: "A/C Pre-Season Tune-Up",
    category: "hvac",
    description:
      "Schedule a professional HVAC inspection before the cooling season: refrigerant check, coil cleaning, electrical inspection, and condensate drain flush. Catches issues before the first hot day when techs are unavailable.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "spring",
    diyFriendly: false,
    estimatedMinutes: 90,
    tags: ["hvac", "energy", "seasonal"],
    consequenceIfSkipped:
      "Refrigerant leaks damage the compressor, dirty coils reduce efficiency 20–30%, and capacitor failures leave you without cooling during peak heat.",
  },
  {
    id: "hvac-condenser-cleaning",
    title: "Clean Outdoor A/C Condenser Unit",
    category: "hvac",
    description:
      "Turn off power at the disconnect, remove the top grille, and flush the fins from inside-out with a garden hose to clear debris and cottonwood. Maintain 2 feet of clearance around the unit.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "spring",
    diyFriendly: true,
    estimatedMinutes: 30,
    tags: ["hvac", "energy"],
    consequenceIfSkipped:
      "Blocked fins prevent heat rejection, forcing longer run times and eventual compressor overheating.",
  },
  {
    id: "hvac-furnace-tune-up",
    title: "Furnace / Heat Pump Pre-Season Tune-Up",
    category: "hvac",
    description:
      "Schedule a professional heating system inspection before the cold season: heat exchanger crack inspection (CO hazard), burner and ignitor check, flue inspection, and safety control testing.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "fall",
    diyFriendly: false,
    estimatedMinutes: 90,
    tags: ["hvac", "safety", "seasonal"],
    consequenceIfSkipped:
      "Cracked heat exchangers leak carbon monoxide into living space — a potentially fatal hazard. Unexpected heating failure in cold weather creates an emergency.",
  },
  {
    id: "hvac-condensate-drain-flush",
    title: "Flush A/C Condensate Drain Line",
    category: "hvac",
    description:
      "Pour 1 cup of white vinegar into the condensate drain line access port to prevent algae and mold clogging. A blocked line causes the drain pan to overflow, flooding the ceiling below the air handler.",
    intervalType: "months",
    intervalValue: 6,
    diyFriendly: true,
    estimatedMinutes: 10,
    tags: ["hvac", "water"],
    consequenceIfSkipped:
      "Clogged drain pan overflows and causes water damage to ceilings, walls, and finished spaces below the air handler.",
  },
  {
    id: "hvac-humidifier-maintenance",
    title: "Service Whole-Home Humidifier",
    category: "hvac",
    description:
      "Replace the evaporator water panel, clean the distributor tray, and inspect the solenoid valve on your furnace humidifier. Set the humidistat to 35–45% RH. Prevents mineral scale and mold in the duct system.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "fall",
    diyFriendly: true,
    estimatedMinutes: 20,
    tags: ["hvac", "air-quality"],
    consequenceIfSkipped:
      "Mineral scale blocks water flow and the humidifier stops working; mold can grow in the humidifier housing and spread through ductwork.",
    optional: true,
  },
  {
    id: "hvac-duct-cleaning",
    title: "Professional Duct Cleaning",
    category: "hvac",
    description:
      "Have a NADCA-certified contractor clean the duct system with truck-mounted negative pressure equipment. Recommended every 5–7 years, or after renovation, pest infestation, or visible mold. Not necessary annually.",
    intervalType: "months",
    intervalValue: 72,
    diyFriendly: false,
    estimatedMinutes: 240,
    tags: ["hvac", "air-quality"],
    consequenceIfSkipped:
      "Accumulated dust, allergens, and debris circulate through the home; mold or pest contamination can cause serious air quality issues.",
    optional: true,
  },
  {
    id: "hvac-thermostat-battery",
    title: "Replace Thermostat Batteries",
    category: "hvac",
    description:
      "Replace the AA or AAA batteries in battery-operated thermostats. A dead battery silently disables the entire HVAC system. Smart thermostats show battery status in the app.",
    intervalType: "months",
    intervalValue: 12,
    diyFriendly: true,
    estimatedMinutes: 5,
    tags: ["hvac"],
    consequenceIfSkipped:
      "Thermostat battery death disables HVAC entirely — often discovered on the coldest or hottest day of the year.",
  },

  // ─── PLUMBING ─────────────────────────────────────────────────────────────

  {
    id: "plumbing-water-heater-flush",
    title: "Flush Water Heater Sediment",
    category: "plumbing",
    description:
      "Drain 2–3 gallons from the water heater tank drain valve to remove calcium and magnesium sediment. Restores efficiency and extends tank life. Flush annually; every 6 months in hard water areas.",
    intervalType: "months",
    intervalValue: 12,
    diyFriendly: true,
    estimatedMinutes: 30,
    tags: ["plumbing", "energy", "water"],
    consequenceIfSkipped:
      "Sediment insulates the burner, increasing energy use 15–20%, and causes premature tank failure from overheating — a failed tank can flood with 30–80 gallons.",
  },
  {
    id: "plumbing-water-heater-anode-rod",
    title: "Inspect Water Heater Anode Rod",
    category: "plumbing",
    description:
      "Inspect the sacrificial anode rod (magnesium or aluminum) that prevents tank corrosion. Replace when more than 50% depleted — typically every 3–5 years. In softened water homes, inspect annually.",
    intervalType: "months",
    intervalValue: 36,
    diyFriendly: true,
    estimatedMinutes: 45,
    tags: ["plumbing", "water"],
    consequenceIfSkipped:
      "Depleted anode allows tank steel to corrode. A rusted-through tank failure releases the entire tank volume (30–80 gallons) and causes major water damage.",
  },
  {
    id: "plumbing-sump-pump-test",
    title: "Test Sump Pump Operation",
    category: "plumbing",
    description:
      "Pour a bucket of water into the sump pit to trigger the float switch and confirm the pump activates and clears the pit. Check the float for free movement and inspect the discharge line for blockage.",
    intervalType: "months",
    intervalValue: 3,
    diyFriendly: true,
    estimatedMinutes: 15,
    tags: ["plumbing", "water", "safety"],
    consequenceIfSkipped:
      "A pump that fails during heavy rain causes basement flooding — the average basement flood costs $10,000–$25,000 in restoration.",
    optional: true,
  },
  {
    id: "plumbing-shutoff-valve-exercise",
    title: "Exercise Main Water Shutoff Valve",
    category: "plumbing",
    description:
      "Fully close and reopen the main water shutoff valve once per year to prevent seizing from mineral deposits and corrosion. A seized shutoff is useless in a burst pipe emergency.",
    intervalType: "months",
    intervalValue: 12,
    diyFriendly: true,
    estimatedMinutes: 5,
    tags: ["plumbing", "safety", "water"],
    consequenceIfSkipped:
      "A seized valve cannot be closed during a burst pipe emergency, turning a manageable repair into a catastrophic flood.",
  },
  {
    id: "plumbing-run-unused-fixtures",
    title: "Run Water in Unused Fixtures",
    category: "plumbing",
    description:
      "Run hot and cold water through guest bathrooms, utility sinks, and floor drains quarterly. This prevents P-trap water from evaporating, which would allow sewer gases to enter the home.",
    intervalType: "months",
    intervalValue: 3,
    diyFriendly: true,
    estimatedMinutes: 10,
    tags: ["plumbing", "air-quality"],
    consequenceIfSkipped:
      "Dry P-traps allow hydrogen sulfide (rotten egg smell) and other sewer gases into the home — unpleasant and potentially harmful.",
  },
  {
    id: "plumbing-outdoor-faucet-winterize",
    title: "Winterize Outdoor Hose Bibs",
    category: "plumbing",
    description:
      "Disconnect all garden hoses, shut off the interior supply valve for each hose bib, and open the outdoor faucet to drain the line. Do this before the first hard freeze (below 28°F for 4+ hours).",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "fall",
    diyFriendly: true,
    estimatedMinutes: 20,
    tags: ["plumbing", "water", "seasonal"],
    consequenceIfSkipped:
      "Water freezes in the supply line behind the exterior wall, bursting the pipe — water damage when the pipe thaws can be extensive and expensive.",
  },
  {
    id: "plumbing-water-softener-salt",
    title: "Check Water Softener Salt Level",
    category: "plumbing",
    description:
      "Check the brine tank salt level and refill to at least half-full. Inspect for salt bridges (crusty layer preventing regeneration). Use evaporated pellet salt for best results.",
    intervalType: "months",
    intervalValue: 2,
    diyFriendly: true,
    estimatedMinutes: 10,
    tags: ["plumbing", "water"],
    consequenceIfSkipped:
      "Out-of-salt softener stops conditioning water, allowing hard water scale to build up in pipes, appliances, and the water heater.",
    optional: true,
  },
  {
    id: "plumbing-washing-machine-hoses",
    title: "Inspect Washing Machine Supply Hoses",
    category: "plumbing",
    description:
      "Inspect the washing machine supply hoses for bulging, cracking, or corroded fittings. Rubber hoses should be replaced every 5 years; upgrade to braided stainless steel hoses ($20–$30) for significantly better burst resistance.",
    intervalType: "months",
    intervalValue: 12,
    diyFriendly: true,
    estimatedMinutes: 15,
    tags: ["plumbing", "water", "appliance"],
    consequenceIfSkipped:
      "A burst washing machine hose is one of the top causes of home water damage — discharging up to 650 gallons per hour until the supply is shut off.",
  },
  {
    id: "plumbing-toilet-flapper-check",
    title: "Check Toilet Flappers for Silent Leaks",
    category: "plumbing",
    description:
      "Drop food coloring in the toilet tank — if color appears in the bowl within 15 minutes without flushing, the flapper is leaking. A running toilet wastes 200 gallons per day. Flapper replacement takes 5 minutes.",
    intervalType: "months",
    intervalValue: 12,
    diyFriendly: true,
    estimatedMinutes: 20,
    tags: ["plumbing", "water", "energy"],
    consequenceIfSkipped:
      "A continuously running toilet wastes up to 6,000 gallons per month — invisible until it appears on the water bill.",
  },

  // ─── ELECTRICAL ───────────────────────────────────────────────────────────

  {
    id: "electrical-gfci-test",
    title: "Test GFCI Outlets and Breakers",
    category: "electrical",
    description:
      "Press the TEST button on every GFCI outlet (bathrooms, kitchen, garage, outdoor, basement) and confirm power cuts off. Press RESET to restore. GFCI devices can fail silently, leaving protection inactive.",
    intervalType: "months",
    intervalValue: 3,
    diyFriendly: true,
    estimatedMinutes: 15,
    tags: ["electrical", "safety"],
    consequenceIfSkipped:
      "A failed GFCI provides no electrocution protection in wet areas. GFCI failure is silent — outlets continue to pass power while protection is inactive.",
  },
  {
    id: "electrical-smoke-detector-test",
    title: "Test Smoke Detectors",
    category: "electrical",
    description:
      "Press the test button on each smoke detector and hold for 5 seconds until the alarm sounds. Test every detector in the home monthly. Working detectors cut fire death risk by 54% (NFPA).",
    intervalType: "months",
    intervalValue: 1,
    diyFriendly: true,
    estimatedMinutes: 10,
    tags: ["electrical", "safety", "fire"],
    consequenceIfSkipped:
      "Non-working smoke detectors fail to alert sleeping occupants. 3 of 5 home fire deaths occur in homes without working detectors.",
  },
  {
    id: "electrical-smoke-detector-battery",
    title: "Replace Smoke Detector Batteries",
    category: "electrical",
    description:
      "Replace batteries in all smoke detectors every 6 months. Use the daylight saving time changes as a reminder. Replace the entire unit every 10 years from the manufacture date on the back.",
    intervalType: "months",
    intervalValue: 6,
    diyFriendly: true,
    estimatedMinutes: 20,
    tags: ["electrical", "safety", "fire"],
    consequenceIfSkipped:
      "Dead batteries cause detector failure — the chirping low-battery warning is easily ignored until the battery dies completely.",
  },
  {
    id: "electrical-co-detector-test",
    title: "Test Carbon Monoxide Detectors",
    category: "electrical",
    description:
      "Press the test button on each CO detector monthly. CO is odorless and kills approximately 400 people annually in the US from non-fire exposure. Detectors should be near sleeping areas on each floor.",
    intervalType: "months",
    intervalValue: 1,
    diyFriendly: true,
    estimatedMinutes: 10,
    tags: ["electrical", "safety"],
    consequenceIfSkipped:
      "Undetected CO from a malfunctioning furnace, water heater, or attached garage can incapacitate and kill sleeping occupants without warning.",
  },
  {
    id: "electrical-co-detector-replace",
    title: "Replace Carbon Monoxide Detectors",
    category: "electrical",
    description:
      "Replace all CO detectors every 5–7 years. Unlike smoke detectors, CO electrochemical sensors degrade over time and have a shorter service life. Check the manufacture date on the back of the unit.",
    intervalType: "months",
    intervalValue: 60,
    diyFriendly: true,
    estimatedMinutes: 20,
    tags: ["electrical", "safety"],
    consequenceIfSkipped:
      "An expired CO sensor may not detect dangerous CO levels. CO detector lifespan is specifically 5–7 years regardless of how functional it appears.",
  },
  {
    id: "electrical-panel-visual-check",
    title: "Electrical Panel Visual Inspection",
    category: "electrical",
    description:
      "Check the exterior of the electrical panel for warmth, burning smell, tripped breakers, or corrosion. Verify all circuits are labeled. Do not open the panel cover — call an electrician for any concerns.",
    intervalType: "months",
    intervalValue: 12,
    diyFriendly: true,
    estimatedMinutes: 10,
    tags: ["electrical", "safety", "fire"],
    consequenceIfSkipped:
      "Undetected panel issues (double-tapped breakers, corrosion, overloaded circuits) are a significant fire hazard — electrical fires cause 51,000 residential fires annually (NFPA).",
  },

  // ─── EXTERIOR ─────────────────────────────────────────────────────────────

  {
    id: "exterior-gutters-spring",
    title: "Clean Gutters and Downspouts (Spring)",
    category: "exterior",
    description:
      "Remove debris from gutters and flush with a hose. Confirm downspouts discharge at least 6 feet from the foundation. Spring cleaning addresses tree seeds and debris that accumulated over winter and early spring.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "spring",
    diyFriendly: true,
    estimatedMinutes: 60,
    tags: ["exterior", "water", "structural"],
    consequenceIfSkipped:
      "Clogged gutters overflow at the foundation, causing soil saturation, basement water intrusion, and foundation movement.",
  },
  {
    id: "exterior-gutters-fall",
    title: "Clean Gutters and Downspouts (Fall)",
    category: "exterior",
    description:
      "Clear fallen leaves before the first freeze. Debris-filled gutters hold water that freezes into ice, causing ice dams that force water under shingles and into the home. Check for sagging sections or loose hangers.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "fall",
    diyFriendly: true,
    estimatedMinutes: 60,
    tags: ["exterior", "water", "structural"],
    consequenceIfSkipped:
      "Ice dams in cold climates force meltwater under shingles into the attic and walls. Foundation saturation from overflow causes basement flooding.",
  },
  {
    id: "exterior-roof-inspection",
    title: "Roof Inspection",
    category: "exterior",
    description:
      "Inspect the roof from the ground with binoculars and from the attic interior. Look for missing or curling shingles, damaged flashing, failed pipe boot seals, and water staining on rafters. Hire a roofer for any repairs.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "spring",
    diyFriendly: false,
    estimatedMinutes: 30,
    tags: ["exterior", "water", "structural"],
    consequenceIfSkipped:
      "Even a small roof defect allows water infiltration that rots the deck, rafters, and interior surfaces — damage is typically significant before it becomes visible indoors.",
  },
  {
    id: "exterior-caulking-inspection",
    title: "Inspect and Touch Up Exterior Caulking",
    category: "exterior",
    description:
      'Inspect caulk at window perimeters, door frames, utility penetrations, and siding joints. Replace cracked or missing caulk with siliconized latex (paintable) or silicone. Gaps as small as 1/16" allow driven rain into wall cavities.',
    intervalType: "seasonal",
    intervalValue: 1,
    season: "spring",
    diyFriendly: true,
    estimatedMinutes: 60,
    tags: ["exterior", "water", "energy"],
    consequenceIfSkipped:
      "Water enters wall cavities through failed joints and rots sheathing and framing over 2–5 years before becoming visible — repairs routinely cost $10,000–$30,000.",
  },
  {
    id: "exterior-foundation-inspection",
    title: "Foundation Inspection",
    category: "exterior",
    description:
      "Walk the exterior perimeter and inspect the basement or crawlspace for cracks, efflorescence, horizontal cracking, or bowing walls. Confirm the grade slopes away from the foundation. Mark and date any new cracks.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "spring",
    diyFriendly: true,
    estimatedMinutes: 30,
    tags: ["exterior", "structural", "water"],
    consequenceIfSkipped:
      "Progressive foundation issues are far less expensive to address early. Ignored bowing walls eventually require $5,000–$15,000 in structural repair.",
  },
  {
    id: "exterior-window-door-seals",
    title: "Check Door and Window Weatherstripping",
    category: "exterior",
    description:
      "Inspect weatherstripping on all exterior doors and window sashes. No light should be visible around a closed door. Replace worn door sweeps and weatherstripping before heating season to cut air infiltration and energy loss.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "fall",
    diyFriendly: true,
    estimatedMinutes: 45,
    tags: ["exterior", "energy", "water"],
    consequenceIfSkipped:
      "Air infiltration through door and window gaps increases heating and cooling costs 10–25% and allows moisture intrusion at door sills.",
  },
  {
    id: "exterior-deck-inspection",
    title: "Deck Inspection and Maintenance",
    category: "exterior",
    description:
      "Inspect deck boards for rot and raised fasteners, check ledger board flashing and post bases, test railings for stability, and re-apply sealant or stain every 2–3 years. Unstained wood decking degrades rapidly.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "spring",
    diyFriendly: true,
    estimatedMinutes: 120,
    tags: ["exterior", "structural", "safety"],
    consequenceIfSkipped:
      "Deck structural failures injure thousands annually. Rot spreads from the deck into the home's framing through the ledger connection if not caught early.",
  },
  {
    id: "exterior-siding-inspection",
    title: "Siding Inspection",
    category: "exterior",
    description:
      "Walk the home perimeter and inspect siding for cracked panels (vinyl), paint failure or rot (wood), moisture swelling at base courses (fiber cement), or deteriorated mortar (brick). Water in the wall cavity is the primary risk.",
    intervalType: "months",
    intervalValue: 12,
    diyFriendly: true,
    estimatedMinutes: 30,
    tags: ["exterior", "water", "structural"],
    consequenceIfSkipped:
      "Failed siding allows water into wall cavities, rotting sheathing and framing — full re-side costs $8,000–$25,000 and doesn't repair structural damage behind it.",
  },
  {
    id: "exterior-attic-ventilation-check",
    title: "Check Attic Ventilation",
    category: "exterior",
    description:
      "Inspect attic soffit vents, ridge vent, and gable vents for blockage from insulation, debris, or wasp nests. In winter, look for condensation staining on the roof deck. Proper ventilation prevents rot and ice dams.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "spring",
    diyFriendly: true,
    estimatedMinutes: 30,
    tags: ["exterior", "water", "energy"],
    consequenceIfSkipped:
      "Poor attic ventilation causes winter condensation on the roof deck (leading to rot and mold) and summer heat buildup that raises cooling costs 10–15%.",
  },
  {
    id: "exterior-driveway-sealing",
    title: "Seal Asphalt Driveway",
    category: "exterior",
    description:
      "Clean and apply asphalt sealer to the driveway every 3–5 years to protect against UV degradation, freeze-thaw cracking, and water infiltration. New asphalt must cure for at least 1 year before the first sealing.",
    intervalType: "months",
    intervalValue: 48,
    diyFriendly: true,
    estimatedMinutes: 120,
    tags: ["exterior", "structural"],
    consequenceIfSkipped:
      "Unsealed asphalt oxidizes, cracks, and pothole formation accelerates. Driveway replacement costs $3,000–$10,000 vs. $50–$200 for sealing.",
    optional: true,
  },

  // ─── INTERIOR ─────────────────────────────────────────────────────────────

  {
    id: "interior-fire-extinguisher-check",
    title: "Inspect Fire Extinguishers",
    category: "interior",
    description:
      "Check that the pressure gauge needle is in the green zone, the safety pin is intact, and the unit shows no physical damage. A 5 lb ABC dry chemical extinguisher is recommended for the kitchen. Recharge or replace after any use.",
    intervalType: "months",
    intervalValue: 1,
    diyFriendly: true,
    estimatedMinutes: 5,
    tags: ["interior", "safety", "fire"],
    consequenceIfSkipped:
      "An uncharged or damaged extinguisher fails during a kitchen fire. A cooking fire that could have been extinguished in 10 seconds can escalate to room involvement in under 30 seconds.",
  },
  {
    id: "interior-radon-test",
    title: "Test for Radon Gas",
    category: "interior",
    description:
      "Test radon levels with a long-term test kit (90+ days for accurate annual average). Radon is the second leading cause of lung cancer in the US (21,000 deaths/year per EPA). EPA action level is 4.0 pCi/L — mitigate if at or above this level.",
    intervalType: "months",
    intervalValue: 24,
    diyFriendly: true,
    estimatedMinutes: 15,
    tags: ["interior", "safety", "air-quality"],
    consequenceIfSkipped:
      "Long-term radon exposure significantly increases lung cancer risk. Radon is invisible and odorless — testing is the only way to know your exposure level.",
  },
  {
    id: "interior-bathroom-caulk-inspection",
    title: "Inspect and Replace Bathroom Caulk",
    category: "interior",
    description:
      "Inspect caulk at the tub/shower-to-wall joint, around the toilet base, and at the sink-countertop joint. Re-caulk using 100% silicone with mold inhibitor at the first sign of cracking or peeling — this joint must never fail.",
    intervalType: "months",
    intervalValue: 12,
    diyFriendly: true,
    estimatedMinutes: 60,
    tags: ["interior", "water"],
    consequenceIfSkipped:
      "Failed tub caulk is the #1 cause of water intrusion into bathroom subfloors. Subfloor replacement costs $1,000–$4,000; a fully rotted shower rebuild costs $5,000–$15,000.",
  },
  {
    id: "interior-garage-door-safety-test",
    title: "Test Garage Door Auto-Reverse",
    category: "interior",
    description:
      "Place a 2x4 flat in the door's path and close the door — it must reverse on contact. Also wave your hand through the photo-eye beam while closing — it must reverse. Openers that don't reverse are an entrapment hazard, especially for children.",
    intervalType: "months",
    intervalValue: 1,
    diyFriendly: true,
    estimatedMinutes: 10,
    tags: ["interior", "safety"],
    consequenceIfSkipped:
      "Garage doors without functioning auto-reverse are a serious entrapment hazard, particularly for children. Federal law requires this safety feature on openers manufactured after 1993.",
  },
  {
    id: "interior-garage-door-annual",
    title: "Lubricate and Inspect Garage Door Hardware",
    category: "interior",
    description:
      "Lubricate rollers, hinges, and tracks with silicone spray. Manually disconnect and lift the door to check balance — it should stay open at the halfway point. Inspect cables and springs for wear. Never touch torsion springs — they are under extreme tension.",
    intervalType: "months",
    intervalValue: 12,
    diyFriendly: true,
    estimatedMinutes: 30,
    tags: ["interior", "safety"],
    consequenceIfSkipped:
      "Worn rollers and tracks cause noisy, jerky operation and eventual track failure. Broken springs disable the door and can cause cable failures.",
  },
  {
    id: "interior-crawlspace-moisture-check",
    title: "Inspect Crawlspace / Attic for Moisture",
    category: "interior",
    description:
      "Inspect the crawlspace and attic annually for moisture staining, mold growth, soft wood, or failed vapor barrier. Ground vapor barrier should be intact 6-mil poly. Bath fan ducts must not terminate in the attic.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "spring",
    diyFriendly: true,
    estimatedMinutes: 30,
    tags: ["interior", "water", "structural", "air-quality"],
    consequenceIfSkipped:
      "Undetected moisture in crawlspaces and attics causes structural rot and mold. Mold remediation typically costs $2,000–$8,000 and must be paired with fixing the moisture source.",
  },
  {
    id: "interior-smoke-detector-replace",
    title: "Replace Smoke Detectors (10-Year Cycle)",
    category: "interior",
    description:
      "Replace all smoke detectors every 10 years from the manufacture date printed on the unit. Sensor sensitivity degrades with age. Upgrade to dual-sensor (photoelectric + ionization) units for broadest fire detection coverage.",
    intervalType: "months",
    intervalValue: 120,
    diyFriendly: true,
    estimatedMinutes: 30,
    tags: ["interior", "safety", "fire"],
    consequenceIfSkipped:
      "Aged smoke detectors are substantially less sensitive — in testing, detectors over 10 years old failed to alarm in 30–50% of fire scenarios.",
  },
  {
    id: "interior-whole-home-ventilation",
    title: "Clean Bath Fan Grilles and Check Ventilation",
    category: "interior",
    description:
      "Remove bath fan grilles and vacuum dust from grille and motor housing. Confirm each fan exhausts to the outside (hold tissue to grille — it should be pulled against it). Clean HRV/ERV filters if present.",
    intervalType: "months",
    intervalValue: 12,
    diyFriendly: true,
    estimatedMinutes: 45,
    tags: ["interior", "air-quality"],
    consequenceIfSkipped:
      "Dust-clogged bath fans move little air despite appearing to run. Inadequate ventilation causes moisture buildup, window condensation, and mold growth.",
  },

  // ─── APPLIANCES ───────────────────────────────────────────────────────────

  {
    id: "appliances-dryer-vent-cleaning",
    title: "Clean Dryer Vent Duct",
    category: "appliances",
    description:
      "Disconnect the dryer duct and clear lint buildup from the full duct length using a dryer vent brush kit. Confirm the exterior vent flap opens freely. Lint-clogged vents cause 15,000+ dryer fires annually (CPSC) — this is the highest-risk appliance maintenance task.",
    intervalType: "months",
    intervalValue: 12,
    diyFriendly: true,
    estimatedMinutes: 45,
    tags: ["appliances", "safety", "fire", "energy"],
    consequenceIfSkipped:
      "Lint buildup is highly flammable. Clogged vents are responsible for 15,000+ dryer fires per year, causing deaths, injuries, and an average of $238M in property damage annually (CPSC).",
  },
  {
    id: "appliances-dryer-lint-trap",
    title: "Clean Dryer Lint Trap",
    category: "appliances",
    description:
      "Clean the lint screen before or after every load. A clogged lint trap reduces airflow, extends drying time, and contributes to vent blockage. Annually, wash the screen with soap and water to clear dryer sheet residue.",
    intervalType: "weeks",
    intervalValue: 1,
    diyFriendly: true,
    estimatedMinutes: 2,
    tags: ["appliances", "safety", "fire", "energy"],
    consequenceIfSkipped:
      "Restricted airflow extends drying time (increasing energy use), contributes to lint accumulation in the vent duct, and is a fire hazard.",
  },
  {
    id: "appliances-fridge-coil-cleaning",
    title: "Clean Refrigerator Condenser Coils",
    category: "appliances",
    description:
      "Vacuum the condenser coils at the back or behind the kick plate at the bottom front of the refrigerator. Dusty coils force the compressor to run longer, increasing energy use 15–30% and accelerating compressor wear.",
    intervalType: "months",
    intervalValue: 12,
    diyFriendly: true,
    estimatedMinutes: 20,
    tags: ["appliances", "energy"],
    consequenceIfSkipped:
      "Dirty coils cause higher electricity use and premature compressor failure. Compressor replacement ($300–$600) typically exceeds the value of an older refrigerator.",
  },
  {
    id: "appliances-dishwasher-filter-clean",
    title: "Clean Dishwasher Filter",
    category: "appliances",
    description:
      "Remove, rinse, and brush the dishwasher filter assembly (located under the lower spray arm). Modern dishwashers have manual-clean filters that accumulate food debris — monthly cleaning prevents recirculated debris on dishes and drain odors.",
    intervalType: "months",
    intervalValue: 1,
    diyFriendly: true,
    estimatedMinutes: 10,
    tags: ["appliances"],
    consequenceIfSkipped:
      "Food debris recirculates onto dishes, causing poor wash results, persistent odors, and eventual pump damage from accumulated debris.",
  },
  {
    id: "appliances-dishwasher-deep-clean",
    title: "Deep Clean Dishwasher Interior",
    category: "appliances",
    description:
      "Run an empty hot cycle with a dishwasher cleaner tablet or 1 cup of white vinegar in a bowl on the bottom rack. Also clean the door gasket and wipe the interior walls. Quarterly deep cleaning prevents scale and odor buildup.",
    intervalType: "months",
    intervalValue: 3,
    diyFriendly: true,
    estimatedMinutes: 15,
    tags: ["appliances"],
    consequenceIfSkipped:
      "Grease and scale accumulate on interior walls and heating element, reducing wash effectiveness and eventually damaging the pump.",
  },
  {
    id: "appliances-range-hood-filter",
    title: "Clean Range Hood Grease Filter",
    category: "appliances",
    description:
      "Remove and wash the range hood grease filter in the dishwasher or soak in hot degreaser solution. Grease-saturated filters are a fire hazard and provide no filtering benefit. Clean monthly for heavy-use kitchens.",
    intervalType: "months",
    intervalValue: 3,
    diyFriendly: true,
    estimatedMinutes: 15,
    tags: ["appliances", "safety", "fire"],
    consequenceIfSkipped:
      "Grease buildup in the filter and ductwork is a fire hazard. The filter provides no ventilation benefit when fully loaded — cooking odors and steam are not captured.",
  },
  {
    id: "appliances-washer-drum-clean",
    title: "Clean Washing Machine Drum",
    category: "appliances",
    description:
      "Run a hot wash cycle with a washer cleaning tablet (Affresh) or 1 cup of white vinegar. For front-loaders, also clean the door gasket folds with a diluted bleach solution and leave the door open between uses to prevent mold.",
    intervalType: "months",
    intervalValue: 1,
    diyFriendly: true,
    estimatedMinutes: 10,
    tags: ["appliances"],
    consequenceIfSkipped:
      "Mold and bacteria in the drum and door gasket cause musty odors that transfer to laundry. Front-loader gasket mold requires professional cleaning or gasket replacement.",
  },
  {
    id: "appliances-garbage-disposal-clean",
    title: "Clean Garbage Disposal",
    category: "appliances",
    description:
      "Monthly: grind a few ice cubes then flush with water and a lemon half. Scrub the underside of the rubber splash guard with a bottle brush — this is the primary odor source. Avoid grease, fibrous vegetables, and starchy foods in the disposal.",
    intervalType: "months",
    intervalValue: 1,
    diyFriendly: true,
    estimatedMinutes: 10,
    tags: ["appliances"],
    consequenceIfSkipped:
      "Persistent odors from decomposing food in the grinding chamber and on the splash guard. Grease accumulation can eventually cause drain line blockage.",
  },
  {
    id: "appliances-refrigerator-gasket",
    title: "Inspect Refrigerator Door Gasket",
    category: "appliances",
    description:
      "Test the door gasket seal by closing a dollar bill across the gasket — you should feel resistance when pulling it out. A leaking gasket forces continuous compressor operation and allows warm air infiltration that promotes condensation and mold.",
    intervalType: "months",
    intervalValue: 12,
    diyFriendly: true,
    estimatedMinutes: 15,
    tags: ["appliances", "energy"],
    consequenceIfSkipped:
      "A failed gasket causes continuous compressor operation, higher electricity use, internal condensation, and potential food safety issues from inconsistent temperatures.",
  },
  {
    id: "appliances-oven-range-clean",
    title: "Clean Oven and Gas Burners",
    category: "appliances",
    description:
      "Deep clean oven interior every 3–6 months using self-clean cycle or oven cleaner. For gas ranges, soak burner caps and clean clogged ports with a toothpick annually. Yellow or uneven flames indicate clogged ports and incomplete combustion.",
    intervalType: "months",
    intervalValue: 6,
    diyFriendly: true,
    estimatedMinutes: 60,
    tags: ["appliances", "safety", "fire"],
    consequenceIfSkipped:
      "Grease buildup inside the oven is a fire hazard. Clogged gas burner ports produce uneven combustion and increased CO output.",
  },

  // ─── SEASONAL ─────────────────────────────────────────────────────────────

  {
    id: "seasonal-ac-startup",
    title: "Spring A/C Startup Walkthrough",
    category: "seasonal",
    description:
      "Before the first cooling demand: remove any condenser cover, clear vegetation, flush condensate drain, replace air filter, and run the system to confirm cooling. Schedule professional tune-up if not already done.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "spring",
    diyFriendly: true,
    estimatedMinutes: 30,
    tags: ["seasonal", "hvac", "energy"],
    consequenceIfSkipped:
      "Undetected winter damage or failed components cause cooling failure on the first hot day, often with a multi-week wait for service.",
  },
  {
    id: "seasonal-fall-heating-prep",
    title: "Fall Heating Season Preparation",
    category: "seasonal",
    description:
      "Transition the home for winter: service furnace, replace filter, reverse ceiling fans to clockwise, inspect door seals and weatherstripping, service whole-home humidifier, and confirm chimney inspection is scheduled.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "fall",
    diyFriendly: true,
    estimatedMinutes: 60,
    tags: ["seasonal", "hvac", "energy"],
    consequenceIfSkipped:
      "Missed heating prep compounds multiple failure risks simultaneously: heating system failures, air infiltration energy losses, and safety hazards.",
  },
  {
    id: "seasonal-full-winterization",
    title: "Winterize the Home (Freeze Protection)",
    category: "seasonal",
    description:
      "Before the first hard freeze: disconnect garden hoses, winterize hose bibs, drain and blow out irrigation system, shut down pool equipment, and remove or cover window A/C units. Freeze damage to plumbing is entirely preventable.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "fall",
    diyFriendly: true,
    estimatedMinutes: 120,
    tags: ["seasonal", "plumbing", "water"],
    consequenceIfSkipped:
      "Frozen pipes burst when water expands. Damage ranges from localized pipe repairs ($400–$1,500) to extensive water damage from pipes inside walls ($5,000–$30,000+).",
  },
  {
    id: "seasonal-spring-exterior-walkthrough",
    title: "Spring Exterior Inspection Walkthrough",
    category: "seasonal",
    description:
      "After the final frost, walk the full exterior: inspect roof, gutters, siding, foundation, driveway, and deck for winter damage. Open irrigation system, reinstall screens, and confirm exterior lighting. Identifies winter damage before spring rain worsens it.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "spring",
    diyFriendly: true,
    estimatedMinutes: 60,
    tags: ["seasonal", "exterior", "structural"],
    consequenceIfSkipped:
      "Winter damage to exterior surfaces discovered late in spring means months of water infiltration before repairs are made.",
  },
  {
    id: "seasonal-chimney-service",
    title: "Chimney Inspection and Cleaning",
    category: "seasonal",
    description:
      "Schedule a CSIA-certified chimney sweep for annual inspection and cleaning before the first fire of the season. Creosote buildup causes ~25,000 chimney fires per year (CSIA). Also inspect the chimney cap and firebox mortar.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "fall",
    diyFriendly: false,
    estimatedMinutes: 90,
    tags: ["seasonal", "safety", "fire"],
    consequenceIfSkipped:
      "Creosote buildup leads to chimney fires that can reach 2,000°F, potentially igniting the home's framing through cracks in the mortar.",
    optional: true,
  },
  {
    id: "seasonal-generator-exercise",
    title: "Exercise Generator Under Load",
    category: "seasonal",
    description:
      "Run the portable or standby generator under load for 30 minutes quarterly. Check oil level and condition. Use fuel stabilizer in portable generators stored >30 days. Stale fuel is the leading cause of generator failure in emergencies.",
    intervalType: "months",
    intervalValue: 3,
    diyFriendly: true,
    estimatedMinutes: 45,
    tags: ["seasonal", "safety"],
    consequenceIfSkipped:
      "Generator fails to start during a power outage. Stale fuel gums the carburetor; old oil allows engine damage under load.",
    optional: true,
  },
  {
    id: "seasonal-smoke-co-battery-fall",
    title: "Replace Smoke and CO Detector Batteries (Fall)",
    category: "seasonal",
    description:
      "Use the fall daylight saving time change as an annual reminder to replace all smoke and CO detector batteries. This ensures detectors are fully charged heading into heating season, when CO and fire risks are highest.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "fall",
    diyFriendly: true,
    estimatedMinutes: 20,
    tags: ["seasonal", "safety", "fire"],
    consequenceIfSkipped:
      "Detector batteries die during the highest-risk season for fire and CO exposure, leaving the home unprotected.",
  },
  {
    id: "seasonal-tree-trimming",
    title: "Trim Trees Near the Home",
    category: "seasonal",
    description:
      "Have an ISA Certified Arborist remove or trim branches within 10 feet of the roofline and any structurally compromised branches over the home. Pre-storm tree assessment in hurricane/tornado regions. Most tree failures show warning signs.",
    intervalType: "months",
    intervalValue: 24,
    diyFriendly: false,
    estimatedMinutes: 180,
    tags: ["seasonal", "safety", "structural", "exterior"],
    consequenceIfSkipped:
      "Overhanging or structurally compromised branches cause significant roof and property damage when they fall during storms.",
  },

  // ─── LAWN & LANDSCAPE ─────────────────────────────────────────────────────

  {
    id: "lawn-fertilization",
    title: "Fertilize Lawn",
    category: "lawn",
    description:
      "Apply slow-release nitrogen fertilizer based on grass type: cool-season grasses primarily in fall (September–October) and spring; warm-season grasses in late spring through summer. Base rates on a soil test for best results.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "fall",
    diyFriendly: true,
    estimatedMinutes: 60,
    tags: ["lawn"],
    consequenceIfSkipped:
      "Underfertilized turf thins over 2–3 seasons, creating openings for weed infestation that requires expensive control programs to resolve.",
  },
  {
    id: "lawn-aeration",
    title: "Core Aerate Lawn",
    category: "lawn",
    description:
      "Use a core aerator (pull plugs, not spike aerate) to relieve soil compaction and improve water and fertilizer penetration. Cool-season grasses: early fall. Warm-season grasses: late spring. Combine with overseeding for maximum benefit.",
    intervalType: "months",
    intervalValue: 12,
    diyFriendly: true,
    estimatedMinutes: 120,
    tags: ["lawn"],
    consequenceIfSkipped:
      "Progressive soil compaction reduces root depth and drought tolerance, thinning the turf and increasing weed and crabgrass encroachment over 3–5 years.",
  },
  {
    id: "lawn-overseeding",
    title: "Overseed Thin Lawn Areas",
    category: "lawn",
    description:
      "Broadcast grass seed over thin or bare areas immediately after core aeration for best soil contact. Consistent overseeding maintains dense turf that naturally suppresses weeds. Cool-season: late summer/fall. Warm-season: late spring.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "fall",
    diyFriendly: true,
    estimatedMinutes: 60,
    tags: ["lawn"],
    consequenceIfSkipped:
      "Thinning turf gives way to weeds and bare soil, creating a self-reinforcing decline that requires expensive restoration.",
  },
  {
    id: "lawn-irrigation-startup",
    title: "Irrigation System Spring Startup",
    category: "lawn",
    description:
      "Slowly open the main irrigation valve, then activate and walk each zone to inspect for broken heads, misaligned sprinklers, and valve leaks. Repair any damage before setting the seasonal watering schedule.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "spring",
    diyFriendly: true,
    estimatedMinutes: 60,
    tags: ["lawn", "water", "seasonal"],
    consequenceIfSkipped:
      "Broken heads from winter freeze or mower strikes waste thousands of gallons per week and cause dry patches or waterlogged areas that damage turf and plants.",
    optional: true,
  },
  {
    id: "lawn-irrigation-shutdown",
    title: "Irrigation System Fall Shutdown and Blowout",
    category: "lawn",
    description:
      "Turn off the irrigation controller, close the main supply valve, and blow out all zones with compressed air (requires 20+ CFM compressor) to evacuate water before freezing. Professional blowout ($75–$125) is recommended for most homeowners.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "fall",
    diyFriendly: false,
    estimatedMinutes: 60,
    tags: ["lawn", "water", "seasonal"],
    consequenceIfSkipped:
      "Water left in lines freezes and cracks pipes, fittings, and the backflow preventer — repairs typically run $500–$2,000.",
    optional: true,
  },
  {
    id: "lawn-pre-emergent-herbicide",
    title: "Apply Pre-Emergent Herbicide (Crabgrass Prevention)",
    category: "lawn",
    description:
      "Apply pre-emergent herbicide in spring when soil temperature reaches 50°F at 2-inch depth (often when forsythia blooms). This 2–3 week window is the only effective time to prevent crabgrass germination. Missing it means reactive control all season.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "spring",
    diyFriendly: true,
    estimatedMinutes: 45,
    tags: ["lawn", "pest"],
    consequenceIfSkipped:
      "Crabgrass establishes in thinning turf areas and is nearly impossible to control without pre-emergent herbicide. Requires expensive multi-year restoration.",
  },
  {
    id: "lawn-backflow-preventer-test",
    title: "Irrigation Backflow Preventer Annual Test",
    category: "lawn",
    description:
      "Have the irrigation system's backflow preventer tested annually by a licensed backflow tester. Required by code in most municipalities. Prevents irrigation water (with fertilizer and pesticide residue) from contaminating the home's drinking water supply.",
    intervalType: "months",
    intervalValue: 12,
    diyFriendly: false,
    estimatedMinutes: 30,
    tags: ["lawn", "water", "safety"],
    consequenceIfSkipped:
      "A failed backflow preventer allows contaminated irrigation water to siphon into the potable water supply — a serious health hazard and code violation.",
    optional: true,
  },
  {
    id: "lawn-grub-control",
    title: "Apply Preventive Grub Control",
    category: "lawn",
    description:
      "Apply preventive grub control (imidacloprid or chlorantraniliprole-based) in late spring to early summer, before grubs hatch. Grub damage kills turf in patches in late summer and attracts skunks and birds that dig up the lawn.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "summer",
    diyFriendly: true,
    estimatedMinutes: 45,
    tags: ["lawn", "pest"],
    consequenceIfSkipped:
      "Grub feeding on grass roots causes large dead patches in August–September. Secondary predator damage (skunks, raccoons, crows digging for grubs) compounds turf damage and is difficult to reverse.",
    optional: true,
  },
];

/**
 * Helper: return all catalog items for a given category.
 */
export function getCatalogByCategory(category: MaintenanceCategory): MaintenanceCatalogItem[] {
  return MAINTENANCE_CATALOG.filter((item) => item.category === category);
}

/**
 * Helper: return all non-optional catalog items (universally applicable tasks).
 */
export function getUniversalCatalogItems(): MaintenanceCatalogItem[] {
  return MAINTENANCE_CATALOG.filter((item) => !item.optional);
}

/**
 * Helper: return all catalog items that carry a given tag.
 */
export function getCatalogByTag(tag: string): MaintenanceCatalogItem[] {
  return MAINTENANCE_CATALOG.filter((item) => item.tags.includes(tag));
}

/**
 * Helper: return all safety-critical items (Tier 1 — skip at serious risk).
 */
export function getSafetyCriticalItems(): MaintenanceCatalogItem[] {
  return getCatalogByTag("safety")
    .concat(getCatalogByTag("fire"))
    .filter((item, index, self) => self.findIndex((i) => i.id === item.id) === index);
}
