"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useOciRetryStatus } from "../hooks";

const DISMISS_KEY_PREFIX = "oci-retry-dismissed:";

export function OciRetryBanner() {
  const { data: status } = useOciRetryStatus();
  const [dismissed, setDismissed] = useState(false);

  const dismissKey = status?.instance_id ? `${DISMISS_KEY_PREFIX}${status.instance_id}` : null;

  useEffect(() => {
    if (!dismissKey) return;
    try {
      setDismissed(localStorage.getItem(dismissKey) === "1");
    } catch {
      // localStorage unavailable (private window etc.) — just don't persist the dismissal
    }
  }, [dismissKey]);

  if (!status || status.state === "not_running" || status.state === "unknown") return null;
  if (status.state === "succeeded" && dismissed) return null;

  function dismiss() {
    setDismissed(true);
    if (dismissKey) {
      try {
        localStorage.setItem(dismissKey, "1");
      } catch {
        // ignore
      }
    }
  }

  if (status.state === "succeeded") {
    return (
      <div className="flex items-center justify-between gap-3 border-b bg-green-600/10 px-4 py-2 text-sm text-green-700 dark:text-green-400">
        <span>
          Ampere A1.Flex instance is ready{status.public_ip ? ` at ${status.public_ip}` : ""} —
          migrate whenever convenient.
        </span>
        <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={dismiss}>
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
    );
  }

  if (status.state === "error") {
    return (
      <div className="border-b bg-destructive/10 px-4 py-2 text-sm text-destructive">
        A1.Flex retry script hit an error: {status.message ?? "unknown error"}
      </div>
    );
  }

  // waiting / provisioning
  return (
    <div className="border-b bg-muted px-4 py-2 text-sm text-muted-foreground">
      Waiting for Ampere A1.Flex capacity — attempt {status.attempt ?? "?"}, checking every ~3 min.
    </div>
  );
}
