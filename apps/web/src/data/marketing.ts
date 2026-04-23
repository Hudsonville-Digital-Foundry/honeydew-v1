export const marketingNav = {
  brand: "honeydew",
  links: [
    { label: "Features", href: "#features" },
    { label: "Story", href: "#story" },
    { label: "Pricing", href: "#pricing" },
  ],
  signInLabel: "Sign in",
  signInHref: "/login",
  ctaLabel: "Get started",
  ctaHref: "/signup",
} as const;

export const hero = {
  headline: "Finally, a honey-do list worth keeping.",
  subhead:
    "Honeydew helps you manage tasks and maintenance, builds a living record of your home, and when you move on — it stays with the house.",
  primaryCta: { label: "Get started", href: "/signup" },
} as const;

export const featureTriad = [
  {
    icon: "ClipboardList",
    title: "Do",
    body: "Your honey-do list, elevated. Tasks, maintenance schedules, reminders — everything your home needs done.",
  },
  {
    icon: "BookOpen",
    title: "Know",
    body: "Every repair, warranty, appliance, contractor. Your home's memory grows with every entry.",
  },
  {
    icon: "Home",
    title: "Stays",
    body: "When you move on, the record doesn't go with you — it stays with the house, ready for whoever comes next.",
  },
] as const;

export const productStories = [
  {
    title: "Do",
    headline: "Your honey-do list, elevated.",
    body: "Track tasks, schedule maintenance, set reminders. Honeydew keeps your home's work organized so nothing gets lost or forgotten.",
    bullets: ["Tasks with due dates and recurrence", "Maintenance reminders by season"],
    imagePosition: "right" as const,
  },
  {
    title: "Know",
    headline: "Your home's living encyclopedia.",
    body: "Log every repair, file every warranty, record every contractor. Honeydew grows richer with every entry — a complete picture of your home that pays off when something needs fixing.",
    bullets: ["Appliances, warranties, serial numbers", "Repair history and contractor notes"],
    imagePosition: "left" as const,
  },
  {
    title: "Stays",
    headline: "It stays with the house.",
    body: "You put years of knowledge into your home. When you sell, that knowledge shouldn't disappear. Honeydew stays with the house, so the next owners pick up right where you left off.",
    bullets: ["Transferable home record at resale", "New owners start informed, not from scratch"],
    imagePosition: "right" as const,
  },
] as const;

export const homeAccountSection = {
  headline: "The home is the account.",
  body: "Invite your household — family, partner, roommates. Everyone shares the same living record. When you sell, transfer it to the new owners.",
  members: [
    { initials: "JD", tone: "sage" as const, angle: 0 },
    { initials: "SM", tone: "amber" as const, angle: 240 },
    { initials: "AK", tone: "ochre" as const, angle: 120 },
  ],
} as const;

export const pricing = {
  headline: "Simple, honest pricing.",
  subhead: "One home. One record.",
  tiers: [
    {
      name: "Honeydew",
      tagline: "Everything you need to get started.",
      price: "$0",
      features: [
        "Tasks, maintenance, and reminders",
        "Home record (1 home)",
        "Document storage (1GB)",
      ],
      cta: { label: "Get started", href: "/signup", variant: "outline" as const },
      recommended: false,
    },
    {
      name: "Honeydew Family",
      tagline: "For households that move together.",
      price: "$8",
      priceSuffix: "/mo",
      features: [
        "Up to 6 household members",
        "Full home encyclopedia",
        "Document storage (50GB)",
        "Home transfer at resale",
      ],
      cta: { label: "Get started", href: "/signup", variant: "filled" as const },
      recommended: true,
    },
  ],
} as const;

export const finalCta = {
  headline: "Get it Honey, Done.",
  subhead: "Start building your home's living record today.",
  cta: { label: "Get started", href: "/signup" },
} as const;

export const footer = {
  brand: "honeydew",
  tagline: "Your home's living encyclopedia.",
  columns: [
    {
      title: "Product",
      links: [
        { label: "Features", href: "#features" },
        { label: "Pricing", href: "#pricing" },
      ],
    },
    {
      title: "Legal",
      links: [
        { label: "Privacy", href: "/legal/privacy" },
        { label: "Terms", href: "/legal/terms" },
      ],
    },
    {
      title: "Connect",
      links: [
        { label: "Support", href: "mailto:support@honeydewdone.app" },
        { label: "Contact", href: "mailto:hello@honeydewdone.app" },
      ],
    },
  ],
  copyright: "© 2026 Honeydew",
} as const;
