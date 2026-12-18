"use client";

export default function SeasonError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md px-6 py-12 text-center">
      <h1 className="font-display text-2xl font-bold">Something went wrong</h1>
      <p className="mt-2 text-body">{error.message || "Please try again."}</p>
      <button onClick={reset} className="btn btn-primary mt-5">
        Try again
      </button>
    </main>
  );
}
