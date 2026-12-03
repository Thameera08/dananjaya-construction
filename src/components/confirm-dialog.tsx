"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { AlertTriangle, HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ConfirmOptions = {
  title?: string;
  /** Body text explaining the consequences. */
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** "danger" (default) for destructive actions, "default" for ordinary confirmations. */
  tone?: "danger" | "default";
};

type ConfirmFn = (opts: ConfirmOptions | string) => Promise<boolean>;

const ConfirmCtx = createContext<ConfirmFn | null>(null);

/** Falls back to the browser prompt outside the provider. */
export const useConfirm = (): ConfirmFn =>
  useContext(ConfirmCtx) ?? ((o) => Promise.resolve(window.confirm(typeof o === "string" ? o : String(o.message))));

/** App-wide confirmation modal built on <dialog>: Esc / backdrop = cancel, focus lands on Cancel. */
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);

  const settle = useCallback((value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    ref.current?.close();
  }, []);

  const confirm = useCallback<ConfirmFn>((o) => {
    resolver.current?.(false); // a newer prompt supersedes any open one
    setOpts(typeof o === "string" ? { message: o } : o);
    // Open after React commits the new content.
    requestAnimationFrame(() => {
      if (!ref.current?.open) ref.current?.showModal();
      ref.current?.querySelector<HTMLButtonElement>("[data-cancel]")?.focus();
    });
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const danger = (opts?.tone ?? "danger") === "danger";
  const Icon = danger ? AlertTriangle : HelpCircle;

  return (
    <ConfirmCtx value={confirm}>
      {children}
      <dialog
        ref={ref}
        className="confirm-dialog"
        aria-labelledby="confirm-title"
        onCancel={(e) => {
          e.preventDefault();
          settle(false);
        }}
        onClick={(e) => {
          if (e.target === ref.current) settle(false); // backdrop click
        }}
      >
        {opts && (
          <div className="p-6">
            <div className="flex items-start gap-4">
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-full [&_svg]:size-5",
                  danger ? "bg-danger-soft text-danger" : "bg-info-soft text-info",
                )}
              >
                <Icon />
              </span>
              <div className="min-w-0 pt-0.5">
                <h2 id="confirm-title" className="text-base font-semibold">
                  {opts.title ?? (danger ? "Are you sure?" : "Please confirm")}
                </h2>
                <div className="mt-1.5 text-sm text-muted-foreground">{opts.message}</div>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button type="button" variant="outline" data-cancel onClick={() => settle(false)}>
                {opts.cancelLabel ?? "Cancel"}
              </Button>
              <Button type="button" variant={danger ? "danger" : "default"} onClick={() => settle(true)}>
                {opts.confirmLabel ?? (danger ? "Yes, continue" : "Confirm")}
              </Button>
            </div>
          </div>
        )}
      </dialog>
    </ConfirmCtx>
  );
}
