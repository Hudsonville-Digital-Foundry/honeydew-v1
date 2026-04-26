import { PageHeader } from "@honeydew/ui";
import { ElectricalTabs } from "./_components/electrical-tabs";

export const dynamic = "force-dynamic";

export default function ElectricalPage() {
  return (
    <div>
      <PageHeader
        title="Electrical"
        description="Breaker panels, low-voltage wiring, distributed audio, and home-automation hubs."
      />
      <ElectricalTabs />
    </div>
  );
}
