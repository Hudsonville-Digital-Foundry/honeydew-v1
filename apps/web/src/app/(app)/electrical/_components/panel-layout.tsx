"use client";

import type { BreakerPoles, BreakerType, ElectricalCircuit } from "@honeydew/core";
import { cn } from "@honeydew/ui";

const BREAKER_TYPE_SHORT: Record<BreakerType, string> = {
  standard: "STD",
  gfci: "GFCI",
  afci: "AFCI",
  dual_function: "DF",
  tandem: "TDM",
  other: "—",
};

const POLES_TO_SLOTS: Record<BreakerPoles, number> = {
  single: 1,
  double: 2,
  triple: 3,
};

const PROTECTED_TYPES: BreakerType[] = ["gfci", "afci", "dual_function"];

type SlotCell =
  | { kind: "empty"; slot: number }
  | {
      kind: "circuit";
      slot: number;
      rowSpan: number;
      // 1 = full slot width, 2 = tandem (two circuits share this slot footprint)
      circuits: ElectricalCircuit[];
      // Set when this circuit's pole-span overlaps a slot another circuit
      // occupies. Rendered with a warning border + tooltip.
      collidesWith?: ElectricalCircuit[];
    }
  | { kind: "occupied" };

export type PanelWarning = {
  slot: number;
  message: string;
  circuitIds: string[];
};

function parseSlot(s: string | null): number | null {
  if (!s) return null;
  const match = s.trim().match(/^\d+/);
  if (!match) return null;
  const n = Number(match[0]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function buildLayout(
  circuits: ElectricalCircuit[],
  slotCount: number,
): { left: SlotCell[]; right: SlotCell[]; rows: number; warnings: PanelWarning[] } {
  // Group circuits by their starting slot. Multiple circuits at the same slot
  // means a tandem (or, when poles=double, a quad).
  const bySlot = new Map<number, ElectricalCircuit[]>();
  for (const c of circuits) {
    const slot = parseSlot(c.slotNumber);
    if (slot === null || slot > slotCount) continue;
    const list = bySlot.get(slot) ?? [];
    list.push(c);
    bySlot.set(slot, list);
  }

  const cells: SlotCell[] = Array.from({ length: slotCount }, (_, i) => ({
    kind: "empty" as const,
    slot: i + 1,
  }));
  const warnings: PanelWarning[] = [];

  for (const [startSlot, group] of bySlot) {
    const startIdx = startSlot - 1;

    // Slot already taken by a multi-pole circuit's downstream span. The new
    // circuit collides — flag both, but keep showing the original so the user
    // can see the overlap.
    if (cells[startIdx]?.kind !== "empty") {
      const existing = cells[startIdx];
      if (existing.kind === "circuit") {
        existing.collidesWith = (existing.collidesWith ?? []).concat(group);
        warnings.push({
          slot: startSlot,
          message: `Slot ${startSlot} is occupied by an upstream multi-pole circuit; ${group
            .map((c) => `"${c.label}"`)
            .join(", ")} cannot fit here.`,
          circuitIds: [...existing.circuits.map((c) => c.id), ...group.map((c) => c.id)],
        });
      } else {
        // Sentinel "occupied" cell — record the conflict against the
        // upstream circuit by walking back to find the parent.
        warnings.push({
          slot: startSlot,
          message: `Slot ${startSlot} collides with an upstream multi-pole circuit; ${group
            .map((c) => `"${c.label}"`)
            .join(", ")} cannot start here.`,
          circuitIds: group.map((c) => c.id),
        });
      }
      continue;
    }

    const ordered = [...group].sort((a, b) => a.sortOrder - b.sortOrder).slice(0, 2);
    const span = ordered.reduce((max, c) => {
      const s = c.poles ? POLES_TO_SLOTS[c.poles] : 1;
      return s > max ? s : max;
    }, 1);

    // Detect downstream conflicts before claiming the slot.
    const downstreamConflicts: ElectricalCircuit[] = [];
    for (let i = 1; i < span; i += 1) {
      const occupiedSlot = startSlot + i * 2;
      const occupiedIdx = occupiedSlot - 1;
      if (occupiedIdx < slotCount) {
        const occCell = cells[occupiedIdx];
        if (occCell.kind === "circuit") {
          downstreamConflicts.push(...occCell.circuits);
          warnings.push({
            slot: occupiedSlot,
            message: `"${ordered[0].label}" (${span}-slot span starting at ${startSlot}) overlaps "${
              occCell.circuits[0]?.label ?? "circuit"
            }" at slot ${occupiedSlot}.`,
            circuitIds: [...ordered.map((c) => c.id), ...occCell.circuits.map((c) => c.id)],
          });
        }
      }
    }

    cells[startIdx] = {
      kind: "circuit",
      slot: startSlot,
      rowSpan: span,
      circuits: ordered,
      collidesWith: downstreamConflicts.length ? downstreamConflicts : undefined,
    };

    for (let i = 1; i < span; i += 1) {
      const occupiedSlot = startSlot + i * 2;
      const occupiedIdx = occupiedSlot - 1;
      if (occupiedIdx < slotCount && cells[occupiedIdx]?.kind === "empty") {
        cells[occupiedIdx] = { kind: "occupied" };
      }
    }
  }

  const left: SlotCell[] = [];
  const right: SlotCell[] = [];
  for (const cell of cells) {
    if ("slot" in cell) {
      if (cell.slot % 2 === 1) left.push(cell);
      else right.push(cell);
    } else {
      // "occupied" sentinel — push to whichever column is shorter
      if (left.length <= right.length) left.push(cell);
      else right.push(cell);
    }
  }

  return { left, right, rows: slotCount / 2, warnings };
}

function inferSlotCount(circuits: ElectricalCircuit[]): number {
  let maxSlot = 0;
  for (const c of circuits) {
    const start = parseSlot(c.slotNumber);
    if (start === null) continue;
    const span = c.poles ? POLES_TO_SLOTS[c.poles] : 1;
    const end = start + (span - 1) * 2;
    if (end > maxSlot) maxSlot = end;
  }
  const minimum = Math.max(maxSlot, 20);
  return minimum % 2 === 0 ? minimum : minimum + 1;
}

type Props = {
  circuits: ElectricalCircuit[];
  onCircuitClick?: (circuit: ElectricalCircuit) => void;
  slotCount?: number;
};

export function PanelLayout({ circuits, onCircuitClick, slotCount: explicitSlotCount }: Props) {
  const slotCount = explicitSlotCount ?? inferSlotCount(circuits);
  const { left, right, warnings } = buildLayout(circuits, slotCount);

  return (
    <div className="space-y-2">
      <div className="rounded-md border border-border/40 bg-muted/10 p-3">
        <div className="mb-2 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.08em] text-muted-foreground">
          <span>
            Panel layout · {slotCount} slots
            {explicitSlotCount == null && " (inferred)"}
          </span>
          <span>Odd ← · → Even</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <div className="flex flex-col gap-1">
            {left.map((cell, idx) => (
              <Cell
                // biome-ignore lint/suspicious/noArrayIndexKey: stable position-based render
                key={`l-${idx}`}
                cell={cell}
                align="left"
                onCircuitClick={onCircuitClick}
              />
            ))}
          </div>
          <div className="flex flex-col gap-1">
            {right.map((cell, idx) => (
              <Cell
                // biome-ignore lint/suspicious/noArrayIndexKey: stable position-based render
                key={`r-${idx}`}
                cell={cell}
                align="right"
                onCircuitClick={onCircuitClick}
              />
            ))}
          </div>
        </div>
      </div>
      {warnings.length > 0 && (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3">
          <div className="mb-1 flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-destructive">
            <span aria-hidden>⚠</span>
            Slot conflicts ({warnings.length})
          </div>
          <ul className="space-y-1 text-[11px] text-foreground/80">
            {warnings.map((w) => (
              <li key={`${w.slot}-${w.circuitIds.join(",")}`} className="leading-snug">
                {w.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Cell({
  cell,
  align,
  onCircuitClick,
}: {
  cell: SlotCell;
  align: "left" | "right";
  onCircuitClick?: (circuit: ElectricalCircuit) => void;
}) {
  if (cell.kind === "occupied") return null;

  if (cell.kind === "empty") {
    return (
      <div
        className={cn(
          "flex h-9 items-center gap-2 rounded-sm border border-dashed border-border/40 bg-background/60 px-2 text-[11px] text-muted-foreground/70",
          align === "right" && "flex-row-reverse text-right",
        )}
      >
        <span className="font-mono text-[10px] tabular-nums">{cell.slot}</span>
        <span className="flex-1 truncate">Spare</span>
      </div>
    );
  }

  const heightClass = cell.rowSpan === 1 ? "h-9" : cell.rowSpan === 2 ? "h-[76px]" : "h-[114px]";
  const occupiedSlots = Array.from({ length: cell.rowSpan }, (_, i) => cell.slot + i * 2).join(
    " / ",
  );
  const isTandem = cell.circuits.length > 1;
  const hasCollision = (cell.collidesWith?.length ?? 0) > 0;

  return (
    <div className={cn("relative w-full", heightClass)}>
      <div
        className={cn(
          "absolute z-10 flex items-center gap-1 font-mono text-[10px] tabular-nums text-muted-foreground",
          align === "left" ? "left-1 top-1" : "right-1 top-1",
        )}
      >
        {hasCollision && (
          <span className="text-destructive" role="img" aria-label="Slot conflict">
            ⚠
          </span>
        )}
        {occupiedSlots}
      </div>
      <div className="flex h-full w-full flex-col gap-0.5">
        {cell.circuits.map((c) => (
          <Breaker
            key={c.id}
            circuit={c}
            align={align}
            tandem={isTandem}
            collision={hasCollision}
            onClick={onCircuitClick}
          />
        ))}
      </div>
    </div>
  );
}

function Breaker({
  circuit,
  align,
  tandem,
  collision,
  onClick,
}: {
  circuit: ElectricalCircuit;
  align: "left" | "right";
  tandem: boolean;
  collision?: boolean;
  onClick?: (circuit: ElectricalCircuit) => void;
}) {
  const isProtected = circuit.breakerType && PROTECTED_TYPES.includes(circuit.breakerType);

  const inner = (
    <div
      className={cn(
        "flex h-full w-full items-center rounded-sm border px-2 transition-colors",
        collision
          ? "border-destructive/60 bg-destructive/10 hover:bg-destructive/15"
          : isProtected
            ? "border-primary/40 bg-primary/8 hover:bg-primary/12"
            : "border-border/60 bg-card hover:bg-accent/40",
        align === "right" && "flex-row-reverse text-right",
        // Reserve space at the top for the slot number in non-tandem cells.
        // For tandems we shrink the inner padding because the row is half-height.
        tandem ? "py-0.5" : "py-1",
      )}
    >
      <span className="min-w-0 flex-1 px-1">
        <span className="block truncate text-xs leading-tight text-foreground">
          {circuit.label}
        </span>
        <span className="block truncate text-[10px] leading-tight text-muted-foreground">
          {circuit.breakerSize ? `${circuit.breakerSize}A` : "—"}
          {circuit.breakerType ? ` · ${BREAKER_TYPE_SHORT[circuit.breakerType]}` : ""}
        </span>
      </span>
    </div>
  );

  if (!onClick) return inner;
  return (
    <button
      type="button"
      onClick={() => onClick(circuit)}
      className="block h-full w-full text-left"
    >
      {inner}
    </button>
  );
}
