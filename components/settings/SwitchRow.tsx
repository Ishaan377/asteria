type OnOff = { on: boolean; set: (on: boolean) => void; disabled?: boolean };

/** The switch itself. Its knob squashes on the way over, but only after a real change. It needs a label around it. */
export function Switch({ on, set, disabled }: OnOff) {
  return <input type="checkbox" role="switch" className="switch" checked={on} disabled={disabled} onChange={(e) => { e.currentTarget.dataset.touched = ""; set(e.target.checked); }} />;
}

/** Something that is on or off: what it does on the left, the switch on the right. Pressing the words works too. */
export function SwitchRow({ name, children, ...state }: OnOff & { name: string; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-5 py-4">
      <span className="min-w-0">
        <span className="block font-semibold">{name}</span>
        <span className="mt-0.5 block text-sm text-muted">{children}</span>
      </span>
      <Switch {...state} />
    </label>
  );
}
