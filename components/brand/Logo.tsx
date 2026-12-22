type Props = { size?: number; className?: string; animate?: boolean; title?: string };

/** The Asteria mark: four concepts joined into a star. The long arm reaches down to the foundation, in mint. */
export function LogoMark({ size = 36, className, animate = false, title = "Asteria" }: Props) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} role="img" aria-label={title} data-animate={animate || undefined}>
      <path className="logo-star" d="M24 5C25 15.5 28.5 18 40 19C28.5 20 25 24 24 41C23 24 19.5 20 8 19C19.5 18 23 15.5 24 5Z" fill="var(--indigo-soft)" stroke="var(--indigo-soft)" strokeWidth="1.6" strokeLinejoin="round" />
      <g className="logo-node" fill="currentColor">
        <circle cx="24" cy="5.5" r="3.4" /><circle cx="40" cy="19" r="3.4" /><circle cx="8" cy="19" r="3.4" />
      </g>
      <circle className="logo-node" cx="24" cy="41.5" r="4.6" fill="var(--logo-root, #1fae86)" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 font-display font-bold tracking-[-0.03em] ${className ?? ""}`}>
      <LogoMark size={32} />
      <span className="text-[1.5rem] leading-none">Asteria</span>
    </span>
  );
}
