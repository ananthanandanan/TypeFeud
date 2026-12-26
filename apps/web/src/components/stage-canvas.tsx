"use client";

/**
 * Where the 3D stage meets React. React says what is true; the stage works out
 * how it looks. Three.js loads after first paint, and the match plays on
 * without it if the browser has no WebGL.
 */

import { useEffect, useRef } from "react";
import type { StageView } from "@/stage/cues";
import type { Sound } from "@/stage/sound";
import type { Stage } from "@/stage/stage";
import { useMuted, useReducedMotion } from "@/stage/preferences";

export function StageCanvas({ view }: { view: StageView }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const sound = useRef<Sound | null>(null);
  const still = useReducedMotion();
  const [muted] = useMuted();
  const latest = useRef({ view, still, muted });

  useEffect(() => {
    latest.current = { view, still, muted };
    stage.current?.show(view);
    stage.current?.setStill(still);
    sound.current?.setMuted(muted);
  }, [view, still, muted]);

  useEffect(() => {
    let gone = false;
    let unlock: (() => void) | null = null;
    void Promise.all([import("@/stage/stage"), import("@/stage/sound")])
      .then(([{ Stage }, { Sound }]) => {
        if (gone || !canvas.current) return;
        const audio = new Sound(latest.current.muted);
        sound.current = audio;
        stage.current = new Stage(canvas.current, audio, latest.current.still);
        stage.current.show(latest.current.view);
        unlock = audio.unlock;
        window.addEventListener("keydown", unlock);
        window.addEventListener("pointerdown", unlock);
      })
      .catch((error: unknown) => console.warn("Stage unavailable, playing without it.", error));
    return () => {
      gone = true;
      if (unlock) {
        window.removeEventListener("keydown", unlock);
        window.removeEventListener("pointerdown", unlock);
      }
      stage.current?.dispose();
      sound.current?.dispose();
      stage.current = null;
      sound.current = null;
    };
  }, []);

  return <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />;
}
