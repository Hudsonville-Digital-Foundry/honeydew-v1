import type { IntervalType, Season } from "../types/care-plans";

export interface CarePlanPresetMaterial {
  name: string;
  brand?: string;
  quantity?: number;
  unit?: string;
  notes?: string;
}

export interface CarePlanPresetStep {
  order: number;
  title: string;
  description: string;
  intervalType: IntervalType;
  intervalValue: number;
  season?: Season;
  estimatedMinutes?: number;
  needsPlant: boolean;
  category?: string;
  materials?: CarePlanPresetMaterial[];
}

export interface CarePlanPreset {
  slug: string;
  name: string;
  description: string;
  category: string;
  applicableZonesMin?: number;
  applicableZonesMax?: number;
  steps: CarePlanPresetStep[];
}

export const CARE_PLAN_PRESETS: CarePlanPreset[] = [
  {
    slug: "scotts-4-step-lawn",
    name: "Scotts 4-Step Lawn Program",
    description:
      "The classic four-application Scotts annual program: pre-emergent in early spring, weed control in late spring, summer protection, and fall winterizer.",
    category: "lawn",
    applicableZonesMin: 3,
    applicableZonesMax: 8,
    steps: [
      {
        order: 1,
        title: "Apply Step 1 — Crabgrass Preventer + Lawn Food",
        description:
          "Apply Scotts Turf Builder Halts Crabgrass Preventer with Lawn Food when forsythia bushes start blooming and before crabgrass germinates (soil temps 50-55°F). Spread evenly across the entire lawn with a broadcast spreader.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "spring",
        estimatedMinutes: 60,
        needsPlant: true,
        category: "fertilize",
        materials: [
          {
            name: "Scotts Turf Builder Halts Crabgrass Preventer with Lawn Food",
            brand: "Scotts",
          },
        ],
      },
      {
        order: 2,
        title: "Apply Step 2 — Weed Control + Lawn Food",
        description:
          "Apply 4-6 weeks after Step 1 when weeds are actively growing. Apply to a damp lawn so the granules stick to weed leaves, and don't mow for a couple of days afterward.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "spring",
        estimatedMinutes: 60,
        needsPlant: true,
        category: "fertilize",
        materials: [{ name: "Scotts Turf Builder Weed & Feed", brand: "Scotts" }],
      },
      {
        order: 3,
        title: "Apply Step 3 — SummerGuard Lawn Food with Insect Control",
        description:
          "Apply in early summer to feed and protect against surface-feeding insects and heat stress. Water in within 24 hours of application.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "summer",
        estimatedMinutes: 60,
        needsPlant: true,
        category: "fertilize",
        materials: [{ name: "Scotts Turf Builder SummerGuard", brand: "Scotts" }],
      },
      {
        order: 4,
        title: "Apply Step 4 — WinterGuard Fall Lawn Food",
        description:
          "Apply 6-8 weeks before the ground freezes to build strong roots heading into winter. This is the most important feeding of the year for cool-season grasses.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "fall",
        estimatedMinutes: 60,
        needsPlant: true,
        category: "fertilize",
        materials: [{ name: "Scotts Turf Builder WinterGuard", brand: "Scotts" }],
      },
    ],
  },
  {
    slug: "cool-season-lawn-northern",
    name: "Cool-Season Lawn Care — Northern States",
    description:
      "Generic care program for cool-season grasses (Kentucky bluegrass, fescue, ryegrass) in northern climates.",
    category: "lawn",
    applicableZonesMin: 3,
    applicableZonesMax: 6,
    steps: [
      {
        order: 1,
        title: "Spring fertilizer",
        description:
          "Apply a balanced slow-release fertilizer once the grass is actively growing and you've mowed twice. Aim for about 0.5-1 lb of nitrogen per 1,000 sq ft.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "spring",
        estimatedMinutes: 45,
        needsPlant: true,
        category: "fertilize",
      },
      {
        order: 2,
        title: "Pre-emergent crabgrass control",
        description:
          "Apply a pre-emergent herbicide when soil temperatures hit 50-55°F (forsythia in bloom) to prevent crabgrass germination. Do not apply if you plan to overseed within 12 weeks.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "spring",
        estimatedMinutes: 45,
        needsPlant: true,
        category: "fertilize",
      },
      {
        order: 3,
        title: "Late-summer / early-fall fertilizer",
        description:
          "Feed the lawn in late August or early September as cool-season grasses come out of summer dormancy. This is the most important feeding for root development.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "fall",
        estimatedMinutes: 45,
        needsPlant: true,
        category: "fertilize",
      },
      {
        order: 4,
        title: "Core aeration (alternate years)",
        description:
          "Pull cores from the lawn to relieve compaction and improve water and nutrient penetration. Best done in early fall when grass is actively growing and can recover quickly.",
        intervalType: "seasonal",
        intervalValue: 2,
        season: "fall",
        estimatedMinutes: 120,
        needsPlant: true,
        category: "aerate",
      },
      {
        order: 5,
        title: "Overseeding (alternate years)",
        description:
          "Overseed thin areas with a quality cool-season seed blend right after aeration so seed-to-soil contact is maximized. Keep the surface moist for 2-3 weeks until germination.",
        intervalType: "seasonal",
        intervalValue: 2,
        season: "fall",
        estimatedMinutes: 90,
        needsPlant: true,
        category: "other",
      },
      {
        order: 6,
        title: "Late-fall winterizer",
        description:
          "Apply a winterizer fertilizer 2-4 weeks before the ground freezes — typically late October or November. This stores energy in the roots for a strong spring greenup.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "fall",
        estimatedMinutes: 45,
        needsPlant: true,
        category: "fertilize",
      },
    ],
  },
  {
    slug: "warm-season-lawn-southern",
    name: "Warm-Season Lawn Care — Southern States",
    description:
      "Care program for warm-season grasses (Bermuda, Zoysia, St. Augustine, Centipede).",
    category: "lawn",
    applicableZonesMin: 7,
    applicableZonesMax: 11,
    steps: [
      {
        order: 1,
        title: "Spring greenup fertilizer",
        description:
          "Wait until the lawn has fully greened up (typically late April through May) before the first feeding. Apply a balanced fertilizer to fuel active growth.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "spring",
        estimatedMinutes: 45,
        needsPlant: true,
        category: "fertilize",
      },
      {
        order: 2,
        title: "Early-summer feeding",
        description:
          "Apply a nitrogen-rich fertilizer in early-to-mid summer to support peak growth. Water in thoroughly to avoid leaf burn.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "summer",
        estimatedMinutes: 45,
        needsPlant: true,
        category: "fertilize",
      },
      {
        order: 3,
        title: "Late-summer feeding",
        description:
          "Apply another round of fertilizer in late July or August to keep the lawn dense and crowd out weeds through the hottest stretch.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "summer",
        estimatedMinutes: 45,
        needsPlant: true,
        category: "fertilize",
      },
      {
        order: 4,
        title: "Pre-winter potassium boost",
        description:
          "Apply a high-potassium (low-nitrogen) fertilizer in early fall to harden the lawn for winter dormancy and improve cold tolerance.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "fall",
        estimatedMinutes: 45,
        needsPlant: true,
        category: "fertilize",
      },
    ],
  },
  {
    slug: "pool-open-close",
    name: "Pool Open / Close",
    description:
      "Spring opening and fall winterization for an in-ground or above-ground pool.",
    category: "pool",
    steps: [
      {
        order: 1,
        title: "Spring pool opening",
        description:
          "Remove the cover, reconnect equipment, refill to the proper level, shock the water, and run the filter continuously until the water clears. Test and balance pH, alkalinity, and chlorine before swimming.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "spring",
        estimatedMinutes: 240,
        needsPlant: false,
        category: "service",
      },
      {
        order: 2,
        title: "Fall pool closing / winterization",
        description:
          "Balance the water chemistry, lower the level below the skimmer, blow out the lines, add winterizing chemicals, and install the cover before the first hard freeze.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "fall",
        estimatedMinutes: 240,
        needsPlant: false,
        category: "service",
      },
    ],
  },
  {
    slug: "furnace-hvac-seasonal",
    name: "Furnace / HVAC Seasonal Service",
    description:
      "Filter changes plus spring AC and fall furnace tune-ups to keep heating and cooling running efficiently.",
    category: "hvac",
    steps: [
      {
        order: 1,
        title: "Replace HVAC filter",
        description:
          "Swap in a fresh air filter every two months (more often if you have pets or run the system heavily). A clean filter improves airflow, energy efficiency, and indoor air quality.",
        intervalType: "months",
        intervalValue: 2,
        estimatedMinutes: 10,
        needsPlant: false,
        category: "hvac",
      },
      {
        order: 2,
        title: "Spring AC tune-up",
        description:
          "Have a technician inspect refrigerant levels, clean the condenser coil, check electrical connections, and verify the system is ready for cooling season.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "spring",
        estimatedMinutes: 90,
        needsPlant: false,
        category: "service",
      },
      {
        order: 3,
        title: "Fall furnace tune-up",
        description:
          "Have a technician inspect the heat exchanger, burners, and ignition; clean components; and confirm safe operation before heating season starts.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "fall",
        estimatedMinutes: 90,
        needsPlant: false,
        category: "service",
      },
    ],
  },
  {
    slug: "sprinkler-spring-fall",
    name: "Sprinkler System Spring/Fall",
    description:
      "Spring startup and fall blowout for an in-ground irrigation system.",
    category: "lawn",
    applicableZonesMin: 3,
    applicableZonesMax: 8,
    steps: [
      {
        order: 1,
        title: "Spring de-winterization",
        description:
          "Slowly recharge the system, walk every zone to check for broken heads or leaks, and adjust spray patterns and run times for the season.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "spring",
        estimatedMinutes: 90,
        needsPlant: false,
        category: "service",
      },
      {
        order: 2,
        title: "Fall winterization",
        description:
          "Shut off the water supply and use compressed air to blow out every zone before the first hard freeze. Skipping this can crack pipes, valves, and backflow preventers.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "fall",
        estimatedMinutes: 90,
        needsPlant: false,
        category: "service",
      },
    ],
  },
  {
    slug: "vegetable-garden-annual",
    name: "Vegetable Garden Bed — Annual Cycle",
    description:
      "A full-season cycle for a vegetable garden bed: prep, plant, mulch, feed, and put it to bed.",
    category: "garden_bed",
    steps: [
      {
        order: 1,
        title: "Spring soil prep & amendment",
        description:
          "Loosen the top 8-10 inches of soil, work in 2-3 inches of compost, and test pH. Amend with lime or sulfur as needed before planting.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "spring",
        estimatedMinutes: 120,
        needsPlant: true,
        category: "other",
      },
      {
        order: 2,
        title: "Plant warm-season crops",
        description:
          "Once your last frost date has passed and soil is at least 60°F, transplant warm-season crops like tomatoes, peppers, squash, and beans. Water deeply after planting.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "spring",
        estimatedMinutes: 120,
        needsPlant: true,
        category: "other",
      },
      {
        order: 3,
        title: "Apply summer mulch",
        description:
          "Spread 2-3 inches of straw or shredded-leaf mulch around plants once the soil has warmed. This conserves moisture, moderates soil temperature, and suppresses weeds.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "summer",
        estimatedMinutes: 60,
        needsPlant: true,
        category: "other",
      },
      {
        order: 4,
        title: "Mid-season feeding",
        description:
          "Side-dress heavy feeders (tomatoes, peppers, squash) with compost or a balanced organic fertilizer mid-summer to keep production strong.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "summer",
        estimatedMinutes: 30,
        needsPlant: true,
        category: "fertilize",
      },
      {
        order: 5,
        title: "Fall cleanup & cover crop",
        description:
          "Pull spent plants, compost healthy debris, and sow a cover crop (clover, vetch, or winter rye) to protect and rebuild the soil over winter.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "fall",
        estimatedMinutes: 120,
        needsPlant: true,
        category: "other",
      },
    ],
  },
  {
    slug: "gutter-cleaning-seasonal",
    name: "Gutter Cleaning Seasonal",
    description:
      "Clear gutters and downspouts twice a year to prevent overflow, ice dams, and water damage to the home.",
    category: "exterior",
    steps: [
      {
        order: 1,
        title: "Spring gutter clean & inspection",
        description:
          "Clear winter debris from gutters and downspouts, flush with a hose, and inspect for sagging sections, loose fasteners, or separated seams. Address any damage before storm season.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "spring",
        estimatedMinutes: 90,
        needsPlant: false,
        category: "exterior",
      },
      {
        order: 2,
        title: "Fall gutter clean post-leaf-drop",
        description:
          "After the last leaves have fallen, clear all gutters and downspouts and confirm water drains freely well away from the foundation. Critical for preventing winter ice dams.",
        intervalType: "seasonal",
        intervalValue: 1,
        season: "fall",
        estimatedMinutes: 90,
        needsPlant: false,
        category: "exterior",
      },
    ],
  },
];

export function getPresetBySlug(slug: string): CarePlanPreset | undefined {
  return CARE_PLAN_PRESETS.find((p) => p.slug === slug);
}

export function listPresets(filter?: { category?: string; zone?: number }): CarePlanPreset[] {
  return CARE_PLAN_PRESETS.filter((p) => {
    if (filter?.category && p.category !== filter.category) return false;
    if (filter?.zone !== undefined) {
      if (p.applicableZonesMin !== undefined && filter.zone < p.applicableZonesMin) return false;
      if (p.applicableZonesMax !== undefined && filter.zone > p.applicableZonesMax) return false;
    }
    return true;
  });
}
