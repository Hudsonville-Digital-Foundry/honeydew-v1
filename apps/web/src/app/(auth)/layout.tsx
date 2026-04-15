import Link from "next/link";
import { HomePulse } from "@honeydew/ui";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col bg-aether-mist text-aether-text">
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[60vh] mesh-wash" />

      <header className="px-6 py-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-base font-normal text-aether-text"
        >
          <HomePulse />
          <span>honeydew</span>
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center p-4 pb-16">{children}</main>
    </div>
  );
}
