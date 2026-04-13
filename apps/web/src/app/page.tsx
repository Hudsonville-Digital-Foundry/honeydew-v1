export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-4xl font-bold tracking-tight">Honeydew</h1>
      <p className="text-muted-foreground text-lg">The offline-first home management platform.</p>
      <div className="flex gap-4">
        <a
          href="/dashboard"
          className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center justify-center rounded-md px-6 py-3 text-sm font-medium transition-colors"
        >
          Go to Dashboard
        </a>
      </div>
    </main>
  );
}
