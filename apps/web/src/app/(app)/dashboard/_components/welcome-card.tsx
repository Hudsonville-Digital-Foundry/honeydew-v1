"use client";

import Link from "next/link";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import { useDismissWelcome, useOnboarding } from "@/lib/hooks";

type Item = {
  label: string;
  href: string;
  done: boolean;
};

export function WelcomeCard({ homeId }: { homeId: string }) {
  const { data } = useOnboarding(homeId);
  const dismiss = useDismissWelcome(homeId);

  if (!data) return null;
  if (data.welcomeDismissedAt) return null;

  const items: Item[] = [
    { label: "Add a room", href: "/settings#rooms", done: data.counts.rooms > 0 },
    { label: "Create your first task", href: "/tasks", done: data.counts.tasks > 0 },
    {
      label: "Invite a household member",
      href: "/household#members",
      done: data.counts.members > 1,
    },
    { label: "Upload a document", href: "/documents", done: data.counts.documents > 0 },
    { label: "Browse Care Plans", href: "/care-plans", done: data.counts.carePlanInstalls > 0 },
  ];

  if (items.every((i) => i.done)) return null;

  const remaining = items.filter((i) => !i.done).length;

  return (
    <KodamaCard className="relative p-4 sm:p-5">
      <button
        type="button"
        aria-label="Dismiss welcome card"
        onClick={() => dismiss.mutate()}
        disabled={dismiss.isPending}
        className="absolute top-3 right-3 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
      >
        <MSym name="close" size={16} />
      </button>

      <div className="mb-3 flex items-center gap-2">
        <MSym name="waving_hand" size={16} className="text-primary" />
        <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
          Welcome — {remaining} thing{remaining === 1 ? "" : "s"} to set up
        </span>
      </div>
      <h2 className="font-serif text-xl font-medium leading-tight text-foreground">
        Get your binder started.
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Five short steps to make this home actually useful.
      </p>

      <ul className="mt-4 divide-y divide-border/20 border-t border-border/20">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className={
                item.done
                  ? "flex items-center gap-3 py-2.5 text-sm text-muted-foreground line-through hover:text-foreground"
                  : "flex items-center gap-3 py-2.5 text-sm text-foreground hover:text-primary"
              }
            >
              <MSym
                name={item.done ? "check_circle" : "radio_button_unchecked"}
                size={18}
                className={item.done ? "text-primary" : "text-muted-foreground"}
                fill={item.done ? 1 : 0}
              />
              <span className="flex-1">{item.label}</span>
              {!item.done && (
                <MSym name="arrow_forward" size={14} className="text-muted-foreground" />
              )}
            </Link>
          </li>
        ))}
      </ul>
    </KodamaCard>
  );
}
