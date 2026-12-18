"use client";

import { useOptimistic, useState, useTransition } from "react";
import { setAvailability } from "@/lib/actions";
import type { Status } from "@/db/schema";

const OPTIONS: { value: Status; label: string; mark: string; on: string }[] = [
  { value: "in", label: "In", mark: "✓", on: "bg-in border-in text-white" },
  { value: "maybe", label: "Maybe", mark: "?", on: "bg-maybe border-maybe text-maybe-ink" },
  { value: "out", label: "Out", mark: "✕", on: "bg-out border-out text-white" },
];

export function AvailabilityButtons({
  matchId,
  status,
  label,
  wide,
}: {
  matchId: string;
  status: Status | null;
  label: string;
  wide?: boolean;
}) {
  const [optimistic, setOptimistic] = useOptimistic(status);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function choose(next: Status) {
    // Tapping the chosen answer again keeps it; answers are never cleared by accident.
    if (next === optimistic) return;
    setError(null);
    start(async () => {
      setOptimistic(next);
      const res = await setAvailability(matchId, next);
      if (res.error) setError(res.error);
    });
  }

  return (
    <div className={wide ? "w-full" : ""}>
      <div role="group" aria-label={label} className={`flex ${wide ? "w-full" : ""}`} aria-busy={pending}>
        {OPTIONS.map((o, i) => {
          const on = optimistic === o.value;
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              onClick={() => choose(o.value)}
              className={[
                "flex min-h-11 items-center justify-center gap-1.5 border px-3 text-sm font-semibold transition-colors",
                wide ? "flex-1" : "min-w-[88px]",
                i === 0 ? "rounded-l-xl" : i === 2 ? "rounded-r-xl" : "-mx-px",
                on ? o.on : "border-line bg-white text-body hover:bg-mist",
              ].join(" ")}
            >
              <span aria-hidden="true">{o.mark}</span> {o.label}
            </button>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="mt-1 text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
