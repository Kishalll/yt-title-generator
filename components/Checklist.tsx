"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { playCelebration, playPick } from "@/lib/sound";
import type { Release, Tip } from "@/lib/types";
import { Reel } from "./Reel";
import { formatViews, watchUrl } from "./SimilarVideos";
import styles from "./mixtape.module.css";

const HEADINGS: Record<Tip["kind"], string> = { idea: "Borrow a good idea", yours: "Make it yours", avoid: "Avoid mix-ups" };
const PHONE_TITLE = 60; // a rule of thumb for what phones show, not a YouTube limit

// Paper bits thrown from the two reels. Spread evenly with the golden ratio, so nothing random is needed.
const spread = (i: number, step: number) => ((i * step) % 1).toFixed(2);
const CONFETTI = Array.from({ length: 60 }, (_, i) => ({
  "--side": i % 2 ? -1 : 1,
  "--reach": spread(i, 0.618),
  "--lift": spread(i, 0.414),
  "--turn": spread(i, 0.732),
  "--color": `var(--${["yellow", "pink", "paper", "sky"][Math.floor(i / 2) % 4]})`,
}) as CSSProperties);

export function Checklist({ release, title }: { release: Release; title: string }) {
  const [ticked, setTicked] = useState([false, false, false]);
  const words = release.thumbnailText.split(/\s+/).length;
  const checks = [
    {
      heading: "Title length", passed: title.length <= PHONE_TITLE, tip: `Stay under ${PHONE_TITLE} characters`,
      why: `Yours has ${title.length}, so phones ${title.length <= PHONE_TITLE ? "can show all of it" : "may cut it off. Try a shorter one"}.`,
    },
    {
      heading: "Thumbnail text", passed: words >= 2 && words <= 4, tip: "Use 2 to 4 big words",
      why: `Yours has ${words}${words <= 4 ? ", which is easy to read on a small picture" : ". Fewer words are easier to read on a small picture"}.`,
    },
  ];
  const done = checks.filter((check) => check.passed).length + ticked.filter(Boolean).length;
  const total = checks.length + release.tips.length;
  const complete = done === total;

  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!complete) return;
    playCelebration();
    top.current?.scrollIntoView({ block: "nearest" }); // on phones the last card is far below the confetti
  }, [complete]);

  return (
    <>
      <div ref={top} className={styles.checklistTop}>
        <div>
          <h2>{complete ? "Ready to publish!" : "Ready to publish?"}</h2>
          <p>{complete ? `All ${total} checks are done. Time to upload it.` : "Tick these off before you upload. The first two are checked for you."}</p>
        </div>
        <p role="status" className={styles.done} data-complete={complete}>{done} of {total} done</p>
      </div>
      <div className={styles.tape} style={{ "--done": done / total } as CSSProperties} aria-hidden="true">
        <span className={styles.spool}><Reel /></span>
        <span className={styles.tapeLine} />
        <span className={styles.spool}><Reel /></span>
        {complete && <span className={styles.confetti}>{CONFETTI.map((bit, i) => <i key={i} style={bit} />)}</span>}
      </div>
      <ul className={styles.checks}>
        {checks.map(({ heading, passed, tip, why }) => (
          <li key={heading} data-done={passed}>
            <h3>
              <span className={styles.autoTick} aria-hidden="true">{passed ? "✓" : "!"}</span>
              {heading}<span className={styles.hidden}>{passed ? ": passed" : ": needs a change"}</span>
            </h3>
            <p className={styles.tip}>{tip}</p>
            <p>{why}</p>
          </li>
        ))}
        {release.tips.map(({ kind, tip, why, video }, i) => (
          <li key={kind} data-done={ticked[i]} className={styles.tickable}>
            <h3>
              <label>
                <input type="checkbox" checked={ticked[i]}
                  onChange={() => { setTicked(ticked.map((on, j) => (j === i ? !on : on))); playPick(); }} />
                {HEADINGS[kind]}
              </label>
            </h3>
            <p className={styles.tip}>{tip}</p>
            <p>{why}</p>
            {video !== undefined && (
              <p className={styles.source}>
                From <a href={watchUrl(release.videos[video].id)} target="_blank" rel="noreferrer">{release.videos[video].channel}</a>, {formatViews(release.videos[video].views)}
              </p>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
