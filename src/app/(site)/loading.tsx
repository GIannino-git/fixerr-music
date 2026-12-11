export default function Loading() {
  return (
    <div className="grid min-h-[70vh] place-items-center" role="status" aria-label="Loading">
      <div className="flex flex-col items-center gap-5">
        <div className="wave flex h-12 items-end text-red" aria-hidden>
          {Array.from({ length: 7 }, (_, i) => <span key={i} style={{ width: 4, animationDelay: `${i * 0.11}s` }} />)}
        </div>
        <p className="display text-2xl tracking-wide text-bone/80">FIXERR</p>
      </div>
    </div>
  );
}
