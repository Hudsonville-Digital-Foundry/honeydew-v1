"use client";

import {
  ConfirmDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@honeydew/ui";
import { useQuery } from "@tanstack/react-query";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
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
  // Match the API's normalizeRole — both owner and admin can manage homes.
  // Legacy admins keep these powers; the invite UI no longer creates new
  // admins (DVFLW-324). If we ever differentiate admin from owner (path 2
  // in DVFLW-324), this gate splits and home delete becomes owner-only.
  const canDelete = myRole === "owner" || myRole === "admin";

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
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                          aria-label={`Actions for ${home.name}`}
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem
                          onSelect={() =>
                            setEditingAppearanceId(isEditing ? null : home.id)
                          }
                        >
                          <Pencil className="mr-2 h-4 w-4" />
                          Edit appearance
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          disabled={isLast}
                          onSelect={() => {
                            if (isLast) return;
                            setPending({ id: home.id, name: home.name });
                          }}
                          className="text-destructive focus:text-destructive"
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          {isLast ? "Last home — can't delete" : "Delete home"}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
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
