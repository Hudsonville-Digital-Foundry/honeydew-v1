"use client";

import { cn } from "@honeydew/ui";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { EquipmentTab } from "./equipment-tab";
import { FixturesTab } from "./fixtures-tab";
import { ShutoffsTab } from "./shutoffs-tab";

const TABS = [
  { id: "shutoffs", label: "Shutoffs", component: ShutoffsTab },
  { id: "fixtures", label: "Fixtures", component: FixturesTab },
  { id: "equipment", label: "Equipment", component: EquipmentTab },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function PlumbingTabs() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const currentId = (params.get("tab") as TabId | null) ?? "shutoffs";
  const current = TABS.find((t) => t.id === currentId) ?? TABS[0];

  function selectTab(id: TabId) {
    const next = new URLSearchParams(params);
    next.set("tab", id);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }

  const Body = current.component;

  return (
    <div>
      <div className="-mx-4 flex flex-nowrap gap-1 overflow-x-auto border-b border-border/30 px-4 [-ms-overflow-style:none] [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => selectTab(t.id)}
            className={cn(
              "shrink-0 whitespace-nowrap border-b-2 px-4 py-2 text-sm transition-colors",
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
