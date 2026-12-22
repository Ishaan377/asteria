/** A fraction, set the way it is written: one number over another. Read out as "6 over 8". */
export function Frac({ n, d, className = "", top = "", bottom = "" }: { n: React.ReactNode; d: React.ReactNode; className?: string; top?: string; bottom?: string }) {
  return (
    <span className={`frac ${className}`}>
      <span className={top}>{n}</span><span className="sr-only"> over </span><span className={bottom}>{d}</span>
    </span>
  );
}
