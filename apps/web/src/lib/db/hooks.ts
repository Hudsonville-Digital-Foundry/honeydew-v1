"use client";

import type {
  Contractor,
  ContractorLink,
  DocumentLink,
  Harvest,
  InventoryItem,
  MaintenanceCompletion,
  MaintenanceItem,
  Plant,
  PlantTask,
  Room,
  Task,
  Warranty,
} from "@honeydew/core";
import { useEffect, useState } from "react";
import { useDb } from "./provider";

export function useTasks() {
  const { tasks } = useDb();
  const [items, setItems] = useState<Task[]>(() => Array.from(tasks.state.values()));

  useEffect(() => {
    setItems(Array.from(tasks.state.values()));
    const sub = tasks.subscribeChanges(() => {
      setItems(Array.from(tasks.state.values()));
    });
    return () => sub.unsubscribe();
  }, [tasks]);

  return { data: items, collection: tasks };
}

export function useMaintenanceItems() {
  const { maintenanceItems } = useDb();
  const [items, setItems] = useState<MaintenanceItem[]>(() =>
    Array.from(maintenanceItems.state.values()),
  );

  useEffect(() => {
    setItems(Array.from(maintenanceItems.state.values()));
    const sub = maintenanceItems.subscribeChanges(() => {
      setItems(Array.from(maintenanceItems.state.values()));
    });
    return () => sub.unsubscribe();
  }, [maintenanceItems]);

  return { data: items, collection: maintenanceItems };
}

export function useContractors() {
  const { contractors } = useDb();
  const [items, setItems] = useState<Contractor[]>(() => Array.from(contractors.state.values()));

  useEffect(() => {
    setItems(Array.from(contractors.state.values()));
    const sub = contractors.subscribeChanges(() => {
      setItems(Array.from(contractors.state.values()));
    });
    return () => sub.unsubscribe();
  }, [contractors]);

  return { data: items, collection: contractors };
}

export function useDocumentLinks() {
  const { documentLinks } = useDb();
  const [items, setItems] = useState<DocumentLink[]>(() =>
    Array.from(documentLinks.state.values()),
  );

  useEffect(() => {
    setItems(Array.from(documentLinks.state.values()));
    const sub = documentLinks.subscribeChanges(() => {
      setItems(Array.from(documentLinks.state.values()));
    });
    return () => sub.unsubscribe();
  }, [documentLinks]);

  return { data: items, collection: documentLinks };
}

export function useContractorLinks() {
  const { contractorLinks } = useDb();
  const [items, setItems] = useState<ContractorLink[]>(() =>
    Array.from(contractorLinks.state.values()),
  );

  useEffect(() => {
    setItems(Array.from(contractorLinks.state.values()));
    const sub = contractorLinks.subscribeChanges(() => {
      setItems(Array.from(contractorLinks.state.values()));
    });
    return () => sub.unsubscribe();
  }, [contractorLinks]);

  return { data: items, collection: contractorLinks };
}

export function usePlants() {
  const { plants } = useDb();
  const [items, setItems] = useState<Plant[]>(() => Array.from(plants.state.values()));

  useEffect(() => {
    setItems(Array.from(plants.state.values()));
    const sub = plants.subscribeChanges(() => {
      setItems(Array.from(plants.state.values()));
    });
    return () => sub.unsubscribe();
  }, [plants]);

  return { data: items, collection: plants };
}

export function useHarvests() {
  const { harvests } = useDb();
  const [items, setItems] = useState<Harvest[]>(() => Array.from(harvests.state.values()));

  useEffect(() => {
    setItems(Array.from(harvests.state.values()));
    const sub = harvests.subscribeChanges(() => {
      setItems(Array.from(harvests.state.values()));
    });
    return () => sub.unsubscribe();
  }, [harvests]);

  return { data: items, collection: harvests };
}

export function usePlantTasks() {
  const { plantTasks } = useDb();
  const [items, setItems] = useState<PlantTask[]>(() => Array.from(plantTasks.state.values()));

  useEffect(() => {
    setItems(Array.from(plantTasks.state.values()));
    const sub = plantTasks.subscribeChanges(() => {
      setItems(Array.from(plantTasks.state.values()));
    });
    return () => sub.unsubscribe();
  }, [plantTasks]);

  return { data: items, collection: plantTasks };
}

export function useInventoryItems() {
  const { inventoryItems } = useDb();
  const [items, setItems] = useState<InventoryItem[]>(() =>
    Array.from(inventoryItems.state.values()),
  );

  useEffect(() => {
    setItems(Array.from(inventoryItems.state.values()));
    const sub = inventoryItems.subscribeChanges(() => {
      setItems(Array.from(inventoryItems.state.values()));
    });
    return () => sub.unsubscribe();
  }, [inventoryItems]);

  return { data: items, collection: inventoryItems };
}

export function useMaintenanceCompletions() {
  const { maintenanceCompletions } = useDb();
  const [items, setItems] = useState<MaintenanceCompletion[]>(() =>
    Array.from(maintenanceCompletions.state.values()),
  );

  useEffect(() => {
    setItems(Array.from(maintenanceCompletions.state.values()));
    const sub = maintenanceCompletions.subscribeChanges(() => {
      setItems(Array.from(maintenanceCompletions.state.values()));
    });
    return () => sub.unsubscribe();
  }, [maintenanceCompletions]);

  return { data: items, collection: maintenanceCompletions };
}

export function useRooms() {
  const { rooms } = useDb();
  const [items, setItems] = useState<Room[]>(() => Array.from(rooms.state.values()));

  useEffect(() => {
    setItems(Array.from(rooms.state.values()));
    const sub = rooms.subscribeChanges(() => {
      setItems(Array.from(rooms.state.values()));
    });
    return () => sub.unsubscribe();
  }, [rooms]);

  return { data: items, collection: rooms };
}

export function useWarranties() {
  const { warranties } = useDb();
  const [items, setItems] = useState<Warranty[]>(() => Array.from(warranties.state.values()));

  useEffect(() => {
    setItems(Array.from(warranties.state.values()));
    const sub = warranties.subscribeChanges(() => {
      setItems(Array.from(warranties.state.values()));
    });
    return () => sub.unsubscribe();
  }, [warranties]);

  return { data: items, collection: warranties };
}
