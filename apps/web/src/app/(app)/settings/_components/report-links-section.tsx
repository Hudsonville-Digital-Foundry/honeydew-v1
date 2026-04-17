"use client";

import { Button } from "@honeydew/ui";
import { Link as LinkIcon, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

type ReportLink = {
  id: string;
  token: string;
  expiresAt: string;
  createdAt: string;
};

type Props = {
  homeId: string;
  initialLinks: ReportLink[];
};

function daysUntil(isoString: string): number {
  const ms = new Date(isoString).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / (1000 * 60 * 60 * 24)));
}

function formatDate(isoString: string): string {
  return new Date(isoString).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ReportLinksSection({ homeId, initialLinks }: Props) {
  const [links, setLinks] = useState<ReportLink[]>(initialLinks);
  const [generating, setGenerating] = useState(false);

  async function handleGenerate() {
    setGenerating(true);
    try {
      const res = await fetch("/api/report-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ homeId }),
      });
      if (!res.ok) throw new Error("Failed to generate link");
      const link = await res.json() as ReportLink;
      setLinks((prev) => [link, ...prev]);
    } catch (err) {
      console.error(err);
    } finally {
      setGenerating(false);
    }
  }

  async function handleRevoke(id: string) {
    try {
      const res = await fetch(`/api/report-links/${id}`, { method: "PATCH" });
      if (!res.ok) throw new Error("Failed to revoke link");
      setLinks((prev) => prev.filter((l) => l.id !== id));
    } catch (err) {
      console.error(err);
    }
  }

  function handleCopy(token: string) {
    const url = `${window.location.origin}/report/${token}`;
    navigator.clipboard.writeText(url);
  }

  return (
    <section className="mt-10">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">
          Home report
        </h2>
        <Button
          variant="whisper"
          size="pill-sm"
          type="button"
          onClick={handleGenerate}
          disabled={generating}
        >
          <Plus className="mr-1 h-3 w-3" />
          Generate a shareable link
        </Button>
      </div>

      <div className="rounded-2xl bg-card px-5 whisper-lift">
        {links.length === 0 ? (
          <p className="py-5 text-sm font-light text-aether-text-muted">
            No active report links. Generate one to share a read-only view of your home.
          </p>
        ) : (
          links.map((link) => (
            <div
              key={link.id}
              className="group flex items-center gap-3 py-4 first:pt-5 last:pb-5"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-normal text-aether-text">
                  Created {formatDate(link.createdAt)}
                </p>
                <p className="text-xs font-light text-aether-text-muted">
                  Expires in {daysUntil(link.expiresAt)}d
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(link.token)}
                className="shrink-0 text-aether-text-muted hover:text-aether-forest transition-colors"
                aria-label="Copy report link"
              >
                <LinkIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleRevoke(link.id)}
                className="shrink-0 text-aether-outline opacity-0 group-hover:opacity-100 hover:text-destructive transition-opacity"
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
