import { redirect } from "next/navigation";

// Root redirects to dashboard (which will redirect to login once auth is wired)
export default function RootPage() {
  redirect("/dashboard");
}
