"use client";

import { Button, Card, CardContent, CardHeader, ConfirmDialog, PageHeader } from "@honeydew/ui";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useInstallation, useUninstall } from "@/lib/hooks/care-plans";
import { useHomeContext } from "@/lib/providers/home-provider";

export default function InstallationDetailPage() {
  const { homeId } = useHomeContext();
  const { installationId } = useParams<{ installationId: string }>();
  const router = useRouter();
  const { data, isLoading } = useInstallation(homeId, installationId);
  const uninstall = useUninstall(homeId);
  const [tab, setTab] = useState<"steps" | "history">("steps");
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }

  if (!data) {
    return <p className="text-sm text-muted-foreground">Installation not found.</p>;
  }

  const title = data.presetData?.name ?? data.customPlan?.plan.name ?? "Plan";
  const description = data.presetData?.description ?? data.customPlan?.plan.description ?? "";

  const onUninstall = async () => {
    await uninstall.mutateAsync(installationId);
    router.push("/care-plans");
  };

  return (
    <div>
      <PageHeader
        title={title}
        description={description || undefined}
        actions={
          <Button variant="destructive" onClick={() => setConfirmOpen(true)} disabled={uninstall.isPending}>
            Uninstall
          </Button>
        }
      />

      <div className="mt-6 flex gap-2 border-b border-border">
        <button
          type="button"
          onClick={() => setTab("steps")}
          className={`px-3 py-2 text-sm font-medium transition-colors ${
            tab === "steps"
              ? "border-b-2 border-primary text-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Steps
        </button>
        <button
          type="button"
          onClick={() => setTab("history")}
          className={`px-3 py-2 text-sm font-medium transition-colors ${
            tab === "history"
              ? "border-b-2 border-primary text-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          History
        </button>
      </div>

      {tab === "steps" ? (
        <div className="mt-4 space-y-3">
          {data.generatedItems.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No maintenance items were generated for this installation.
            </p>
          ) : (
            data.generatedItems.map((item) => (
              <Card key={item.id}>
                <CardHeader>
                  <h3 className="font-semibold">{item.title}</h3>
                  {item.description && (
                    <p className="text-sm text-muted-foreground">{item.description}</p>
                  )}
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {item.season ? <span>Season: {item.season}</span> : null}
                  {item.season && item.nextDueAt ? <span> · </span> : null}
                  {item.nextDueAt ? (
                    <span>Next due: {new Date(item.nextDueAt).toLocaleDateString()}</span>
                  ) : null}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      ) : (
        <div className="mt-4">
          <p className="text-sm text-muted-foreground">
            Completion history coming once we wire it through. Visit{" "}
            <a href="/maintenance/history" className="underline">
              /maintenance/history
            </a>{" "}
            for now.
          </p>
        </div>
      )}
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Uninstall plan?"
        description="All generated maintenance items will be removed."
        confirmLabel="Uninstall"
        onConfirm={onUninstall}
      />
    </div>
  );
}
