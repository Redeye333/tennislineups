"use client";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#f4f5ef", color: "#0f1f17", margin: 0 }}>
        <main style={{ maxWidth: 480, margin: "80px auto", padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 24 }}>Sawgrass Tennis is having trouble</h1>
          <p>Please try again in a minute. If it keeps happening, let a captain know.</p>
          {error.digest && <p style={{ color: "#56655b", fontSize: 13 }}>Reference: {error.digest}</p>}
        </main>
      </body>
    </html>
  );
}
