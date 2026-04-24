"use client";

import { cn } from "@honeydew/ui";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AvTab } from "./av-tab";
import { ControlTab } from "./control-tab";
import { NetworkTab } from "./network-tab";
import { PanelsTab } from "./panels-tab";

const TABS = [
  { id: "panels", label: "Panels", component: PanelsTab },
  { id: "network", label: "Network & LV", component: NetworkTab },
  { id: "av", label: "AV", component: AvTab },
  { id: "control", label: "Control", component: ControlTab },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function ElectricalTabs() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const currentId = (params.get("tab") as TabId | null) ?? "panels";
  const current = TABS.find((t) => t.id === currentId) ?? TABS[0];

  function selectTab(id: TabId) {
    const next = new URLSearchParams(params);
    next.set("tab", id);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }

  const Body = current.component;

  return (
    <div>
      <div className="flex gap-1 border-b border-border/30">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => selectTab(t.id)}
            className={cn(
              "border-b-2 px-4 py-2 text-sm transition-colors",
              t.id === currentId
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="mt-6">
        <Body />
      </div>
    </div>
  );
}
