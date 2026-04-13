"use client";

import type {
  Contractor,
  ContractorLink,
  DocumentLink,
  MaintenanceItem,
  Task,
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
  const [items, setItems] = useState<Contractor[]>(() =>
    Array.from(contractors.state.values()),
  );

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
