"use client";

import { SyncClient } from "@honeydew/sync-client";
import { createContext, useContext, useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { getOrCreateClientId } from "./client-id";
import {
  type ContractorLinksCollection,
  createContractorLinksCollection,
} from "./collections/contractor-links";
import { type ContractorsCollection, createContractorsCollection } from "./collections/contractors";
import {
  createDocumentLinksCollection,
  type DocumentLinksCollection,
} from "./collections/document-links";
import { createHarvestsCollection, type HarvestsCollection } from "./collections/harvests";
import { createInventoryCollection, type InventoryCollection } from "./collections/inventory";
import { createMaintenanceCollection, type MaintenanceCollection } from "./collections/maintenance";
import {
  createMaintenanceCompletionsCollection,
  type MaintenanceCompletionsCollection,
} from "./collections/maintenance-completions";
import { createPlantTasksCollection, type PlantTasksCollection } from "./collections/plant-tasks";
import { createPlantsCollection, type PlantsCollection } from "./collections/plants";
import { createRoomsCollection, type RoomsCollection } from "./collections/rooms";
import { createTasksCollection, type TasksCollection } from "./collections/tasks";
import { createWarrantiesCollection, type WarrantiesCollection } from "./collections/warranties";

type DbCollections = {
  homeId: string;
  userId: string;
  climateZone: string | null;
  tasks: TasksCollection;
  maintenanceItems: MaintenanceCollection;
  maintenanceCompletions: MaintenanceCompletionsCollection;
  contractors: ContractorsCollection;
  documentLinks: DocumentLinksCollection;
  contractorLinks: ContractorLinksCollection;
  plants: PlantsCollection;
  harvests: HarvestsCollection;
  plantTasks: PlantTasksCollection;
  inventoryItems: InventoryCollection;
  rooms: RoomsCollection;
  warranties: WarrantiesCollection;
  client: SyncClient;
};

const DbContext = createContext<DbCollections | null>(null);

export function useDb(): DbCollections {
  const ctx = useContext(DbContext);
  if (!ctx) throw new Error("useDb must be used within DbProvider");
  return ctx;
}

type Props = {
  homeId: string;
  userId: string;
  climateZone: string | null;
  children: React.ReactNode;
};

export function DbProvider({ homeId, userId, climateZone, children }: Props) {
  const [db] = useState<DbCollections>(() => {
    const clientId = getOrCreateClientId();
    const syncEngineUrl = process.env.NEXT_PUBLIC_SYNC_ENGINE_URL || "http://localhost:8787";
    const client = new SyncClient({
      syncEngineUrl,
      homeId,
      clientId,
      getAuthToken: async () => {
        const result = await authClient.getSession();
        const token = result?.data?.session?.token;
        if (!token) throw new Error("No active session");
        return token;
      },
    });
    const opts = { homeId, clientId, syncEngineUrl, client };

    return {
      homeId,
      userId,
      climateZone,
      client,
      tasks: createTasksCollection(opts),
      maintenanceItems: createMaintenanceCollection(opts),
      maintenanceCompletions: createMaintenanceCompletionsCollection(opts),
      contractors: createContractorsCollection(opts),
      documentLinks: createDocumentLinksCollection(opts),
      contractorLinks: createContractorLinksCollection(opts),
      plants: createPlantsCollection(opts),
      harvests: createHarvestsCollection(opts),
      plantTasks: createPlantTasksCollection(opts),
      inventoryItems: createInventoryCollection(opts),
      rooms: createRoomsCollection(opts),
      warranties: createWarrantiesCollection(opts),
    };
  });

  useEffect(() => {
    db.client.connect();
    return () => db.client.disconnect();
  }, [db.client]);

  return <DbContext.Provider value={db}>{children}</DbContext.Provider>;
}
