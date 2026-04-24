// packages/core/src/data/plant-care.ts

export interface PlantCareGuide {
  water: string;
  light: string;
  soil?: string;
  temperature?: string;
  humidity?: string;
  fertilizer?: string;
  pruning?: string;
  notes?: string;
}

export const PLANT_CARE: Record<string, PlantCareGuide> = {
  // ─── HOUSEPLANTS ─────────────────────────────────────────────────────────────

  "Euphorbia trigona": {
    water:
      "Water when the top 2 inches of soil are dry; every 2–3 weeks in summer, monthly in winter.",
    light: "Bright direct or indirect light; thrives in a south- or west-facing window.",
    soil: "Fast-draining cactus or succulent mix.",
    temperature: "60–85°F; protect from frost.",
    fertilizer: "Feed once in spring and once in summer with a diluted balanced fertilizer.",
    notes:
      "Milky sap is toxic and irritating to skin and eyes — wear gloves when pruning. Prone to root rot if overwatered.",
  },
  "Streptocarpus ionanthus": {
    water: "Water when the top inch of soil is dry; avoid wetting the leaves or crown.",
    light: "Bright indirect light; an east or north window is ideal. No direct sun.",
    humidity: "Prefers 50–60% humidity; avoid cold drafts.",
    fertilizer:
      "Feed every 2 weeks during spring and summer with a high-phosphorus liquid fertilizer.",
    notes: "Remove spent flowers and leaves promptly to encourage continuous blooming.",
  },
  "Agave americana": {
    water: "Water deeply every 2–4 weeks in summer; once a month or less in winter.",
    light: "Full sun; needs at least 6 hours of direct light.",
    soil: "Very well-draining sandy or gritty mix.",
    temperature: "Hardy to about 15°F (USDA zones 8–10); protect from hard frost indoors.",
    notes:
      "Spines are sharp — place away from foot traffic. Dies after flowering (monocarpic) but produces offsets.",
  },
  "Tillandsia ionantha": {
    water:
      "Mist 2–3 times per week or soak in water for 20–30 minutes weekly; shake off excess water and allow to dry upside-down within 4 hours.",
    light: "Bright indirect light; can tolerate some morning direct sun.",
    humidity: "Prefers 50–70% humidity; mist more often in dry climates.",
    fertilizer: "Use a bromeliad or tillandsia fertilizer diluted to 1/4 strength, once a month.",
    notes: "Never plant in soil. Good airflow is essential to prevent rot at the base.",
  },
  "Aloe vera": {
    water:
      "Water deeply every 2–3 weeks in summer; reduce to once a month in winter. Let soil dry completely between waterings.",
    light: "Bright indirect to direct sun; a south-facing window is ideal.",
    soil: "Well-draining cactus or succulent mix.",
    temperature: "55–80°F; not frost-hardy below 25°F.",
    fertilizer: "Feed once in spring with a balanced fertilizer diluted to half strength.",
    notes:
      "Gel is soothing for burns, but ingesting the latex layer under the skin can cause digestive upset. Overwatering is the most common cause of death.",
  },
  "Pilea cadierei": {
    water: "Water when the top inch of soil is dry, roughly every 1–2 weeks. Reduce in winter.",
    light: "Bright indirect light; avoid direct sun which fades the silver markings.",
    humidity: "Appreciates moderate humidity; mist occasionally.",
    fertilizer: "Feed monthly in spring and summer with a balanced liquid fertilizer.",
    pruning:
      "Pinch growing tips to encourage bushy growth; plants tend to get leggy after 2–3 years.",
  },
  "Eucharis amazonica": {
    water:
      "Water moderately when the top inch is dry; reduce significantly after flowering to trigger rebloom.",
    light: "Bright indirect light; protect from direct afternoon sun.",
    humidity: "Prefers high humidity (60%+).",
    temperature: "60–75°F; not frost-hardy.",
    fertilizer: "Feed every 2–3 weeks with a balanced liquid fertilizer during active growth.",
    notes: "Bulbs need a dry rest period of 6–8 weeks to initiate flowering.",
  },
  "Anthurium andraeanum": {
    water:
      "Water when the top inch of soil is dry, about every 1–2 weeks. Do not let it sit in water.",
    light: "Bright indirect light. Direct sun scorches the waxy spathes.",
    humidity: "Prefers 60–80% humidity; mist leaves or use a pebble tray.",
    temperature: "65–85°F; keep away from cold drafts.",
    fertilizer: "Feed every 6–8 weeks with a high-phosphorus fertilizer to encourage blooms.",
    notes: "Toxic to pets and humans. Wipe leaves regularly to keep them glossy and remove dust.",
  },
  "Dypsis lutescens": {
    water:
      "Keep soil evenly moist but never waterlogged; water every 1–2 weeks and allow top inch to dry.",
    light: "Bright indirect light; tolerates medium light but grows faster with more light.",
    humidity: "Prefers 50%+ humidity; brown leaf tips indicate dry air.",
    temperature: "60–85°F; sensitive to cold below 50°F.",
    fertilizer: "Feed monthly in spring and summer with a palm fertilizer.",
    notes: "One of the best air-purifying palms. Spider mites are a common pest in dry conditions.",
  },
  "Syngonium podophyllum": {
    water: "Water when the top inch of soil is dry, about every 1–2 weeks. Tolerates some drought.",
    light:
      "Low to bright indirect light; variegated varieties need more light to keep their color.",
    humidity: "Appreciates moderate to high humidity.",
    fertilizer: "Feed monthly in the growing season with a balanced liquid fertilizer.",
    pruning: "Trim vining stems to keep compact; vines can be trained on a moss pole.",
    notes: "Toxic to pets and children. Leaves change shape as the plant matures.",
  },
  "Peperomia obtusifolia": {
    water:
      "Water when the top half of the soil is dry; roughly every 2 weeks. Very drought-tolerant.",
    light: "Medium to bright indirect light. Tolerates fluorescent office lighting well.",
    fertilizer: "Feed once a month in spring and summer with a diluted balanced fertilizer.",
    notes: "Stores water in thick leaves — overwatering is the primary risk. Non-toxic to pets.",
  },
  "Soleirolia soleirolii": {
    water:
      "Keep soil consistently moist but not waterlogged; water every few days in warm weather.",
    light: "Low to medium indirect light; one of the few plants that thrives in low light.",
    humidity: "Loves high humidity; excellent for terrariums.",
    temperature: "50–75°F; frost-sensitive.",
    notes:
      "Very fast-spreading; in mild outdoor climates can become invasive. Wilts dramatically when dry but recovers quickly with water.",
  },
  "Parodia magnifica": {
    water: "Water every 2–3 weeks in summer when soil is completely dry; stop watering in winter.",
    light: "Bright direct or indirect light; at least 4–6 hours of sun.",
    soil: "Fast-draining cactus mix with added perlite.",
    temperature: "50–85°F; tolerates brief cold to 25°F if kept dry.",
    fertilizer: "Feed once in spring with a cactus fertilizer.",
    notes:
      "Spines can be irritating; handle with care. Very prone to root rot — always err on the side of underwatering.",
  },
  "Musa acuminata": {
    water:
      "Water deeply and regularly to keep soil consistently moist; every 3–5 days in warm weather.",
    light: "Full sun to bright indirect light; needs as much light as possible indoors.",
    humidity: "Prefers 60%+ humidity; mist frequently or use a humidifier.",
    temperature: "60–85°F; cold below 50°F will damage leaves.",
    fertilizer: "Feed every 2 weeks with a high-potassium fertilizer during the growing season.",
    notes:
      "Grows very large quickly indoors. Fruit production indoors is rare without excellent light.",
  },
  "Ferocactus wislizeni": {
    water: "Water every 2–4 weeks in summer when completely dry; do not water at all in winter.",
    light: "Full sun; needs 6+ hours of direct sunlight.",
    soil: "Gritty, fast-draining cactus mix.",
    temperature: "Hardy to around 10–15°F; prefers hot and dry conditions.",
    fertilizer: "Feed once in spring with a low-nitrogen cactus fertilizer.",
    notes: "Very slow growing. Do not repot too frequently — slightly rootbound is fine.",
  },
  "Strelitzia reginae": {
    water:
      "Water when the top 2 inches of soil are dry; every 1–2 weeks in summer, less in winter.",
    light: "Bright direct to indirect light; a south-facing window is ideal.",
    temperature: "55–85°F; can tolerate brief dips to 45°F.",
    fertilizer: "Feed monthly in spring and summer with a balanced liquid fertilizer.",
    pruning: "Remove dead flower stalks at the base.",
    notes: "Blooms best when slightly rootbound. Takes 3–5 years to flower from seed or division.",
  },
  "Asplenium nidus": {
    water:
      "Water when the top inch of soil is dry; pour water around the edges of the pot, not into the crown.",
    light: "Low to medium indirect light; tolerates shade better than most ferns.",
    humidity: "Requires high humidity (60%+); ideal for bathrooms.",
    temperature: "60–85°F; keep away from cold drafts.",
    fertilizer: "Feed monthly in spring and summer with a diluted balanced fertilizer.",
    notes:
      "New fronds emerge from the center; do not damage this growing point. Prone to scale insects.",
  },
  "Astrophytum myriostigma": {
    water: "Water every 2–3 weeks in summer when soil is completely dry; sparingly in winter.",
    light: "Bright indirect to direct sunlight; a south-facing window is best.",
    soil: "Very well-draining cactus mix with extra grit.",
    temperature: "50–90°F; cold-hardy to around 20°F if dry.",
    fertilizer: "Apply a diluted cactus fertilizer once in spring.",
    notes: "Has no spines, making it safer to handle than most cacti. Very prone to root rot.",
  },
  "Alocasia reginula": {
    water:
      "Water when the top inch of soil is dry; roughly every 1–2 weeks. Very sensitive to overwatering.",
    light: "Bright indirect light only; direct sun bleaches the dark velvety leaves.",
    humidity: "Requires 60%+ humidity. Use a humidifier for best results.",
    temperature: "65–85°F; do not expose to temps below 55°F.",
    fertilizer: "Feed monthly in spring and summer with a diluted balanced fertilizer.",
    notes:
      "Toxic to pets and humans. Prone to spider mites in dry conditions. Goes dormant in low light.",
  },
  "Lophophora williamsii": {
    water: "Water sparingly every 3–4 weeks in summer when fully dry; do not water in winter.",
    light: "Bright direct sun; a south-facing window is essential.",
    soil: "Very gritty, alkaline, fast-draining cactus mix.",
    temperature: "Hardy to around 20°F if dry; prefers warm summers.",
    notes:
      "Extremely slow-growing. Legal to possess as an ornamental in most US states but regulated in some; check local laws.",
  },
  "Nephrolepis exaltata": {
    water:
      "Keep soil consistently moist but not waterlogged; water every 3–5 days, more in warm weather.",
    light: "Bright indirect light; tolerates medium light.",
    humidity: "Needs 50%+ humidity; ideal for kitchens or bathrooms. Brown tips indicate dry air.",
    temperature: "60–75°F; dislikes cold and drafts.",
    fertilizer:
      "Feed monthly during spring and summer with a balanced fertilizer at half strength.",
    notes:
      "One of the best air-purifying plants. Non-toxic to pets. Spreads via stolons — remove runners to control size.",
  },
  "Opuntia microdasys": {
    water:
      "Water every 2–3 weeks in summer when soil is fully dry; once a month or not at all in winter.",
    light: "Full direct sun; a south-facing window is essential.",
    soil: "Gritty cactus mix with excellent drainage.",
    temperature: "Hardy to around 20°F if kept dry.",
    fertilizer: "Apply a cactus fertilizer once in spring.",
    notes:
      "Glochids (tiny hair-like spines) are barbed and nearly invisible — handle with tongs or thick gloves. Very irritating if embedded in skin.",
  },
  "Sedum morganianum": {
    water: "Water every 2 weeks in summer when top inch is dry; once a month in winter.",
    light: "Bright indirect to direct light; avoid scorching midday sun.",
    soil: "Fast-draining succulent mix.",
    fertilizer: "Feed once in spring with a diluted succulent fertilizer.",
    notes:
      "Leaves detach very easily — place where it won't be bumped. Each dropped leaf can propagate a new plant.",
  },
  "Clivia miniata": {
    water:
      "Water when the top 2 inches are dry; reduce significantly in winter (once a month) to trigger blooming.",
    light: "Bright indirect light; never direct sun which scorches leaves.",
    temperature: "50–75°F; needs a cool winter period (50–55°F for 6–8 weeks) to initiate flowers.",
    fertilizer: "Feed every 2 weeks in spring and summer with a high-phosphorus fertilizer.",
    notes: "Toxic to pets and humans. Blooms best when rootbound — repot only every 3–5 years.",
  },
  "Caladium bicolor": {
    water:
      "Keep soil consistently moist during active growth; allow to dry and reduce watering when leaves die back in fall.",
    light: "Bright indirect light; direct sun bleaches the colorful leaves.",
    humidity: "Requires 60%+ humidity for best leaf color.",
    temperature: "65–85°F; tubers rot below 60°F.",
    fertilizer: "Feed every 2–3 weeks with a balanced liquid fertilizer during spring and summer.",
    notes: "Toxic to pets and humans. Goes dormant in fall — store dry tubers above 50°F.",
  },
  "Calathea ornata": {
    water:
      "Keep soil evenly moist but not wet; water every 1–2 weeks with filtered or distilled water.",
    light: "Low to medium indirect light; avoid direct sun which fades the leaf patterns.",
    humidity: "Requires 60%+ humidity; low humidity causes brown leaf edges.",
    temperature: "65–80°F; very sensitive to cold drafts.",
    fertilizer: "Feed monthly in spring and summer with a diluted balanced fertilizer.",
    notes:
      "Leaves fold upward at night (nyctinasty). Sensitive to fluoride in tap water — use filtered water if possible.",
  },
  "Streptocarpus capensis": {
    water: "Water when the top inch is dry; avoid waterlogging and never let it sit in water.",
    light: "Bright indirect light; north or east window is ideal.",
    humidity: "Prefers moderate to high humidity.",
    fertilizer: "Feed every 2 weeks during spring and summer with a high-potassium fertilizer.",
    notes:
      "Remove spent flower stalks to encourage continuous blooming. Can be propagated easily from leaf cuttings.",
  },
  "Aspidistra elatior": {
    water: "Water every 2–3 weeks; very drought-tolerant. Reduce watering in winter.",
    light: "Low to medium indirect light; one of the most shade-tolerant houseplants available.",
    temperature: "45–85°F; extremely tough and adaptable.",
    fertilizer:
      "Feed 2–3 times per year with a balanced fertilizer; slow-growing and needs little feeding.",
    notes: "Nearly indestructible. Keep leaves dusted for best appearance. Non-toxic to pets.",
  },
  "Agave parryi": {
    water: "Water every 2–4 weeks in summer; once a month or less in winter.",
    light: "Full direct sun; needs 6+ hours outdoors or a very sunny south window indoors.",
    soil: "Sandy, well-draining soil; add perlite to potting mix.",
    temperature: "Hardy to -20°F (USDA zone 5); one of the hardiest agaves.",
    notes:
      "Spines are very sharp. Excellent xeriscape plant. Monocarpic — parent plant dies after flowering.",
  },
  "Tillandsia fasciculata": {
    water:
      "Mist 3 times a week or soak for 30 minutes weekly; allow to dry completely within 4 hours.",
    light: "Bright indirect light; can take some morning direct sun.",
    humidity: "Prefers 50–70% humidity.",
    fertilizer: "Use a bromeliad fertilizer at 1/4 strength once a month.",
    notes: "One of the larger tillandsia species. Good airflow is critical to prevent base rot.",
  },
  "Aglaonema commutatum": {
    water:
      "Water when the top 1–2 inches of soil are dry; every 1–2 weeks. Tolerates irregular watering.",
    light:
      "Low to medium indirect light; one of the best plants for dim offices. Darker varieties tolerate the least light.",
    temperature: "60–85°F; very sensitive to temperatures below 55°F.",
    fertilizer: "Feed every 2 months during spring and summer with a balanced fertilizer.",
    notes:
      "Toxic to pets. Red and pink varieties need brighter light to maintain color. Very easy to grow.",
  },
  "Pilea peperomioides": {
    water: "Water when the top inch of soil is dry; every 1–2 weeks. Sensitive to overwatering.",
    light: "Bright indirect light; rotate regularly for even growth.",
    fertilizer: "Feed monthly in spring and summer with a balanced liquid fertilizer.",
    pruning: "Remove offsets (pups) at the base to propagate or keep the plant tidy.",
    notes: "Non-toxic to pets. Leaves will curl downward if thirsty and droop if overwatered.",
  },
  "Schlumbergera bridgesii": {
    water:
      "Water when the top inch is dry during active growth; reduce after flowering to encourage next bloom cycle.",
    light: "Bright indirect light; avoid direct sun.",
    humidity: "Prefers moderate to high humidity.",
    temperature: "60–70°F; needs cool nights (50–55°F) in fall for 6 weeks to set flower buds.",
    fertilizer: "Feed monthly with a high-potassium fertilizer from spring through early fall.",
    notes:
      "Not a true desert cactus — it is a tropical epiphyte. Reduce water and light in fall to trigger blooming.",
  },
  "Opuntia rufida": {
    water: "Water every 2–3 weeks in summer; once a month or not at all in winter.",
    light: "Full direct sun.",
    soil: "Fast-draining cactus mix.",
    temperature: "Hardy to about 15°F.",
    notes:
      "Has glochids (barbed bristles) instead of visible spines — they are still very irritating. Handle with thick gloves or tongs.",
  },
  "Clivia nobilis": {
    water: "Water when the top 2 inches are dry; reduce in winter to once a month.",
    light: "Bright indirect light; no direct sun.",
    temperature: "Needs a cool winter period (50–55°F) to trigger blooms.",
    fertilizer: "Feed monthly in spring and summer with a balanced fertilizer.",
    notes: "Toxic to pets and humans. Blooms best when pot-bound.",
  },
  "Cereus repandus": {
    water: "Water every 2–3 weeks in summer when soil is fully dry; sparingly in winter.",
    light: "Bright to direct sunlight; thrives in a south window.",
    soil: "Fast-draining cactus mix.",
    temperature: "Hardy to about 25°F if dry.",
    fertilizer: "Apply a cactus fertilizer once in spring.",
    notes: "Can grow very tall (6+ ft) indoors over time. Fast growing for a cactus.",
  },
  "Dracaena fragrans": {
    water:
      "Water when the top 1–2 inches of soil are dry; every 1–2 weeks. Very sensitive to fluoride.",
    light: "Low to bright indirect light; one of the most adaptable dracaenas.",
    temperature: "60–80°F; keep away from cold drafts.",
    fertilizer: "Feed 2–3 times per year with a balanced fertilizer; avoid over-fertilizing.",
    notes:
      "Toxic to pets. Brown leaf tips are usually caused by fluoride in tap water or low humidity — use filtered water.",
  },
  "Codiaeum variegatum": {
    water: "Keep soil consistently moist during the growing season; reduce slightly in winter.",
    light: "Bright direct to indirect light; needs high light to maintain vibrant leaf color.",
    humidity: "Prefers 50%+ humidity; low humidity causes leaf drop.",
    temperature: "60–85°F; very sensitive to cold and drafts — leaf drop is common when moved.",
    fertilizer: "Feed monthly in spring and summer with a high-nitrogen fertilizer.",
    notes:
      "Toxic to pets and humans. Sap can cause skin irritation. Notoriously temperamental — avoid moving or drafts.",
  },
  "Euphorbia milii": {
    water: "Water when the top inch of soil is dry; drought-tolerant. Reduce in winter.",
    light: "Bright direct sunlight; at least 3–4 hours of direct sun daily.",
    soil: "Fast-draining cactus or succulent mix.",
    temperature: "50–90°F; not frost-hardy.",
    notes:
      "Milky sap is toxic and irritating to skin and eyes. Thorns are very sharp. Long-blooming with proper light.",
  },
  "Cyclamen persicum": {
    water:
      "Water from below by setting the pot in a saucer of water for 30 minutes; avoid wetting the crown or tuber.",
    light: "Bright indirect light; cool, bright conditions in winter when in bloom.",
    temperature: "50–65°F; prefers cool temperatures. Will go dormant in summer heat.",
    fertilizer: "Feed every 2 weeks with a high-potassium fertilizer while in bloom.",
    notes:
      "Toxic to pets. Goes dormant in summer — reduce watering until new growth emerges in fall.",
  },
  "Adenium obesum": {
    water:
      "Water every 1–2 weeks in summer when top 2 inches are dry; stop watering almost entirely in winter.",
    light: "Full direct sun; 6+ hours daily.",
    soil: "Very fast-draining cactus mix.",
    temperature: "60–90°F; will drop leaves below 50°F; not frost-hardy.",
    fertilizer: "Feed every 2 weeks in spring and summer with a high-phosphorus fertilizer.",
    notes:
      "Highly toxic to pets and humans — all parts contain toxic compounds. Swollen base (caudex) stores water.",
  },
  "Euphorbia tithymaloides": {
    water: "Water every 2 weeks in summer when top inch is dry; monthly in winter.",
    light: "Bright indirect to direct light.",
    temperature: "60–85°F; not frost-hardy.",
    notes:
      "Milky sap is toxic and irritating. Despite common name 'redbird cactus' it is not a true cactus.",
  },
  "Dracaena marginata": {
    water: "Water when the top 1–2 inches are dry; every 1–2 weeks. Reduce in winter.",
    light:
      "Low to bright indirect light; tolerates low light but grows faster in brighter conditions.",
    temperature: "60–80°F; avoid cold drafts.",
    fertilizer: "Feed 2–3 times per year with a balanced fertilizer.",
    notes:
      "Toxic to pets. Brown tips often indicate fluoride sensitivity or low humidity — use filtered water.",
  },
  "Dieffenbachia seguine": {
    water: "Water when the top inch is dry; every 1–2 weeks. Reduce in winter.",
    light: "Low to bright indirect light; variegated types need more light.",
    humidity: "Prefers moderate to high humidity.",
    temperature: "60–85°F; sensitive to cold.",
    fertilizer: "Feed monthly in spring and summer with a balanced fertilizer.",
    notes:
      "Highly toxic — sap causes severe mouth burning and temporary speechlessness. Keep away from children and pets.",
  },
  "Schefflera arboricola": {
    water:
      "Water when the top inch of soil is dry; every 1–2 weeks. Drought-tolerant once established.",
    light: "Medium to bright indirect light.",
    temperature: "60–80°F.",
    fertilizer: "Feed monthly in spring and summer.",
    pruning: "Prune leggy stems freely to encourage a bushier shape.",
    notes: "Toxic to pets. Spider mites are a common pest. Can be trained as a bonsai.",
  },
  "Hatiora gaertneri": {
    water:
      "Keep slightly moist during growth; reduce after flowering to initiate the next bloom cycle.",
    light: "Bright indirect light.",
    humidity: "Prefers moderate to high humidity.",
    temperature: "Needs cool nights (55–60°F) in late winter to set buds for spring blooms.",
    fertilizer: "Feed monthly with a balanced fertilizer from spring through late summer.",
    notes:
      "Like the Christmas cactus, it is a tropical epiphyte. Blooms in spring rather than winter.",
  },
  "Echeveria elegans": {
    water: "Water every 2 weeks in summer when top inch is dry; monthly in winter.",
    light: "Bright direct to indirect light; needs 4–6 hours of sun.",
    soil: "Fast-draining succulent mix.",
    temperature: "Hardy to about 25°F briefly; prefers 60–80°F.",
    fertilizer: "Feed once in spring with a diluted succulent fertilizer.",
    notes:
      "Non-toxic to pets. Etiolation (stretching) occurs in low light. Do not let water pool in the rosette.",
  },
  "Portulacaria afra": {
    water: "Water every 2 weeks in summer when dry; monthly or less in winter.",
    light: "Bright indirect to direct light.",
    soil: "Fast-draining succulent or cactus mix.",
    fertilizer: "Feed once in spring and once in summer with a diluted balanced fertilizer.",
    notes: "Non-toxic to pets and livestock. Excellent for bonsai training. Very drought-tolerant.",
  },
  "Alocasia macrorrhizos": {
    water: "Water when the top inch of soil is dry; keep evenly moist but never soggy.",
    light: "Bright indirect light; tolerates some direct morning sun.",
    humidity: "Requires high humidity (60%+).",
    temperature: "65–85°F; cold-sensitive.",
    fertilizer: "Feed every 2 weeks in spring and summer with a balanced liquid fertilizer.",
    notes:
      "Toxic to pets and humans. Goes dormant in low light and winter. Watch for spider mites.",
  },
  "Peperomia caperata": {
    water:
      "Water when the top half of soil is dry; roughly every 10–14 days. Very sensitive to overwatering.",
    light: "Medium to bright indirect light.",
    fertilizer: "Feed once a month in spring and summer with a diluted balanced fertilizer.",
    notes:
      "Non-toxic to pets. Stores water in its thick, textured leaves. Excellent beginner plant.",
  },
  "Hedera helix": {
    water: "Water when the top inch of soil is dry; allow to dry slightly more in winter.",
    light: "Low to bright indirect light; variegated types need more light.",
    humidity: "Prefers cool, moderately humid conditions.",
    temperature: "45–75°F; prefers cooler conditions than most houseplants.",
    fertilizer: "Feed monthly in spring and summer.",
    notes:
      "Toxic to pets and humans. Can be invasive outdoors in mild climates. Spider mites thrive in warm, dry indoor conditions.",
  },
  "Euphorbia obesa": {
    water:
      "Water every 2–3 weeks in summer when soil is fully dry; once a month or less in winter.",
    light: "Bright indirect to direct sun.",
    soil: "Gritty, fast-draining cactus mix.",
    temperature: "Hardy to about 25°F if dry.",
    notes: "Milky sap is toxic. Plants are either male or female — you need both to produce seeds.",
  },
  "Oxalis triangularis": {
    water: "Water when the top inch of soil is dry; reduce when leaves die back for dormancy.",
    light: "Bright indirect light; needs good light to maintain purple color and stay open.",
    temperature: "60–75°F.",
    fertilizer: "Feed monthly in spring and summer with a balanced fertilizer.",
    notes:
      "Non-toxic to pets. Folds leaves and flowers at night (nyctinasty). Goes dormant periodically — this is normal; stop watering until new growth appears.",
  },
  "Ficus lyrata": {
    water:
      "Water when the top 1–2 inches of soil are dry; roughly every 1–2 weeks. Reduce in winter.",
    light: "Bright indirect light; needs a consistently bright spot — will drop leaves if moved.",
    humidity: "Prefers 30–65% humidity.",
    temperature: "60–85°F; sensitive to cold drafts and sudden temperature changes.",
    fertilizer: "Feed monthly in spring and summer with a balanced fertilizer.",
    notes:
      "Toxic to pets and humans. Very sensitive to being moved — choose its spot carefully. Wipe large leaves to keep them dust-free.",
  },
  "Kalanchoe blossfeldiana": {
    water: "Water when the top inch of soil is dry; every 2–3 weeks. Very drought-tolerant.",
    light: "Bright direct to indirect light; needs high light to rebloom.",
    temperature: "55–80°F.",
    fertilizer: "Feed monthly with a high-potassium fertilizer during spring and summer.",
    notes:
      "Toxic to pets. To rebloom, give 14 hours of uninterrupted darkness daily for 6 weeks in fall.",
  },
  "Neoregelia carolinae": {
    water:
      "Keep the central cup (urn) filled with fresh water at all times; water the soil only when it dries out.",
    light: "Bright indirect light; good light enhances the red coloration.",
    humidity: "Prefers 50%+ humidity.",
    temperature: "60–80°F.",
    fertilizer: "Add a diluted bromeliad fertilizer to the cup monthly.",
    notes:
      "The main rosette blooms once then dies, but produces offsets (pups) that can be separated.",
  },
  "Abutilon pictum": {
    water: "Keep soil consistently moist during the growing season; reduce in winter.",
    light: "Bright indirect to direct light; needs at least 4–6 hours of sun to bloom well.",
    temperature: "55–75°F.",
    fertilizer: "Feed every 2 weeks in spring and summer with a high-potassium fertilizer.",
    pruning: "Prune back by one-third in spring to encourage bushy growth and more flowers.",
    notes:
      "Watch for whitefly and spider mites — common pests. Needs repotting annually for best performance.",
  },
  "Asparagus densiflorus": {
    water: "Water when the top inch of soil is dry; every 1–2 weeks.",
    light: "Bright indirect light; tolerates some direct morning sun.",
    temperature: "55–75°F.",
    fertilizer: "Feed monthly in spring and summer.",
    notes:
      "Not a true fern. Berries are toxic to pets. Very drought-tolerant once established. Naturalizes outdoors in USDA zones 9–11.",
  },
  "Pilea involucrata": {
    water: "Water when the top inch of soil is dry; roughly every 1–2 weeks.",
    light: "Medium to bright indirect light.",
    humidity: "Prefers moderate to high humidity.",
    fertilizer: "Feed monthly in spring and summer.",
    pruning: "Pinch tips to keep bushy; replace every 2–3 years as plants become leggy.",
  },
  "Gasteria bicolor": {
    water: "Water every 2–3 weeks in summer when soil is completely dry; monthly in winter.",
    light: "Bright indirect light; more forgiving of low light than aloes.",
    soil: "Fast-draining succulent mix.",
    temperature: "50–80°F.",
    fertilizer: "Feed once in spring with a diluted succulent fertilizer.",
    notes: "Non-toxic to pets. Excellent for beginners. Very tolerant of neglect.",
  },
  "Graptopetalum paraguayense": {
    water: "Water every 2 weeks in summer when top inch is dry; monthly in winter.",
    light: "Bright indirect to direct light; color intensifies with more sun.",
    soil: "Fast-draining succulent mix.",
    temperature: "Hardy to about 20°F briefly.",
    notes:
      "Non-toxic. Leaves drop easily and readily propagate new plants. Pinkish coloring develops with sun stress.",
  },
  "Epipremnum aureum": {
    water:
      "Water when the top inch of soil is dry; roughly every 1–2 weeks. Very drought-tolerant.",
    light: "Low to bright indirect light; one of the best plants for low-light conditions.",
    temperature: "60–85°F.",
    fertilizer: "Feed monthly in spring and summer with a balanced fertilizer.",
    pruning: "Trim vines freely to control length; cuttings root easily in water.",
    notes:
      "Toxic to pets and humans. Nearly indestructible. Yellow leaves usually mean overwatering.",
  },
  "Cissus rhombifolia": {
    water: "Water when the top inch of soil is dry; every 1–2 weeks.",
    light: "Low to medium indirect light; one of the more shade-tolerant hanging plants.",
    humidity: "Appreciates moderate humidity.",
    fertilizer: "Feed monthly in spring and summer.",
    pruning: "Trim regularly to encourage branching and fuller growth.",
    notes: "Prone to powdery mildew in poor air circulation. Non-toxic to pets.",
  },
  "Guzmania lingulata": {
    water:
      "Keep the central cup filled with fresh water; flush and refill monthly. Water soil only when dry.",
    light: "Medium to bright indirect light.",
    humidity: "Prefers 60%+ humidity.",
    temperature: "60–80°F.",
    fertilizer: "Add a diluted bromeliad fertilizer to the cup monthly.",
    notes: "Central rosette blooms once then dies; offsets (pups) can be separated and grown on.",
  },
  "Haworthiopsis attenuata": {
    water: "Water every 2–3 weeks in summer when soil is fully dry; once a month in winter.",
    light: "Bright indirect light; tolerates lower light better than most succulents.",
    soil: "Fast-draining succulent or cactus mix.",
    temperature: "Hardy to about 40°F; prefers 65–80°F.",
    fertilizer: "Feed once in spring with a diluted succulent fertilizer.",
    notes:
      "Non-toxic to pets. Excellent beginner succulent. Avoid direct hot afternoon sun which causes browning.",
  },
  "Philodendron hederaceum": {
    water: "Water when the top inch of soil is dry; every 1–2 weeks.",
    light: "Low to bright indirect light; very adaptable.",
    temperature: "60–85°F.",
    fertilizer: "Feed monthly in spring and summer.",
    notes:
      "Toxic to pets and humans. One of the easiest and most forgiving houseplants. Yellow leaves = overwatering.",
  },
  "Hoya carnosa compacta": {
    water:
      "Water when the top half of soil is dry; very drought-tolerant. Allow to dry more in winter.",
    light: "Bright indirect light; needs good light to bloom.",
    humidity: "Appreciates moderate to high humidity.",
    temperature: "60–80°F.",
    fertilizer: "Feed monthly in spring and summer with a high-potassium fertilizer.",
    notes:
      "Do not remove the spent flower spurs (peduncles) — new blooms emerge from the same spurs. Toxic to pets if ingested in quantity.",
  },
  "Hoya carnosa": {
    water: "Water when the top half of soil is dry; roughly every 2 weeks. Very drought-tolerant.",
    light: "Bright indirect light; some morning direct sun is fine.",
    humidity: "Appreciates 50%+ humidity.",
    temperature: "60–80°F.",
    fertilizer: "Feed monthly in spring and summer with a high-potassium fertilizer.",
    notes:
      "Do not remove old flower spurs. Long-lived and blooms more freely when slightly pot-bound.",
  },
  "Tradescantia zebrina": {
    water: "Water when the top inch is dry; every 1–2 weeks.",
    light: "Bright indirect light; needs good light to maintain purple and silver variegation.",
    fertilizer: "Feed monthly in spring and summer.",
    pruning: "Pinch or trim leggy stems frequently; cuttings root easily in water.",
    notes:
      "Can cause skin irritation in sensitive individuals. Very fast-growing; repot or refresh cuttings yearly.",
  },
  "Ficus elastica": {
    water: "Water when the top 1–2 inches of soil are dry; every 1–2 weeks.",
    light: "Medium to bright indirect light; burgundy varieties need more light.",
    temperature: "60–85°F; dislikes cold drafts.",
    fertilizer: "Feed monthly in spring and summer.",
    pruning: "Prune to maintain shape; sap is milky and irritating.",
    notes: "Toxic to pets. Wipe leaves regularly. Very easy to care for once stable.",
  },
  "Crassula ovata": {
    water: "Water every 2–3 weeks in summer when soil is fully dry; once a month in winter.",
    light: "Bright indirect to direct light; needs 4+ hours of sun.",
    soil: "Fast-draining succulent mix.",
    temperature: "Hardy to about 25°F briefly; prefers 65–80°F.",
    fertilizer: "Feed once in spring and once in summer with a diluted succulent fertilizer.",
    notes:
      "Toxic to pets. One of the most popular and long-lived houseplants. Overwatering is the main killer.",
  },
  "Spathiphyllum wallisii": {
    water:
      "Water when the top inch of soil is dry; every 1–2 weeks. Will visibly droop when thirsty.",
    light: "Low to medium indirect light; one of the few flowering plants for dim conditions.",
    humidity: "Prefers 50%+ humidity; brown tips indicate dry air.",
    temperature: "65–85°F; sensitive to cold.",
    fertilizer: "Feed monthly in spring and summer with a balanced fertilizer.",
    notes: "Toxic to pets and humans. Easy to grow and reliable bloomer. Excellent air purifier.",
  },
  "Ludisia discolor": {
    water: "Keep soil consistently moist but never waterlogged; water every 5–7 days.",
    light: "Low to medium indirect light; one of the best orchids for low light.",
    humidity: "Requires 60%+ humidity.",
    temperature: "60–80°F.",
    fertilizer:
      "Feed every 2 weeks during growth with a balanced orchid fertilizer at half strength.",
    notes: "Grown for its stunning iridescent foliage, not flowers. Excellent for terrariums.",
  },
  "Rhipsalis baccifera": {
    water: "Water when the top inch is dry; every 1–2 weeks. More drought-tolerant than it looks.",
    light: "Low to medium indirect light; one of the most shade-tolerant cacti.",
    humidity: "Appreciates moderate to high humidity — it is a tropical epiphyte.",
    temperature: "55–80°F.",
    fertilizer: "Feed monthly in spring and summer with a diluted cactus or balanced fertilizer.",
    notes:
      "The only cactus native to the Old World (Africa). No spines. Excellent for hanging baskets.",
  },
  "Howea forsteriana": {
    water: "Water when the top inch of soil is dry; every 1–2 weeks. Sensitive to overwatering.",
    light: "Low to bright indirect light; one of the best palms for indoor low-light conditions.",
    humidity: "Prefers moderate humidity; brown tips indicate dry air.",
    temperature: "55–85°F.",
    fertilizer: "Feed monthly in spring and summer with a palm fertilizer.",
    notes: "Non-toxic to pets. Slow-growing but very long-lived. Spider mites are the main pest.",
  },
  "Aloe aristata": {
    water: "Water every 2–3 weeks in summer when fully dry; monthly in winter.",
    light: "Bright indirect light; tolerates lower light than most aloes.",
    soil: "Fast-draining succulent mix.",
    temperature: "Hardy to about 25°F if dry.",
    fertilizer: "Feed once in spring with a diluted fertilizer.",
    notes: "Excellent windowsill succulent. Produces offsets freely. Non-toxic.",
  },
  "Rhapis excelsa": {
    water: "Water when the top inch is dry; every 1–2 weeks.",
    light: "Low to bright indirect light; very adaptable.",
    humidity: "Prefers moderate humidity.",
    temperature: "50–85°F.",
    fertilizer: "Feed monthly in spring and summer with a palm fertilizer.",
    notes:
      "Non-toxic to pets. Slow-growing and expensive but extremely long-lived. Very clean, elegant appearance.",
  },
  "Aloe arborescens": {
    water: "Water every 2–3 weeks in summer when soil is dry; monthly in winter.",
    light: "Bright direct to indirect light.",
    soil: "Fast-draining succulent mix.",
    temperature: "Hardy to about 25°F; USDA zones 9–11 outdoors.",
    fertilizer: "Feed once in spring.",
    notes: "Used medicinally like Aloe vera. Produces offsets freely and grows large over time.",
  },
  "Nephrolepis cordifolia": {
    water: "Keep soil consistently moist; water every 3–5 days.",
    light: "Bright indirect light.",
    humidity: "Prefers 50%+ humidity.",
    temperature: "55–80°F.",
    fertilizer: "Feed monthly in spring and summer with a diluted balanced fertilizer.",
    notes: "Smaller and more tolerant than Boston fern. Produces small tubers on stolons.",
  },
  "Lithops aucampiae": {
    water:
      "Water only in late summer through fall when new leaves are forming; stop completely from December through June.",
    light: "Bright direct sunlight; needs 4–6 hours of direct sun.",
    soil: "Very gritty, well-draining mineral mix.",
    temperature: "50–90°F.",
    fertilizer: "Do not fertilize; very low-nutrient requirements.",
    notes:
      "The most common care mistake is overwatering. The old leaf pair must be completely withered before new leaves emerge.",
  },
  "Dracaena sanderiana": {
    water:
      "If growing in water, change the water every 1–2 weeks and keep roots covered but stems dry. If in soil, water when top inch is dry.",
    light: "Low to medium indirect light; avoid direct sun.",
    temperature: "60–80°F.",
    fertilizer: "If in water, add a few drops of liquid fertilizer every month.",
    notes:
      "Toxic to pets. Despite the name, not a true bamboo. Do not use chlorinated water — use filtered or let tap water sit overnight.",
  },
  "Ravenea rivularis": {
    water:
      "Keep soil consistently moist; water every 5–7 days. More drought-sensitive than most palms.",
    light: "Bright indirect light.",
    humidity: "Prefers 50%+ humidity.",
    temperature: "55–85°F.",
    fertilizer: "Feed monthly in spring and summer with a palm fertilizer.",
    notes: "Prone to spider mites in dry conditions. One of the faster-growing indoor palms.",
  },
  "Mammillaria hahniana": {
    water:
      "Water every 2–3 weeks in summer when soil is fully dry; not at all or once a month in winter.",
    light: "Bright direct to indirect light.",
    soil: "Fast-draining cactus mix.",
    temperature: "Hardy to about 20°F if dry.",
    fertilizer: "Feed once in spring with a cactus fertilizer.",
    notes:
      "White hair-like spines make it distinctive. Easy to grow and bloom. Produces a ring of small pink flowers in spring.",
  },
  "Epipremnum aureum 'Marble Queen'": {
    water: "Water when the top inch is dry; every 1–2 weeks.",
    light:
      "Bright indirect light; needs more light than green pothos to maintain white variegation.",
    temperature: "60–85°F.",
    fertilizer: "Feed monthly in spring and summer.",
    notes:
      "Toxic to pets and humans. Loses variegation in low light. Otherwise same care as golden pothos.",
  },
  "Aegagropila linnaei": {
    water: "Keep fully submerged in cool, clean freshwater; change water weekly.",
    light: "Low to medium indirect light; avoid direct sun which causes browning.",
    temperature: "50–75°F; prefers cool water.",
    notes:
      "Roll it gently when changing water to maintain its ball shape. Non-toxic. Grows very slowly — about 5mm per year.",
  },
  "Maranta leuconeura": {
    water: "Keep soil evenly moist; water every 1–2 weeks with room-temperature, filtered water.",
    light: "Low to medium indirect light; one of the better low-light foliage plants.",
    humidity: "Requires 60%+ humidity; brown edges indicate dry air.",
    temperature: "65–80°F.",
    fertilizer: "Feed every 2 weeks in spring and summer with a diluted balanced fertilizer.",
    notes: "Non-toxic to pets. Leaves fold upward at night. Sensitive to fluoride in tap water.",
  },
  "Medinilla magnifica": {
    water: "Water when the top inch of soil is dry; keep evenly moist during flowering.",
    light: "Bright indirect light; needs good light to bloom.",
    humidity: "Requires 60%+ humidity.",
    temperature: "60–80°F.",
    fertilizer: "Feed every 2 weeks in spring and summer with a high-potassium fertilizer.",
    notes:
      "One of the most spectacular flowering houseplants but requires warm, humid conditions to thrive.",
  },
  "Rosa chinensis minima": {
    water: "Keep soil consistently moist; water every 3–5 days.",
    light: "Bright direct light; needs 6+ hours of sun or strong grow lights.",
    humidity: "Appreciates moderate humidity; good air circulation prevents fungal disease.",
    fertilizer: "Feed every 2 weeks during the growing season with a rose fertilizer.",
    pruning: "Deadhead spent blooms regularly; prune back by one-third in early spring.",
    notes:
      "Susceptible to black spot, powdery mildew, and spider mites. Best placed near a very sunny window.",
  },
  "Ficus deltoidea": {
    water: "Water when the top inch is dry; every 1–2 weeks.",
    light: "Bright indirect light.",
    temperature: "60–85°F.",
    fertilizer: "Feed monthly in spring and summer.",
    notes:
      "Produces small ornamental fruits (figs) year-round. Very slow growing. Tolerates being pot-bound.",
  },
  "Pachira aquatica": {
    water: "Water deeply when the top 2–3 inches of soil are dry; roughly every 1–2 weeks.",
    light: "Medium to bright indirect light.",
    humidity: "Appreciates moderate to high humidity.",
    temperature: "60–85°F.",
    fertilizer: "Feed monthly in spring and summer with a balanced fertilizer.",
    notes:
      "Non-toxic to pets. Braided trunks are purely decorative. Very forgiving of neglect. Keep away from cold drafts.",
  },
  "Monstera deliciosa": {
    water:
      "Water when the top 1–2 inches of soil are dry; roughly every 1–2 weeks. Reduce in winter.",
    light: "Bright to medium indirect light. Avoid direct sun which scorches leaves.",
    humidity: "Prefers 60%+ humidity. Mist or use a humidifier in dry climates.",
    fertilizer: "Feed monthly with a balanced liquid fertilizer during spring and summer.",
    notes:
      "Toxic to pets and humans if ingested. Wipe leaves monthly to remove dust. Provide a moss pole for larger specimens.",
  },
  "Monstera adansonii": {
    water: "Water when the top inch is dry; every 1–2 weeks.",
    light: "Medium to bright indirect light.",
    humidity: "Prefers 60%+ humidity.",
    temperature: "65–85°F.",
    fertilizer: "Feed monthly in spring and summer.",
    notes:
      "Toxic to pets and humans. Fast-growing vine; train on a pole or let trail from a hanging basket.",
  },
  "Gymnocalycium mihanovichii": {
    water: "Water every 2–3 weeks in summer when dry; once a month or not at all in winter.",
    light: "Bright indirect light; direct sun can damage the grafted colorful top.",
    soil: "Fast-draining cactus mix.",
    temperature: "50–85°F.",
    fertilizer: "Feed once in spring with a diluted cactus fertilizer.",
    notes:
      "The colorful ball (lacking chlorophyll) is grafted onto a green cactus base. If the base dies, so does the top.",
  },
  "Dracaena trifasciata": {
    water:
      "Water every 2–6 weeks; one of the most drought-tolerant houseplants. Allow soil to dry completely.",
    light: "Low to bright indirect light; survives almost anywhere.",
    temperature: "60–80°F; protect from frost.",
    fertilizer: "Feed 2–3 times per year with a balanced fertilizer.",
    notes:
      "Toxic to pets. Nearly indestructible. Overwatering is the only common cause of failure. Excellent air purifier.",
  },
  "Myrtus communis": {
    water: "Water when the top inch of soil is dry; keep evenly moist. Avoid waterlogging.",
    light: "Bright direct to indirect light.",
    temperature: "Hardy to about 15°F (USDA zones 8–11); grow indoors in colder climates.",
    fertilizer: "Feed monthly in spring and summer.",
    pruning: "Clip regularly to maintain shape; excellent for topiary.",
    notes: "Aromatic leaves. Can be trained as a standard or topiary. Prone to scale insects.",
  },
};
