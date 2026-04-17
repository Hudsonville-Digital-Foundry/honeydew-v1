import type { ClimateBucket, Season } from "../enums";

export interface SeasonalTask {
  season: Season;
  climateBuckets: (ClimateBucket | "universal")[];
  title: string;
  description: string;
  why: string;
}

export function zoneToBucket(zone: string): ClimateBucket {
  const num = Number.parseInt(zone, 10);
  if (num <= 4) return "cold";
  if (num <= 7) return "temperate";
  if (num <= 9) return "warm";
  return "hot";
}

export function getCurrentSeason(): Season {
  const month = new Date().getMonth();
  if (month >= 2 && month <= 4) return "spring";
  if (month >= 5 && month <= 7) return "summer";
  if (month >= 8 && month <= 10) return "fall";
  return "winter";
}

export function getSeasonalTasks(season: Season, climateZone: string | null): SeasonalTask[] {
  const bucket = climateZone ? zoneToBucket(climateZone) : null;
  return SEASONAL_GUIDES.filter((task) => {
    if (task.season !== season) return false;
    if (!bucket) return task.climateBuckets.includes("universal");
    return task.climateBuckets.includes(bucket) || task.climateBuckets.includes("universal");
  });
}

export const SEASONAL_GUIDES: SeasonalTask[] = [
  // ── SPRING ──────────────────────────────────────────────────────────────────
  {
    season: "spring",
    climateBuckets: ["cold", "temperate"],
    title: "Inspect roof for winter damage",
    description:
      "Walk the perimeter and use binoculars to check for missing, cracked, or lifted shingles. Look for damaged flashing around chimneys, vents, and skylights. Check inside the attic for daylight, water stains, or sagging decking.",
    why: "Freeze-thaw cycles can pop nails, crack shingles, and loosen flashing. Catching damage in spring prevents leaks during summer storms.",
  },
  {
    season: "spring",
    climateBuckets: ["universal"],
    title: "Service the air conditioning system",
    description:
      "Replace the air filter, clean the outdoor condenser coils with a hose, clear any debris from around the unit, and straighten any bent fins. Schedule a professional tune-up if the system hasn't been serviced in over a year.",
    why: "A dirty condenser can reduce efficiency by up to 30%. Servicing before peak season avoids long waits for HVAC technicians in summer.",
  },
  {
    season: "spring",
    climateBuckets: ["universal"],
    title: "Check exterior drainage and grading",
    description:
      "Walk around the foundation after a heavy rain. The ground should slope away from the house at least 6 inches over the first 10 feet. Regrade low spots with fill dirt and re-seed as needed. Clear any debris from window wells.",
    why: "Poor grading is a leading cause of basement water intrusion. Spring rains quickly reveal drainage problems before summer dry spells hide them.",
  },
  {
    season: "spring",
    climateBuckets: ["universal"],
    title: "Test smoke and carbon monoxide detectors",
    description:
      "Press the test button on every unit. Replace batteries in battery-powered detectors regardless of indicator status. Replace any unit that is 10 years old or older (smoke) or 5–7 years old (CO). Verify you have working detectors on every level and outside each sleeping area.",
    why: "Detector failures are most commonly discovered during an emergency. Twice-yearly testing keeps every sensor reliable year-round.",
  },
  {
    season: "spring",
    climateBuckets: ["warm", "hot"],
    title: "Inspect for termite and pest activity",
    description:
      "Look for mud tubes along the foundation, hollow-sounding wood, or piles of frass (sawdust-like droppings) near baseboards and windowsills. Check crawl spaces and attic for evidence of rodents or insect nesting. Schedule a professional inspection if activity is suspected.",
    why: "Termite swarm season typically peaks in spring in warm and hot climates. Early detection can save tens of thousands of dollars in structural repairs.",
  },
  {
    season: "spring",
    climateBuckets: ["cold", "temperate"],
    title: "Reconnect and test outdoor water systems",
    description:
      "Slowly open the main shutoff valve for outdoor faucets and check each hose bib for leaks caused by winter freezing. Inspect irrigation zones one at a time for broken heads, cracked lines, and controller programming. Flush the system before connecting drip emitters.",
    why: "Pipes that cracked over winter will lose significant water before a broken line is noticed, and freeze damage to irrigation heads is common.",
  },
  {
    season: "spring",
    climateBuckets: ["universal"],
    title: "Clean gutters and downspouts",
    description:
      "Remove all debris from gutters by hand or with a blower. Flush with a garden hose and watch for leaks at seams and end caps. Make sure downspouts discharge at least 4 feet from the foundation and that splash blocks direct water away from the house.",
    why: "Clogged gutters force water over the edge and against the fascia and foundation. Spring cleaning removes the debris that accumulated from fall leaf drop and winter storms.",
  },
  {
    season: "spring",
    climateBuckets: ["cold", "temperate"],
    title: "Test and clean the sump pump",
    description:
      "Pour a bucket of water into the sump pit to confirm the float triggers the pump and it discharges fully. Clean the pit of silt and debris. Inspect the discharge line to confirm it isn't frozen or blocked. Consider a battery backup if not already installed.",
    why: "Spring snow melt and rain create peak groundwater conditions. A failed sump pump can flood a basement in hours during a heavy storm.",
  },

  // ── SUMMER ──────────────────────────────────────────────────────────────────
  {
    season: "summer",
    climateBuckets: ["cold", "temperate"],
    title: "Seal driveway and walkway cracks",
    description:
      "Clean cracks wider than ¼ inch with a wire brush and compressed air, then fill with a polyurethane or asphalt crack filler. Apply a driveway sealer to asphalt surfaces every 3–5 years. Allow 48 hours to cure before use.",
    why: "Summer is the ideal time for sealants to cure fully. Sealing cracks before winter prevents water infiltration that expands and widens cracks through freeze-thaw cycles.",
  },
  {
    season: "summer",
    climateBuckets: ["universal"],
    title: "Deep clean the dryer vent",
    description:
      "Disconnect the dryer from the wall, remove the duct, and use a long-handled dryer vent brush to clean lint from the full length of the duct and the exterior cap. Confirm the exterior flap opens freely and isn't obstructed by a bird nest.",
    why: "Clogged dryer vents cause approximately 2,900 house fires annually in the US. Lint accumulates quickly and is highly flammable.",
  },
  {
    season: "summer",
    climateBuckets: ["hot"],
    title: "Inspect and replace weatherstripping on doors and windows",
    description:
      "Check all exterior door weatherstripping by holding a piece of paper in the closed door — if it slides out easily, the seal is inadequate. Replace foam or felt strips with EPDM rubber for longevity. Check window glazing compound for cracks and re-glaze as needed.",
    why: "In hot climates, air conditioning can account for 70% of summer energy bills. Poor door and window seals can increase cooling costs by 10–15%.",
  },
  {
    season: "summer",
    climateBuckets: ["universal"],
    title: "Inspect and clean deck or patio surfaces",
    description:
      "Check wood decks for soft or spongy boards, protruding nails, and loose railings. Apply a water-repellent stain or sealer if water no longer beads on the surface. For concrete patios, seal cracks and apply a penetrating concrete sealer to prevent staining and spalling.",
    why: "Summer is the peak season for deck use. Structural problems are easier to spot and repair in dry weather, and sealants need warm temperatures to cure properly.",
  },
  {
    season: "summer",
    climateBuckets: ["universal"],
    title: "Flush and inspect the water heater",
    description:
      "Connect a garden hose to the drain valve and flush 2–3 gallons to remove sediment from the bottom of the tank. Test the pressure relief valve by briefly lifting the lever — water should flow and stop cleanly. Check the anode rod annually if the heater is more than 3 years old.",
    why: "Sediment buildup reduces heating efficiency and can shorten tank life by years. A failing pressure relief valve is a safety hazard.",
  },
  {
    season: "summer",
    climateBuckets: ["warm", "hot"],
    title: "Inspect attic ventilation and insulation",
    description:
      "On a hot day, enter the attic in the early afternoon. The temperature should not exceed outdoor temperature by more than 10–20°F with proper ventilation. Check that soffit vents are clear of insulation, ridge vents are unobstructed, and all duct connections are sealed.",
    why: "An overheated attic in warm and hot climates dramatically increases cooling loads and can shorten roof shingle life by years through heat degradation from below.",
  },

  // ── FALL ────────────────────────────────────────────────────────────────────
  {
    season: "fall",
    climateBuckets: ["cold", "temperate"],
    title: "Winterize outdoor faucets and irrigation",
    description:
      "Shut off the dedicated isolation valve for each exterior hose bib, then open the bib to drain residual water. For in-ground irrigation systems, hire a professional to blow out the lines with compressed air or use the manual drain valves. Disconnect and store garden hoses.",
    why: "Water left in pipes and valves expands when it freezes and can crack fittings, split pipes, or destroy backflow preventers — repairs cost far more than winterization.",
  },
  {
    season: "fall",
    climateBuckets: ["cold", "temperate"],
    title: "Reverse ceiling fans for winter circulation",
    description:
      "Set all ceiling fans to run clockwise at low speed. This pushes warm air that has risen to the ceiling back down along the walls without creating a wind-chill effect. Most fans have a direction switch on the motor housing.",
    why: "Warm air naturally stratifies at the ceiling. Reversing the fan in winter can reduce heating costs by 5–15% by redistributing that heat to the living space.",
  },
  {
    season: "fall",
    climateBuckets: ["universal"],
    title: "Clean gutters after leaf drop",
    description:
      "Wait until trees in your area have fully dropped their leaves — typically mid-to-late fall — then do a thorough gutter cleaning. Flush with a hose and confirm all downspouts are clear. Install gutter guards if repeated clogging is a problem.",
    why: "Gutters clogged with leaves in winter can ice up and form ice dams that force water under shingles. Fall cleaning is the most critical gutter maintenance of the year.",
  },
  {
    season: "fall",
    climateBuckets: ["universal"],
    title: "Schedule furnace tune-up and replace filter",
    description:
      "Book an HVAC technician to inspect the heat exchanger, clean the burners, check the flue, and test safety controls. Replace the air filter before the heating season begins regardless of its apparent condition. Check that all supply and return vents are open and unobstructed.",
    why: "A cracked heat exchanger can leak carbon monoxide into living spaces — a condition that only shows up under operating conditions and requires professional detection. Fall tune-ups are booked quickly, so schedule early.",
  },
  {
    season: "fall",
    climateBuckets: ["cold", "temperate"],
    title: "Check attic insulation before heating season",
    description:
      "Look for compressed or missing insulation and areas where the ceiling joists are visible (indicating insufficient depth). The recommended level for most cold climates is R-49 to R-60 in the attic. Check that attic bypasses — around light fixtures, pipe penetrations — are air-sealed.",
    why: "Heat loss through an under-insulated attic can account for 25–30% of a home's heating cost. Adding insulation has one of the best payback periods of any home improvement.",
  },
  {
    season: "fall",
    climateBuckets: ["warm", "hot"],
    title: "Service heating system before mild-season use",
    description:
      "Even in warm and hot climates, heating systems need periodic servicing. Clean or replace the filter, test all heating zones, and schedule a professional inspection if the system hasn't been serviced in 2+ years. Check heat pump reversing valves for correct operation.",
    why: "Heating systems in warm climates sit idle for extended periods and can develop issues that aren't noticed until the first cold snap — when HVAC technicians are fully booked.",
  },
  {
    season: "fall",
    climateBuckets: ["universal"],
    title: "Test smoke and carbon monoxide detectors",
    description:
      "Press the test button on every unit. Replace batteries in all battery-powered and battery-backup detectors. With the heating season approaching, CO risk from combustion appliances increases. Make sure detectors are within 10 feet of every sleeping area.",
    why: "Carbon monoxide poisoning risk increases in fall and winter as combustion appliances are used more frequently and homes are sealed against cold. Fresh batteries and functional sensors are critical.",
  },
  {
    season: "fall",
    climateBuckets: ["cold"],
    title: "Drain and store lawn equipment for winter",
    description:
      "Run the lawn mower, string trimmer, and leaf blower until the fuel tank is empty, or add a fuel stabilizer if storing with fuel. Change the oil in the mower, clean the deck, sharpen the blade, and store equipment in a dry location.",
    why: "Ethanol-blended gasoline degrades in 30–60 days and leaves varnish deposits that clog carburetors. Properly stored equipment starts reliably in spring without expensive carburetor repairs.",
  },

  // ── WINTER ──────────────────────────────────────────────────────────────────
  {
    season: "winter",
    climateBuckets: ["cold"],
    title: "Prevent ice dams on the roof",
    description:
      "After heavy snowfall, use a roof rake to remove the bottom 3–4 feet of snow from roof edges without going on the roof. Ensure the attic is well-ventilated and insulated to keep the roof deck cold. Consider installing heat cables along eaves in problem areas.",
    why: "Ice dams form when heat escapes through the roof, melts snow, and the meltwater refreezes at the cold eaves. The backed-up water can seep under shingles and cause significant interior water damage.",
  },
  {
    season: "winter",
    climateBuckets: ["cold", "temperate"],
    title: "Protect pipes in unheated areas",
    description:
      "Insulate pipes in crawl spaces, garages, and unheated basements with foam pipe insulation. Keep cabinet doors under kitchen and bathroom sinks open during extreme cold to allow warm air to circulate. Know the location of your main water shutoff so you can act quickly if a pipe bursts.",
    why: "A burst pipe can release hundreds of gallons of water in minutes. Pipes in exterior walls, crawl spaces, and unheated garages are the most vulnerable to freezing.",
  },
  {
    season: "winter",
    climateBuckets: ["universal"],
    title: "Test and inspect the sump pump",
    description:
      "Pour water into the pit to verify the float activates the pump and it runs to completion. Check the discharge line is clear and draining away from the foundation. Test any battery backup system by unplugging the primary pump and repeating the pour test.",
    why: "Winter snowmelt and frozen ground can cause unexpected groundwater surges. A sump pump failure discovered during an active flood event is much harder and more expensive to address.",
  },
  {
    season: "winter",
    climateBuckets: ["warm", "hot"],
    title: "Trim trees and large shrubs",
    description:
      "Winter dormancy is the best time to prune most deciduous trees and shrubs. Remove dead, crossing, or structurally weak branches. Keep branches at least 6 feet from the roof line and 3 feet from the house walls. Hire a certified arborist for any work requiring climbing.",
    why: "Pruning during dormancy minimizes stress on plants and reduces the risk of transmitting disease. Removing overhanging branches reduces roof damage risk from falling limbs during winter storms.",
  },
  {
    season: "winter",
    climateBuckets: ["universal"],
    title: "Inspect and clean the fireplace and chimney",
    description:
      "Before lighting the season's first fire, inspect the firebox for cracks and the damper for smooth operation. Hire a CSIA-certified chimney sweep to clean the flue if you've burned more than a cord of wood since the last cleaning, or if you notice any creosote buildup.",
    why: "Creosote — a byproduct of wood combustion — accumulates on flue walls and is highly flammable. Chimney fires cause an estimated $125 million in property damage annually in the US.",
  },
  {
    season: "winter",
    climateBuckets: ["universal"],
    title: "Inspect and refresh exterior caulking",
    description:
      "On a dry day above 40°F, check caulking around all exterior windows, doors, penetrations (pipes, wires, vents), and where different siding materials meet. Remove any cracked or missing caulk with a utility knife and apply fresh paintable silicone or polyurethane caulk.",
    why: "Caulk failures allow water infiltration that causes rot, mold, and higher energy bills. Winter inspection catches shrinkage and cracking that occurs as temperatures drop.",
  },
  {
    season: "winter",
    climateBuckets: ["cold", "temperate"],
    title: "Check roof and attic after major storms",
    description:
      "After significant snowfall or ice storms, visually inspect the roof from the ground for signs of damage: missing shingles, sagging areas, or damaged flashing. Check the attic for new water stains or daylight. Do not walk on a snow-covered or icy roof.",
    why: "Heavy snow and ice significantly increase the load on roof structures. Early damage detection prevents a small problem from becoming a major structural or water intrusion issue.",
  },
];
