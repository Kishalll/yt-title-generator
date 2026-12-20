import styles from "./mixtape.module.css";

export function Reel({ spinning }: { spinning?: boolean }) {
  return (
    <svg viewBox="0 0 60 60" aria-hidden="true" className={styles.reel} data-spinning={spinning}>
      <circle cx="30" cy="30" r="28" fill="#fff" />
      <circle cx="30" cy="30" r="17" fill="var(--ink)" />
      <path d="M30 13v8M30 39v8M13 30h8M39 30h8" stroke="#fff" strokeWidth="5" />
    </svg>
  );
}
