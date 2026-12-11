"use client";

import { useEffect } from "react";
import Link from "next/link";
import { buttonClass } from "@/components/ui/Button";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-start justify-center px-6 pt-28">
      <p className="eyebrow mb-4">Error</p>
      <h1 className="display text-5xl md:text-6xl">Something went off-beat.</h1>
      <p className="mt-4 text-bone/70">An unexpected error occurred. Please try again.{error.digest ? ` Reference: ${error.digest}` : ""}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className={buttonClass("primary")}>Try again</button>
        <Link href="/" className={buttonClass("outline")}>Home</Link>
      </div>
    </div>
  );
}
