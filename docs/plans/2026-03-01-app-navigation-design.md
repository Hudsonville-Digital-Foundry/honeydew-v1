# App Navigation Design

## Summary

Collapsible sidebar for desktop using shadcn/ui's Sidebar component, with a bottom tab bar for mobile (<768px). User menu in sidebar footer. Placeholder pages for unbuilt routes.

## Approach

shadcn/ui Sidebar component — handles collapse/expand, keyboard shortcut (Cmd+B), cookie persistence, accessibility, and animations. Custom `BottomTabBar` for mobile since shadcn doesn't provide one.

## Sidebar Structure

**Header**: "Honeydew" logo/text, collapses to icon only.

**Navigation groups**:

| Group | Item | Icon | Route |
|-------|------|------|-------|
| Main | Dashboard | `LayoutDashboard` | `/dashboard` |
| Main | Tasks | `CheckSquare` | `/tasks` |
| Main | Maintenance | `Wrench` | `/maintenance` |
| Manage | Documents | `FileText` | `/documents` |
| Manage | Contractors | `HardHat` | `/contractors` |
| Footer | Settings | `Settings` | `/settings` |

Active state: highlighted via `usePathname()` using `--sidebar-primary` token.

Collapse: toggle button + Cmd+B shortcut. Collapsed shows icons with tooltips. State persisted via cookie.

## Mobile Bottom Tab Bar

Visible below `md` breakpoint (768px). Sidebar hidden on mobile.

| Tab | Icon | Route |
|-----|------|-------|
| Dashboard | `LayoutDashboard` | `/dashboard` |
| Tasks | `CheckSquare` | `/tasks` |
| Maintenance | `Wrench` | `/maintenance` |
| Documents | `FileText` | `/documents` |
| More | `Menu` | Opens bottom sheet |

"More" sheet contains: Contractors, Settings, Sign Out.

Fixed to bottom with safe-area padding for iOS. Main content gets `pb-16 md:pb-0`.

## User Menu

Sidebar footer on desktop. Inside "More" sheet on mobile.

- User avatar (first-letter fallback) + name
- Dropdown: Settings link, Sign Out action
- Sign out: `authClient.signOut()` then redirect to `/login`

## Layout Integration

`(app)/layout.tsx` wraps children with `SidebarProvider` + `SidebarInset`. Includes `AppSidebar` and `BottomTabBar`.

Top header bar inside `SidebarInset` with `SidebarTrigger` (desktop toggle).

## File Structure

```
src/components/
  app-sidebar.tsx        # Sidebar using shadcn Sidebar
  bottom-tab-bar.tsx     # Mobile bottom tab bar
  nav-user.tsx           # User menu dropdown
```

## Placeholder Pages

Create minimal `page.tsx` for: Documents, Contractors, Settings — just a heading so navigation works.
