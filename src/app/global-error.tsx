"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ background: "#0a0a0b", color: "#f3f1ec", fontFamily: "system-ui", display: "grid", placeItems: "center", minHeight: "100vh" }}>
        <div>
          <h1>Something went wrong.</h1>
          <button onClick={reset} style={{ marginTop: 16, padding: "10px 20px", background: "#ff1f3d", color: "#fff", border: 0 }}>Try again</button>
        </div>
      </body>
    </html>
  );
}
