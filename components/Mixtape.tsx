"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { playCardSlide, playFlip, playPen, startTape, stopTape, warmUp } from "@/lib/sound";
import { LIMITS, TONES, type Release, type ReleaseInput } from "@/lib/types";
import { Checklist } from "./Checklist";
import { Reel } from "./Reel";
import { penTimes, Results } from "./Results";
import { SimilarVideos } from "./SimilarVideos";
import { SoundButton } from "./SoundButton";
import styles from "./mixtape.module.css";

const EMPTY: ReleaseInput = { topic: "", kind: "song", tone: "Cinematic", past: "" };
const EXAMPLE: ReleaseInput = {
  topic: "a satellite that keeps singing after it loses contact with Earth",
  kind: "song",
  tone: "Dreamy",
  past: "I Gave a Lighthouse a Voice, The Robot Who Learned to Hum",
};
const PHONE = "(max-width: 1079px)"; // matches the breakpoint in mixtape.module.css
const prefersStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const never = () => () => {};

/** What the visitor typed before the scripts were running, which React would otherwise wipe. */
function startingInput(): ReleaseInput {
  const form = typeof document === "undefined" ? null : document.querySelector("form");
  return form ? { ...EMPTY, ...Object.fromEntries(new FormData(form)) } : EMPTY;
}

export function Mixtape() {
  // False until the scripts are running. Submitting before then would reload the page and lose the text.
  const loaded = useSyncExternalStore(never, () => true, () => false);
  const [input, setInput] = useState(startingInput);
  const shown = loaded ? input : EMPTY; // the first render has to match the server
  const [release, setRelease] = useState<Release | null>(null);
  const [picked, setPicked] = useState(0);
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState("");
  const [cassetteVisible, setCassetteVisible] = useState(true);
  const form = useRef<HTMLFormElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const topic = useRef<HTMLTextAreaElement>(null);
  const alert = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setCassetteVisible(entry.isIntersecting));
    observer.observe(form.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const events = ["pointerup", "keydown"] as const;
    events.forEach((event) => addEventListener(event, warmUp, { once: true }));
    return () => events.forEach((event) => removeEventListener(event, warmUp));
  }, []);

  // These run after the results or the error are on the page, so the scroll lands in the right place.
  useEffect(() => {
    if (release && matchMedia(PHONE).matches) card.current?.scrollIntoView();
  }, [release]);
  useEffect(() => {
    if (error) alert.current?.scrollIntoView({ block: "nearest" });
  }, [error]);

  const set = (change: Partial<ReleaseInput>) => setInput((old) => ({ ...old, ...change }));

  function flipTo(kind: ReleaseInput["kind"]) {
    set({ kind });
    playFlip();
    if (prefersStill()) return;
    const turn = (deg: number, offset: number) => ({ transform: `perspective(1400px) rotateY(${deg}deg)`, offset });
    // Edge-on at the halfway point, then in from the other side, so the text never shows mirrored.
    form.current?.animate([turn(0, 0), turn(90, 0.5), turn(-90, 0.5), turn(0, 1)], { duration: 480, easing: "ease-in-out" });
  }

  async function write(event: FormEvent) {
    event.preventDefault();
    if (writing) return;
    setWriting(true);
    setError("");
    startTape();
    if (matchMedia(PHONE).matches) form.current?.scrollIntoView({ block: "nearest" });
    try {
      const res = await fetch("/api/release", { method: "POST", body: JSON.stringify(input) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error(data?.error ?? "Something went wrong while writing. Try again.");
      setRelease(data);
      setPicked(0);
      stopTape();
      if (!prefersStill()) {
        playCardSlide();
        penTimes(data.titles).forEach(({ delay, length }) => playPen(delay, length));
      }
    } catch (e) {
      stopTape(true);
      // fetch throws a TypeError when the network is down
      setError(e instanceof TypeError ? "You seem to be offline. Check your connection, then try again." : (e as Error).message);
    } finally {
      setWriting(false);
    }
  }

  const status = writing ? "Finding popular videos and writing your titles. This takes about 10 seconds." : release && !error ? "Your 5 titles are ready." : "";

  return (
    <main className={styles.page}>
      <div className={styles.deck}>
        <form ref={form} onSubmit={write} className={styles.cassette}>
          <div className={styles.label}>
            <div className={styles.titleStrip}>
              <h1>YouTube title generator</h1>
              <SoundButton />
            </div>
            <div className={styles.fields}>
              <div>
                <label htmlFor="topic">What is your release about?</label>
                <textarea id="topic" name="topic" ref={topic} required minLength={3} maxLength={LIMITS.topic} rows={2}
                  value={shown.topic} onChange={(e) => set({ topic: e.target.value })} />
              </div>
              <div>
                <label htmlFor="tone">Tone</label>
                <select id="tone" name="tone" value={shown.tone}
                  onChange={(e) => set({ tone: e.target.value as ReleaseInput["tone"] })}>
                  {TONES.map((tone) => <option key={tone}>{tone}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="past">Past titles to match (optional)</label>
                <textarea id="past" name="past" maxLength={LIMITS.past} rows={2}
                  value={shown.past} onChange={(e) => set({ past: e.target.value })} />
              </div>
            </div>
          </div>
          <div className={styles.window}><Reel spinning={writing} /><Reel spinning={writing} /></div>
          <fieldset className={styles.sides}>
            <legend className={styles.hidden}>Type of release</legend>
            {(["song", "film"] as const).map((kind) => (
              <label key={kind}>
                <input type="radio" name="kind" value={kind} className={styles.hidden} checked={shown.kind === kind} onChange={() => flipTo(kind)} />
                {kind === "song" ? "Side A: song" : "Side B: film"}
              </label>
            ))}
          </fieldset>
          <button type="submit" className={styles.write} disabled={!loaded} aria-disabled={writing}>{writing ? "Writing…" : "Write titles"}</button>
          {error && <p ref={alert} role="alert" className={styles.error}>{error}</p>}
          <p role="status" className={styles.status}>{status}</p>
        </form>

        <div ref={card} className={styles.slot} aria-busy={writing}>
          <div className={styles.card} inert={writing}>
            <div className={styles.cardBody}>
              {release ? (
                // A new key writes the titles out again.
                <Results key={release.titles.join()} release={release} picked={picked} onPick={setPicked} />
              ) : (
                <div className={styles.blank}>
                  <h2 className={styles.heading}>Tracklist</h2>
                  <ol className={styles.blankTracks} aria-hidden="true">
                    {[1, 2, 3, 4, 5].map((n) => <li key={n}>{n}</li>)}
                  </ol>
                  <p>Fill in the cassette and press Write titles. You get 5 titles, a description, hashtags, popular videos like yours, and tips to check before you publish.</p>
                  <button type="button" className={styles.boxedButton}
                    onClick={() => { setInput(EXAMPLE); topic.current?.focus(); }}>
                    Fill in an example
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {release && (
        <section className={styles.similar} inert={writing}>
          <SimilarVideos release={release} />
        </section>
      )}

      {release && (
        // A new key clears the ticks for each new release.
        <section key={release.titles.join()} className={styles.checklist} inert={writing}>
          <Checklist release={release} title={release.titles[picked]} />
        </section>
      )}

      {release && !cassetteVisible && (
        <div className={styles.miniBar}>
          <button type="button" className={styles.edit} onClick={() => topic.current?.focus()}>
            <Reel spinning={writing} /><span>Edit tape</span>
          </button>
          <SoundButton />
          <button type="button" className={styles.again} aria-disabled={writing} onClick={() => form.current?.requestSubmit()}>
            {writing ? "Writing…" : "Write again"}
          </button>
        </div>
      )}
    </main>
  );
}
