'use client';

import { Minus, Plus } from 'lucide-react';

type Props = { value: number; max: number; label: string; onChange: (value: number) => void };

export default function Quantity({ value, max, label, onChange }: Props) {
  const button = 'flex h-full w-10 items-center justify-center hover:bg-surface disabled:opacity-40';
  return (
    <div role="group" aria-label={`Quantity of ${label}`} className="inline-flex h-10 items-center overflow-hidden rounded-md border bg-card">
      <button type="button" className={button} aria-label="Decrease quantity" disabled={value <= 1} onClick={() => onChange(value - 1)}>
        <Minus className="h-4 w-4" aria-hidden />
      </button>
      <span className="min-w-9 text-center text-sm font-semibold tabular-nums" aria-live="polite" data-testid="quantity">{value}</span>
      <button type="button" className={button} aria-label="Increase quantity" disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Plus className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
