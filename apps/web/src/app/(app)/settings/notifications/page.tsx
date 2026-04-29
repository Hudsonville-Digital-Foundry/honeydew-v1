import { PageHeader } from "@honeydew/ui";
import { DevicesSection } from "./_components/devices-section";
import { PreferencesForm } from "./_components/preferences-form";

export default function NotificationsSettingsPage() {
  return (
    <div className="space-y-4">
      <PageHeader
        title="Notifications"
        description="Choose how Honeydew reaches you for each kind of update."
      />
      <PreferencesForm />
      <DevicesSection />
    </div>
  );
}
