import { HomePulse } from "@honeydew/ui";
import {
  contractors,
  documents,
  homeReportLinks,
  homes,
  inventoryItems,
  maintenanceCompletions,
  maintenanceItems,
  plants,
  rooms,
  warranties,
} from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "./report.css";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatEnumLabel(value: string): string {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDate(date: Date | null): string {
  if (!date) return "";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function daysUntil(date: Date): string {
  const now = new Date();
  const diff = Math.round(
    (date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
  );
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
      <dt className="text-xs font-light text-aether-text-muted">{label}</dt>
      <dd className="text-sm font-normal text-aether-text">{String(value)}</dd>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Metadata
// ---------------------------------------------------------------------------

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  return { title: "Home Report — honeydew" };
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default async function ReportPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const { env } = await getCloudflareContext({ async: true });
  const db = drizzle(env.DB);

  // 1. Look up the token
  const [link] = await db
    .select()
    .from(homeReportLinks)
    .where(eq(homeReportLinks.token, token))
    .limit(1);

  if (!link) {
    notFound();
  }

  // 2. Revoked or expired — show a simple message
  if (link.revokedAt || link.expiresAt < new Date()) {
    return (
      <div className="bg-aether-mist min-h-screen flex items-center justify-center">
        <div className="text-center max-w-sm">
          <div className="flex items-center justify-center gap-2 mb-6">
            <HomePulse />
            <span className="text-base font-normal text-aether-text">
              honeydew
            </span>
          </div>
          <h1 className="text-2xl font-light text-aether-text mb-3">
            Report Expired
          </h1>
          <p className="text-sm font-light text-aether-text-muted">
            This home report link is no longer active. Please ask the homeowner
            to generate a new one.
          </p>
        </div>
      </div>
    );
  }

  const homeId = link.homeId;

  // 3. Fetch all home data in parallel
  const [
    homeRows,
    roomRows,
    inventoryRows,
    warrantyRows,
    maintenanceRows,
    completionRows,
    contractorRows,
    documentRows,
    plantRows,
  ] = await Promise.all([
    db.select().from(homes).where(eq(homes.id, homeId)).limit(1),
    db
      .select()
      .from(rooms)
      .where(eq(rooms.homeId, homeId))
      .orderBy(rooms.sortOrder),
    db.select().from(inventoryItems).where(eq(inventoryItems.homeId, homeId)),
    db.select().from(warranties).where(eq(warranties.homeId, homeId)),
    db
      .select()
      .from(maintenanceItems)
      .where(eq(maintenanceItems.homeId, homeId)),
    db
      .select({
        id: maintenanceCompletions.id,
        itemId: maintenanceCompletions.itemId,
        completedAt: maintenanceCompletions.completedAt,
        notes: maintenanceCompletions.notes,
        contractorId: maintenanceCompletions.contractorId,
      })
      .from(maintenanceCompletions)
      .where(eq(maintenanceCompletions.homeId, homeId)),
    db.select().from(contractors).where(eq(contractors.homeId, homeId)),
    db.select().from(documents).where(eq(documents.homeId, homeId)),
    db
      .select()
      .from(plants)
      .where(and(eq(plants.homeId, homeId), eq(plants.isFixture, true))),
  ]);

  const home = homeRows[0];
  if (!home) {
    notFound();
  }

  // ---------------------------------------------------------------------------
  // Pre-process data
  // ---------------------------------------------------------------------------

  // Group inventory items by roomId
  const inventoryByRoom = new Map<string | null, typeof inventoryRows>();
  for (const item of inventoryRows) {
    const key = item.roomId ?? null;
    const group = inventoryByRoom.get(key) ?? [];
    group.push(item);
    inventoryByRoom.set(key, group);
  }

  // Map warranties by inventoryItemId
  const warrantiesByItem = new Map<string, typeof warrantyRows>();
  for (const w of warrantyRows) {
    const group = warrantiesByItem.get(w.inventoryItemId) ?? [];
    group.push(w);
    warrantiesByItem.set(w.inventoryItemId, group);
  }

  // Group completions by itemId
  const completionsByItem = new Map<string, typeof completionRows>();
  for (const c of completionRows) {
    const group = completionsByItem.get(c.itemId) ?? [];
    group.push(c);
    completionsByItem.set(c.itemId, group);
  }

  // Map contractors by id
  const contractorById = new Map<string, (typeof contractorRows)[0]>();
  for (const c of contractorRows) {
    contractorById.set(c.id, c);
  }

  // Map rooms by id
  const roomById = new Map<string, (typeof roomRows)[0]>();
  for (const r of roomRows) {
    roomById.set(r.id, r);
  }

  // ---------------------------------------------------------------------------
  // Determine which sections to show
  // ---------------------------------------------------------------------------

  const hasRoomsOrInventory = roomRows.length > 0 || inventoryRows.length > 0;
  const hasMaintenance = maintenanceRows.length > 0;
  const hasContractors = contractorRows.length > 0;
  const hasDocuments = documentRows.length > 0;
  const hasPlants = plantRows.length > 0;

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="bg-aether-mist min-h-screen">
      <div className="report-container max-w-3xl mx-auto px-6 py-12">
        {/* Header */}
        <header className="mb-12">
          <div className="flex items-center gap-2 mb-6">
            <HomePulse />
            <span className="text-base font-normal text-aether-text">
              honeydew
            </span>
          </div>
          <h1 className="text-4xl font-light text-aether-text tracking-[-0.03em] mb-2">
            {home.name}
          </h1>
          {home.address && (
            <p className="text-lg font-light text-aether-text-muted">
              {home.address}
            </p>
          )}
        </header>

        {/* Home Profile */}
        <section className="report-section mb-12">
          <h2 className="report-section-header text-2xl font-light text-aether-text tracking-[-0.02em] mb-6">
            Home Profile
          </h2>
          <div className="rounded-2xl bg-card px-6 py-5 whisper-lift">
            <dl className="grid grid-cols-2 gap-x-8">
              <ProfileField
                label="Home Type"
                value={home.homeType ? formatEnumLabel(home.homeType) : null}
              />
              <ProfileField label="Year Built" value={home.yearBuilt} />
              <ProfileField
                label="Square Footage"
                value={
                  home.squareFootage
                    ? `${home.squareFootage.toLocaleString()} sqft`
                    : null
                }
              />
              <ProfileField label="Bedrooms" value={home.bedrooms} />
              <ProfileField label="Bathrooms" value={home.bathrooms} />
              <ProfileField
                label="Lot Size"
                value={home.lotSize ? `${home.lotSize} acres` : null}
              />
              <ProfileField
                label="Heating"
                value={
                  home.heatingType ? formatEnumLabel(home.heatingType) : null
                }
              />
              <ProfileField
                label="Cooling"
                value={
                  home.coolingType ? formatEnumLabel(home.coolingType) : null
                }
              />
              <ProfileField
                label="Roof"
                value={home.roofType ? formatEnumLabel(home.roofType) : null}
              />
              <ProfileField label="Climate Zone" value={home.climateZone} />
            </dl>
          </div>
        </section>

        {/* Rooms & Inventory */}
        {hasRoomsOrInventory && (
          <section className="report-section mb-12">
            <h2 className="report-section-header text-2xl font-light text-aether-text tracking-[-0.02em] mb-6">
              Rooms &amp; Inventory
            </h2>
            <div className="space-y-4">
              {roomRows.map((room) => {
                const items = inventoryByRoom.get(room.id) ?? [];
                return (
                  <div
                    key={room.id}
                    className="rounded-2xl bg-card px-6 py-5 whisper-lift"
                  >
                    <h3 className="text-base font-medium text-aether-text mb-1">
                      {room.name}
                    </h3>
                    {room.floor && (
                      <p className="text-xs font-light text-aether-text-muted mb-3">
                        {room.floor}
                      </p>
                    )}
                    {items.length > 0 && (
                      <div className="divide-y divide-aether-outline/10">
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

              {/* Items without a room */}
              {(() => {
                const unassigned = inventoryByRoom.get(null) ?? [];
                if (unassigned.length === 0) return null;
                return (
                  <div className="rounded-2xl bg-card px-6 py-5 whisper-lift">
                    <h3 className="text-base font-medium text-aether-text mb-3">
                      Other
                    </h3>
                    <div className="divide-y divide-aether-outline/10">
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

        {/* Maintenance */}
        {hasMaintenance && (
          <section className="report-section mb-12">
            <h2 className="report-section-header text-2xl font-light text-aether-text tracking-[-0.02em] mb-6">
              Maintenance
            </h2>
            <div className="space-y-4">
              {maintenanceRows.map((item) => {
                const itemCompletions = (
                  completionsByItem.get(item.id) ?? []
                ).sort(
                  (a, b) =>
                    (b.completedAt?.getTime() ?? 0) -
                    (a.completedAt?.getTime() ?? 0),
                );
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-card px-6 py-5 whisper-lift"
                  >
                    <div className="flex items-start justify-between gap-4 mb-1">
                      <h3 className="text-base font-medium text-aether-text">
                        {item.title}
                      </h3>
                      {item.nextDueAt && (
                        <span className="text-xs font-light text-aether-text-muted whitespace-nowrap">
                          {daysUntil(item.nextDueAt)}
                        </span>
                      )}
                    </div>
                    {item.description && (
                      <p className="text-sm font-light text-aether-text-muted mb-2">
                        {item.description}
                      </p>
                    )}
                    <p className="text-xs font-light text-aether-text-muted">
                      Every {item.intervalValue}{" "}
                      {item.intervalType === "seasonal"
                        ? item.season
                          ? `season (${item.season})`
                          : "season"
                        : item.intervalType}
                      {item.nextDueAt && (
                        <> &middot; Next due {formatDate(item.nextDueAt)}</>
                      )}
                    </p>

                    {/* Completion history */}
                    {itemCompletions.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-aether-outline/10">
                        <p className="text-xs font-light text-aether-text-muted mb-2">
                          History
                        </p>
                        <div className="space-y-2">
                          {itemCompletions.map((comp) => {
                            const contractor = comp.contractorId
                              ? contractorById.get(comp.contractorId)
                              : null;
                            return (
                              <div
                                key={comp.id}
                                className="text-xs font-light text-aether-text"
                              >
                                <span className="text-aether-text-muted">
                                  {formatDate(comp.completedAt)}
                                </span>
                                {contractor && (
                                  <span>
                                    {" "}
                                    &middot; {contractor.name}
                                    {contractor.company &&
                                      ` (${contractor.company})`}
                                  </span>
                                )}
                                {comp.notes && (
                                  <span className="text-aether-text-muted">
                                    {" "}
                                    — {comp.notes}
                                  </span>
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

        {/* Contractors */}
        {hasContractors && (
          <section className="report-section mb-12">
            <h2 className="report-section-header text-2xl font-light text-aether-text tracking-[-0.02em] mb-6">
              Contractors
            </h2>
            <div className="rounded-2xl bg-card px-6 py-5 whisper-lift">
              <div className="divide-y divide-aether-outline/10">
                {contractorRows.map((c) => (
                  <div key={c.id} className="py-3 first:pt-4 last:pb-4">
                    <p className="text-sm font-normal text-aether-text">
                      {c.name}
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
                      {c.company && (
                        <span className="text-xs font-light text-aether-text-muted">
                          {c.company}
                        </span>
                      )}
                      {c.specialty && (
                        <span className="text-xs font-light text-aether-text-muted">
                          {c.specialty}
                        </span>
                      )}
                      {c.phone && (
                        <span className="text-xs font-light text-aether-text-muted">
                          {c.phone}
                        </span>
                      )}
                      {c.email && (
                        <span className="text-xs font-light text-aether-text-muted">
                          {c.email}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Documents */}
        {hasDocuments && (
          <section className="report-section mb-12">
            <h2 className="report-section-header text-2xl font-light text-aether-text tracking-[-0.02em] mb-6">
              Documents
            </h2>
            <div className="rounded-2xl bg-card px-6 py-5 whisper-lift">
              <div className="divide-y divide-aether-outline/10">
                {documentRows.map((doc) => (
                  <div
                    key={doc.id}
                    className="py-3 first:pt-4 last:pb-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-normal text-aether-text">
                        {doc.name}
                      </p>
                      <p className="text-xs font-light text-aether-text-muted mt-0.5">
                        Uploaded {formatDate(doc.createdAt)}
                      </p>
                    </div>
                    {doc.category && (
                      <span className="text-[10px] font-light text-aether-text-muted bg-aether-mist px-2 py-0.5 rounded-full whitespace-nowrap">
                        {formatEnumLabel(doc.category)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Fixture Plants */}
        {hasPlants && (
          <section className="report-section mb-12">
            <h2 className="report-section-header text-2xl font-light text-aether-text tracking-[-0.02em] mb-6">
              Fixture Plants
            </h2>
            <div className="rounded-2xl bg-card px-6 py-5 whisper-lift">
              <div className="divide-y divide-aether-outline/10">
                {plantRows.map((p) => {
                  const room = p.roomId ? roomById.get(p.roomId) : null;
                  return (
                    <div key={p.id} className="py-3 first:pt-4 last:pb-4">
                      <p className="text-sm font-normal text-aether-text">
                        {p.name}
                      </p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
                        {p.species && (
                          <span className="text-xs font-light text-aether-text-muted">
                            {p.species}
                          </span>
                        )}
                        <span className="text-xs font-light text-aether-text-muted">
                          {formatEnumLabel(p.type)}
                        </span>
                        {room && (
                          <span className="text-xs font-light text-aether-text-muted">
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

        {/* Footer */}
        <footer className="mt-16 pt-8 border-t border-aether-outline/20 text-center">
          <p className="text-xs font-light text-aether-text-muted">
            This report was generated by Honeydew — the quiet operating system
            for your home.
          </p>
          <p className="text-[10px] font-light text-aether-outline mt-2">
            Generated{" "}
            {link.createdAt.toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}{" "}
            &middot; Expires{" "}
            {link.expiresAt.toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </p>
        </footer>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function InventoryItemRow({
  item,
  warranties: itemWarranties,
}: {
  item: {
    id: string;
    name: string;
    manufacturer: string | null;
    modelNumber: string | null;
    serialNumber: string | null;
    condition: string | null;
    installDate: Date | null;
    color: string | null;
    dimensions: string | null;
  };
  warranties: {
    id: string;
    name: string;
    provider: string | null;
    expiresAt: Date;
  }[];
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
      <p className="text-sm font-normal text-aether-text">{item.name}</p>
      {details.length > 0 && (
        <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1">
          {details.map((d, i) => (
            <span
              key={`${item.id}-${i}`}
              className="text-xs font-light text-aether-text-muted"
            >
              {d}
            </span>
          ))}
        </div>
      )}
      {itemWarranties.length > 0 && (
        <div className="mt-2 space-y-1">
          {itemWarranties.map((w) => (
            <div
              key={w.id}
              className="text-xs font-light text-aether-text-muted"
            >
              Warranty: {w.name}
              {w.provider && <> &middot; {w.provider}</>} &middot;{" "}
              {daysUntil(w.expiresAt)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
