"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { Download, Info, Share, PlusSquare, WifiOff, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

interface PwaContextValue {
  isOnline: boolean;
  isStandalone: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  canInstall: boolean;
  triggerInstall: () => Promise<void>;
}

const PwaContext = createContext<PwaContextValue>({
  isOnline: true,
  isStandalone: false,
  isIOS: false,
  isAndroid: false,
  canInstall: false,
  triggerInstall: async () => {},
});

export function usePwa() {
  return useContext(PwaContext);
}

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot() {
  return typeof navigator !== "undefined" ? navigator.onLine : true;
}

function getServerOnlineSnapshot() {
  return true;
}

function subscribeStandalone(callback: () => void) {
  if (typeof window === "undefined" || !window.matchMedia) {
    return () => {};
  }
  const mq = window.matchMedia("(display-mode: standalone)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getStandaloneSnapshot() {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches === true ||
    nav.standalone === true
  );
}

function getServerStandaloneSnapshot() {
  return false;
}

function subscribeNoop() {
  return () => {};
}

function getIOSSnapshot() {
  if (typeof navigator === "undefined") return false;
  const win = window as Window & { MSStream?: unknown };
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !win.MSStream;
}

function getServerIOSSnapshot() {
  return false;
}

function getAndroidSnapshot() {
  if (typeof navigator === "undefined") return false;
  return /Android/.test(navigator.userAgent);
}

function getServerAndroidSnapshot() {
  return false;
}

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  );
  const isStandalone = useSyncExternalStore(
    subscribeStandalone,
    getStandaloneSnapshot,
    getServerStandaloneSnapshot
  );
  const isIOS = useSyncExternalStore(
    subscribeNoop,
    getIOSSnapshot,
    getServerIOSSnapshot
  );
  const isAndroid = useSyncExternalStore(
    subscribeNoop,
    getAndroidSnapshot,
    getServerAndroidSnapshot
  );

  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showAndroidGuide, setShowAndroidGuide] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        })
        .catch(() => {
          // Ignore registration failures in restricted browser modes
        });
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const canInstall =
    !isStandalone &&
    !isInstalled &&
    (deferredPrompt !== null || isIOS || isAndroid);

  const triggerInstall = useCallback(async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
      }
      return;
    }

    if (isIOS && !isStandalone) {
      setShowIOSGuide(true);
      return;
    }

    if (isAndroid && !isStandalone) {
      setShowAndroidGuide(true);
    }
  }, [deferredPrompt, isIOS, isAndroid, isStandalone]);

  const value = useMemo<PwaContextValue>(
    () => ({
      isOnline,
      isStandalone: isStandalone || isInstalled,
      isIOS,
      isAndroid,
      canInstall,
      triggerInstall,
    }),
    [
      isOnline,
      isStandalone,
      isInstalled,
      isIOS,
      isAndroid,
      canInstall,
      triggerInstall,
    ]
  );

  return (
    <PwaContext.Provider value={value}>
      {children}

      {/* Non-intrusive offline indicator banner */}
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-3 left-1/2 -translate-x-1/2 z-[120] max-w-[calc(100vw-24px)] px-3.5 py-2 rounded-full bg-[#111827] text-white text-xs font-semibold shadow-lg border border-white/15 flex items-center gap-2 pointer-events-none"
        >
          <WifiOff className="w-3.5 h-3.5 text-[#FFD200] shrink-0" />
          <span className="truncate">
            Offline mode — reconnect to sync live updates
          </span>
        </div>
      )}

      {/* Android browser install instructions modal */}
      {showAndroidGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="android-install-title"
          className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setShowAndroidGuide(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl border border-[#E5E7EB] shadow-2xl overflow-hidden"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between bg-[#F7F8FA]">
              <div className="flex items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/icons/icon-192x192.png"
                  alt="Rupeeapex"
                  className="w-8 h-8 rounded-lg border border-[#E5E7EB] bg-white p-0.5 object-contain"
                />
                <div>
                  <h3
                    id="android-install-title"
                    className="text-sm font-bold text-[#111827]"
                  >
                    Install Rupeeapex App
                  </h3>
                  <p className="text-[11px] text-[#6B7280]">
                    Add the app to your Android Home Screen
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAndroidGuide(false)}
                className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] hover:bg-[#E5E7EB]/60 cursor-pointer"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs text-[#374151]">
              <div className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#E8F4ED] text-[#006837] font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <p className="pt-0.5">
                  Open the <span className="font-semibold text-[#111827]">browser menu</span>{" "}
                  using the three-dot button in the top-right corner.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#E8F4ED] text-[#006837] font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <p className="pt-0.5">
                  Tap{" "}
                  <span className="font-semibold text-[#111827]">
                    Install app
                  </span>{" "}
                  or{" "}
                  <span className="font-semibold text-[#111827]">
                    Add to Home screen
                  </span>
                  .
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#E8F4ED] text-[#006837] font-bold flex items-center justify-center shrink-0">
                  3
                </span>
                <p className="pt-0.5">
                  Confirm by tapping{" "}
                  <span className="font-semibold text-[#111827]">Install</span>{" "}
                  or <span className="font-semibold text-[#111827]">Add</span>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAndroidGuide(false)}
                className="w-full mt-2 py-2.5 rounded-lg bg-[#006837] hover:bg-[#004D29] text-white font-semibold text-xs transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}

      {/* iOS Safari Add to Home Screen instructions modal */}
      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl border border-[#E5E7EB] shadow-2xl overflow-hidden"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between bg-[#F7F8FA]">
              <div className="flex items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/icons/icon-192x192.png"
                  alt="Rupeeapex"
                  className="w-8 h-8 rounded-lg border border-[#E5E7EB] bg-white p-0.5 object-contain"
                />
                <div>
                  <h3
                    id="ios-install-title"
                    className="text-sm font-bold text-[#111827]"
                  >
                    Install Rupeeapex App
                  </h3>
                  <p className="text-[11px] text-[#6B7280]">
                    Safari: add to your iPhone or iPad Home Screen
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] hover:bg-[#E5E7EB]/60 cursor-pointer"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs text-[#374151]">
              <div className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#E8F4ED] text-[#006837] font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <p className="pt-0.5">
                  Tap the{" "}
                  <span className="inline-flex items-center gap-1 font-semibold text-[#111827]">
                    <Share className="w-3.5 h-3.5 text-[#006837]" /> Share
                  </span>{" "}
                  button in Safari&apos;s toolbar.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[#E8F4ED] text-[#006837] font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <p className="pt-0.5">
                  Scroll down and tap{" "}
                  <span className="inline-flex items-center gap-1 font-semibold text-[#111827]">
                    <PlusSquare className="w-3.5 h-3.5 text-[#006837]" /> Add to
                    Home Screen
                  </span>
                  .
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full mt-2 py-2.5 rounded-lg bg-[#006837] hover:bg-[#004D29] text-white font-semibold text-xs transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </PwaContext.Provider>
  );
}

export function PwaInstallButton({
  variant = "header",
  collapsed = false,
}: {
  variant?: "header" | "sidebar";
  collapsed?: boolean;
}) {
  const { canInstall, triggerInstall } = usePwa();
  const [showInstallTip, setShowInstallTip] = useState(false);
  const installTipId = useId();

  if (!canInstall) {
    return null;
  }

  const installTip = (
    <div
      id={installTipId}
      role="tooltip"
      className={`absolute z-[140] w-64 transition-opacity ${
        showInstallTip
          ? "visible opacity-100"
          : "invisible opacity-0 group-hover:visible group-hover:opacity-100"
      } ${
        variant === "sidebar"
          ? collapsed
            ? "bottom-full left-full ml-2 pb-2"
            : "bottom-full left-1/2 -translate-x-1/2 pb-2"
          : "top-full right-0 pt-2"
      }`}
    >
      <div className="rounded-xl border border-[#A9D8BC] bg-white p-3 text-left text-xs leading-4 text-[#374151] shadow-xl">
        <div className="mb-1 flex items-center justify-between">
          <p className="font-semibold text-[#006837]">How to install</p>
          <button
            type="button"
            onClick={() => setShowInstallTip(false)}
            className="rounded p-0.5 text-[#6B7280] hover:bg-[#E5E7EB]/60 hover:text-[#111827] cursor-pointer"
            aria-label="Close install instructions"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <p className="font-semibold text-[#111827]">Android</p>
        <p className="mb-2">
          Tap Install App and confirm the browser prompt. If it does not appear,
          open the three-dot menu and tap Install app or Add to Home screen.
        </p>
        <p className="font-semibold text-[#111827]">iPhone / iPad</p>
        <p>
          Open this page in Safari, tap Install App, then tap Share &gt; Add to
          Home Screen.
        </p>
      </div>
    </div>
  );

  if (variant === "sidebar") {
    return (
      <div className="group relative flex items-center">
        <button
          type="button"
          onClick={() => void triggerInstall()}
          aria-label="Install Rupeeapex App"
          className={`flex-1 flex items-center ${
            collapsed
              ? "justify-center px-2 py-2.5"
              : "justify-center gap-2 px-3 py-2.5"
          } rounded-lg text-xs font-semibold text-[#006837] hover:text-white bg-[#E8F4ED] hover:bg-[#006837] border border-[#A9D8BC] hover:border-[#006837] shadow-2xs transition-all cursor-pointer`}
        >
          <Download className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Install App</span>}
        </button>
        <button
          type="button"
          onClick={() => setShowInstallTip((visible) => !visible)}
          aria-label="Show install instructions"
          aria-expanded={showInstallTip}
          aria-describedby={installTipId}
          className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#006837] hover:bg-[#E8F4ED] cursor-pointer"
        >
          <Info className="h-4 w-4" />
        </button>
        {installTip}
      </div>
    );
  }

  return (
    <div className="group relative inline-flex">
      <button
        type="button"
        onClick={() => void triggerInstall()}
        aria-label="Install Rupeeapex App"
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#006837] bg-[#E8F4ED] hover:bg-[#006837] hover:text-white border border-[#A9D8BC] hover:border-[#006837] transition-all cursor-pointer shrink-0"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">Install App</span>
      </button>
      <button
        type="button"
        onClick={() => setShowInstallTip((visible) => !visible)}
        aria-label="Show install instructions"
        aria-expanded={showInstallTip}
        aria-describedby={installTipId}
        className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#006837] hover:bg-[#E8F4ED] cursor-pointer"
      >
        <Info className="h-4 w-4" />
      </button>
      {installTip}
    </div>
  );
}
