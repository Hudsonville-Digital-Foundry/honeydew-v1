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
    headline: "Your home's living record.",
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
  eyebrow: "Pricing",
  headline: "One household. Two ways to pay.",
  subhead: "Seven-day free trial. Cancel anytime. No credit card to start.",
  tiers: [
    {
      slug: "family_monthly" as const,
      name: "Family Monthly",
      tagline: "Everything Honeydew does, billed monthly.",
      price: "$5",
      priceSuffix: "/ mo",
      footnote: "Billed monthly. Cancel anytime.",
      features: [
        "Multiple homes",
        "Up to 6 household members",
        "Full document vault (50 GB)",
        "Home transfer at resale",
        "Priority reminders (push + email)",
      ],
      cta: { label: "Start 7-day trial", href: "/signup" },
      recommended: false,
    },
    {
      slug: "family_annual" as const,
      name: "Family Annual",
      tagline: "Everything Honeydew does, one month free.",
      price: "$55",
      priceSuffix: "/ yr",
      footnote: "$4.58/mo when paid annually.",
      features: [
        "Everything in Family Monthly",
        "One month free vs. monthly",
        "Lock in pricing for the year",
      ],
      cta: { label: "Start 7-day trial", href: "/signup" },
      recommended: true,
    },
  ],
  founder: {
    eyebrow: "Founder pricing",
    headlineTemplate: "First {cap} customers — lifetime pricing.",
    body: "$3/mo or $33/yr, locked in for the life of your account. Once these spots are gone, they're gone.",
  },
} as const;

export const finalCta = {
  headline: "Get it Honey, Done.",
  subhead: "Start building your home's living record today.",
  cta: { label: "Get started", href: "/signup" },
} as const;

export const footer = {
  brand: "honeydew",
  tagline: "The binder your house has been missing.",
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
