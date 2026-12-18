"use client";

import { useOptimistic, useState, useTransition } from "react";
import { setAvailability } from "@/lib/actions";
import type { Status } from "@/db/schema";

const LOOK: Record<Status | "none", { text: string; cls: string }> = {
  in: { text: "✓ In", cls: "bg-in text-white" },
  maybe: { text: "? Maybe", cls: "bg-maybe text-maybe-ink" },
  out: { text: "✕ Out", cls: "bg-out text-white" },
  none: { text: "—", cls: "bg-white text-muted border border-dashed border-[#8a968d]" },
};
const NEXT: Record<Status | "none", Status | null> = { none: "in", in: "maybe", maybe: "out", out: null };

export function StatusChip({ status }: { status: Status | null }) {
  const l = LOOK[status ?? "none"];
  return (
    <span className={`inline-flex min-w-[76px] justify-center rounded-full px-2 py-1 text-[13px] font-semibold ${l.cls}`}>
      {status ? l.text : "No reply"}
    </span>
  );
}

/** A captain's editable cell: each click moves No reply → In → Maybe → Out → No reply. */
export function EditableCell({
  matchId,
  personId,
  status,
  label,
}: {
  matchId: string;
  personId: string;
  status: Status | null;
  label: string;
}) {
  const [optimistic, setOptimistic] = useOptimistic(status);
  const [, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const l = LOOK[optimistic ?? "none"];
  return (
    <button
      type="button"
      title={error ?? "Click to change"}
      aria-label={`${label}: ${optimistic ?? "no reply"}. Click to change.`}
      onClick={() =>
        start(async () => {
          const next = NEXT[optimistic ?? "none"];
          setOptimistic(next);
          const res = await setAvailability(matchId, next, personId);
          setError(res.error ?? null);
        })
      }
      className={`inline-flex min-h-9 min-w-[76px] cursor-pointer justify-center rounded-full px-2 py-1 text-[13px] font-semibold hover:ring-2 hover:ring-brand/40 ${l.cls} ${error ? "ring-2 ring-danger" : ""}`}
    >
      {optimistic ? l.text : "No reply"}
    </button>
  );
}
