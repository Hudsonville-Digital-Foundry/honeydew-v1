"use client";

import { Popover, PopoverContent, PopoverTrigger } from "@honeydew/ui";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { MSym } from "@/components/msym";
import {
  type NotificationItem,
  notificationsKey,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadCount,
} from "@/lib/hooks/notifications";

const RTF =
  typeof Intl !== "undefined" ? new Intl.RelativeTimeFormat("en", { numeric: "auto" }) : null;

function relativeTime(iso: string): string {
  if (!RTF) return new Date(iso).toLocaleString();
  const seconds = Math.round((Date.parse(iso) - Date.now()) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return RTF.format(seconds, "second");
  if (abs < 3600) return RTF.format(Math.round(seconds / 60), "minute");
  if (abs < 86400) return RTF.format(Math.round(seconds / 3600), "hour");
  if (abs < 2592000) return RTF.format(Math.round(seconds / 86400), "day");
  if (abs < 31536000) return RTF.format(Math.round(seconds / 2592000), "month");
  return RTF.format(Math.round(seconds / 31536000), "year");
}

export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const { data: countData } = useUnreadCount();
  // Only fetch the list when the dropdown opens — the unread-count badge is
  // enough to know there's something to look at; the list itself is wasted
  // bytes on every page load otherwise.
  const { data: listData, isLoading } = useNotifications({ enabled: open });
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  const count = countData?.count ?? 0;
  const items = listData?.items ?? [];

  function handleOpenChange(next: boolean) {
    if (next) qc.invalidateQueries({ queryKey: notificationsKey });
    setOpen(next);
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-border/40 bg-card shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.07)] hover:bg-accent"
          aria-label={`Notifications${count > 0 ? ` (${count} unread)` : ""}`}
        >
          <MSym name="notifications" size={16} />
          {count > 0 ? (
            <span
              aria-hidden
              className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary"
            />
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={6} className="w-96 p-0">
        <div className="flex items-center justify-between border-b border-border/40 px-4 py-2.5">
          <span className="text-sm font-medium">Notifications</span>
          {count > 0 ? (
            <button
              type="button"
              onClick={() => markAll.mutate()}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Mark all read
            </button>
          ) : null}
        </div>
        <div className="max-h-96 overflow-y-auto">
          {isLoading ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">Loading…</div>
          ) : items.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">
              You're all caught up.
            </div>
          ) : (
            items.map((item) => (
              <NotificationRow
                key={item.id}
                item={item}
                onActivate={() => {
                  if (!item.readAt) markRead.mutate(item.id);
                  setOpen(false);
                }}
              />
            ))
          )}
        </div>
        <div className="border-t border-border/40 px-4 py-2 text-right">
          <Link
            href="/settings/notifications"
            onClick={() => setOpen(false)}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Notification settings →
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function NotificationRow({ item, onActivate }: { item: NotificationItem; onActivate: () => void }) {
  const inner = (
    <div
      className={`flex flex-col gap-1 border-b border-border/30 px-4 py-3 last:border-b-0 hover:bg-accent/40 ${
        item.readAt ? "opacity-60" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium leading-tight">{item.title}</span>
        {!item.readAt ? (
          <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
        ) : null}
      </div>
      {item.body ? <span className="text-xs text-muted-foreground">{item.body}</span> : null}
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {relativeTime(item.createdAt)}
      </span>
    </div>
  );

  if (item.link) {
    return (
      <Link href={item.link} onClick={onActivate} className="block text-left">
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onActivate} className="w-full text-left">
      {inner}
    </button>
  );
}
