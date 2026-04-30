"use client";

import { ConfirmDialog } from "@honeydew/ui";
import { useQuery } from "@tanstack/react-query";
import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { HomeAvatar } from "@/components/home-avatar";
import { organization } from "@/lib/auth-client";
import { useDeleteHome, useHomes } from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";
import { toastPromise } from "@/lib/toasts";
import { HomeAppearancePicker } from "./home-appearance-picker";

type PendingDelete = { id: string; name: string };

export function HomesSection() {
  const { organizationId, userId } = useHomeContext();
  const { data: homes } = useHomes();
  const deleteHome = useDeleteHome();
  const [pending, setPending] = useState<PendingDelete | null>(null);

  // Look up the caller's role in the active org. The members API already
  // serves this; we read the same cached query so it's a free request.
  const { data: org } = useQuery({
    queryKey: ["org", "full", organizationId],
    enabled: Boolean(organizationId),
    queryFn: async () => {
      const res = await organization.getFullOrganization({ query: { organizationId } });
      if (res.error) throw new Error(res.error.message ?? "Could not load household");
      return res.data;
    },
  });

  const myRole =
    (org?.members as { userId: string; role: string }[] | undefined)?.find(
      (m) => m.userId === userId,
    )?.role ?? null;
  const canDelete = myRole === "owner";

  const orgHomes = (homes ?? []).filter((h) => h.organizationId === organizationId);
  const [editingAppearanceId, setEditingAppearanceId] = useState<string | null>(null);

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xs font-medium text-muted-foreground tracking-[0.02em]">Homes</h2>
        <span className="text-xs text-muted-foreground">{orgHomes.length} total</span>
      </div>

      <div className="rounded-2xl bg-card px-5 shadow-sm">
        {orgHomes.length === 0 ? (
          <p className="py-5 text-sm font-light text-muted-foreground">No homes yet.</p>
        ) : (
          orgHomes.map((home) => {
            const isLast = orgHomes.length === 1;
            const isEditing = editingAppearanceId === home.id;
            return (
              <div key={home.id}>
                <div className="group flex items-center gap-3 py-4 first:pt-5 last:pb-5">
                  <HomeAvatar home={home} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-normal text-foreground truncate">{home.name}</p>
                    {home.address && (
                      <p className="text-xs font-light text-muted-foreground truncate">
                        {home.address}
                      </p>
                    )}
                  </div>
                  {canDelete && (
                    <>
                      <button
                        type="button"
                        onClick={() => setEditingAppearanceId(isEditing ? null : home.id)}
                        className="shrink-0 text-muted opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:text-foreground transition-opacity"
                        aria-label={`Edit appearance for ${home.name}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPending({ id: home.id, name: home.name })}
                        disabled={isLast}
                        title={
                          isLast
                            ? "A household must have at least one home."
                            : "Delete home"
                        }
                        className="shrink-0 text-muted opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:text-destructive transition-opacity disabled:cursor-not-allowed disabled:opacity-30"
                        aria-label={`Delete ${home.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
                {isEditing && (
                  <div className="pb-4">
                    <HomeAppearancePicker
                      home={home}
                      onClose={() => setEditingAppearanceId(null)}
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <ConfirmDialog
        open={!!pending}
        onOpenChange={(open) => !open && setPending(null)}
        title={pending ? `Delete "${pending.name}"?` : "Delete home?"}
        description="This permanently removes the home and everything inside it — rooms, inventory, tasks, maintenance, plants, projects, contractors, panels, and documents. This cannot be undone."
        confirmLabel="Delete home"
        onConfirm={async () => {
          if (!pending) return;
          await toastPromise(deleteHome.mutateAsync(pending.id), {
            loading: "Deleting…",
            success: `Deleted ${pending.name}.`,
            error: (err) => (err instanceof Error ? err.message : "Could not delete home."),
          });
          setPending(null);
        }}
      />
    </section>
  );
}
