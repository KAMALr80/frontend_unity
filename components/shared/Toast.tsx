"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";

export type ToastTone = "success" | "error" | "info";

interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
}

interface ToastApi {
  show: (message: string, tone?: ToastTone) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

/** How long a toast stays; errors stay longer so they can be read. */
const DURATION_MS: Record<ToastTone, number> = { success: 3500, info: 4000, error: 7000 };
/** At most this many toasts are visible; older ones make room. */
const MAX_VISIBLE = 3;

const TONE_STYLE: Record<ToastTone, { icon: typeof Info; className: string }> = {
  success: { icon: CheckCircle2, className: "border-emerald-600/30 text-emerald-700" },
  error: { icon: XCircle, className: "border-destructive/40 text-destructive" },
  info: { icon: Info, className: "border-primary/30 text-primary" },
};

/**
 * Site-wide toast notifications (cart confirmations, errors). Rendered in a polite live region so screen readers
 * announce them; errors use role="alert". Toasts sit below the sticky header area and never cover the cart bar.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, number>());

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    const timer = timers.current.get(id);
    if (timer !== undefined) window.clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const show = useCallback(
    (message: string, tone: ToastTone = "info") => {
      const text = message.trim();
      if (!text) return;
      const id = nextId.current++;
      // The same message twice in a row (double click) replaces the older one instead of stacking.
      setToasts((current) => [...current.filter((toast) => toast.message !== text), { id, tone, message: text }].slice(-MAX_VISIBLE));
      timers.current.set(id, window.setTimeout(() => dismiss(id), DURATION_MS[tone]));
    },
    [dismiss]
  );

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => window.clearTimeout(timer));
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      show,
      success: (message) => show(message, "success"),
      error: (message) => show(message, "error"),
      info: (message) => show(message, "info"),
    }),
    [show]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div data-toast-region aria-live="polite" aria-atomic="false" className="pointer-events-none fixed inset-x-0 top-3 z-[80] flex flex-col items-center gap-2 px-3 sm:inset-x-auto sm:right-4 sm:top-4 sm:items-end">
        {toasts.map((toast) => {
          const { icon: Icon, className } = TONE_STYLE[toast.tone];
          return (
            <div
              key={toast.id}
              role={toast.tone === "error" ? "alert" : "status"}
              className={`pointer-events-auto flex w-full max-w-sm items-start gap-2.5 border bg-card px-4 py-3 text-[13px] leading-snug text-foreground shadow-lg animate-in fade-in slide-in-from-top-2 ${className}`}
            >
              <Icon size={17} className="mt-px shrink-0" aria-hidden="true" />
              <p className="min-w-0 flex-1 text-foreground">{toast.message}</p>
              <button type="button" onClick={() => dismiss(toast.id)} aria-label="Dismiss notification" className="-m-1 shrink-0 p-1 text-muted-foreground transition-colors hover:text-foreground">
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider");
  return context;
}
