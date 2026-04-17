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
import { NextResponse } from "next/server";

/** GET /api/report/[token] — public endpoint, no auth required */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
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
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // 2. Check revoked
  if (link.revokedAt) {
    return NextResponse.json({ error: "Gone" }, { status: 410 });
  }

  // 3. Check expiry
  if (link.expiresAt < new Date()) {
    return NextResponse.json({ error: "Gone" }, { status: 410 });
  }

  const homeId = link.homeId;

  // 4. Fetch all home data in parallel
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
    db.select().from(rooms).where(eq(rooms.homeId, homeId)).orderBy(rooms.sortOrder),
    db.select().from(inventoryItems).where(eq(inventoryItems.homeId, homeId)),
    db.select().from(warranties).where(eq(warranties.homeId, homeId)),
    db.select().from(maintenanceItems).where(eq(maintenanceItems.homeId, homeId)),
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

  // 5. Return aggregated data
  return NextResponse.json({
    home: homeRows[0] ?? null,
    rooms: roomRows,
    inventory: inventoryRows,
    warranties: warrantyRows,
    maintenance: maintenanceRows,
    completions: completionRows,
    contractors: contractorRows,
    documents: documentRows,
    plants: plantRows,
    reportLink: {
      createdAt: link.createdAt,
      expiresAt: link.expiresAt,
    },
  });
}
