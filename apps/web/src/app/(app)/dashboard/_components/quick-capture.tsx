import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";

export function QuickCapture() {
  return (
    <KodamaCard className="p-5">
      <div className="mb-3 flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
        <MSym name="add_a_photo" size={14} /> Quick capture
      </div>
      <div className="rounded-md border border-dashed border-border/40 p-4 text-center">
        <div className="font-serif text-base text-foreground">
          Snap a receipt, manual, or contractor card
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Quick capture is coming with the mobile app.
        </p>
      </div>
    </KodamaCard>
  );
}
