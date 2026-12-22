"use client";

/** The last resort, when even the page frame failed. It can't count on the app's styles, so it brings its own. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100svh", display: "grid", placeItems: "center", background: "#0d1130", color: "#fff", font: "18px/1.5 system-ui, sans-serif" }}>
        <title>Asteria didn&apos;t load</title>
        <main style={{ padding: 24, maxWidth: 480 }}>
          <h1 style={{ fontSize: 40, lineHeight: 1.05, margin: "0 0 12px" }}>Asteria didn&apos;t load.</h1>
          <p style={{ margin: "0 0 24px", color: "#c9cff5" }}>It failed on our side. Your saved work is safe.</p>
          <button onClick={() => retry()} style={{ minHeight: 48, padding: "0 20px", border: 0, borderRadius: 12, background: "#c3c8ff", color: "#0d1130", font: "inherit", fontWeight: 700, cursor: "pointer" }}>Try again</button>
        </main>
      </body>
    </html>
  );
}
