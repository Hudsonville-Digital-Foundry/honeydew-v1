import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";

const TILES = [
  { i: "receipt_long", t: "Receipt", d: "Scan & link" },
  { i: "description", t: "Document", d: "Manual · permit" },
  { i: "contact_mail", t: "Contractor", d: "From a card" },
  { i: "shelves", t: "Appliance", d: "Serial lookup" },
];

export function QuickCapture() {
  return (
    <KodamaCard className="p-5">
      <div className="mb-3 flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
        <MSym name="add_a_photo" size={14} /> Quick capture
      </div>
      <div className="grid grid-cols-2 gap-2">
        {TILES.map((q) => (
          <button
            key={q.t}
            type="button"
            disabled
            className="flex flex-col items-start gap-1 rounded-md border border-border/30 bg-background/60 p-3 text-left opacity-60 cursor-not-allowed"
          >
            <MSym name={q.i} size={18} className="text-primary" />
            <div className="text-sm text-foreground">{q.t}</div>
            <div className="text-[11px] text-muted-foreground">{q.d}</div>
          </button>
        ))}
      </div>
      <div className="mt-3 rounded-md border border-dashed border-border/40 p-3 text-center">
        <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          Quick capture is coming with the mobile app.
        </div>
      </div>
    </KodamaCard>
  );
}
