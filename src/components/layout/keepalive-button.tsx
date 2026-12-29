"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";

import { cn } from "@/lib/utils";

// Supabase's free plan pauses a project after ~7 days without activity.
// The button is the weekly "I'm still here" tap; the amber dot starts
// nagging a couple of days before the deadline.
const STORAGE_KEY = "wacrm.keepalive.last";
const DAY_MS = 24 * 60 * 60 * 1000;
const REMIND_AFTER_DAYS = 5;

function readLast(): number | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

/**
 * Header action: sends one real query to the database so Supabase counts
 * the project as active. The last successful ping is remembered on this
 * device only (the server keeps no state) and drives the reminder dot.
 */
export function KeepAliveButton({ className }: { className?: string }) {
  const t = useTranslations("KeepAlive");
  const locale = useLocale();
  const [last, setLast] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  // Read storage after mount: the server render has no localStorage, and
  // reading it in the initializer would cause a hydration mismatch.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setLast(readLast());
    setReady(true);
  }, []);

  const ageDays = last === null ? null : (Date.now() - last) / DAY_MS;
  const overdue = ready && (ageDays === null || ageDays >= REMIND_AFTER_DAYS);

  const lastLabel =
    last === null
      ? t("never")
      : t("last", {
          when: new Intl.DateTimeFormat(locale, {
            dateStyle: "medium",
            timeStyle: "short",
          }).format(new Date(last)),
        });

  const ping = useCallback(async () => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await fetch("/api/keepalive", { method: "POST" });
      const body = (await res.json().catch(() => null)) as {
        ok?: boolean;
      } | null;
      if (!res.ok || !body?.ok) throw new Error("keepalive failed");
      const now = Date.now();
      try {
        localStorage.setItem(STORAGE_KEY, String(now));
      } catch {
        // Best-effort: the ping itself already succeeded.
      }
      setLast(now);
      toast.success(t("success"));
    } catch {
      toast.error(t("error"));
    } finally {
      setLoading(false);
    }
  }, [loading, t]);

  const title = `${t("action")} · ${lastLabel}`;

  return (
    <button
      type="button"
      onClick={ping}
      disabled={loading}
      aria-label={title}
      title={title}
      className={cn(
        "group relative flex h-10 items-center gap-2 rounded-xl px-2.5 text-sm font-medium text-muted-foreground",
        "transition-all duration-200 hover:bg-primary-soft hover:text-primary active:scale-95",
        "disabled:cursor-wait disabled:opacity-70 sm:px-3",
        className,
      )}
    >
      {loading ? (
        <Loader2 className="h-5 w-5 animate-spin" />
      ) : (
        <Activity className="h-5 w-5 transition-transform duration-200 group-hover:scale-110" />
      )}
      <span className="hidden xl:inline">{t("action")}</span>
      {overdue && !loading ? (
        <span
          aria-hidden="true"
          className="absolute right-1.5 top-1.5 flex h-2.5 w-2.5"
        >
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-500/70" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-500" />
        </span>
      ) : null}
    </button>
  );
}
