"use client";

// Asked once, after a tick. One tap, skippable — product.md "Feedback".
// Secondary text buttons only: the tick was this screen's primary action.
// No motion: arriving is not one of the meanings in docs/motion.md.

export function UsefulPrompt({
  onAnswer,
  onSkip,
}: {
  onAnswer: (useful: boolean) => void;
  onSkip: () => void;
}) {
  return (
    <div className="flex items-center gap-4 rounded-md bg-raised px-4 py-3 text-[14px]">
      <p className="flex-1 text-paper">was it useful?</p>
      <button type="button" onClick={() => onAnswer(true)} className="text-paper underline-offset-4 hover:underline">
        yes
      </button>
      <button type="button" onClick={() => onAnswer(false)} className="text-paper underline-offset-4 hover:underline">
        no
      </button>
      <button type="button" onClick={onSkip} className="text-muted underline-offset-4 hover:underline">
        skip
      </button>
    </div>
  );
}
