import type { CaptureKind } from "@/app/(app)/_components/sheet-trigger-provider";

export type ActionCommand = {
  id: string;
  label: string;
  icon: string;
  href?: string;
  sheet?: CaptureKind;
  meta?: "navigate" | "create" | "system";
};

export const ACTION_COMMANDS: readonly ActionCommand[] = [
  {
    id: "go-dashboard",
    label: "Go to dashboard",
    icon: "dashboard",
    href: "/dashboard",
    meta: "navigate",
  },
  { id: "go-tasks", label: "Go to tasks", icon: "checklist", href: "/tasks", meta: "navigate" },
  {
    id: "go-maintenance",
    label: "Go to maintenance",
    icon: "build_circle",
    href: "/maintenance",
    meta: "navigate",
  },
  {
    id: "go-inventory",
    label: "Go to inventory",
    icon: "inventory_2",
    href: "/inventory",
    meta: "navigate",
  },
  {
    id: "go-documents",
    label: "Go to documents",
    icon: "description",
    href: "/documents",
    meta: "navigate",
  },
  {
    id: "go-contractors",
    label: "Go to contractors",
    icon: "handyman",
    href: "/contractors",
    meta: "navigate",
  },
  {
    id: "go-plants",
    label: "Go to plants",
    icon: "potted_plant",
    href: "/plants",
    meta: "navigate",
  },
  {
    id: "go-projects",
    label: "Go to projects",
    icon: "architecture",
    href: "/projects",
    meta: "navigate",
  },
  {
    id: "go-electrical",
    label: "Go to electrical",
    icon: "electrical_services",
    href: "/electrical",
    meta: "navigate",
  },
  { id: "go-settings", label: "Settings", icon: "settings", href: "/settings", meta: "navigate" },

  { id: "add-task", label: "Add a chore", icon: "checklist", sheet: "task", meta: "create" },
  {
    id: "add-maintenance",
    label: "Add maintenance",
    icon: "build_circle",
    sheet: "maintenance",
    meta: "create",
  },
  {
    id: "add-inventory",
    label: "Add an item",
    icon: "inventory_2",
    sheet: "inventory",
    meta: "create",
  },
  {
    id: "add-contractor",
    label: "Add a contractor",
    icon: "handyman",
    sheet: "contractor",
    meta: "create",
  },

  { id: "switch-home", label: "Switch home", icon: "home", href: "/select-home", meta: "system" },
] as const;
