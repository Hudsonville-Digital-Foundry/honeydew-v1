"use client";

import { useRouter } from "next/navigation";
import { EditableField } from "@/components/editable-field";
import { updateHome } from "../actions";

type Home = {
  id: string;
  name: string;
  address: string | null;
};

export function HomeSettings({ home }: { home: Home }) {
  const router = useRouter();

  function saveField(field: "name" | "address") {
    return (value: string) => {
      updateHome(home.id, { [field]: value || null }).then(() => router.refresh());
    };
  }

  return (
    <section>
      <h2 className="text-muted-foreground mb-3 text-xs font-semibold uppercase tracking-wider">
        Home
      </h2>
      <div className="bg-card border-border divide-border rounded-lg border divide-y">
        <div className="flex items-center gap-4 px-4 py-3">
          <span className="w-24 shrink-0 text-sm font-medium">Name</span>
          <EditableField
            value={home.name}
            onSave={saveField("name")}
            placeholder="Enter home name"
          />
        </div>
        <div className="flex items-center gap-4 px-4 py-3">
          <span className="w-24 shrink-0 text-sm font-medium">Address</span>
          <EditableField
            value={home.address}
            onSave={saveField("address")}
            placeholder="Enter address"
          />
        </div>
      </div>
    </section>
  );
}
