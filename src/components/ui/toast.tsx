"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from "lucide-react";

export type ToastType = "success" | "error" | "info" | "warning";

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
  duration?: number;
}

interface ToastContextValue {
  toasts: ToastItem[];
  toast: (item: Omit<ToastItem, "id">) => string;
  dismiss: (id: string) => void;
  success: (title: string, description?: string) => string;
  error: (title: string, description?: string) => string;
  warning: (title: string, description?: string) => string;
  info: (title: string, description?: string) => string;
}

const ToastContext = createContext<ToastContextValue | null>(null);

// Global event bus for non-react or static triggers
type Listener = (item: Omit<ToastItem, "id">) => void;
const listeners = new Set<Listener>();

export const toast = {
  show: (item: Omit<ToastItem, "id">) => {
    listeners.forEach((fn) => fn(item));
  },
  success: (title: string, description?: string) => {
    listeners.forEach((fn) => fn({ type: "success", title, description }));
  },
  error: (title: string, description?: string) => {
    listeners.forEach((fn) => fn({ type: "error", title, description }));
  },
  warning: (title: string, description?: string) => {
    listeners.forEach((fn) => fn({ type: "warning", title, description }));
  },
  info: (title: string, description?: string) => {
    listeners.forEach((fn) => fn({ type: "info", title, description }));
  },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((item: Omit<ToastItem, "id">) => {
    const id = Math.random().toString(36).slice(2, 9);
    const newToast: ToastItem = {
      ...item,
      id,
      duration: item.duration ?? 4000,
    };

    setToasts((prev) => [...prev, newToast]);
    return id;
  }, []);

  useEffect(() => {
    const handler: Listener = (item) => {
      addToast(item);
    };
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, [addToast]);

  const success = useCallback(
    (title: string, description?: string) =>
      addToast({ type: "success", title, description }),
    [addToast]
  );

  const error = useCallback(
    (title: string, description?: string) =>
      addToast({ type: "error", title, description }),
    [addToast]
  );

  const warning = useCallback(
    (title: string, description?: string) =>
      addToast({ type: "warning", title, description }),
    [addToast]
  );

  const info = useCallback(
    (title: string, description?: string) =>
      addToast({ type: "info", title, description }),
    [addToast]
  );

  return (
    <ToastContext.Provider value={{ toasts, toast: addToast, dismiss, success, error, warning, info }}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      toasts: [],
      toast: toast.show,
      dismiss: () => {},
      success: toast.success,
      error: toast.error,
      warning: toast.warning,
      info: toast.info,
    };
  }
  return ctx;
}

function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col-reverse gap-2 max-w-sm w-full pointer-events-none p-2 sm:p-0"
    >
      {toasts.map((item) => (
        <ToastCard key={item.id} item={item} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function ToastCard({
  item,
  onDismiss,
}: {
  item: ToastItem;
  onDismiss: (id: string) => void;
}) {
  const [isLeaving, setIsLeaving] = useState(false);

  useEffect(() => {
    if (!item.duration) return;

    const timer = setTimeout(() => {
      setIsLeaving(true);
      setTimeout(() => onDismiss(item.id), 200);
    }, item.duration);

    return () => clearTimeout(timer);
  }, [item, onDismiss]);

  const handleClose = () => {
    setIsLeaving(true);
    setTimeout(() => onDismiss(item.id), 200);
  };

  const getIcon = () => {
    switch (item.type) {
      case "success":
        return <CheckCircle2 className="w-4 h-4 text-[#087443] shrink-0 mt-0.5" />;
      case "error":
        return <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />;
      case "warning":
        return <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />;
      default:
        return <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />;
    }
  };

  const getBorderColor = () => {
    switch (item.type) {
      case "success":
        return "border-emerald-200/90 shadow-emerald-900/5";
      case "error":
        return "border-rose-200/90 shadow-rose-900/5";
      case "warning":
        return "border-amber-200/90 shadow-amber-900/5";
      default:
        return "border-neutral-200/90 shadow-neutral-900/5";
    }
  };

  return (
    <div
      className={`pointer-events-auto w-full bg-white/95 backdrop-blur-md border ${getBorderColor()} rounded-xl p-3 shadow-lg transition-all duration-200 ease-out flex items-start gap-2.5 ${
        isLeaving
          ? "opacity-0 translate-y-2 scale-95"
          : "opacity-100 translate-y-0 scale-100 animate-in fade-in slide-in-from-bottom-2"
      }`}
    >
      <div className="shrink-0">{getIcon()}</div>

      <div className="flex-1 min-w-0 pr-1">
        <p className="text-xs font-semibold text-neutral-900 leading-snug">{item.title}</p>
        {item.description && (
          <p className="text-[11px] text-neutral-500 mt-0.5 leading-relaxed">{item.description}</p>
        )}
      </div>

      <button
        type="button"
        onClick={handleClose}
        className="shrink-0 text-neutral-400 hover:text-neutral-700 p-0.5 rounded-md hover:bg-neutral-100 transition-colors"
        aria-label="Dismiss notification"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
