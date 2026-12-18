import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <img src="/brand/sawgrass-grass.png" alt="" className="h-20 w-auto" />
      <h1 className="font-display text-2xl font-bold">We couldn&apos;t find that page</h1>
      <p className="text-body">The team or season in that link may have moved.</p>
      <Link href="/" className="btn btn-primary">
        See all teams
      </Link>
    </main>
  );
}
