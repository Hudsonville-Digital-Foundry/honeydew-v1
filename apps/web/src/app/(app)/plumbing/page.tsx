import { PageHeader } from "@honeydew/ui";
import { PlumbingTabs } from "./_components/plumbing-tabs";

export const dynamic = "force-dynamic";

export default function PlumbingPage() {
  return (
    <div>
      <PageHeader
        title="Plumbing"
        description="Shutoffs you'll need at 2am, fixtures you'll need parts for, and equipment you'll need to service."
      />
      <PlumbingTabs />
    </div>
  );
}
