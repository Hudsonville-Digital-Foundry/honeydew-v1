import Link from "next/link";

export default function LoginPage() {
  return (
    <div className="bg-card border-border w-full max-w-sm rounded-xl border p-8 shadow-sm">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Welcome back</h1>
        <p className="text-muted-foreground mt-1 text-sm">Sign in to your Honeydew account</p>
      </div>

      <p className="text-muted-foreground text-sm">
        Auth coming soon.{" "}
        <Link href="/dashboard" className="text-primary underline-offset-4 hover:underline">
          Go to dashboard →
        </Link>
      </p>
    </div>
  );
}
