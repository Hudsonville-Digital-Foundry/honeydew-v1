// packages/core/src/data/plant-zones.ts
//
// USDA Plant Hardiness Zone data (zones 1–13) and Sunset Western Garden Book
// climate zone data (zones 1–45).
//
// USDA zone temperature ranges are the official USDA 2023 revision values.
// Sunset zone descriptions follow the Sunset Western Garden Book system.

// ─── USDA ZONES ──────────────────────────────────────────────────────────────

export interface UsdaZone {
  zone: number;
  /** [low, high] of minimum annual temperature range in °F */
  minTempF: [number, number];
  /** [low, high] of minimum annual temperature range in °C */
  minTempC: [number, number];
  /** 1–2 sentence climate description */
  description: string;
  /** 4–8 example US cities or regions */
  typicalLocations: string[];
  /** PlantType values that thrive in this zone */
  recommendedPlantTypes: string[];
  /** PlantType values that struggle in this zone */
  avoidPlantTypes: string[];
  seasonalCare: {
    spring: string[];
    summer: string[];
    fall: string[];
    winter: string[];
  };
  notes?: string;
}

export const USDA_ZONES: UsdaZone[] = [
  {
    zone: 1,
    minTempF: [-60, -50],
    minTempC: [-51, -46],
    description:
      "Extreme subarctic cold with very short growing seasons of 50–90 days. Winter temperatures regularly plunge below -50°F, and hard frosts can occur any month of the year.",
    typicalLocations: [
      "Fairbanks, AK",
      "Interior Alaska",
      "Northern Yukon Territory",
      "Barrow, AK",
    ],
    recommendedPlantTypes: ["lawn", "other"],
    avoidPlantTypes: [
      "houseplant",
      "vegetable",
      "herb",
      "fruit",
      "tree_shrub",
      "outdoor_ornamental",
    ],
    seasonalCare: {
      spring: [
        "Wait until soil temperatures reach at least 40°F before any outdoor work",
        "Start cold-hardy vegetables indoors 8–10 weeks before last frost",
        "Apply 4–6 inches of compost to garden beds as soon as soil thaws",
        "Monitor snowmelt drainage to prevent waterlogging",
        "Protect any perennials from late frost with row covers",
      ],
      summer: [
        "Take advantage of long daylight hours for rapid cool-season crop growth",
        "Water deeply but infrequently — evaporation is low",
        "Watch for aphids and other pests that flourish in cool, moist conditions",
        "Harvest cool-season crops before first fall frost arrives",
        "Direct-sow fast-maturing varieties (under 60 days to maturity)",
      ],
      fall: [
        "Begin harvest of root vegetables before ground freezes hard",
        "Mulch perennials with 6–8 inches of straw before first hard freeze",
        "Move any container plants indoors before temperatures drop below 32°F",
        "Cut back perennials after hard frost kills foliage",
        "Apply winter mulch to protect roots from freeze-thaw cycles",
      ],
      winter: [
        "Keep houseplants under grow lights with supplemental heat",
        "Monitor soil temperature if using cold frames or hoop houses",
        "Plan next season's garden and order seeds from cold-climate suppliers",
        "Check stored root vegetables for rot or desiccation",
        "Inspect stored bulbs and tubers monthly",
      ],
    },
    notes:
      "Growing is almost entirely limited to cold-hardy annuals, cool-season vegetables in protected structures, and native subarctic grasses. Permafrost may limit root depth.",
  },
  {
    zone: 2,
    minTempF: [-50, -40],
    minTempC: [-46, -40],
    description:
      "Subarctic to continental cold with winters reaching -40°F to -50°F and a growing season of roughly 90–120 days. Snow cover is reliable and insulating through winter.",
    typicalLocations: [
      "Anchorage, AK",
      "Duluth, MN",
      "International Falls, MN",
      "Bozeman, MT",
      "Northern Montana",
    ],
    recommendedPlantTypes: ["lawn", "vegetable", "herb"],
    avoidPlantTypes: ["houseplant", "fruit", "outdoor_ornamental"],
    seasonalCare: {
      spring: [
        "Begin hardening off transplants as daytime temperatures exceed 45°F",
        "Direct sow peas and spinach as soon as soil can be worked",
        "Apply balanced fertilizer to lawn areas after snow melts",
        "Prune fruit trees before bud break in late March or April",
        "Remove winter mulch from perennials gradually to prevent crown rot",
      ],
      summer: [
        "Irrigate regularly — summer rainfall is often insufficient for vegetables",
        "Fertilize heavy-feeding crops like corn and tomatoes every 3–4 weeks",
        "Hill potatoes as plants reach 8 inches tall",
        "Deadhead annuals to extend bloom through the short season",
        "Stake tall plants early against frequent summer wind events",
      ],
      fall: [
        "Dig and store tender bulbs (dahlias, gladiolus) after first frost",
        "Plant garlic in October for spring harvest",
        "Apply 3–4 inches of wood chip mulch to tree and shrub root zones",
        "Wrap young tree trunks to prevent sunscald and vole damage",
        "Collect and compost garden debris before hard freeze",
      ],
      winter: [
        "Check mulch depth on perennial beds after major snowstorms",
        "Avoid walking on frozen lawns to prevent grass crown damage",
        "Order seeds and plan succession plantings for the short season",
        "Monitor stored produce in root cellar monthly",
        "Use cold frames or hoop houses to extend harvest into early winter",
      ],
    },
    notes:
      "Reliable snow cover acts as insulation; plants with known zone 2 hardiness (like Siberian iris and many native prairie grasses) survive here better than zone rating alone suggests.",
  },
  {
    zone: 3,
    minTempF: [-40, -30],
    minTempC: [-40, -34],
    description:
      "Severe continental cold with winters reaching -30°F to -40°F and a growing season of 100–130 days. Reliable snow cover and cold winters make this zone challenging but manageable for many hardy perennials.",
    typicalLocations: [
      "Fargo, ND",
      "Bismarck, ND",
      "Rapid City, SD",
      "Missoula, MT",
      "Fairbanks suburbs, AK",
      "Northern Minnesota",
    ],
    recommendedPlantTypes: ["lawn", "vegetable", "herb", "fruit"],
    avoidPlantTypes: ["houseplant"],
    seasonalCare: {
      spring: [
        "Plant cold-tolerant crops (kale, peas, carrots) 4–6 weeks before last frost",
        "Prune winter-damaged wood from shrubs and trees",
        "Apply pre-emergent crabgrass preventer when forsythia blooms",
        "Begin lawn fertilization once soil temperatures reach 55°F",
        "Uncover strawberry beds as new growth begins",
      ],
      summer: [
        "Water lawns deeply 1 inch per week during hot spells",
        "Pinch back chrysanthemums in June and July for bushy fall bloom",
        "Harvest cool-season greens before heat causes bolting",
        "Treat for Japanese beetles if present in your area",
        "Side-dress corn and tomatoes with nitrogen fertilizer",
      ],
      fall: [
        "Plant spring bulbs (tulips, daffodils) in September–October",
        "Apply winterizer lawn fertilizer in late September",
        "Mulch perennial beds with 3–4 inches of shredded leaves",
        "Drain and store irrigation hoses and timers before freeze",
        "Cut ornamental grasses to 4–6 inches before hard frost",
      ],
      winter: [
        "Maintain bird feeders to attract beneficial insect predators",
        "Check that anti-desiccant spray is applied to broadleaf evergreens",
        "Monitor snow load on broadleaf and conifer branches",
        "Use snow as insulation — mound it around tender shrubs",
        "Start seeds indoors under lights 8–10 weeks before last frost",
      ],
    },
    notes:
      "Zone 3 is the coldest zone where many popular apple, plum, and cherry cultivars will survive with proper variety selection. Choose cultivars rated for zones 3 or 3b.",
  },
  {
    zone: 4,
    minTempF: [-30, -20],
    minTempC: [-34, -29],
    description:
      "Cold continental climate with winters to -20°F to -30°F and a growing season of 130–150 days. Many hardy perennials, shrubs, and cold-tolerant fruit trees thrive here.",
    typicalLocations: [
      "Minneapolis, MN",
      "Milwaukee, WI",
      "Burlington, VT",
      "Billings, MT",
      "Cheyenne, WY",
      "Northern New England highlands",
    ],
    recommendedPlantTypes: [
      "lawn",
      "vegetable",
      "herb",
      "fruit",
      "tree_shrub",
      "outdoor_ornamental",
    ],
    avoidPlantTypes: ["houseplant"],
    seasonalCare: {
      spring: [
        "Begin soil preparation as soon as ground thaws and drains",
        "Apply dormant oil spray to fruit trees before bud swell",
        "Plant cold-hardy annuals (snapdragons, pansies) after last frost risk passes",
        "Divide hostas, daylilies, and other perennials in early spring",
        "Test soil pH and amend as needed before planting",
      ],
      summer: [
        "Water vegetable garden 1–1.5 inches per week during dry spells",
        "Deadhead annuals and perennials to encourage continuous bloom",
        "Thin fruit on young trees to improve size and prevent branch breakage",
        "Apply organic mulch 2–3 inches deep to conserve moisture",
        "Scout for tent caterpillars and remove nests early",
      ],
      fall: [
        "Plant garlic in early October for best overwintering results",
        "Apply fall lawn fertilizer high in potassium for root development",
        "Plant spring bulbs before soil freezes solid (late October)",
        "Wrap susceptible trees (young fruit trees, Japanese maples) with burlap",
        "Prune cane fruits (raspberries, blackberries) after harvest",
      ],
      winter: [
        "Apply anti-desiccant to broadleaf evergreens after first hard freeze",
        "Shake heavy snow off evergreen branches to prevent breakage",
        "Check mulch on perennial beds after each major thaw-refreeze cycle",
        "Order seed catalogs and plan crop rotations",
        "Prune dormant fruit trees in late winter before bud break",
      ],
    },
  },
  {
    zone: 5,
    minTempF: [-20, -10],
    minTempC: [-29, -23],
    description:
      "Cold temperate climate with winters regularly reaching -10°F to -20°F and a growing season of 150–180 days. A wide range of popular garden plants are reliably hardy here.",
    typicalLocations: [
      "Chicago, IL",
      "Detroit, MI",
      "Cleveland, OH",
      "Boston, MA",
      "Denver, CO",
      "Kansas City, MO",
      "Omaha, NE",
    ],
    recommendedPlantTypes: [
      "lawn",
      "vegetable",
      "herb",
      "fruit",
      "tree_shrub",
      "outdoor_ornamental",
    ],
    avoidPlantTypes: ["houseplant"],
    seasonalCare: {
      spring: [
        "Start warm-season crops (tomatoes, peppers) indoors 6–8 weeks before last frost",
        "Apply crabgrass preventer when forsythia reaches full bloom",
        "Prune roses back to healthy wood in late March or April",
        "Divide perennial clumps before new growth exceeds 3 inches",
        "Fertilize lawns with slow-release nitrogen once soil reaches 55°F",
      ],
      summer: [
        "Water deeply 1 inch per week — more during heat waves above 90°F",
        "Pinch basil to prevent flowering and maintain leaf production",
        "Apply second application of fertilizer to tomatoes when fruit sets",
        "Stake tall perennials (delphiniums, hollyhocks) before summer storms",
        "Harvest beans and cucumbers frequently to encourage continued production",
      ],
      fall: [
        "Cut back perennials after frost but leave seed heads for wildlife",
        "Overseed thin lawn areas in early September",
        "Apply balanced fertilizer to shrubs in early September",
        "Plant spring bulbs by mid-October before ground freezes",
        "Protect tender shrubs with burlap windbreaks for first winter",
      ],
      winter: [
        "Avoid over-salting walkways near plant root zones",
        "Prune dormant deciduous trees and shrubs in late January–February",
        "Monitor stored dahlias and cannas for rot or dehydration",
        "Plan next season's bed layout and order seeds",
        "Check anti-desiccant protection on boxwood and hollies",
      ],
    },
    notes:
      "Zone 5 is the practical northern limit for many popular roses, hybrid tea roses, and stone fruit trees without significant winter protection.",
  },
  {
    zone: 6,
    minTempF: [-10, 0],
    minTempC: [-23, -18],
    description:
      "Moderate cold winters reaching -10°F to 0°F with a growing season of 165–195 days. An enormous range of garden plants thrive here, making zone 6 one of the most plant-diverse in North America.",
    typicalLocations: [
      "St. Louis, MO",
      "Columbus, OH",
      "Philadelphia, PA",
      "Baltimore, MD",
      "Louisville, KY",
      "Norfolk, VA",
      "Albuquerque, NM",
    ],
    recommendedPlantTypes: [
      "lawn",
      "vegetable",
      "herb",
      "fruit",
      "tree_shrub",
      "outdoor_ornamental",
    ],
    avoidPlantTypes: ["houseplant"],
    seasonalCare: {
      spring: [
        "Direct sow cool-season vegetables (lettuce, peas, spinach) 4–6 weeks before last frost",
        "Apply pre-emergent herbicide to lawns when soil temperature reaches 50°F",
        "Prune ornamental grasses to 4–6 inches before new growth emerges",
        "Feed early bulb foliage with liquid fertilizer as it emerges",
        "Plant bare-root roses and fruit trees before leaves break",
      ],
      summer: [
        "Mulch vegetable beds 3 inches deep to conserve moisture through August heat",
        "Succession-sow lettuce and radishes every 2–3 weeks for continuous harvest",
        "Monitor for squash vine borer in July — use row covers on zucchini",
        "Deadhead spent blooms on roses every 5–7 days for repeat flowering",
        "Water container plants daily during periods above 90°F",
      ],
      fall: [
        "Plant cool-season vegetables (kale, broccoli, chard) for fall harvest",
        "Apply lawn fertilizer in late September to build root reserves",
        "Transplant perennials and shrubs in September–October for fall root establishment",
        "Mulch rose crowns with 6–8 inches of compost after first hard freeze",
        "Collect and compost fallen leaves or use as mulch on beds",
      ],
      winter: [
        "Prune dormant fruit trees in January–February on mild days",
        "Apply dormant oil spray to fruit trees before bud break",
        "Check plant protection (burlap, mulch) after ice storms",
        "Start perennial seeds indoors under lights in February",
        "Order seeds and plan succession planting schedule",
      ],
    },
  },
  {
    zone: 7,
    minTempF: [0, 10],
    minTempC: [-18, -12],
    description:
      "Mild-to-moderate winters with lows of 0°F to 10°F and a long growing season of 180–210 days. Hot, humid summers and mild winters allow a wide variety of ornamentals, fruits, and vegetables.",
    typicalLocations: [
      "Washington, DC",
      "Atlanta, GA",
      "Memphis, TN",
      "Oklahoma City, OK",
      "Raleigh, NC",
      "Richmond, VA",
      "Little Rock, AR",
      "Dallas, TX (northern)",
    ],
    recommendedPlantTypes: [
      "lawn",
      "vegetable",
      "herb",
      "fruit",
      "tree_shrub",
      "outdoor_ornamental",
    ],
    avoidPlantTypes: ["houseplant"],
    seasonalCare: {
      spring: [
        "Start tomato and pepper transplants outdoors after last frost in mid-April",
        "Apply pre-emergent herbicide when forsythia blooms",
        "Fertilize fescue and bluegrass lawns with slow-release nitrogen in March",
        "Prune crape myrtles in late March before bud break",
        "Divide hostas, daylilies, and ornamental grasses in early spring",
      ],
      summer: [
        "Switch to warm-season lawn care — fertilize bermuda and zoysia in June",
        "Water deeply 1–2 inches per week during drought; avoid overhead watering",
        "Harvest tomatoes, cucumbers, and squash every other day at peak season",
        "Treat lawn for grubs in late July with milky spore or beneficial nematodes",
        "Deadhead roses weekly and monitor for black spot in humid weather",
      ],
      fall: [
        "Plant cool-season vegetables (broccoli, kale, spinach) in August–September",
        "Overseed fescue lawns in September–October for winter green coverage",
        "Plant spring bulbs (tulips, daffodils) in November",
        "Apply dormant fertilizer to trees and shrubs in November",
        "Mulch tender perennials (ginger, bananas) after first frost",
      ],
      winter: [
        "Protect borderline-hardy plants (camellias, gardenias) during hard freezes",
        "Prune dormant roses, fruit trees, and ornamental shrubs in January–February",
        "Monitor for scale insects on hollies and camellias",
        "Apply pre-emergent herbicide to warm-season lawns in late January",
        "Plan spring vegetable garden and order seeds for cool-season succession",
      ],
    },
    notes:
      "Zone 7 is the northern limit for many Southern favorites like crape myrtle, camellia, and fig (with protection). Summer heat and humidity require vigilant monitoring for fungal diseases.",
  },
  {
    zone: 8,
    minTempF: [10, 20],
    minTempC: [-12, -7],
    description:
      "Warm winters rarely dropping below 10°F–20°F with a growing season of 200–240 days. Hot, humid summers and mild winters support a broad mix of warm-season and cool-season plants.",
    typicalLocations: [
      "Dallas, TX",
      "Houston, TX (northern)",
      "Savannah, GA",
      "Charleston, SC",
      "Portland, OR",
      "Seattle, WA",
      "Sacramento, CA",
    ],
    recommendedPlantTypes: [
      "lawn",
      "vegetable",
      "herb",
      "fruit",
      "tree_shrub",
      "outdoor_ornamental",
    ],
    avoidPlantTypes: ["houseplant"],
    seasonalCare: {
      spring: [
        "Transplant tomatoes, peppers, and eggplant outdoors in late March",
        "Apply pre-emergent herbicide to warm-season lawns in February",
        "Fertilize bermuda grass, zoysia, and St. Augustine in April",
        "Plant summer-flowering perennials (salvia, coneflower) in April",
        "Watch for early aphid infestations on new growth",
      ],
      summer: [
        "Water lawns and gardens 1.5–2 inches per week during peak heat",
        "Harvest squash and cucumbers every 2 days to prevent over-ripening",
        "Apply 3–4 inch mulch layer around trees and shrubs for moisture retention",
        "Treat for chinch bugs in St. Augustine lawns in July–August",
        "Plant heat-tolerant bedding plants (vinca, celosia, portulaca) in May",
      ],
      fall: [
        "Begin fall vegetable garden planting in August–September",
        "Overseed or patch warm-season lawns before soil cools below 65°F",
        "Plant perennials and shrubs in fall for strong root development before spring",
        "Apply slow-release fertilizer to trees and shrubs in October",
        "Plant spring bulbs in November–December (pre-chilled tulips if needed)",
      ],
      winter: [
        "Protect citrus (in zone 8b) during hard freezes with frost cloth",
        "Continue planting cool-season vegetables through December in mild winters",
        "Prune dormant deciduous trees in January",
        "Monitor camellias and gardenias for scale and sooty mold",
        "Apply pre-emergent herbicide for cool-season weeds in late February",
      ],
    },
    notes:
      "Zone 8 spans two very different climates: the humid Southeast (TX, GA, SC) and the mild Pacific Northwest (OR, WA). Seasonal timing for the two regions differs significantly despite the same USDA zone designation.",
  },
  {
    zone: 9,
    minTempF: [20, 30],
    minTempC: [-7, -1],
    description:
      "Mild winters that rarely drop below 20°F and a growing season of 250–280 days. Near year-round growing is possible in many locations, with summer heat being the primary limiting factor.",
    typicalLocations: [
      "Houston, TX",
      "New Orleans, LA",
      "Tampa, FL (inland)",
      "Phoenix, AZ (higher elevations)",
      "Fresno, CA",
      "San Jose, CA",
      "Portland, OR (warmer areas)",
    ],
    recommendedPlantTypes: [
      "lawn",
      "vegetable",
      "herb",
      "fruit",
      "tree_shrub",
      "outdoor_ornamental",
    ],
    avoidPlantTypes: ["houseplant"],
    seasonalCare: {
      spring: [
        "Plant warm-season vegetables as early as February in frost-free periods",
        "Apply fertilizer to lawns in March–April as temperatures rise",
        "Prune tropical ornamentals lightly to shape after last cold snap",
        "Divide and replant overgrown clumping perennials in February–March",
        "Begin irrigation scheduling — install drip systems before summer",
      ],
      summer: [
        "Water deeply 2–3 times per week; shallow watering encourages shallow roots",
        "Provide afternoon shade for cool-season herbs (parsley, cilantro) in extreme heat",
        "Mulch all beds 4 inches deep to reduce soil temperature and moisture loss",
        "Watch for spider mites on stressed plants during hot, dry periods",
        "Harvest vegetables early in the morning before heat wilts produce",
      ],
      fall: [
        "Begin second vegetable season in September–October as heat subsides",
        "Plant cool-season annuals (pansies, snapdragons) in October",
        "Apply fall fertilizer to lawns and perennials in September",
        "Plant citrus, avocado, and tropical trees in fall for winter root establishment",
        "Overseed warm-season lawns with rye for winter green coverage",
      ],
      winter: [
        "Continue cool-season vegetable gardening through winter months",
        "Protect frost-sensitive tropicals on nights below 28°F",
        "Apply dormant spray to fruit trees in January",
        "Plant bare-root fruit trees in December–January",
        "Fertilize citrus in January with balanced slow-release fertilizer",
      ],
    },
    notes:
      "Zone 9 includes both humid Gulf Coast areas and dry California interior valleys. Irrigation requirements differ greatly: Gulf Coast focuses on drainage and humidity management, while California zone 9 requires significant supplemental irrigation.",
  },
  {
    zone: 10,
    minTempF: [30, 40],
    minTempC: [-1, 4],
    description:
      "Warm subtropical climate with winters rarely dropping below freezing and a near year-round growing season. Frost is rare and light, lasting only hours rather than days.",
    typicalLocations: [
      "Miami, FL (northern suburbs)",
      "Phoenix, AZ",
      "Los Angeles, CA (inland)",
      "San Diego, CA (inland)",
      "Las Vegas, NV (lower elevations)",
      "Tucson, AZ",
    ],
    recommendedPlantTypes: [
      "lawn",
      "vegetable",
      "herb",
      "fruit",
      "tree_shrub",
      "outdoor_ornamental",
    ],
    avoidPlantTypes: [],
    seasonalCare: {
      spring: [
        "Transition from cool-season to warm-season vegetables in February–March",
        "Begin regular fertilization of citrus and avocado in February",
        "Plant summer-flowering tropicals (bougainvillea, hibiscus) in spring",
        "Increase irrigation frequency as temperatures begin to climb",
        "Prune frost-damaged plant tissue after last frost risk has passed",
      ],
      summer: [
        "Water deeply every 3–5 days — drip irrigation is most efficient",
        "Apply 4–6 inch mulch layer around trees and shrubs to reduce heat stress",
        "Pause heavy fertilization during peak summer heat to avoid root burn",
        "Monitor for whitefly and spider mite infestations in dry heat",
        "Shade vegetable gardens with 30–40% shade cloth above 100°F",
      ],
      fall: [
        "Resume fertilization of trees and lawns as temperatures moderate in September",
        "Plant cool-season vegetables from September through November",
        "Plant bulbs (tulips, hyacinths) after pre-chilling in refrigerator",
        "Divide overgrown ornamental grasses and perennials in October",
        "Apply citrus fertilizer in October–November for spring fruit development",
      ],
      winter: [
        "Protect cold-sensitive tropicals (mangoes, papayas) on nights below 32°F",
        "Continue cool-season vegetable production through winter months",
        "Apply dormant spray to deciduous fruit trees in January",
        "Plant bare-root roses and fruit trees December–February",
        "Prune roses in December–January for spring bloom cycle",
      ],
    },
    notes:
      "Zone 10 includes two very different environments: humid subtropical Florida and dry desert Southwest Arizona/California. Desert zone 10 requires careful irrigation management; Florida zone 10 requires monitoring for tropical pests and diseases year-round.",
  },
  {
    zone: 11,
    minTempF: [40, 50],
    minTempC: [4, 10],
    description:
      "True subtropical climate with virtually no frost and year-round growing conditions. Cold-sensitive tropical plants can be grown outdoors without winter protection in most years.",
    typicalLocations: [
      "Miami, FL",
      "Fort Lauderdale, FL",
      "Key West, FL",
      "Honolulu, HI",
      "Death Valley, CA (winter lows)",
      "Brownsville, TX",
    ],
    recommendedPlantTypes: [
      "lawn",
      "vegetable",
      "herb",
      "fruit",
      "tree_shrub",
      "outdoor_ornamental",
    ],
    avoidPlantTypes: [],
    seasonalCare: {
      spring: [
        "Plant tropical fruits (mango, papaya, carambola) in spring",
        "Fertilize palms and tropical trees with palm-specific fertilizer in March",
        "Prune overgrown tropical shrubs before the rainy season begins",
        "Monitor for scale, mealybug, and whitefly on new spring growth",
        "Begin irrigation scheduling for dry-season management",
      ],
      summer: [
        "Manage irrigation carefully during rainy season — watch for fungal disease",
        "Stake or support large-leafed tropicals before summer storms",
        "Harvest tropical fruits (avocados, bananas, passion fruit) as they ripen",
        "Apply fungicide preventively on roses and powdery-mildew-prone plants",
        "Continue fertilizing lawns (St. Augustine, zoysia) every 6–8 weeks",
      ],
      fall: [
        "Plant cool-season vegetables (tomatoes, peppers, beans) in October",
        "Apply balanced fertilizer to fruit trees as rainy season ends",
        "Monitor hurricane or wind damage and prune accordingly",
        "Plant winter annuals (impatiens, petunias) in October–November",
        "Prepare soil with organic matter after summer rains",
      ],
      winter: [
        "Enjoy the driest, most comfortable growing season of the year",
        "Fertilize all container plants every 4–6 weeks through winter",
        "Plant strawberries, herbs, and cool-season vegetables for winter harvest",
        "Prune tropical trees lightly to improve structure during dry season",
        "Monitor for cold snaps — even zone 11 can see rare 35°F nights",
      ],
    },
  },
  {
    zone: 12,
    minTempF: [50, 60],
    minTempC: [10, 16],
    description:
      "Warm tropical climate with frost essentially unknown and average minimum temperatures of 50°F–60°F year-round. Tropical plants native to the tropics can reach their full potential here.",
    typicalLocations: [
      "Hawaii (lower elevations)",
      "Puerto Rico",
      "Extreme South Florida (Lower Keys)",
      "US Virgin Islands",
    ],
    recommendedPlantTypes: [
      "lawn",
      "vegetable",
      "herb",
      "fruit",
      "tree_shrub",
      "outdoor_ornamental",
    ],
    avoidPlantTypes: [],
    seasonalCare: {
      spring: [
        "Plant heat-loving tropical crops (taro, cassava, tropical spinach) in spring",
        "Fertilize tropical fruit trees every 2–3 months with balanced fertilizer",
        "Prune ornamentals after the dry season for vigorous flush of new growth",
        "Install or check irrigation systems before dry season intensifies",
        "Propagate tropical houseplants outdoors by cuttings or air layering",
      ],
      summer: [
        "Manage drainage carefully — tropical downpours can waterlog container plants",
        "Harvest tropical fruits (mangoes, avocados, breadfruit) at peak ripeness",
        "Monitor for tropical pests: spiraling whitefly, Asian citrus psyllid",
        "Apply slow-release fertilizer to lawns after summer rains begin",
        "Stake or cage large fruiting plants against summer squalls",
      ],
      fall: [
        "Plant cool-season crops (lettuce, broccoli, tomatoes) when temperatures moderate",
        "Divide overgrown heliconias and gingers in fall",
        "Apply micronutrient foliar spray to citrus if leaves show yellowing",
        "Check and adjust soil pH — tropical rains can acidify soil over time",
        "Harvest and process tropical staple crops before onset of dry season",
      ],
      winter: [
        "Continue gardening year-round with no cold interruption",
        "Fertilize palms and tropical trees monthly in the dry season",
        "Prune fruit trees for structure during the driest months",
        "Plant all vegetable types in winter for best quality in cooler conditions",
        "Monitor for nutrient deficiencies — tropical soils leach quickly",
      ],
    },
  },
  {
    zone: 13,
    minTempF: [60, 70],
    minTempC: [16, 21],
    description:
      "Hot tropical climate where temperatures rarely if ever fall below 60°F. This zone covers only the warmest microclimates in the continental US and most of Hawaii at sea level.",
    typicalLocations: [
      "Maui, HI (low elevation coast)",
      "Kona, HI",
      "Puerto Rico (low elevation)",
      "Death Valley, CA (summer — rarely as year-round minimum)",
    ],
    recommendedPlantTypes: [
      "lawn",
      "vegetable",
      "herb",
      "fruit",
      "tree_shrub",
      "outdoor_ornamental",
    ],
    avoidPlantTypes: [],
    seasonalCare: {
      spring: [
        "Plant any tropical species without restriction in true zone 13 climates",
        "Fertilize fruit trees monthly with balanced, slow-release fertilizer",
        "Prune spent flower stalks on heliconias, gingers, and bird of paradise",
        "Monitor for salt spray damage on coastal plantings",
        "Irrigate consistently — dry season may reduce rainfall significantly",
      ],
      summer: [
        "Manage excess rainfall with raised beds and improved drainage channels",
        "Harvest tropical fruits at peak flavor before storm season peaks",
        "Protect young trees against summer squalls with staking",
        "Apply mulch 4–6 inches deep to moderate soil temperature swings",
        "Monitor for tropical fungal diseases in high humidity periods",
      ],
      fall: [
        "Plant all vegetable types as temperatures moderate slightly",
        "Apply balanced micronutrient fertilizer to counteract tropical soil leaching",
        "Divide and transplant gingers, heliconias, and bananas",
        "Prune fruit trees lightly after harvest to encourage next season's growth",
        "Install windbreaks for shade trees if in high-wind coastal locations",
      ],
      winter: [
        "Continue year-round production with no seasonal interruption",
        "Plant cool-season vegetables for best quality during cooler months",
        "Apply dormant spray to deciduous fruit trees in cooler highland areas",
        "Fertilize palms every 2–3 months with slow-release palm fertilizer",
        "Evaluate garden performance for the full year and plan improvements",
      ],
    },
    notes:
      "Zone 13 as a US zone is extremely rare and mostly theoretical for the continental US — Death Valley records extreme heat, not consistent tropical minimums. This zone applies practically to low-elevation Hawaii and US Pacific territories.",
  },
];

// ─── HELPERS ──────────────────────────────────────────────────────────────────

/**
 * Parse a USDA zone code like "6b" into the integer zone number (6).
 * Returns null if the input is null, empty, unparseable, or outside USDA
 * zones 1–13.
 */
export function parseUsdaZoneNumber(code: string | null | undefined): number | null {
  if (!code) return null;
  const match = code.match(/^(\d{1,2})/);
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isFinite(n) && n >= 1 && n <= 13 ? n : null;
}

/** Look up a USDA zone by integer (1–13). */
export function getUsdaZone(zone: number | null | undefined): UsdaZone | undefined {
  if (zone == null) return undefined;
  return USDA_ZONES.find((z) => z.zone === zone);
}

export type ZoneCompatibility = "hardy" | "marginal" | "tender";

/**
 * Compare a home's USDA zone to a plant's hardy zone range.
 * - "hardy"     — home zone is within [min, max]
 * - "marginal"  — home zone is exactly one zone above max or below min
 * - "tender"    — home zone is more than one zone outside the range
 *
 * Returns null when either input is missing — the caller decides what to render.
 */
export function getZoneCompatibility(
  homeZone: number | null | undefined,
  hardyZones: readonly [number, number] | null | undefined,
): ZoneCompatibility | null {
  if (homeZone == null || !hardyZones) return null;
  const [min, max] = hardyZones;
  if (homeZone >= min && homeZone <= max) return "hardy";
  if (homeZone === min - 1 || homeZone === max + 1) return "marginal";
  return "tender";
}

// ─── SUNSET ZONES ─────────────────────────────────────────────────────────────

export interface SunsetZone {
  zone: number;
  /** Short descriptive name for the zone */
  name: string;
  /** 2–3 sentences on climate character */
  description: string;
  /** Example cities or regions within the zone */
  typicalLocations: string[];
  /** Approximate USDA zones that overlap */
  usdaEquivalent: number[];
  /** Plant types or crops that grow especially well */
  strengths: string[];
  /** Plant types or conditions that are challenging */
  challenges: string[];
}

export const SUNSET_ZONES: SunsetZone[] = [
  // ─── MOUNTAIN / HIGH DESERT WEST ──────────────────────────────────────────
  {
    zone: 1,
    name: "Coldest Western Mountain and Intermountain Areas",
    description:
      "The coldest Sunset zone in the West, covering high-elevation valleys, mountain meadows, and exposed intermountain basins. Growing seasons run only 50–100 days; winter minimums regularly reach -30°F to -50°F. Snow cover is heavy and persistent.",
    typicalLocations: [
      "Flagstaff, AZ (higher elevations)",
      "Intermountain basins of ID, MT, WY",
      "Jackson Hole, WY",
      "High Rockies of CO",
    ],
    usdaEquivalent: [1, 2, 3],
    strengths: [
      "Cold-hardy conifers (spruce, fir, subalpine pine)",
      "Native wildflowers (lupine, Indian paintbrush)",
      "Hardy bulbs with reliable chilling",
      "Root vegetables (carrots, turnips, parsnips)",
      "Short-season grains and cold-tolerant vegetables",
    ],
    challenges: [
      "Most fruit trees except crabapple and very hardy apple varieties",
      "Perennial herbs (rosemary, lavender) — must be treated as annuals",
      "Warm-season crops need row covers or cold frames",
      "Tree establishment is slow due to extreme cold and dry winds",
    ],
  },
  {
    zone: 2,
    name: "Cold Mountain and Intermountain Areas",
    description:
      "Similar to zone 1 but slightly milder; still very cold with winter lows from -10°F to -30°F. Growing seasons range from 100 to 150 days. Includes many interior valleys of the Rocky Mountain states.",
    typicalLocations: [
      "Bozeman, MT",
      "Missoula, MT",
      "Twin Falls, ID",
      "Reno, NV (higher suburbs)",
      "Flagstaff, AZ",
      "Grand Junction, CO",
    ],
    usdaEquivalent: [3, 4],
    strengths: [
      "Hardy fruit trees: apples, pie cherries, European plums",
      "Cold-hardy perennials (hosta, peony, iris)",
      "Cole crops (cabbage, broccoli, kale)",
      "Peonies and iris with outstanding bloom quality",
      "Kentucky bluegrass lawns with good irrigation",
    ],
    challenges: [
      "Citrus, avocado, figs — cannot survive winters",
      "Peaches and nectarines (marginal — frost kills blossoms most years)",
      "Hot-season vegetables need season extension",
      "Late spring frosts frequently damage early-blooming trees",
    ],
  },
  {
    zone: 3,
    name: "Mild Mountain and Intermountain Areas",
    description:
      "A milder mountain zone with winter lows typically between 0°F and -10°F. Growing seasons of 140–180 days allow a broad range of vegetables, fruits, and ornamentals. Summers are warm to hot with cool nights.",
    typicalLocations: [
      "Spokane, WA (suburbs and lower areas)",
      "Yakima, WA",
      "Medford, OR (higher areas)",
      "Elko, NV",
      "Salt Lake City, UT",
      "Albuquerque, NM",
    ],
    usdaEquivalent: [4, 5, 6],
    strengths: [
      "Wide range of deciduous fruit trees (apple, pear, cherry, peach)",
      "Wine grapes and cider apples",
      "All common vegetables with good season length",
      "Ornamental flowering trees and shrubs",
      "Outstanding lilac and peony performance",
    ],
    challenges: [
      "Humidity-sensitive plants may suffer in dry winters",
      "Spring frosts often damage early-blooming apricots",
      "Warm-season crops sometimes cut short by early fall frost",
      "Cold-hardy citrus varieties only in most protected spots",
    ],
  },

  // ─── PACIFIC NORTHWEST ────────────────────────────────────────────────────
  {
    zone: 4,
    name: "Cold Pacific Northwest Inland Areas",
    description:
      "A cool, relatively moist inland climate influenced somewhat by Pacific air masses but still cold in winter, with lows of -10°F to 10°F. Growing seasons of 150–180 days support a broad range of temperate plants.",
    typicalLocations: [
      "Inland Puget Sound areas",
      "Vancouver, WA (eastern suburbs)",
      "Parts of western Oregon foothills",
      "Northern coastal valleys of California",
    ],
    usdaEquivalent: [5, 6],
    strengths: [
      "Rhododendrons and azaleas",
      "Cool-season vegetables year-round with mild protection",
      "Evergreen ornamentals",
      "Soft fruit (strawberries, currants, gooseberries)",
      "Broad range of perennial flowers",
    ],
    challenges: [
      "Warm-season fruiting crops (tomatoes, corn) ripen late",
      "Winter cold limits tender perennials",
      "Low light in winter reduces growth rate",
      "Slugs are a persistent pest",
    ],
  },
  {
    zone: 5,
    name: "Marine Influence — Northwest Coast and Puget Sound",
    description:
      "Strongly marine-influenced climate with cool, wet winters and cool summers moderated by the Pacific. Temperatures rarely fall below 15°F–20°F but summers are cool and often foggy, limiting heat-loving crops.",
    typicalLocations: [
      "Seattle, WA",
      "Tacoma, WA",
      "Olympia, WA",
      "Portland, OR (western reaches)",
      "Victoria, BC (adjacent)",
    ],
    usdaEquivalent: [7, 8],
    strengths: [
      "Rhododendrons, camellias, and broad-leaved evergreens",
      "Cool-season vegetables (year-round production possible)",
      "Ferns, mosses, and shade plants",
      "Roses (outstanding quality in mild wet winters)",
      "Hydrangeas and other moisture-loving perennials",
    ],
    challenges: [
      "Tomatoes, corn, melons — cool summers limit ripening",
      "Powdery mildew and downy mildew in humid conditions",
      "Slugs and snails require ongoing management",
      "Tropical plants require protection in winter",
    ],
  },
  {
    zone: 6,
    name: "Willamette Valley — Oregon's Mild Climate",
    description:
      "A mild, rain-shadowed valley climate with winter lows around 10°F–20°F and warm, dry summers. The Willamette Valley is one of the most productive gardening regions in the West, with 200+ day growing seasons.",
    typicalLocations: [
      "Portland, OR",
      "Salem, OR",
      "Eugene, OR",
      "Corvallis, OR",
      "McMinnville, OR",
    ],
    usdaEquivalent: [7, 8],
    strengths: [
      "Wine grapes (Pinot Noir, Pinot Gris)",
      "Filberts (hazelnuts)",
      "Wide range of vegetables and fruits",
      "Roses and ornamental perennials",
      "Berries (strawberries, blueberries, marionberries)",
    ],
    challenges: [
      "Warm-season crops need warm summer sites",
      "Heavy winter rains can waterlog poorly drained soils",
      "Late spring frosts occasionally damage stone fruit blossoms",
      "Persistent slugs and late blight on tomatoes",
    ],
  },
  {
    zone: 7,
    name: "Oregon's Inland Valleys",
    description:
      "The inland valleys of southwestern Oregon and portions of northern California with hot, dry summers and mild winters (lows of 10°F–25°F). More summer heat than zones 5–6 enables better ripening of warm-season crops.",
    typicalLocations: [
      "Medford, OR",
      "Grants Pass, OR",
      "Ashland, OR",
      "Yreka, CA",
      "Weaverville, CA",
    ],
    usdaEquivalent: [7, 8],
    strengths: [
      "Pears (Rogue Valley pears are world-famous)",
      "Stone fruits (peach, plum, nectarine)",
      "Wine grapes",
      "Heat-loving vegetables (tomatoes, melons, peppers)",
      "Lavender and drought-tolerant Mediterranean herbs",
    ],
    challenges: [
      "Early spring frosts damage stone fruit blossoms",
      "Hot summers require irrigation for most crops",
      "Fire risk in late summer affects open garden areas",
      "Hardy broadleaf evergreens may be marginal in cold winters",
    ],
  },

  // ─── CALIFORNIA CENTRAL VALLEY ────────────────────────────────────────────
  {
    zone: 8,
    name: "Cold-Air Basins of Northern California",
    description:
      "The lower portions of the Sacramento Valley and similar cold-air collecting basins where cold air drains in winter, producing tule fogs and occasional frost. Summers are long and hot (90–100°F+), winters mild except for frost.",
    typicalLocations: [
      "Sacramento, CA (outlying areas)",
      "Stockton, CA",
      "Modesto, CA",
      "Chico, CA",
      "Red Bluff, CA",
    ],
    usdaEquivalent: [8, 9],
    strengths: [
      "All deciduous fruit and nut trees (almonds, walnuts, peaches)",
      "Wine grapes and table grapes",
      "Heat-loving vegetables (tomatoes, corn, peppers, melons)",
      "Rice in flooded fields",
      "Olives and figs",
    ],
    challenges: [
      "Tule fog limits winter light and can promote diseases",
      "Late spring frosts kill early-emerging tender plants",
      "Intense summer heat stresses cool-season crops",
      "Poor drainage in low spots during winter rains",
    ],
  },
  {
    zone: 9,
    name: "Thermal Belts of the Sacramento and San Joaquin Valleys",
    description:
      "The slightly elevated 'thermal belt' positions above valley floors that escape the worst cold-air pooling. Winters are mild with rarely more than light frost, and summers are long and hot. One of California's most productive agricultural zones.",
    typicalLocations: [
      "Sacramento, CA (central city and hillside areas)",
      "Fresno, CA",
      "Bakersfield, CA",
      "Visalia, CA",
      "Lodi, CA",
      "Napa, CA (valley floor)",
    ],
    usdaEquivalent: [9],
    strengths: [
      "All subtropical fruits (citrus, avocado, pomegranate, persimmon)",
      "Premium wine grapes and table grapes",
      "Almonds, walnuts, pistachios",
      "Heat-loving vegetables with long growing season",
      "Olives and figs",
    ],
    challenges: [
      "Intense summer heat requires irrigation for virtually all crops",
      "Low humidity causes rapid soil moisture loss",
      "Valley fever (fungal) in disturbed soils",
      "Chilling hours may be insufficient for some apple and pear varieties",
    ],
  },

  // ─── DESERT SOUTHWEST ─────────────────────────────────────────────────────
  {
    zone: 10,
    name: "High Desert Areas of Arizona and New Mexico",
    description:
      "High-elevation desert with cold winters (lows of 25°F–30°F), hot summers, and low humidity. Distinct four seasons with adequate chilling for deciduous fruits but frost risk that eliminates tropical species.",
    typicalLocations: [
      "Albuquerque, NM",
      "Santa Fe, NM",
      "Flagstaff, AZ (lower elevation edges)",
      "Tucson, AZ (higher surrounding areas)",
      "El Paso, TX",
    ],
    usdaEquivalent: [8, 9],
    strengths: [
      "Deciduous fruit trees (apple, pear, cherry, peach with chill hours met)",
      "Drought-tolerant ornamentals and native plants",
      "Cool-season vegetables in spring and fall",
      "Warm-season vegetables with irrigation",
      "Lavender and Mediterranean herbs",
    ],
    challenges: [
      "Tropical plants (citrus marginally hardy at best)",
      "Intense UV radiation damages foliage in summer",
      "Alkaline soils require amendment for acid-loving plants",
      "Late spring frosts frequently destroy early blossoms",
    ],
  },
  {
    zone: 11,
    name: "Medium to High Desert of California and Arizona",
    description:
      "The medium-elevation desert with hot summers (100°F+) and cold winter nights that regularly dip to 20°F–25°F. This zone covers the high Mojave Desert and similar areas with distinct seasons.",
    typicalLocations: [
      "Lancaster, CA",
      "Palmdale, CA",
      "Victorville, CA",
      "High Desert of Arizona (Prescott area)",
      "Joshua Tree, CA",
    ],
    usdaEquivalent: [7, 8],
    strengths: [
      "Drought-adapted natives (Joshua tree, yucca, penstemon)",
      "Deciduous fruit trees with adequate chill hours",
      "Cool-season vegetables in spring and fall",
      "Hardy cacti and succulents",
      "Piñon pine and other high-desert conifers",
    ],
    challenges: [
      "Citrus winter survival is marginal",
      "Intense summer heat requires significant irrigation",
      "Cold snaps can damage marginally hardy plants unexpectedly",
      "Wind and aridity cause desiccation stress",
    ],
  },
  {
    zone: 12,
    name: "Arizona's Intermediate Desert",
    description:
      "The lower-elevation transitional desert around Tucson and similar areas with mild winters (lows rarely below 28°F) and extremely hot summers. This zone is warmer and drier than zone 10 but cooler than the low Sonoran Desert.",
    typicalLocations: ["Tucson, AZ", "Green Valley, AZ", "Benson, AZ", "Sierra Vista, AZ"],
    usdaEquivalent: [9],
    strengths: [
      "Sonoran Desert native plants (saguaro, mesquite, palo verde)",
      "Subtropical fruits (citrus with protection on cold nights)",
      "Winter vegetable garden (October through April)",
      "Mediterranean herbs and drought-tolerant perennials",
      "Pomegranate and fig",
    ],
    challenges: [
      "Summer temperatures above 100°F stress most vegetable crops",
      "Two growing seasons rather than continuous; summer hiatus required for many plants",
      "Alkaline caliche soils require significant amendment",
      "Monsoon rains can cause flooding in flat areas",
    ],
  },
  {
    zone: 13,
    name: "Low or Subtropical Desert",
    description:
      "The low Sonoran Desert, one of the warmest zones in the continental United States. Winters are mild (lows of 30°F–35°F with rare brief freezes), summers are brutally hot (110°F+), and rainfall is minimal.",
    typicalLocations: [
      "Phoenix, AZ",
      "Scottsdale, AZ",
      "Mesa, AZ",
      "Yuma, AZ",
      "Palm Springs, CA",
      "Indio, CA",
    ],
    usdaEquivalent: [9, 10],
    strengths: [
      "Desert-adapted trees: date palm, palo verde, mesquite",
      "Citrus (outstanding production)",
      "Winter vegetables from October through March",
      "Desert wildflowers in spring",
      "Tropical ornamentals during mild winters",
    ],
    challenges: [
      "Summer heat eliminates most traditional vegetables June–September",
      "Most conventional lawn grasses struggle — bermuda dominates",
      "Caliche layers impede drainage and root penetration",
      "Even minor freezes (28°F) damage tender tropical plants",
    ],
  },

  // ─── NORTHERN CALIFORNIA COAST / BAY AREA ─────────────────────────────────
  {
    zone: 14,
    name: "Inland Areas with Influence from the Ocean",
    description:
      "The areas of Northern California that receive some marine influence but also experience cold air drainage from inland mountain ranges. Winters bring occasional frost; summers are warm and dry with some marine cooling.",
    typicalLocations: [
      "Petaluma, CA",
      "Healdsburg, CA",
      "Napa Valley (inland edges)",
      "Santa Rosa, CA",
      "Gilroy, CA",
      "Hollister, CA",
    ],
    usdaEquivalent: [9],
    strengths: [
      "Wine grapes (Sonoma, Napa, Santa Cruz varieties)",
      "Stone fruits (peach, plum, apricot)",
      "Artichokes and cool-season vegetables",
      "Subtropical plants on south-facing walls",
      "Mediterranean ornamentals",
    ],
    challenges: [
      "Late spring frosts may damage stone fruit blossoms",
      "Hot interior locations may stress cool-season crops in summer",
      "Valley fog in winter can promote fungal diseases",
      "Irrigation required through dry summer months",
    ],
  },
  {
    zone: 15,
    name: "Chilly Winters in Northern California's Coastal Range Influence",
    description:
      "Cool, maritime-influenced areas of the Northern California coast that have more frost than the immediate coast but are strongly moderated by marine air. Winters are mild (20°F–28°F lows are rare), summers cool.",
    typicalLocations: [
      "San Francisco Bay Area (inland valleys)",
      "Marin County (inland)",
      "Santa Cruz Mountains (lower slopes)",
      "Sonoma Coast (inland a few miles)",
    ],
    usdaEquivalent: [9],
    strengths: [
      "Wide range of temperate and mild-subtropical plants",
      "Rhododendrons and camellias",
      "Cool-season vegetable gardening year-round",
      "Excellent roses",
      "Coastal wildflower meadows",
    ],
    challenges: [
      "Insufficient summer heat to ripen some warm-season crops",
      "Slugs and snails require year-round management",
      "Marine layer fog limits sun in summer months",
      "Soilborne fungal diseases in persistently cool, moist soils",
    ],
  },
  {
    zone: 16,
    name: "Central and Northern California — Thermal Belts in Coast Range Influence",
    description:
      "A mild, protected zone along Northern California's coast ranges where frost is rare and temperatures stay consistently moderate. Winter lows typically stay above 25°F; summers are mild with afternoon marine breeze.",
    typicalLocations: [
      "Parts of the Napa Valley",
      "Benicia, CA",
      "Pleasanton, CA",
      "Livermore, CA",
      "Marin coastal ridges",
    ],
    usdaEquivalent: [9, 10],
    strengths: [
      "Camellias, gardenias, and tender subtropical ornamentals",
      "Avocados and lemons on protected slopes",
      "Premium wine grape varieties",
      "Year-round cool-season vegetable production",
      "Mediterranean and South African bulbs",
    ],
    challenges: [
      "Insufficient summer heat for tropical fruits",
      "Some areas experience wind exposure on ridges",
      "Drought stress in summer without irrigation",
      "Sandy coastal soils drain rapidly",
    ],
  },
  {
    zone: 17,
    name: "Northern and Central California's Oceanside Belt",
    description:
      "The immediate coastal belt of Northern and Central California where marine influence is dominant year-round. Summers are cool and often foggy; winters are mild and frost is rare. A spectacular zone for cool-growing plants.",
    typicalLocations: [
      "San Francisco, CA",
      "Daly City, CA",
      "Pacifica, CA",
      "Half Moon Bay, CA",
      "Santa Cruz, CA (coast)",
      "Carmel, CA",
      "Monterey, CA",
    ],
    usdaEquivalent: [10],
    strengths: [
      "Fuchsias, begonias, and cool-climate exotics",
      "Rhododendrons, azaleas, and camellias",
      "Cool-season vegetables year-round",
      "Tree ferns, eucalyptus, and Southern Hemisphere exotics",
      "Cut flowers (proteas, alstroemeria, sweet peas)",
    ],
    challenges: [
      "Warm-season vegetables (tomatoes, corn) rarely ripen fully",
      "Insufficient heat for stone fruits and wine grapes",
      "Persistent summer fog limits sun-loving plants",
      "Wind exposure on headlands can be severe",
    ],
  },

  // ─── SOUTHERN CALIFORNIA INLAND ───────────────────────────────────────────
  {
    zone: 18,
    name: "Hilltops and Elevated Areas of Southern California — Coastal Side",
    description:
      "Elevated inland areas along the coastal side of Southern California's mountain ranges. Temperatures are moderate with winter lows of 25°F–30°F and hot summers. Less marine influence than coastal zones.",
    typicalLocations: [
      "Pasadena, CA (hillside areas)",
      "Claremont, CA (foothills)",
      "Diamond Bar, CA",
      "La Habra Heights, CA",
      "Chino Hills, CA",
    ],
    usdaEquivalent: [9],
    strengths: [
      "Avocados and subtropical fruits",
      "Mediterranean shrubs and trees",
      "Roses with long bloom season",
      "Warm-season vegetables with extended production",
      "Native California plants",
    ],
    challenges: [
      "Occasional frost in cold-air pooling areas",
      "Santa Ana winds cause desiccation stress",
      "Fire risk in adjacent wild land areas",
      "Alkaline water affects acid-loving plants",
    ],
  },
  {
    zone: 19,
    name: "Thermal Belts of Southern California's Coastal Areas",
    description:
      "A warm, frost-protected zone on the slopes above Southern California coastal valleys where cold air drains away at night. Winters are mild, summers warm but not extreme. Outstanding for subtropical and tropical plants.",
    typicalLocations: [
      "Parts of Pasadena, CA",
      "Altadena, CA",
      "San Marino, CA",
      "Arcadia, CA foothills",
      "La Cañada Flintridge, CA",
    ],
    usdaEquivalent: [10],
    strengths: [
      "Citrus (outstanding quality and variety range)",
      "Avocados, macadamias, and cherimoya",
      "Subtropical ornamentals year-round",
      "Warm-season vegetables with extended seasons",
      "Bougainvillea, hibiscus, and tropical shrubs",
    ],
    challenges: [
      "Water availability and drought conditions",
      "Santa Ana winds can damage large-leafed tropicals",
      "Fire risk in wildland-urban interface",
      "Competition from invasive plants",
    ],
  },
  {
    zone: 20,
    name: "Cold-Air Basins South of Santa Mountains — Hills Included",
    description:
      "Inland Southern California valleys that collect cold air at night, creating frost risk. Winter lows can reach 22°F–28°F in cold-air drainage areas, making this zone colder than coastal zones despite the same latitude.",
    typicalLocations: [
      "Pomona, CA",
      "Ontario, CA",
      "Riverside, CA (valley floor)",
      "Redlands, CA",
      "Hemet, CA",
    ],
    usdaEquivalent: [9],
    strengths: [
      "Citrus (with frost protection in coldest spots)",
      "Deciduous fruit trees (adequate chill hours met)",
      "Cool-season and warm-season vegetables",
      "Roses and ornamental perennials",
      "Native California chaparral plants",
    ],
    challenges: [
      "Frost risk higher than coastal zones at same latitude",
      "Smog and air quality can stress plants",
      "Intense summer heat in inland valleys",
      "Alkaline soils common",
    ],
  },
  {
    zone: 21,
    name: "Thermal Belts and Foothills Around Southern California",
    description:
      "Warmer thermal belt positions in inland Southern California where cold air drains away. Frost is rare, summers are warm to hot, and this zone supports a very wide range of subtropical plants.",
    typicalLocations: [
      "Upland, CA (hillsides)",
      "Rancho Cucamonga, CA (foothills)",
      "Temecula, CA",
      "San Marcos, CA (inland)",
      "Escondido, CA",
    ],
    usdaEquivalent: [9, 10],
    strengths: [
      "Citrus, avocados, and subtropical fruits",
      "Wine grapes (Temecula wine country)",
      "Bougainvillea and tropical ornamentals",
      "Year-round vegetable production with irrigation",
      "Mediterranean herbs and drought-adapted plants",
    ],
    challenges: [
      "Summer heat requires irrigation and mulching",
      "Santa Ana winds cause rapid moisture loss",
      "Occasional light frost in cold-air pooling areas",
      "Fire risk and smoke exposure",
    ],
  },

  // ─── SOUTHERN CALIFORNIA COAST ────────────────────────────────────────────
  {
    zone: 22,
    name: "Cold-Winter Areas of Southern California's Coastal Regions",
    description:
      "Coastal Southern California locations that lie in cold-air drainage paths and experience somewhat more frost than zones 23 and 24. Winters are mild overall (lows of 28°F–32°F), summers are warm.",
    typicalLocations: [
      "Inland portions of Los Angeles basin",
      "Parts of the San Fernando Valley",
      "Inland Santa Barbara County",
      "Some parts of Ventura County",
    ],
    usdaEquivalent: [9, 10],
    strengths: [
      "Citrus (with minor cold protection in coldest areas)",
      "Wide range of subtropical ornamentals",
      "Long-season vegetables",
      "Drought-tolerant Mediterranean plants",
      "Native California wildflowers",
    ],
    challenges: [
      "Cold-air pooling creates frost risk on cold winter nights",
      "Smog in some inland basin locations",
      "Santa Ana winds in fall cause fire risk and dehydration",
      "Water restrictions affect garden scale",
    ],
  },
  {
    zone: 23,
    name: "Partially Mediterranean Climate of Southern California",
    description:
      "The interior portions of Southern California's coastal strip, strongly influenced by marine air but receiving more summer heat than the immediate coast. Winters are mild; summers are warm and dry. Almost no frost.",
    typicalLocations: [
      "Los Angeles, CA (most of the city)",
      "Torrance, CA",
      "Gardena, CA",
      "Culver City, CA",
      "West Los Angeles, CA",
      "Long Beach, CA (inland areas)",
    ],
    usdaEquivalent: [10],
    strengths: [
      "Citrus in abundance",
      "Subtropical fruits: avocado, sapote, loquat",
      "Bougainvillea, plumbago, bird of paradise",
      "Year-round vegetables with irrigation",
      "Jacaranda, peppertree, and other ornamental trees",
    ],
    challenges: [
      "Summer drought requires consistent irrigation",
      "Smog and ozone stress plants in affected areas",
      "Some warm-season crops get insufficient heat near coast",
      "Shallow soils in some hillside locations",
    ],
  },
  {
    zone: 24,
    name: "Marine Influence — Southern California's Immediate Coast",
    description:
      "The immediate coastal strip of Southern California with the most consistent marine influence, nearly frost-free winters, and cool summers. The climate is remarkably mild year-round, rarely exceeding 85°F or dropping below 40°F.",
    typicalLocations: [
      "Santa Monica, CA",
      "Malibu, CA",
      "Santa Barbara, CA (coast)",
      "Ventura, CA (coast)",
      "San Diego, CA (coastal strip)",
      "Laguna Beach, CA",
    ],
    usdaEquivalent: [10, 11],
    strengths: [
      "Outstanding for tropical and subtropical plants that dislike extremes",
      "Fuchsias, begonias, impatiens in spectacular form",
      "Year-round gardening with minimal weather stress",
      "Proteas, banksias, and South African plants",
      "Cool-season vegetables year-round",
    ],
    challenges: [
      "Insufficient summer heat for tropical fruits (mango, banana)",
      "Some crops cannot ripen due to cool summers",
      "Salt spray and wind on exposed coastal sites",
      "Marine layer (June Gloom) reduces summer sun",
    ],
  },

  // ─── FLORIDA AND GULF COAST ────────────────────────────────────────────────
  {
    zone: 25,
    name: "South Florida and the Florida Keys",
    description:
      "True tropical climate of South Florida and the Keys with minimal or no frost, hot and humid summers, and warm winters. This zone supports the widest range of tropical plants in the continental United States.",
    typicalLocations: [
      "Miami, FL",
      "Fort Lauderdale, FL",
      "Key West, FL",
      "Homestead, FL",
      "Naples, FL",
    ],
    usdaEquivalent: [11, 12],
    strengths: [
      "Tropical fruits: mango, papaya, carambola, avocado",
      "Palms of all types",
      "Tropical ornamentals (plumeria, heliconia, ginger)",
      "Year-round vegetable production",
      "Bougainvillea, hibiscus, and tropical vines",
    ],
    challenges: [
      "Hurricane damage risk from summer through fall",
      "High humidity encourages fungal diseases",
      "Pest pressure from tropical insects year-round",
      "Alkaline coral-based soils may need amendment",
    ],
  },
  {
    zone: 26,
    name: "Central and Northern Florida",
    description:
      "A warm subtropical climate with occasional mild frost in winter but long hot summers with high humidity. The growing season is year-round with some interruption for frost protection in winter.",
    typicalLocations: [
      "Orlando, FL",
      "Tampa, FL",
      "Jacksonville, FL",
      "Gainesville, FL",
      "Tallahassee, FL (frost zone)",
    ],
    usdaEquivalent: [9, 10],
    strengths: [
      "Citrus (Florida's commercial citrus belt)",
      "Southern fruits: peaches, blueberries, strawberries",
      "Warm-season vegetables nearly year-round",
      "Tropical ornamentals with winter protection",
      "Crape myrtle, southern magnolia, live oak",
    ],
    challenges: [
      "Occasional hard freezes damage tender tropical plants",
      "High humidity promotes fungal diseases",
      "Nematodes are a major problem in sandy soils",
      "Hurricane season June–November creates annual risk",
    ],
  },
  {
    zone: 27,
    name: "Gulf Coast — Louisiana, Mississippi, Alabama, and Western Florida Panhandle",
    description:
      "A humid subtropical climate with hot, wet summers and mild but occasionally frosty winters. Rainfall is abundant (50–65 inches/year), supporting lush vegetation but also challenging fungal disease management.",
    typicalLocations: [
      "New Orleans, LA",
      "Baton Rouge, LA",
      "Biloxi, MS",
      "Mobile, AL",
      "Pensacola, FL",
    ],
    usdaEquivalent: [8, 9],
    strengths: [
      "Live oaks, southern magnolias, and subtropical trees",
      "Camellias and azaleas",
      "Figs, satsuma oranges, and warm-season fruits",
      "Warm-season vegetables with long season",
      "Native wetland and coastal plants",
    ],
    challenges: [
      "High humidity promotes fungal diseases on most plants",
      "Occasional hard freezes (every 5–10 years) damage tropical plants",
      "Heavy summer rainfall can waterlog beds",
      "Hurricane risk requires flexible garden planning",
    ],
  },
  {
    zone: 28,
    name: "Gulf Coast — Texas and Lower Mississippi Valley",
    description:
      "The Gulf Coast of Texas with hot, humid summers, mild winters, and occasional cold snaps. Houston and similar cities sit at the edge of tropical and subtropical growing, making plant selection critical.",
    typicalLocations: [
      "Houston, TX",
      "Galveston, TX",
      "Beaumont, TX",
      "Corpus Christi, TX",
      "Brownsville, TX",
    ],
    usdaEquivalent: [9, 10],
    strengths: [
      "Subtropical fruits with winter protection",
      "Year-round warm-season vegetable production in lower areas",
      "Native Texas plants and adapted ornamentals",
      "Hardy tropicals: bananas, gingers, caladiums",
      "Wide range of ornamental palms",
    ],
    challenges: [
      "Hard freeze events (every few years) damage tropical plantings",
      "High summer humidity intensifies fungal disease pressure",
      "Alkaline soils in some areas",
      "Flooding risk in low-lying areas during heavy rains",
    ],
  },

  // ─── INLAND GULF STATES ───────────────────────────────────────────────────
  {
    zone: 29,
    name: "Interior Low Elevations — Lower South",
    description:
      "The interior lowland South including the Piedmont and lower Appalachian foothills with hot, humid summers and cold winters (lows to 10°F–20°F). A four-season climate with a long growing season.",
    typicalLocations: [
      "Atlanta, GA",
      "Charlotte, NC",
      "Birmingham, AL",
      "Jackson, MS",
      "Nashville, TN",
    ],
    usdaEquivalent: [7, 8],
    strengths: [
      "Broad range of deciduous trees and shrubs",
      "Camellias, azaleas, and Southern evergreens",
      "Figs, muscadine grapes, blueberries",
      "Four-season vegetable production",
      "Native Southern wildflowers",
    ],
    challenges: [
      "High summer humidity promotes black spot on roses, late blight on tomatoes",
      "Occasional hard freezes damage marginally hardy plants",
      "Drought stress in midsummer heat",
      "Heavy clay soils common throughout the Piedmont",
    ],
  },
  {
    zone: 30,
    name: "Hill Country of Texas and the Edwards Plateau",
    description:
      "The Edwards Plateau and Hill Country of Texas — a transitional climate between the humid South and the semi-arid Southwest. Hot, dry summers with cold winters (lows 15°F–25°F) characterize this zone.",
    typicalLocations: [
      "Austin, TX",
      "San Antonio, TX",
      "Kerrville, TX",
      "Fredericksburg, TX",
      "Waco, TX",
    ],
    usdaEquivalent: [8],
    strengths: [
      "Texas native plants: live oak, Texas mountain laurel, cenizo",
      "Lavender and Mediterranean herbs",
      "Peaches, plums, and Texas-adapted stone fruits",
      "Warm-season vegetables with long season",
      "Wildflower meadows (bluebonnets)",
    ],
    challenges: [
      "Drought and clay or caliche soils limit plant options",
      "Sporadic hard freezes damage tender plants",
      "Cedar (Ashe juniper) competition in native areas",
      "Flash flooding in limestone karst terrain",
    ],
  },
  {
    zone: 31,
    name: "Inland Areas of the Gulf Coast States — Upper South",
    description:
      "The inland upper South with hot, humid summers and cold winters with lows reaching 5°F–15°F. A zone characterized by four distinct seasons and excellent conditions for a wide range of traditional Southern garden plants.",
    typicalLocations: [
      "Memphis, TN",
      "Little Rock, AR",
      "Shreveport, LA",
      "Dallas, TX",
      "Fort Worth, TX",
    ],
    usdaEquivalent: [7, 8],
    strengths: [
      "Crape myrtles and Southern flowering trees",
      "Muscadine grapes and Southern fruits",
      "Warm-season vegetables with very long season",
      "Native prairie plants and wildflowers",
      "Bermuda and zoysia lawns",
    ],
    challenges: [
      "Periodic winter ice storms damage tree limbs",
      "Summer drought and high heat stress cool-season plants",
      "Nematodes problematic in sandy soils",
      "Late spring frosts occasionally damage early-season planting",
    ],
  },
  {
    zone: 32,
    name: "Interior Plains and Plateaus of the South",
    description:
      "The interior upland South and Ozarks region with cold winters (lows 0°F–10°F), hot summers, and a moderate growing season. Transitional between the Midwest and Deep South in growing conditions.",
    typicalLocations: [
      "Fayetteville, AR",
      "Springfield, MO",
      "Joplin, MO",
      "Tulsa, OK",
      "Knoxville, TN",
    ],
    usdaEquivalent: [6, 7],
    strengths: [
      "Full range of temperate fruit trees",
      "Peonies, irises, and traditional perennials",
      "Native Ozark wildflowers",
      "Cool and warm-season vegetables with good season length",
      "Shade trees with excellent fall color",
    ],
    challenges: [
      "Temperature extremes from very cold winters to very hot summers",
      "Late spring freezes common",
      "Summer drought stress",
      "Ice storm damage to trees",
    ],
  },

  // ─── MIDWEST AND NORTHEAST ────────────────────────────────────────────────
  {
    zone: 33,
    name: "Midwest's Coldest Areas",
    description:
      "The coldest portion of the Midwest corn belt with harsh winters (lows to -20°F to -30°F) and relatively short summers. The flat topography provides no wind protection, intensifying winter cold.",
    typicalLocations: [
      "Minneapolis, MN",
      "Fargo, ND",
      "Sioux Falls, SD",
      "Green Bay, WI",
      "Duluth, MN",
    ],
    usdaEquivalent: [3, 4, 5],
    strengths: [
      "Hardy deciduous trees with spectacular fall color",
      "Cold-hardy perennials (hosta, iris, peony)",
      "Cool-season vegetables with summer production",
      "Hardy apple and plum varieties",
      "Native prairie grasses and wildflowers",
    ],
    challenges: [
      "Most subtropical plants cannot survive winters",
      "Short growing season limits warm-season crops",
      "Extreme winter wind chill desiccates broadleaf evergreens",
      "Late spring frosts common",
    ],
  },
  {
    zone: 34,
    name: "Cold-Winter Parts of the Midwest and Mid-Atlantic",
    description:
      "The upper Midwest and Great Lakes region with cold winters (lows of -10°F to -20°F) and warm summers. Lake effect snow in Great Lakes areas provides insulating cover but also heavy loads on branches.",
    typicalLocations: [
      "Chicago, IL",
      "Milwaukee, WI",
      "Detroit, MI",
      "Cleveland, OH",
      "Buffalo, NY",
      "Rochester, NY",
    ],
    usdaEquivalent: [4, 5],
    strengths: [
      "Full range of temperate fruit trees and berries",
      "Excellent lilacs, viburnums, and flowering shrubs",
      "Hardy roses and traditional perennials",
      "Lake effect moderating allows slightly milder microhabitats",
      "Fine cool-season vegetables",
    ],
    challenges: [
      "Winter temperatures routinely kill marginally hardy plants",
      "Late spring frosts",
      "Short season for warm-season crops",
      "Heavy snow and ice storm damage",
    ],
  },
  {
    zone: 35,
    name: "Inland New England and Upstate New York",
    description:
      "The cold interior of the Northeast with winters to -10°F to -20°F and relatively cool summers. Precipitation is well distributed year-round. Growing seasons of 130–160 days support a wide range of traditional New England plants.",
    typicalLocations: [
      "Albany, NY",
      "Burlington, VT",
      "Concord, NH",
      "Augusta, ME",
      "Berkshire Hills, MA",
      "Northern Vermont and New Hampshire",
    ],
    usdaEquivalent: [4, 5],
    strengths: [
      "Hardy apples (Macintosh, Cortland, Empire are classic New England cultivars)",
      "Blueberries and cranberries",
      "Traditional cottage garden perennials",
      "Sugar maples with stunning fall color",
      "Cool-season vegetables with excellent flavor",
    ],
    challenges: [
      "Short warm season limits heat-loving crops",
      "Late frosts in May are common",
      "Acid soils common in forested areas",
      "Deer pressure is high",
    ],
  },
  {
    zone: 36,
    name: "Appalachian Mountains",
    description:
      "The Appalachian Mountain chain from Pennsylvania through Georgia, with climate varying significantly by elevation. Mid-elevation zones see winters to -10°F to 0°F, cool summers, and adequate precipitation.",
    typicalLocations: [
      "Asheville, NC",
      "Roanoke, VA",
      "Charlottesville, VA (western areas)",
      "Parts of western Maryland",
      "Western Pennsylvania highlands",
    ],
    usdaEquivalent: [5, 6, 7],
    strengths: [
      "Apples, pears, and stone fruits (mountain varieties)",
      "Rhododendrons and native Appalachian plants",
      "Cool-season vegetable garden with long growing window",
      "Traditional perennial gardens",
      "Christmas trees and balsam fir",
    ],
    challenges: [
      "Elevation varies widely within short distances",
      "Late spring frosts frequent",
      "High rainfall in some areas promotes fungal diseases",
      "Deer and wildlife pressure",
    ],
  },
  {
    zone: 37,
    name: "Hudson Valley and Southern New England",
    description:
      "A relatively mild portion of the Northeast encompassing the Hudson Valley, Long Island, and coastal Connecticut/Rhode Island, with winters usually reaching only -5°F to 5°F and long growing seasons.",
    typicalLocations: [
      "New York City (northern boroughs)",
      "Hudson Valley, NY",
      "Long Island, NY",
      "Greenwich, CT",
      "Providence, RI",
      "Hartford, CT",
    ],
    usdaEquivalent: [6, 7],
    strengths: [
      "Wide range of deciduous fruit trees",
      "Excellent fall foliage display",
      "Traditional cottage garden perennials",
      "Hudson Valley's famous apples and pears",
      "Cold-hardy broadleaf evergreens",
    ],
    challenges: [
      "Periodic ice storms damage trees",
      "Humid summers promote fungal diseases",
      "Deer pressure high in suburban areas",
      "Sporadic late spring frosts",
    ],
  },

  // ─── REMAINING US REGIONS ─────────────────────────────────────────────────
  {
    zone: 38,
    name: "Mid-Atlantic — Coastal and Piedmont Areas",
    description:
      "The mid-Atlantic coastal plain and Piedmont from New Jersey through Virginia with mild winters (lows 0°F–15°F) and hot, humid summers. A zone with excellent growing conditions for a wide range of temperate plants.",
    typicalLocations: [
      "Philadelphia, PA",
      "Baltimore, MD",
      "Washington, DC",
      "Richmond, VA",
      "Raleigh, NC (northern areas)",
    ],
    usdaEquivalent: [6, 7],
    strengths: [
      "Wide range of fruit trees (apple, peach, nectarine, cherry)",
      "Excellent perennial gardens",
      "Four-season vegetable production",
      "Native wildflowers and shrubs",
      "Good conditions for ornamental trees",
    ],
    challenges: [
      "Humid summers cause fungal diseases on roses and vegetables",
      "Heavy clay soils throughout much of the Piedmont",
      "Japanese beetles and other pest pressure",
      "Late spring frosts in northern parts",
    ],
  },
  {
    zone: 39,
    name: "Ozarks and Interior South-Central States",
    description:
      "The Ozark Plateau and surrounding interior south-central states with hot, humid summers and cold winters reaching -5°F to 10°F. A transitional zone between the Midwest and the Deep South.",
    typicalLocations: [
      "Springfield, MO",
      "Fayetteville, AR",
      "Texarkana, AR/TX",
      "Topeka, KS",
      "Wichita, KS",
    ],
    usdaEquivalent: [6, 7],
    strengths: [
      "Peaches, apples, and blackberries",
      "Native tallgrass prairie plants",
      "Heat-tolerant perennials",
      "Warm-season vegetables with long season",
      "Excellent crape myrtle performance in southern areas",
    ],
    challenges: [
      "Extreme temperature swings between seasons",
      "Tornadoes and severe storms can damage gardens",
      "Drought stress in midsummer",
      "Late spring frosts common",
    ],
  },
  {
    zone: 40,
    name: "Inland and Upland Areas of the Great Plains",
    description:
      "The semi-arid to arid Great Plains and high plains of Kansas, Nebraska, and Colorado, with cold winters (lows of -10°F to -20°F), hot dry summers, and persistent winds that amplify stress on plants.",
    typicalLocations: [
      "Denver, CO",
      "Cheyenne, WY",
      "Wichita, KS",
      "Omaha, NE",
      "Lincoln, NE",
      "Colorado Springs, CO",
    ],
    usdaEquivalent: [4, 5, 6],
    strengths: [
      "Drought-tolerant native grasses and wildflowers",
      "Hardy fruit trees with adequate irrigation",
      "Windbreak and shelter belt conifers",
      "Cold-hardy ornamentals",
      "Cool-season vegetables with irrigation",
    ],
    challenges: [
      "Persistent high winds cause desiccation year-round",
      "Alkaline soils limit plant options",
      "Drought requires irrigation for most conventional gardening",
      "Extreme temperature swings cause bark splitting and freeze damage",
    ],
  },
  {
    zone: 41,
    name: "Northeast's Cold and Coastal Plain",
    description:
      "A zone encompassing cold coastal New England from Maine through Massachusetts, characterized by ocean-moderated but still very cold winters (lows of -10°F to 0°F) and cool summers.",
    typicalLocations: [
      "Boston, MA",
      "Portland, ME",
      "Bangor, ME",
      "Cape Cod, MA",
      "Gloucester, MA",
    ],
    usdaEquivalent: [5, 6],
    strengths: [
      "Cold-hardy fruit trees (apples, pears, plums)",
      "Outstanding blueberry and cranberry production",
      "Cool-season vegetables with coastal moderation",
      "Native coastal and maritime plants",
      "Traditional New England cottage garden perennials",
    ],
    challenges: [
      "Salt spray on coastal sites limits plant choices",
      "Short warm season",
      "Late spring frosts",
      "Sandy or rocky coastal soils",
    ],
  },
  {
    zone: 42,
    name: "Interior Pacific Northwest — Cold High Elevations",
    description:
      "The higher elevations and cold inland valleys of the Pacific Northwest with winters reaching -20°F to -30°F and relatively short, cool summers. Precipitation varies greatly by location.",
    typicalLocations: [
      "Bend, OR (higher surrounding areas)",
      "La Grande, OR",
      "Pendleton, OR",
      "Lewiston, ID (upper valley)",
      "Walla Walla, WA",
    ],
    usdaEquivalent: [4, 5],
    strengths: [
      "Cold-hardy apples and stone fruits",
      "Cool-season vegetables with good moisture",
      "Native Northwest conifers and plants",
      "Hops (Willamette Valley extends into parts of this zone)",
      "Bluegrass and cool-season lawns",
    ],
    challenges: [
      "Short frost-free season",
      "Temperature extremes limit plant diversity",
      "Fire season affects air quality and increases stress",
      "Variable precipitation — some areas quite dry",
    ],
  },
  {
    zone: 43,
    name: "Interior West — Intermountain High Desert",
    description:
      "Semi-arid intermountain basins and plateaus of Nevada, Utah, and Idaho with cold winters (lows to -10°F to -20°F), hot dry summers, and low annual precipitation. Alkaline soils are common.",
    typicalLocations: [
      "Reno, NV",
      "Carson City, NV",
      "Boise, ID",
      "Twin Falls, ID",
      "Elko, NV",
      "Winnemucca, NV",
    ],
    usdaEquivalent: [5, 6],
    strengths: [
      "Drought-tolerant ornamentals and native plants",
      "Cold-hardy stone and pome fruits with irrigation",
      "Hardy sagebrush and basin-native plants",
      "Cool-season vegetables in spring and fall",
      "Hops and wine grapes in protected valleys",
    ],
    challenges: [
      "Alkaline soils require acidification for many plants",
      "Low humidity causes rapid soil moisture loss",
      "Cold winters with unreliable snow cover",
      "Hot, dry summers require significant irrigation",
    ],
  },
  {
    zone: 44,
    name: "Upper Midwest — Minnesota and Wisconsin",
    description:
      "The hardiest Midwest agricultural zone encompassing most of Minnesota and Wisconsin, with brutal winters (lows of -20°F to -40°F) and hot summers. This zone has some of the largest temperature ranges of any US zone.",
    typicalLocations: [
      "Minneapolis, MN",
      "St. Paul, MN",
      "Duluth, MN",
      "Madison, WI",
      "Green Bay, WI",
      "Eau Claire, WI",
    ],
    usdaEquivalent: [3, 4],
    strengths: [
      "Hardy deciduous trees with world-class fall color",
      "Cold-hardy perennials (hosta, peony, baptisia)",
      "Fruit trees rated zone 3–4 (Honeycrisp apple, Marquette grape)",
      "Native prairie plants and wildflowers",
      "Extensive cool-season vegetable production",
    ],
    challenges: [
      "Most traditional garden plants are marginally hardy",
      "Growing season is short (130–150 days)",
      "Polar vortex events can push temperatures below -40°F",
      "Deer and wildlife pressure high",
    ],
  },
  {
    zone: 45,
    name: "Northern Plains — Dakotas and Montana Eastern Plains",
    description:
      "The coldest regularly cultivated agricultural zone in the continental United States, covering the northern Great Plains with winters to -30°F to -50°F, extreme wind, and a short growing season of 100–130 days.",
    typicalLocations: ["Bismarck, ND", "Fargo, ND", "Aberdeen, SD", "Great Falls, MT", "Havre, MT"],
    usdaEquivalent: [2, 3],
    strengths: [
      "Native Great Plains grasses and wildflowers",
      "Short-season small grains (wheat, barley, oats)",
      "Hardy shelterbelts (cottonwood, caragana, Siberian pea shrub)",
      "Cold-hardy vegetables in the short growing season",
      "Prairie native plants: coneflower, blazing star, prairie clover",
    ],
    challenges: [
      "Extreme cold eliminates most conventional ornamentals",
      "Wind damage and desiccation year-round",
      "Limited tree and shrub diversity",
      "Late spring and early fall frosts severely limit growing season",
    ],
  },
];
