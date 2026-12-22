import type { Journey } from "@/lib/journey";

/** The end of the demo: before, practised and after, all from the student's own answers. */
export function JourneyCard({ j, also = [], success, medal }: { j: Journey; /** What else they did along the way. */ also?: string[]; success?: React.ReactNode; /** A medal this answer tipped over, if it did. */ medal?: React.ReactNode }) {
  return (
    <section className="reveal print-card p-6 sm:p-8" aria-labelledby="journey-h">
      <h2 id="journey-h" className={success ? "sr-only" : "font-display text-[clamp(30px,4.4vw,46px)] font-bold leading-[1.05]"}>{j.headline}</h2>
      {success}
      {medal && <div className="mt-3 empty:hidden">{medal}</div>}
      <dl className="mt-5 grid gap-x-5 gap-y-3 sm:grid-cols-[7.5rem_1fr] text-[1.05rem]">
        <dt className="font-bold">Before</dt>
        <dd className="max-sm:-mt-2">
          {j.before}
          {j.why && <span className="block mt-1 text-muted">From your answers: {j.why}</span>}
        </dd>
        <dt className="font-bold">Practised</dt>
        <dd className="max-sm:-mt-2">
          <ul className="grid gap-1">
            {[j.practised, ...also].map((line) => <li key={line}>{line}</li>)}
          </ul>
        </dd>
        <dt className="font-bold">After</dt>
        <dd className="max-sm:-mt-2">
          <ul className="grid gap-1">
            {j.after.map((line) => <li key={line}>{line}</li>)}
          </ul>
        </dd>
      </dl>
      {j.note && <p className="mt-5 rounded-2xl bg-paper-2 p-4 font-semibold">{j.note}</p>}
    </section>
  );
}
