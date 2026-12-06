import '@/styles/ink.css';

/** Splits text before its last `count` words so they can carry an accent style. */
export function splitLastWord(text: string, count = 1): [string, string] {
  const words = text.trim().split(/\s+/);
  const keep = Math.min(count, words.length);
  const head = words.slice(0, words.length - keep).join(' ');
  return [head ? `${head} ` : '', words.slice(words.length - keep).join(' ')];
}

/** Four-point sparkle used as a separator in the dark "ink" sections. */
export function InkStar({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" />
    </svg>
  );
}

/** Dashed selection box with corner handles, drawn around inline content. */
export function InkSelection({ children }: { children: React.ReactNode }) {
  return (
    <span className="ink-selection">
      {children}
      <span className="ink-selection-box" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <svg
        className="ink-selection-cursor"
        width="40"
        height="40"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M4 3l14 6.5-6 1.8-1.8 6L4 3z" />
      </svg>
    </span>
  );
}
