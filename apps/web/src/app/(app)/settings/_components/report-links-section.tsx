"use client";

import { Button } from "@honeydew/ui";
import { Link as LinkIcon, Plus, Trash2 } from "lucide-react";
import { useCreateReportLink, useReportLinks, useRevokeReportLink } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";

function daysUntil(date: Date | string): number {
  const ms = new Date(date).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / (1000 * 60 * 60 * 24)));
}

function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ReportLinksSection() {
  const { homeId } = useDb();
  const { data: links = [] } = useReportLinks(homeId);
  const createLink = useCreateReportLink(homeId);
  const revokeLink = useRevokeReportLink(homeId);

  function handleCopy(token: string) {
    const url = `${window.location.origin}/report/${token}`;
    navigator.clipboard.writeText(url);
  }

  return (
    <section className="mt-10">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xs font-medium text-muted-foreground tracking-[0.02em]">Home report</h2>
        <Button
          variant="whisper"
          size="pill-sm"
          type="button"
          onClick={() => createLink.mutate({})}
          disabled={createLink.isPending}
        >
          <Plus className="mr-1 h-3 w-3" />
          Generate a shareable link
        </Button>
      </div>

      <div className="rounded-2xl bg-card px-5 shadow-sm">
        {links.length === 0 ? (
          <p className="py-5 text-sm font-light text-muted-foreground">
            No active report links. Generate one to share a read-only view of your home.
          </p>
        ) : (
          links.map((link) => (
            <div key={link.id} className="group flex items-center gap-3 py-4 first:pt-5 last:pb-5">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-normal text-foreground">
                  Created {formatDate(link.createdAt)}
                </p>
                <p className="text-xs font-light text-muted-foreground">
                  Expires in {daysUntil(link.expiresAt)}d
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(link.token)}
                className="shrink-0 text-muted-foreground hover:text-primary transition-colors"
                aria-label="Copy report link"
              >
                <LinkIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => revokeLink.mutate(link.id)}
                className="shrink-0 text-muted opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:text-destructive transition-opacity"
                aria-label="Revoke report link"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
