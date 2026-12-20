"use client";

import { useSyncExternalStore } from "react";
import { isMuted, onMutedChange, playPick, setMuted } from "@/lib/sound";
import styles from "./mixtape.module.css";

export function SoundButton() {
  const muted = useSyncExternalStore(onMutedChange, isMuted, () => false);

  function toggle() {
    setMuted(!muted);
    if (muted) playPick(); // proof that sound is back
  }

  const label = muted ? "Turn sound on" : "Turn sound off";
  return (
    <button type="button" className={styles.sound} onClick={toggle} aria-label={label} title={label}>
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
        {muted ? <path d="m16 9.5 5 5m0-5-5 5" /> : <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" />}
      </svg>
    </button>
  );
}
