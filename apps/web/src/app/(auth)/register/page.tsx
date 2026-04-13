import Link from "next/link";

export default function RegisterPage() {
  return (
    <div className="bg-card border-border w-full max-w-sm rounded-xl border p-8 shadow-sm">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Create an account</h1>
        <p className="text-muted-foreground mt-1 text-sm">Start managing your home with Honeydew</p>
      </div>

      <p className="text-muted-foreground text-sm">
        Auth coming soon.{" "}
        <Link href="/login" className="text-primary underline-offset-4 hover:underline">
          Already have an account?
        </Link>
      </p>
    </div>
  );
}
