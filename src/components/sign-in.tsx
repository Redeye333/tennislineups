"use client";

import { useActionState, useRef, useState } from "react";
import { signIn } from "@/lib/actions";
import { firstName, initials } from "@/lib/format";

type Player = { id: string; name: string; hasPin: boolean; role: string };

export function SignIn({
  seasonId,
  players,
  signedInElsewhereAs,
}: {
  seasonId: string;
  players: Player[];
  signedInElsewhereAs?: string;
}) {
  const [picked, setPicked] = useState<Player | null>(null);

  return (
    <div className="mx-auto w-full max-w-md px-4 py-6 sm:py-10">
      {!picked ? (
        <div className="flex flex-col gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold">Who&apos;s playing?</h1>
            <p className="mt-1 text-body">Pick your name, then enter your PIN. This device will remember you.</p>
          </div>
          {signedInElsewhereAs && (
            <p className="rounded-xl bg-note p-3 text-sm ring-1 ring-note-line">
              You&apos;re signed in as <strong>{signedInElsewhereAs}</strong>, who isn&apos;t on this season&apos;s roster. Pick your
              name below, or ask a captain to add you.
            </p>
          )}
          {players.length === 0 ? (
            <p className="card p-4 text-body">No one is on the roster yet. A captain needs to add players first.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {players.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => setPicked(p)}
                    className="flex min-h-[52px] w-full items-center gap-3 rounded-xl border border-line bg-white px-3.5 py-2 text-left hover:border-brand"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-mist text-sm font-bold text-brand">
                      {initials(p.name)}
                    </span>
                    <span className="flex-1 font-medium">{p.name}</span>
                    {p.role === "captain" && <span className="text-xs text-muted">Captain</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <PinEntry key={picked.id} seasonId={seasonId} player={picked} onBack={() => setPicked(null)} />
      )}
    </div>
  );
}

function PinEntry({ seasonId, player, onBack }: { seasonId: string; player: Player; onBack: () => void }) {
  const creating = !player.hasPin;
  const [state, action, pending] = useActionState(signIn, undefined);
  const [pin, setPin] = useState("");
  const [first, setFirst] = useState<string | null>(null); // the first entry when creating a PIN
  const [typing, setTyping] = useState(false); // using a keyboard rather than the keypad
  const formRef = useRef<HTMLFormElement>(null);
  const [seen, setSeen] = useState(state);

  // Clear the dots after each failed attempt (adjusting state during render, not in an effect).
  if (state !== seen) {
    setSeen(state);
    setPin("");
    setFirst(null);
  }

  const step: "enter" | "create" | "confirm" = !creating ? "enter" : first === null ? "create" : "confirm";

  function update(next: string) {
    const clean = next.replace(/\D/g, "").slice(0, 4);
    setPin(clean);
    if (clean.length === 4) {
      if (step === "create") {
        setFirst(clean);
        setPin("");
      } else {
        // Let state settle, then submit.
        setTimeout(() => formRef.current?.requestSubmit(), 0);
      }
    }
  }

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"];
  const title =
    step === "enter" ? "Enter your 4-digit PIN" : step === "create" ? "Choose a 4-digit PIN" : "Enter the same PIN again";

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-5">
      <input type="hidden" name="personId" value={player.id} />
      <input type="hidden" name="seasonId" value={seasonId} />
      <input type="hidden" name="confirm" value={creating ? pin : ""} />
      <button type="button" onClick={onBack} className="self-start py-2 font-semibold text-brand">
        ‹ Not {firstName(player.name)}?
      </button>
      <div className="text-center">
        <h1 className="font-display text-2xl font-bold">Hi {firstName(player.name)}</h1>
        <p className="mt-1 text-body">{title}</p>
        {creating && (
          <p className="mt-1 text-sm text-muted">First time here. The PIN you choose keeps others from changing your answers.</p>
        )}
      </div>
      <div className="flex justify-center gap-4" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`h-4 w-4 rounded-full border-2 border-brand ${i < pin.length ? "bg-brand" : "bg-transparent"}`}
          />
        ))}
      </div>
      <label className="sr-only" htmlFor="pin-input">
        PIN
      </label>
      <input
        id="pin-input"
        name="pin"
        type="password"
        inputMode="numeric"
        autoComplete={creating ? "new-password" : "current-password"}
        pattern="\d{4}"
        maxLength={4}
        value={step === "confirm" ? (first ?? "") : pin}
        onChange={(e) => {
          setTyping(true);
          update(e.target.value);
        }}
        className="field text-center tracking-[0.5em]"
        placeholder="PIN"
        readOnly={step === "confirm"}
        hidden={step === "confirm"}
      />
      {step === "confirm" && <ConfirmMirror pin={pin} onChange={update} autoFocus={typing} />}
      <p role="alert" aria-live="polite" className="min-h-6 text-center font-medium text-danger">
        {pending ? <span className="font-normal text-muted">Checking…</span> : pin.length === 0 && first === null ? state?.error : null}
      </p>
      <div className="grid grid-cols-3 gap-2.5">
        {keys.map((k) =>
          k === "" ? (
            <span key="blank" />
          ) : (
            <button
              key={k}
              type="button"
              aria-label={k === "del" ? "Delete" : k}
              disabled={pending}
              onClick={() => {
                setTyping(false);
                update(k === "del" ? pin.slice(0, -1) : pin + k);
              }}
              className="h-14 rounded-2xl bg-white font-display text-2xl font-semibold shadow-[0_1px_0_rgba(15,31,23,.08)] active:bg-mist"
            >
              {k === "del" ? "⌫" : k}
            </button>
          ),
        )}
      </div>
      <p className="text-center text-sm text-muted">Forgot your PIN? Ask a captain to reset it.</p>
    </form>
  );
}

/** While confirming a new PIN, typed digits go here and the real "pin" field holds the first entry. */
function ConfirmMirror({ pin, onChange, autoFocus }: { pin: string; onChange: (v: string) => void; autoFocus: boolean }) {
  return (
    <input
      aria-label="PIN again"
      autoFocus={autoFocus}
      type="password"
      inputMode="numeric"
      autoComplete="new-password"
      maxLength={4}
      value={pin}
      onChange={(e) => onChange(e.target.value)}
      className="field text-center tracking-[0.5em]"
      placeholder="PIN again"
    />
  );
}
