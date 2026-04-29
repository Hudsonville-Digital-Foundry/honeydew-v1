import Link from "next/link";
import { QueryProvider } from "@/lib/providers/query-provider";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <QueryProvider>
      <div className="relative flex min-h-screen flex-col bg-background text-foreground">
        <header className="px-6 py-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-base font-normal text-foreground"
          >
            <span>honeydew</span>
          </Link>
        </header>

        <main className="flex flex-1 items-center justify-center p-4 pb-16">{children}</main>
      </div>
    </QueryProvider>
  );
}
