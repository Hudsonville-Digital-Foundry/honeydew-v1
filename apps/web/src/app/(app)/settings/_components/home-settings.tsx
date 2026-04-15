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
      <h2 className="mb-4 text-xs font-medium text-aether-text-muted tracking-[0.02em]">
        Identity
      </h2>
      <div className="rounded-2xl bg-card px-5 whisper-lift">
        <div className="flex items-center gap-4 py-4 first:pt-5">
          <span className="w-24 shrink-0 text-sm font-normal text-aether-text-muted">Name</span>
          <EditableField
            value={home.name}
            onSave={saveField("name")}
            placeholder="What do you call this home?"
          />
        </div>
        <div className="flex items-center gap-4 py-4 last:pb-5">
          <span className="w-24 shrink-0 text-sm font-normal text-aether-text-muted">Address</span>
          <EditableField
            value={home.address}
            onSave={saveField("address")}
            placeholder="Where it lives."
          />
        </div>
      </div>
    </section>
  );
}
