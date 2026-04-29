"use client";

import { Button, Card } from "@honeydew/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { organization } from "@/lib/auth-client";
import { useHomeContext } from "@/lib/providers/home-provider";
import { toastPromise } from "@/lib/toasts";

export function HouseholdNameSection() {
  const { organizationId } = useHomeContext();
  const qc = useQueryClient();

  const { data: org } = useQuery({
    queryKey: ["org", "full", organizationId],
    enabled: Boolean(organizationId),
    queryFn: async () => {
      const res = await organization.getFullOrganization({
        query: { organizationId },
      });
      if (res.error) throw new Error(res.error.message ?? "Could not load household");
      return res.data;
    },
  });

  const [name, setName] = useState(org?.name ?? "");
  useEffect(() => {
    if (org?.name) setName(org.name);
  }, [org?.name]);

  const dirty = !!org && name.trim() !== "" && name.trim() !== org.name;

  async function save() {
    await toastPromise(
      (async () => {
        const res = await organization.update({
          data: { name: name.trim() },
          organizationId,
        });
        if (res.error) throw new Error(res.error.message ?? "Could not rename household.");
        return res.data;
      })(),
      {
        loading: "Saving…",
        success: "Household renamed",
        error: (err) => (err instanceof Error ? err.message : "Could not rename"),
      },
    );
    await qc.invalidateQueries({ queryKey: ["org", "full", organizationId] });
  }

  return (
    <Card className="space-y-3 p-4">
      <label
        htmlFor="household-name"
        className="block text-xs font-medium text-muted-foreground tracking-[0.02em]"
      >
        Household name
      </label>
      <div className="flex items-end gap-3">
        <input
          id="household-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          className="flex-1 border-0 border-b-2 border-border bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors"
        />
        <Button disabled={!dirty} onClick={save}>
          Save
        </Button>
      </div>
    </Card>
  );
}
