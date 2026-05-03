// Repairs share their detail UI with projects — same component, different URL
// so the sidebar highlights "Repairs" while a repair is open. Only `default`
// is re-exported; if `projects/[id]/page.tsx` ever adds route segment
// exports (`metadata`, `generateMetadata`, `dynamic`, `revalidate`, etc.),
// re-export them by name here too or they'll silently disappear under /repairs.
export { default } from "../../projects/[id]/page";
