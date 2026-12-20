"use client";

import { useRef, useState } from "react";
import styles from "./mixtape.module.css";

type Props = { text: string; label: string; what: string; boxed?: boolean };

export function CopyButton({ text, label, what, boxed }: Props) {
  const [result, setResult] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  async function copy() {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setResult("Copied");
    } catch {
      setResult("Copy failed");
    }
    timer.current = setTimeout(() => setResult(""), 2000);
  }

  const shown = result || label;
  return (
    <>
      <button type="button" className={boxed ? styles.boxedButton : styles.copy} onClick={copy} aria-label={`${shown}: ${what}`}>
        {shown}
      </button>
      <span role="status" className={styles.hidden}>{result}</span>
    </>
  );
}
