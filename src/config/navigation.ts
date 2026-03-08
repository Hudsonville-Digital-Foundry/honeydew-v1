import {
  LayoutDashboard,
  CheckSquare,
  Wrench,
  FileText,
  HardHat,
  Settings,
  type LucideIcon,
} from "lucide-react"

export type NavItem = {
  title: string
  url: string
  icon: LucideIcon
}

export type NavGroup = {
  label: string
  items: NavItem[]
}

export const navGroups: NavGroup[] = [
  {
    label: "Main",
    items: [
      { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
      { title: "Tasks", url: "/tasks", icon: CheckSquare },
      { title: "Maintenance", url: "/maintenance", icon: Wrench },
    ],
  },
  {
    label: "Manage",
    items: [
      { title: "Documents", url: "/documents", icon: FileText },
      { title: "Contractors", url: "/contractors", icon: HardHat },
    ],
  },
]

export const settingsItem: NavItem = {
  title: "Settings",
  url: "/settings",
  icon: Settings,
}

export const bottomTabItems: NavItem[] = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Tasks", url: "/tasks", icon: CheckSquare },
  { title: "Maintenance", url: "/maintenance", icon: Wrench },
  { title: "Documents", url: "/documents", icon: FileText },
]
