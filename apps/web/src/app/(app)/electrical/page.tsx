import { ElectricalTabs } from "./_components/electrical-tabs";

export const dynamic = "force-dynamic";

export default function ElectricalPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-serif text-3xl tracking-tight text-foreground">Electrical</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Breaker panels, low-voltage wiring, distributed audio, and home-automation hubs.
        </p>
      </header>
      <ElectricalTabs />
    </div>
  );
}
