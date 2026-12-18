"use client";

export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <img src="/brand/sawgrass-grass.png" alt="" className="h-20 w-auto" />
      <h1 className="font-display text-2xl font-bold">Something went wrong</h1>
      <p className="text-body">Please try again. If this is a brand-new site, the database may not be connected yet.</p>
      {error.digest && <p className="text-sm text-muted">Reference: {error.digest}</p>}
      <button onClick={reset} className="btn btn-primary">
        Try again
      </button>
    </main>
  );
}
