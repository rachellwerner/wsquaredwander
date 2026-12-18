/** "W²ander": Italiana for the letters; the ² is set in the sans face, since Italiana's reads as an apostrophe. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-serif leading-none ${className}`} aria-label="W²ander">
      <span aria-hidden>
        W<span className="relative -top-[0.55em] ml-px font-sans text-[0.42em] font-medium">2</span>ander
      </span>
    </span>
  );
}
