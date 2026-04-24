import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApiError } from "@/lib/api/errors";
import { serverApi } from "@/lib/api/server";
import "./report.css";

export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// API response types (dates arrive as ISO strings)
// ---------------------------------------------------------------------------

type HomeRow = {
  id: string;
  name: string;
  address: string | null;
  homeType: string | null;
  yearBuilt: number | null;
  squareFootage: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  lotSize: number | null;
  heatingType: string | null;
  coolingType: string | null;
  roofType: string | null;
  climateZone: string | null;
};

type RoomRow = {
  id: string;
  name: string;
  floor: string | null;
  sortOrder: number;
};

type InventoryRow = {
  id: string;
  roomId: string | null;
  name: string;
  manufacturer: string | null;
  modelNumber: string | null;
  serialNumber: string | null;
  condition: string | null;
  installDate: string | null;
  color: string | null;
  dimensions: string | null;
};

type WarrantyRow = {
  id: string;
  inventoryItemId: string;
  name: string;
  provider: string | null;
  expiresAt: string;
};

type MaintenanceRow = {
  id: string;
  title: string;
  description: string | null;
  intervalType: string;
  intervalValue: number;
  season: string | null;
  nextDueAt: string | null;
};

type CompletionRow = {
  id: string;
  itemId: string;
  completedAt: string | null;
  notes: string | null;
  contractorId: string | null;
};

type ContractorRow = {
  id: string;
  name: string;
  company: string | null;
  specialty: string | null;
  phone: string | null;
  email: string | null;
};

type DocumentRow = {
  id: string;
  name: string;
  category: string | null;
  createdAt: string;
};

type DocumentLinkRow = {
  id: string;
  documentId: string;
  entityType: "task" | "maintenance_item" | "contractor" | "plant" | "inventory_item";
  entityId: string;
};

type PlantRow = {
  id: string;
  roomId: string | null;
  name: string;
  species: string | null;
  type: string;
};

type ReportResponse = {
  home: HomeRow | null;
  rooms: RoomRow[];
  inventory: InventoryRow[];
  warranties: WarrantyRow[];
  maintenance: MaintenanceRow[];
  completions: CompletionRow[];
  contractors: ContractorRow[];
  documents: DocumentRow[];
  documentLinks: DocumentLinkRow[];
  plants: PlantRow[];
  reportLink: { createdAt: string; expiresAt: string };
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatEnumLabel(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function daysUntilISO(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diff = Math.round((date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diff > 0) return `Expires in ${diff}d`;
  if (diff === 0) return "Expires today";
  return `Expired ${Math.abs(diff)}d ago`;
}

function ProfileField({
  label,
  value,
}: {
  label: string;
  value: string | number | null | undefined;
}) {
  if (value == null || value === "") return null;
  return (
    <div className="py-2">
      <dt className="text-xs font-light text-muted-foreground">{label}</dt>
      <dd className="text-sm font-normal text-foreground">{String(value)}</dd>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Metadata
// ---------------------------------------------------------------------------

export async function generateMetadata(_: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  return { title: "Home Report — honeydew" };
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default async function ReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  let data: ReportResponse;
  try {
    data = await serverApi.get<ReportResponse>(`/v1/report/${token}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    if (err instanceof ApiError && err.status === 410) {
      return (
        <div className="bg-background min-h-screen flex items-center justify-center">
          <div className="text-center max-w-sm">
            <div className="flex items-center justify-center gap-2 mb-6">
              <span className="text-base font-normal text-foreground">honeydew</span>
            </div>
            <h1 className="font-serif text-2xl font-light text-foreground mb-3">Report Expired</h1>
            <p className="text-sm font-light text-muted-foreground">
              This home report link is no longer active. Please ask the homeowner to generate a new
              one.
            </p>
          </div>
        </div>
      );
    }
    throw err;
  }

  const {
    home,
    rooms: roomRows,
    inventory: inventoryRows,
    warranties: warrantyRows,
    maintenance: maintenanceRows,
    completions: completionRows,
    contractors: contractorRows,
    documents: documentRows,
    documentLinks: documentLinkRows = [],
    plants: plantRows,
    reportLink,
  } = data;

  if (!home) notFound();

  // ---------------------------------------------------------------------------
  // Pre-process data
  // ---------------------------------------------------------------------------

  const inventoryByRoom = new Map<string | null, InventoryRow[]>();
  for (const item of inventoryRows) {
    const key = item.roomId ?? null;
    const group = inventoryByRoom.get(key) ?? [];
    group.push(item);
    inventoryByRoom.set(key, group);
  }

  const warrantiesByItem = new Map<string, WarrantyRow[]>();
  for (const w of warrantyRows) {
    const group = warrantiesByItem.get(w.inventoryItemId) ?? [];
    group.push(w);
    warrantiesByItem.set(w.inventoryItemId, group);
  }

  const completionsByItem = new Map<string, CompletionRow[]>();
  for (const c of completionRows) {
    const group = completionsByItem.get(c.itemId) ?? [];
    group.push(c);
    completionsByItem.set(c.itemId, group);
  }

  const contractorById = new Map<string, ContractorRow>();
  for (const c of contractorRows) {
    contractorById.set(c.id, c);
  }

  const roomById = new Map<string, RoomRow>();
  for (const r of roomRows) {
    roomById.set(r.id, r);
  }

  // Build documentId -> links map
  const linksByDocId = new Map<string, DocumentLinkRow[]>();
  for (const l of documentLinkRows) {
    const arr = linksByDocId.get(l.documentId) ?? [];
    arr.push(l);
    linksByDocId.set(l.documentId, arr);
  }

  // Build entity name resolvers
  const inventoryById = new Map(inventoryRows.map((i) => [i.id, i]));
  const maintenanceById = new Map(maintenanceRows.map((m) => [m.id, m]));
  const contractorByIdForDocs = new Map(contractorRows.map((c) => [c.id, c]));
  const plantById = new Map(plantRows.map((p) => [p.id, p]));

  function entityLabel(
    type: DocumentLinkRow["entityType"],
    id: string,
  ): { name: string; sort: number } | null {
    switch (type) {
      case "inventory_item": {
        const row = inventoryById.get(id);
        return row ? { name: row.name, sort: 0 } : null;
      }
      case "maintenance_item": {
        const row = maintenanceById.get(id);
        return row ? { name: row.title, sort: 1 } : null;
      }
      case "contractor": {
        const row = contractorByIdForDocs.get(id);
        return row ? { name: row.name, sort: 2 } : null;
      }
      case "plant": {
        const row = plantById.get(id);
        return row ? { name: row.name, sort: 3 } : null;
      }
      case "task":
        return null; // tasks not included in report
      default:
        return null;
    }
  }

  // Build groups: key = `${entityType}:${entityId}`, value = { label, sort, docs }
  type DocGroup = { key: string; label: string; sort: number; docs: DocumentRow[] };
  const groupMap = new Map<string, DocGroup>();
  const unlinked: DocumentRow[] = [];

  for (const doc of documentRows) {
    const links = linksByDocId.get(doc.id) ?? [];
    if (links.length === 0) {
      unlinked.push(doc);
      continue;
    }
    let placed = false;
    for (const link of links) {
      const resolved = entityLabel(link.entityType, link.entityId);
      if (!resolved) continue;
      const key = `${link.entityType}:${link.entityId}`;
      const group = groupMap.get(key) ?? {
        key,
        label: resolved.name,
        sort: resolved.sort,
        docs: [],
      };
      group.docs.push(doc);
      groupMap.set(key, group);
      placed = true;
    }
    if (!placed) unlinked.push(doc);
  }

  const docGroups = [...groupMap.values()].sort(
    (a, b) => a.sort - b.sort || a.label.localeCompare(b.label),
  );

  const hasRoomsOrInventory = roomRows.length > 0 || inventoryRows.length > 0;
  const hasMaintenance = maintenanceRows.length > 0;
  const hasContractors = contractorRows.length > 0;
  const hasDocuments = documentRows.length > 0;
  const hasPlants = plantRows.length > 0;

  return (
    <div className="bg-background min-h-screen">
      <div className="report-container max-w-3xl mx-auto px-6 py-12">
        <header className="mb-12">
          <div className="flex items-center gap-2 mb-6">
            <span className="text-base font-normal text-foreground">honeydew</span>
          </div>
          <h1 className="font-serif text-4xl font-light text-foreground tracking-[-0.03em] mb-2">
            {home.name}
          </h1>
          {home.address && (
            <p className="text-lg font-light text-muted-foreground">{home.address}</p>
          )}
        </header>

        <section className="report-section mb-12">
          <h2 className="report-section-header font-serif text-2xl font-light text-foreground tracking-[-0.02em] mb-6">
            Home Profile
          </h2>
          <div className="rounded-2xl bg-card px-6 py-5 shadow-sm">
            <dl className="grid grid-cols-2 gap-x-8">
              <ProfileField
                label="Home Type"
                value={home.homeType ? formatEnumLabel(home.homeType) : null}
              />
              <ProfileField label="Year Built" value={home.yearBuilt} />
              <ProfileField
                label="Square Footage"
                value={home.squareFootage ? `${home.squareFootage.toLocaleString()} sqft` : null}
              />
              <ProfileField label="Bedrooms" value={home.bedrooms} />
              <ProfileField label="Bathrooms" value={home.bathrooms} />
              <ProfileField
                label="Lot Size"
                value={home.lotSize ? `${home.lotSize} acres` : null}
              />
              <ProfileField
                label="Heating"
                value={home.heatingType ? formatEnumLabel(home.heatingType) : null}
              />
              <ProfileField
                label="Cooling"
                value={home.coolingType ? formatEnumLabel(home.coolingType) : null}
              />
              <ProfileField
                label="Roof"
                value={home.roofType ? formatEnumLabel(home.roofType) : null}
              />
              <ProfileField label="Climate Zone" value={home.climateZone} />
            </dl>
          </div>
        </section>

        {hasRoomsOrInventory && (
          <section className="report-section mb-12">
            <h2 className="report-section-header font-serif text-2xl font-light text-foreground tracking-[-0.02em] mb-6">
              Rooms &amp; Inventory
            </h2>
            <div className="space-y-4">
              {roomRows.map((room) => {
                const items = inventoryByRoom.get(room.id) ?? [];
                return (
                  <div key={room.id} className="rounded-2xl bg-card px-6 py-5 shadow-sm">
                    <h3 className="text-base font-medium text-foreground mb-1">{room.name}</h3>
                    {room.floor && (
                      <p className="text-xs font-light text-muted-foreground mb-3">{room.floor}</p>
                    )}
                    {items.length > 0 && (
                      <div className="divide-y divide-border/10">
                        {items.map((item) => (
                          <InventoryItemRow
                            key={item.id}
                            item={item}
                            warranties={warrantiesByItem.get(item.id) ?? []}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {(() => {
                const unassigned = inventoryByRoom.get(null) ?? [];
                if (unassigned.length === 0) return null;
                return (
                  <div className="rounded-2xl bg-card px-6 py-5 shadow-sm">
                    <h3 className="text-base font-medium text-foreground mb-3">Other</h3>
                    <div className="divide-y divide-border/10">
                      {unassigned.map((item) => (
                        <InventoryItemRow
                          key={item.id}
                          item={item}
                          warranties={warrantiesByItem.get(item.id) ?? []}
                        />
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          </section>
        )}

        {hasMaintenance && (
          <section className="report-section mb-12">
            <h2 className="report-section-header font-serif text-2xl font-light text-foreground tracking-[-0.02em] mb-6">
              Maintenance
            </h2>
            <div className="space-y-4">
              {maintenanceRows.map((item) => {
                const itemCompletions = (completionsByItem.get(item.id) ?? [])
                  .slice()
                  .sort((a, b) => {
                    const at = a.completedAt ? new Date(a.completedAt).getTime() : 0;
                    const bt = b.completedAt ? new Date(b.completedAt).getTime() : 0;
                    return bt - at;
                  });
                return (
                  <div key={item.id} className="rounded-2xl bg-card px-6 py-5 shadow-sm">
                    <div className="flex items-start justify-between gap-4 mb-1">
                      <h3 className="text-base font-medium text-foreground">{item.title}</h3>
                      {item.nextDueAt && (
                        <span className="text-xs font-light text-muted-foreground whitespace-nowrap">
                          {daysUntilISO(item.nextDueAt)}
                        </span>
                      )}
                    </div>
                    {item.description && (
                      <p className="text-sm font-light text-muted-foreground mb-2">
                        {item.description}
                      </p>
                    )}
                    <p className="text-xs font-light text-muted-foreground">
                      Every {item.intervalValue}{" "}
                      {item.intervalType === "seasonal"
                        ? item.season
                          ? `season (${item.season})`
                          : "season"
                        : item.intervalType}
                      {item.nextDueAt && <> &middot; Next due {formatDate(item.nextDueAt)}</>}
                    </p>

                    {itemCompletions.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-border/10">
                        <p className="text-xs font-light text-muted-foreground mb-2">History</p>
                        <div className="space-y-2">
                          {itemCompletions.map((comp) => {
                            const contractor = comp.contractorId
                              ? contractorById.get(comp.contractorId)
                              : null;
                            return (
                              <div key={comp.id} className="text-xs font-light text-foreground">
                                <span className="text-muted-foreground">
                                  {formatDate(comp.completedAt)}
                                </span>
                                {contractor && (
                                  <span>
                                    {" "}
                                    &middot; {contractor.name}
                                    {contractor.company && ` (${contractor.company})`}
                                  </span>
                                )}
                                {comp.notes && (
                                  <span className="text-muted-foreground"> — {comp.notes}</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {hasContractors && (
          <section className="report-section mb-12">
            <h2 className="report-section-header font-serif text-2xl font-light text-foreground tracking-[-0.02em] mb-6">
              Contractors
            </h2>
            <div className="rounded-2xl bg-card px-6 py-5 shadow-sm">
              <div className="divide-y divide-border/10">
                {contractorRows.map((c) => (
                  <div key={c.id} className="py-3 first:pt-4 last:pb-4">
                    <p className="text-sm font-normal text-foreground">{c.name}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
                      {c.company && (
                        <span className="text-xs font-light text-muted-foreground">
                          {c.company}
                        </span>
                      )}
                      {c.specialty && (
                        <span className="text-xs font-light text-muted-foreground">
                          {c.specialty}
                        </span>
                      )}
                      {c.phone && (
                        <span className="text-xs font-light text-muted-foreground">{c.phone}</span>
                      )}
                      {c.email && (
                        <span className="text-xs font-light text-muted-foreground">{c.email}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {hasDocuments && (
          <section className="report-section mb-12">
            <h2 className="report-section-header font-serif text-2xl font-light text-foreground tracking-[-0.02em] mb-6">
              Documents
            </h2>
            <div className="space-y-4">
              {docGroups.map((group) => (
                <div key={group.key} className="rounded-2xl bg-card px-6 py-5 shadow-sm">
                  <h3 className="text-base font-medium text-foreground mb-3">
                    {group.label}{" "}
                    <span className="text-xs font-light text-muted-foreground">
                      ({group.docs.length})
                    </span>
                  </h3>
                  <div className="divide-y divide-border/10">
                    {group.docs.map((doc) => (
                      <DocumentLine key={`${group.key}-${doc.id}`} doc={doc} />
                    ))}
                  </div>
                </div>
              ))}

              {unlinked.length > 0 && (
                <div className="rounded-2xl bg-card px-6 py-5 shadow-sm">
                  <h3 className="text-base font-medium text-foreground mb-3">
                    Unlinked{" "}
                    <span className="text-xs font-light text-muted-foreground">
                      ({unlinked.length})
                    </span>
                  </h3>
                  <div className="divide-y divide-border/10">
                    {unlinked.map((doc) => (
                      <DocumentLine key={`unlinked-${doc.id}`} doc={doc} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {hasPlants && (
          <section className="report-section mb-12">
            <h2 className="report-section-header font-serif text-2xl font-light text-foreground tracking-[-0.02em] mb-6">
              Fixture Plants
            </h2>
            <div className="rounded-2xl bg-card px-6 py-5 shadow-sm">
              <div className="divide-y divide-border/10">
                {plantRows.map((p) => {
                  const room = p.roomId ? roomById.get(p.roomId) : null;
                  return (
                    <div key={p.id} className="py-3 first:pt-4 last:pb-4">
                      <p className="text-sm font-normal text-foreground">{p.name}</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
                        {p.species && (
                          <span className="text-xs font-light text-muted-foreground">
                            {p.species}
                          </span>
                        )}
                        <span className="text-xs font-light text-muted-foreground">
                          {formatEnumLabel(p.type)}
                        </span>
                        {room && (
                          <span className="text-xs font-light text-muted-foreground">
                            {room.name}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        <footer className="mt-16 pt-8 border-t border-border/20 text-center">
          <p className="text-xs font-light text-muted-foreground">
            This report was generated by Honeydew — the quiet operating system for your home.
          </p>
          <p className="text-[10px] font-light text-muted-foreground mt-2">
            Generated {formatDate(reportLink.createdAt)} &middot; Expires{" "}
            {formatDate(reportLink.expiresAt)}
          </p>
        </footer>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function DocumentLine({ doc }: { doc: DocumentRow }) {
  return (
    <div className="py-3 first:pt-4 last:pb-4 flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-normal text-foreground">{doc.name}</p>
        <p className="text-xs font-light text-muted-foreground mt-0.5">
          Uploaded {formatDate(doc.createdAt)}
        </p>
      </div>
      {doc.category && (
        <span className="text-[10px] font-light text-muted-foreground bg-secondary/40 px-2 py-0.5 rounded-full whitespace-nowrap">
          {formatEnumLabel(doc.category)}
        </span>
      )}
    </div>
  );
}

function InventoryItemRow({
  item,
  warranties: itemWarranties,
}: {
  item: InventoryRow;
  warranties: WarrantyRow[];
}) {
  const details = [
    item.manufacturer && item.modelNumber
      ? `${item.manufacturer} · ${item.modelNumber}`
      : item.manufacturer || item.modelNumber || null,
    item.serialNumber ? `S/N: ${item.serialNumber}` : null,
    item.condition ? formatEnumLabel(item.condition) : null,
    item.installDate ? `Installed ${formatDate(item.installDate)}` : null,
    item.color,
    item.dimensions,
  ].filter(Boolean);

  return (
    <div className="py-3 first:pt-4 last:pb-4">
      <p className="text-sm font-normal text-foreground">{item.name}</p>
      {details.length > 0 && (
        <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1">
          {details.map((d) => (
            <span
              key={`${item.id}-${d}`}
              className="text-xs font-light text-muted-foreground"
            >
              {d}
            </span>
          ))}
        </div>
      )}
      {itemWarranties.length > 0 && (
        <div className="mt-2 space-y-1">
          {itemWarranties.map((w) => (
            <div key={w.id} className="text-xs font-light text-muted-foreground">
              Warranty: {w.name}
              {w.provider && <> &middot; {w.provider}</>} &middot; {daysUntilISO(w.expiresAt)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
