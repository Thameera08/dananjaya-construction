"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "success" | "error" | "warning" | "info";
type ToastOptions = { title?: string; duration?: number };
type Toast = { id: number; tone: Tone; message: string; title?: string; duration: number };
type ToastApi = Record<Tone, (message: string, opts?: ToastOptions) => void>;

const ToastCtx = createContext<ToastApi | null>(null);

/** No-op fallback keeps components usable outside the provider. */
const noop: ToastApi = { success: () => {}, error: () => {}, warning: () => {}, info: () => {} };
export const useToast = () => useContext(ToastCtx) ?? noop;

const DEFAULT_DURATION: Record<Tone, number> = { success: 4000, info: 5000, warning: 7000, error: 8000 };
const DEFAULT_TITLE: Record<Tone, string> = { success: "Done", info: "Heads up", warning: "Check this", error: "Couldn't complete that" };

const TONE_STYLES: Record<Tone, { icon: React.ElementType; ring: string; iconCls: string; bar: string }> = {
  success: { icon: CheckCircle2, ring: "border-success/30", iconCls: "bg-success-soft text-success", bar: "bg-success" },
  error: { icon: AlertCircle, ring: "border-danger/30", iconCls: "bg-danger-soft text-danger", bar: "bg-danger" },
  warning: { icon: AlertTriangle, ring: "border-accent/40", iconCls: "bg-accent-soft text-accent", bar: "bg-accent" },
  info: { icon: Info, ring: "border-info/30", iconCls: "bg-info-soft text-info", bar: "bg-info" },
};

export function Toaster({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const dismiss = useCallback((id: number) => setItems((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback((tone: Tone, message: string, opts?: ToastOptions) => {
    const id = Date.now() + Math.random();
    const toast: Toast = { id, tone, message, title: opts?.title, duration: opts?.duration ?? DEFAULT_DURATION[tone] };
    setItems((t) => [...t.slice(-3), toast]);
  }, []);
  const api = useMemo<ToastApi>(
    () => ({
      success: (m, o) => push("success", m, o),
      error: (m, o) => push("error", m, o),
      warning: (m, o) => push("warning", m, o),
      info: (m, o) => push("info", m, o),
    }),
    [push],
  );

  return (
    <ToastCtx value={api}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-[100] flex w-[min(400px,calc(100vw-2rem))] flex-col gap-2">
        {items.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={() => dismiss(t.id)} />
        ))}
      </div>
    </ToastCtx>
  );
}

/** One toast: auto-dismisses after its duration; hovering pauses the countdown. */
function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  const [paused, setPaused] = useState(false);
  const remaining = useRef(toast.duration);
  const startedAt = useRef(0);
  const { icon: Icon, ring, iconCls, bar } = TONE_STYLES[toast.tone];

  useEffect(() => {
    if (paused) return;
    startedAt.current = Date.now();
    const timer = setTimeout(onDismiss, remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - startedAt.current;
    };
  }, [paused, onDismiss]);

  return (
    <div
      role={toast.tone === "error" || toast.tone === "warning" ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={cn("toast-in pointer-events-auto relative overflow-hidden rounded-xl border bg-card shadow-lg shadow-black/10", ring)}
    >
      <div className="flex items-start gap-3 px-4 py-3">
        <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full [&_svg]:size-4", iconCls)}>
          <Icon />
        </span>
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-semibold">{toast.title ?? DEFAULT_TITLE[toast.tone]}</p>
          <p className="mt-0.5 text-muted-foreground">{toast.message}</p>
        </div>
        <button onClick={onDismiss} className="rounded-md p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Dismiss">
          <X className="size-4" />
        </button>
      </div>
      <span
        aria-hidden
        className={cn("toast-bar absolute bottom-0 left-0 h-0.5 w-full origin-left", bar)}
        style={{ animationDuration: `${toast.duration}ms`, animationPlayState: paused ? "paused" : "running" }}
      />
    </div>
  );
}
