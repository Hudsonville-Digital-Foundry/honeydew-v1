export const marketingNav = {
  brand: "honeydew",
  links: [
    { label: "Features", href: "#features" },
    { label: "Story", href: "#story" },
    { label: "Pricing", href: "#pricing" },
  ],
  signInLabel: "Sign in",
  signInHref: "/login",
  ctaLabel: "Request access",
  ctaHref: "/signup",
} as const;

export const hero = {
  badge: "Private beta · By invitation",
  headline: "The quiet operating system for your home.",
  subhead:
    "Honeydew keeps your household's chores, documents, and reminders in sync — even when the WiFi isn't.",
  primaryCta: { label: "Request access", href: "/signup" },
  secondaryCta: { label: "See what's inside", href: "#features" },
  syncBadge: "Synced across 3 devices",
  deviceImage: {
    src: "https://lh3.googleusercontent.com/aida-public/AB6AXuBgSVX2duOxsJY_tNaNu2TL04qWBMt8k4vPHxlcu79DRwbsKklijqlm9J8oX6qbdccVN0de32hBc6UTWsMzZt9YI1j2no7O7sANl_EjFcLCgb2RstvaHTg3tVEiNvUSQ42knQbDLb-2gdKZBTn4xpAFlXnRH3KDnCV0FDi_zEFUrL693vYr4j_aL_Az_6t9zANhWJeZeymND2RsAx_PxkM3CVQjAjidivI_-CzLwY-Qp1hHlnWjh1BkFRfaygHdKRTY4OPhZ9x-tAY",
    alt: "A minimalist workspace with a MacBook and iPhone showing the Honeydew interface — clean white surfaces with soft mint accents.",
  },
} as const;

export const featureTriad = [
  {
    icon: "cloud_off",
    title: "Offline-first. Sync later.",
    body: "Your home records stay with you. When the WiFi returns, everything quietly catches up.",
  },
  {
    icon: "home_work",
    title: "Built around the home, not the inbox.",
    body: "Honeydew organizes life by rooms, routines, and the people who share them — not by threads.",
  },
  {
    icon: "energy_savings_leaf",
    title: "Reminders that feel human.",
    body: "Gentle nudges instead of aggressive pings. Honeydew remembers so you don't have to brace for it.",
  },
] as const;

export const productStories = [
  {
    title: "Shared Chores",
    body: "The dishes, the laundry, the bins on Tuesday night. Honeydew keeps the rhythm of who-does-what so nobody has to be the household manager by default.",
    bullets: ["Rotates fairly across the household", "Adjusts when life gets busy"],
    image: {
      src: "https://lh3.googleusercontent.com/aida-public/AB6AXuC8Tvb8H4TVdA0URjSNJdnSdybHTuCBCY-tSQCwd_FTZoyGMnvwObqyqODom4qFTEZlvELm-GMYAc9VahjPnfBna8xt1HFvnKbysQRHpm2xn1m9ImjTr4qhrEQfJQS-UyjTwahmovEA3kNfHEuGrWSdRokYREHqH9l_Q-k0V6XtbFL8k50dO00DCFZYyRVu40Vz-gKfsWM9yjjMJFILViiNqbf9B1X1_fISZIEnuMb3HDpi2IsCoRuJLYZkYYx25ltcshvRUQlQ4hM",
      alt: "Close-up of the Honeydew mobile chore list with soft pastel tags.",
    },
    glow: "from-aether-mesh-mint/60 to-aether-mesh-peach/60",
    imagePosition: "right" as const,
  },
  {
    title: "Document Vault",
    body: "The dishwasher manual, the lease, the boiler service receipt, the kid's vaccination record. One quiet place that knows where everything is when you actually need it.",
    chips: ["End-to-end encrypted", "Available offline"],
    image: {
      src: "https://lh3.googleusercontent.com/aida-public/AB6AXuBApjpxCYKrS5cxJmYxM33UJx5LR0tOgQeO_uUKc9BQNuEhB-GHneCOLstFid50IAzCW8zs53Fk2Ej5Adk6ekEi7HIeFGx-jUdGqHldk9IQmlRLrtJvjJc_EYt1WdpwCglTdQ0-PJ8qY0YImj3MmzwA5cSAa6ehTnGSN598KReWEqCy4KjHszAFoXRyZ_k-aDUCUqnac5og7ZgTg-cr4ulXQPAXqwxcrmg2MxIGym-8tJZcccNVRquTeSyyWY7iuAOYKTWuYbuWJPA",
      alt: "An organized desk with a tablet displaying the Honeydew document vault.",
    },
    glow: "from-aether-mesh-sky/60 to-aether-mesh-mint/60",
    imagePosition: "left" as const,
  },
  {
    title: "Maintenance Schedule",
    body: "Honeydew remembers the HVAC filter, the smoke alarm batteries, the gutter clean, the car inspection. Quiet maintenance, so the small things don't become the expensive things.",
    link: { label: "How preventative care works", href: "#" },
    image: {
      src: "https://lh3.googleusercontent.com/aida-public/AB6AXuD1P7g2EySULXUFT5euFTmqe225w0LX4u2SzGL88WbtkjLMOm5AB3k1XIM28AX25DQnnpqnM3kR1I4wBZ-eGREt6uGf2kEEPv3x3RuZu8Xn9lf9zxxdVdhPc87HhYQTfrKcKfLI3OpC8PscQF5s8S7AtU8fU0xItEIGTZuASOAJaaXwoN7ZP1Ur2LlzNYmHYDVW1tVqOz-4v-DyCvnblOsu6e2sOYIlVZhjplCSWVaHVPV7UY1i119YO6SiO4KrbKko6p-b3fvLME4",
      alt: "A modern home interior with a smart thermostat on a clean wall.",
    },
    glow: "from-aether-mesh-peach/60 to-aether-mesh-mint/60",
    imagePosition: "right" as const,
  },
] as const;

export const homeAccountSection = {
  headline: "Your home is the account.",
  body: "No more shared passwords or fragmented threads. Invite your family, partners, or roommates. One shared space for one shared home.",
  members: [
    { initials: "JD", tone: "mint" as const, angle: 0 },
    { initials: "SM", tone: "peach" as const, angle: 240 },
    { initials: "AK", tone: "sky" as const, angle: 120 },
  ],
} as const;

export const pricing = {
  headline: "Simple, honest pricing.",
  subhead: "Choose the rhythm that suits your home.",
  tiers: [
    {
      name: "Honeydew",
      tagline: "Essentials for individuals.",
      price: "$0",
      features: [
        "Personal task tracking",
        "Document storage (1GB)",
        "Offline availability",
      ],
      cta: { label: "Request access", href: "/signup", variant: "outline" as const },
      recommended: false,
    },
    {
      name: "Honeydew Family",
      tagline: "For households that move together.",
      price: "$8",
      priceSuffix: "/mo",
      features: [
        "Up to 6 household members",
        "Shared maintenance schedule",
        "Document storage (50GB)",
        "Priority human support",
      ],
      cta: { label: "Request access", href: "/signup", variant: "filled" as const },
      recommended: true,
    },
  ],
} as const;

export const finalCta = {
  badge: "Ready to begin",
  headline: "A calmer home is one tap away.",
  cta: { label: "Request access", href: "/signup" },
} as const;

export const footer = {
  brand: "honeydew",
  tagline: "A quiet operating system for intentional living.",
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
        { label: "Support", href: "mailto:support@honeydew.app" },
        { label: "Contact", href: "mailto:hello@honeydew.app" },
      ],
    },
  ],
  copyright: "© 2026 honeydew",
} as const;
