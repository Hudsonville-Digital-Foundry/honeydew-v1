"use client";

import { Button, Card } from "@honeydew/ui";
import { useEffect, useState } from "react";
import { useDeletePushSubscription, usePushSubscriptions } from "@/lib/hooks/notifications";
import {
  getCurrentSubscriptionEndpoint,
  getPushPermission,
  isPushSupported,
  subscribeToPush,
  unsubscribeFromPush,
} from "@/lib/push";
import { toastError, toastSuccess } from "@/lib/toasts";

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
  return RTF.format(Math.round(seconds / 2592000), "month");
}

function shortenUserAgent(ua: string | null): string {
  if (!ua) return "Unknown device";
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return "Android device";
  if (/Mac OS X/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows";
  if (/Linux/.test(ua)) return "Linux";
  return "Unknown device";
}

export function DevicesSection() {
  const { data, refetch } = usePushSubscriptions();
  const remove = useDeletePushSubscription();
  const [supported, setSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [thisDeviceEndpoint, setThisDeviceEndpoint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSupported(isPushSupported());
    getPushPermission().then(setPermission);
    getCurrentSubscriptionEndpoint().then(setThisDeviceEndpoint);
  }, []);

  const items = data?.items ?? [];
  // Endpoint is the only reliable per-browser key — UA matches multiple
  // devices and changes across updates.
  const thisDeviceRow = thisDeviceEndpoint
    ? items.find((i) => i.endpoint === thisDeviceEndpoint)
    : undefined;

  async function handleEnable() {
    setBusy(true);
    try {
      const result = await subscribeToPush();
      if (!result) {
        toastError(
          "Couldn't turn on push. Check your browser's notification permission for this site.",
        );
      } else {
        toastSuccess("Push notifications enabled on this device");
      }
      await refetch();
      setThisDeviceEndpoint(await getCurrentSubscriptionEndpoint());
      setPermission(await getPushPermission());
    } catch (err) {
      toastError("Couldn't enable push", err);
    } finally {
      setBusy(false);
    }
  }

  async function handleDisable() {
    setBusy(true);
    try {
      await unsubscribeFromPush();
      if (thisDeviceRow) await remove.mutateAsync(thisDeviceRow.id);
      setThisDeviceEndpoint(null);
      toastSuccess("Push disabled on this device");
    } catch (err) {
      toastError("Couldn't disable push", err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8 flex flex-col gap-4">
      <div>
        <h2 className="text-sm font-medium">This device</h2>
        <p className="text-xs text-muted-foreground">
          Get nudged on this device, even when Honeydew isn't open.
        </p>
      </div>
      <Card className="p-4">
        {!supported ? (
          <p className="text-sm text-muted-foreground">
            This browser doesn't support push notifications.
          </p>
        ) : permission === "denied" ? (
          <p className="text-sm text-muted-foreground">
            Push is blocked in your browser settings. Enable notifications for this site to turn it
            on.
          </p>
        ) : thisDeviceEndpoint ? (
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">Push enabled on this device.</span>
            <Button variant="outline" size="sm" disabled={busy} onClick={handleDisable}>
              Disable
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">Push is off on this device.</span>
            <Button size="sm" disabled={busy} onClick={handleEnable}>
              Enable push
            </Button>
          </div>
        )}
      </Card>

      {items.length > 0 ? (
        <>
          <div>
            <h2 className="text-sm font-medium">All devices</h2>
            <p className="text-xs text-muted-foreground">
              Devices that receive your push notifications.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            {items.map((item) => (
              <Card key={item.id} className="flex items-center justify-between p-3">
                <div className="flex flex-col">
                  <span className="text-sm">{shortenUserAgent(item.userAgent)}</span>
                  <span className="text-xs text-muted-foreground">
                    Last active {relativeTime(item.lastSeenAt)}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => remove.mutate(item.id)}
                  disabled={remove.isPending}
                >
                  Remove
                </Button>
              </Card>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
