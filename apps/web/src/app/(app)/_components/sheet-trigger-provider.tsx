"use client";

import { type ReactNode, createContext, useCallback, useContext, useState } from "react";
import { AddContractorSheet } from "../contractors/_components/add-contractor-sheet";
import { AddItemSheet as AddInventoryItemSheet } from "../inventory/_components/add-item-sheet";
import { AddItemSheet as AddMaintenanceItemSheet } from "../maintenance/_components/add-item-sheet";
import { AddTaskSheet } from "../tasks/_components/add-task-sheet";

export type CaptureKind = "task" | "maintenance" | "inventory" | "contractor";

type Ctx = { openSheet: (kind: CaptureKind) => void };

const SheetTriggerContext = createContext<Ctx | null>(null);

export function SheetTriggerProvider({ children }: { children: ReactNode }) {
  const [capture, setCapture] = useState<CaptureKind | null>(null);

  const openSheet = useCallback((kind: CaptureKind) => setCapture(kind), []);

  return (
    <SheetTriggerContext.Provider value={{ openSheet }}>
      {children}
      <AddTaskSheet
        open={capture === "task"}
        onOpenChange={(o) => !o && setCapture(null)}
        hideTrigger
      />
      <AddMaintenanceItemSheet
        open={capture === "maintenance"}
        onOpenChange={(o) => !o && setCapture(null)}
        hideTrigger
      />
      <AddInventoryItemSheet
        open={capture === "inventory"}
        onOpenChange={(o) => !o && setCapture(null)}
        hideTrigger
      />
      <AddContractorSheet
        open={capture === "contractor"}
        onOpenChange={(o) => !o && setCapture(null)}
        hideTrigger
      />
    </SheetTriggerContext.Provider>
  );
}

export function useSheetTrigger(): Ctx {
  const ctx = useContext(SheetTriggerContext);
  if (!ctx) throw new Error("useSheetTrigger must be used within SheetTriggerProvider");
  return ctx;
}
