"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Clock, AlertOctagon } from "lucide-react";
import { formatLKR } from "@/lib/money";
import { cn, formatDate } from "@/lib/utils";

export type BellAlert = {
  invoiceId: string;
  invoiceNumber: string;
  projectId: string;
  projectTitle: string;
  dueDate: string;
  balance: string;
  daysOverdue: number;
  kind: "overdue" | "due-soon";
};

const STORAGE_KEY = "dc:seen-invoice-alerts";
const alertKey = (a: BellAlert) => `${a.invoiceId}:${a.kind}`;

// Tiny localStorage-backed store so every bell instance (desktop + mobile) stays in sync.
const listeners = new Set<() => void>();
function readSeen(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}
function writeSeen(keys: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
  } catch {}
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
}

export function NotificationBell({ alerts, align = "left", className }: { alerts: BellAlert[]; align?: "left" | "right"; className?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const seenRaw = useSyncExternalStore(subscribe, readSeen, () => "[]");
  const seen = new Set<string>(JSON.parse(seenRaw) as string[]);
  const unread = alerts.filter((a) => !seen.has(alertKey(a))).length;
  const overdue = alerts.filter((a) => a.kind === "overdue");
  const dueSoon = alerts.filter((a) => a.kind === "due-soon");

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Keep only keys for alerts that still exist, so storage doesn't grow forever.
  const markAllRead = () => writeSeen(alerts.map(alertKey));

  return (
    <div ref={root} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={unread ? `Notifications: ${unread} new` : "Notifications"}
        className="relative flex size-9 items-center justify-center rounded-lg text-sidebar-foreground transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Bell className={cn("size-5", unread > 0 && "text-white")} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white ring-2 ring-sidebar">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className={cn(
            "notif-panel absolute top-full z-50 mt-2 w-[min(360px,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-xl shadow-black/20",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div>
              <p className="text-sm font-semibold">Notifications</p>
              <p className="text-xs text-muted-foreground">
                {alerts.length === 0 ? "You're all caught up" : `${overdue.length} overdue · ${dueSoon.length} due within 7 days`}
              </p>
            </div>
            {unread > 0 && (
              <button type="button" onClick={markAllRead} className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-info hover:bg-info-soft">
                <CheckCheck className="size-3.5" /> Mark all read
              </button>
            )}
          </div>

          {alerts.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-10 text-center">
              <span className="flex size-10 items-center justify-center rounded-full bg-success-soft text-success">
                <CheckCheck className="size-5" />
              </span>
              <p className="mt-3 text-sm font-medium">No invoices need attention</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Overdue and upcoming invoice due dates will appear here.</p>
            </div>
          ) : (
            <ul className="max-h-[60vh] divide-y divide-border overflow-y-auto">
              {alerts.map((a) => {
                const isNew = !seen.has(alertKey(a));
                const late = a.kind === "overdue";
                const Icon = late ? AlertOctagon : Clock;
                return (
                  <li key={alertKey(a)}>
                    <Link
                      href={`/projects/${a.projectId}/invoices`}
                      onClick={() => {
                        writeSeen([...seen, alertKey(a)]);
                        setOpen(false);
                      }}
                      className={cn("flex gap-3 px-4 py-3 transition-colors hover:bg-muted", isNew && "bg-accent-soft/30")}
                    >
                      <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full", late ? "bg-danger-soft text-danger" : "bg-accent-soft text-accent")}>
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold">{a.invoiceNumber}</span>
                          {isNew && <span className="size-1.5 rounded-full bg-accent" aria-label="new" />}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">{a.projectTitle}</span>
                        <span className={cn("mt-1 block text-xs font-medium", late ? "text-danger" : "text-[#92400e]")}>
                          {late
                            ? `${a.daysOverdue} day${a.daysOverdue === 1 ? "" : "s"} overdue`
                            : a.daysOverdue === 0
                              ? "Due today"
                              : `Due in ${-a.daysOverdue} day${a.daysOverdue === -1 ? "" : "s"}`}{" "}
                          · {formatLKR(a.balance)} outstanding
                        </span>
                      </span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">{formatDate(a.dueDate)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
