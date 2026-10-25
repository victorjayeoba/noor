// The streak: a number. No flame, no ring, no badge, no confetti —
// product.md "Streak". Static: number-flow means time, and this is not time.

export function Streak({ count }: { count: number }) {
  return (
    <div className="text-right" aria-label={`${count} day streak`}>
      <p className="tabular font-display text-[40px] font-semibold leading-none text-paper">{count}</p>
      <p aria-hidden className="mt-1 text-[11px] text-muted">streak</p>
    </div>
  );
}
