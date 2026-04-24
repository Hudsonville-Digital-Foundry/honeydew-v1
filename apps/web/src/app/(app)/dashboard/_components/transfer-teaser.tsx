import Link from "next/link";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";

export function TransferTeaser() {
  return (
    <KodamaCard className="relative overflow-hidden bg-primary/10 p-5 border-primary/25">
      <div
        aria-hidden
        className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-primary/15 blur-2xl"
      />
      <div className="relative">
        <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-primary">
          <MSym name="bolt" size={12} fill={1} /> Premium · coming soon
        </div>
        <div className="mt-2 font-serif text-xl text-foreground">Selling the house?</div>
        <p className="mt-1 text-xs text-muted-foreground">
          Hand the complete home record to the new owners — manuals, contacts, and years of
          maintenance history — in one link. This is on the roadmap.
        </p>
        <Link
          href="/register?waitlist=premium"
          className="mt-3 inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs text-primary-foreground hover:bg-primary/90"
        >
          Join the waitlist
          <MSym name="arrow_forward" size={14} />
        </Link>
      </div>
    </KodamaCard>
  );
}
