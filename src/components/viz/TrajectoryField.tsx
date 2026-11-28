"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { hasFinePointer, pad2, prefersReducedMotion, subscribeReducedMotion } from "@/lib/media";
import { createRun, segDist2, type Episode, type Pt, type Run } from "./trajectory/engine";

/** Lattice spacing in CSS px. */
const CELL = 26;
/** Pointer distance (px) within which a trajectory counts as hovered. */
const HOVER_RADIUS = 16;
/** Pause between the end of one run and the next automatic run. */
const RERUN_AFTER_MS = 7000;
/** Automatic re-runs after the first run, so motion stops on its own (WCAG 2.2.2). */
const MAX_AUTO_RERUNS = 2;
/** Let the hero headline land before the canvas starts competing for the main thread. */
const START_DELAY_MS = 1400;
/** Below this layer width, use the smaller episode count. */
const NARROW_WIDTH = 640;

const C = {
  lattice: "rgba(237,236,230,0.075)",
  running: "rgba(237,236,230,0.36)",
  stalled: "rgba(160,159,151,0.17)",
  stalledDim: "rgba(160,159,151,0.07)",
  highlight: "rgba(237,236,230,0.9)",
  head: "#edece6",
  pass: "#ffae2b",
  fail: "rgba(255,107,91,0.72)",
  label: "#85847c",
};

interface Status {
  episodes: number;
  solved: number;
}

/**
 * Hero visualization: simulated agent episodes on a lattice. Renders a canvas layer
 * (absolutely positioned against the nearest positioned ancestor, painted behind content)
 * plus an in-flow control panel with the run readout and a Re-run button.
 */
export function TrajectoryField() {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef({ rerun: () => {}, setPaused: (next: boolean) => void next });
  const [status, setStatus] = useState<Status | null>(null);
  const [announce, setAnnounce] = useState("");
  const [paused, setPaused] = useState(false);
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, prefersReducedMotion, () => false);

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    const tip = tipRef.current;
    const ctx = canvas?.getContext("2d");
    if (!layer || !canvas || !tip || !ctx) return;

    const reduce = prefersReducedMotion();
    const fine = hasFinePointer();
    const host = (layer.closest("section") as HTMLElement | null) ?? layer;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let cols = 0;
    let rows = 0;
    let ox = 0;
    let oy = 0;
    let seed = 11;
    let count = 0;
    let run: Run | null = null;
    let lattice: HTMLCanvasElement | null = null;
    let font = "monospace";

    let frame = 0;
    let t0 = 0;
    let elapsed = 0;
    let running = false;
    let finished = false;
    let visible = true;
    let pendingRerun = false;
    let userRun = false;
    let hover = -1;
    let rerunTimer = 0;
    let started = false;
    let paused = false;
    let autoRuns = 0;
    let tipKey = "";

    const X = (p: Pt) => ox + p[0] * CELL;
    const Y = (p: Pt) => oy + p[1] * CELL;
    const progress = (ep: Episode, time: number) =>
      time <= ep.delay ? 0 : Math.min(ep.pts.length - 1, (time - ep.delay) / ep.stepMs);

    function generate() {
      run = createRun(seed, cols, rows, count);
      // A new run can have fewer episodes than the one being hovered; drop the stale hover.
      hover = -1;
      tip!.dataset.show = "false";
    }

    /** Resize the canvas. The run is regenerated only when the lattice itself changes. */
    function layout(): boolean {
      const r = layer!.getBoundingClientRect();
      if (Math.abs(r.width - w) < 1 && Math.abs(r.height - h) < 1) return false;
      w = r.width;
      h = r.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.max(1, Math.round(w * dpr));
      canvas!.height = Math.max(1, Math.round(h * dpr));
      const nextCols = Math.max(8, Math.floor(w / CELL));
      const nextRows = Math.max(8, Math.floor(h / CELL));
      const nextCount = w < NARROW_WIDTH ? 14 : 24;
      const latticeChanged = nextCols !== cols || nextRows !== rows || nextCount !== count;
      cols = nextCols;
      rows = nextRows;
      count = nextCount;
      ox = (w - (cols - 1) * CELL) / 2;
      oy = (h - (rows - 1) * CELL) / 2;

      lattice = document.createElement("canvas");
      lattice.width = canvas!.width;
      lattice.height = canvas!.height;
      const l = lattice.getContext("2d");
      if (l) {
        l.setTransform(dpr, 0, 0, dpr, 0, 0);
        l.fillStyle = C.lattice;
        for (let i = 0; i < cols; i++) {
          for (let j = 0; j < rows; j++) l.fillRect(ox + i * CELL - 0.75, oy + j * CELL - 0.75, 1.5, 1.5);
        }
      }
      if (latticeChanged || !run) generate();
      return true;
    }

    function drawEpisode(ep: Episode, time: number, highlighted: boolean, dimmed: boolean) {
      const p = progress(ep, time);
      if (p <= 0) return;
      const last = ep.pts.length - 1;
      const done = p >= last;
      const n = Math.floor(p);

      ctx!.beginPath();
      ctx!.moveTo(X(ep.pts[0]), Y(ep.pts[0]));
      for (let i = 1; i <= n; i++) ctx!.lineTo(X(ep.pts[i]), Y(ep.pts[i]));
      let hx = X(ep.pts[n]);
      let hy = Y(ep.pts[n]);
      if (!done) {
        const f = p - n;
        hx += (X(ep.pts[n + 1]) - hx) * f;
        hy += (Y(ep.pts[n + 1]) - hy) * f;
        ctx!.lineTo(hx, hy);
      }

      let stroke = C.running;
      let width = 1;
      if (done) {
        stroke = ep.pass ? C.pass : dimmed ? C.stalledDim : C.stalled;
        width = ep.pass ? 1.6 : 1;
      }
      if (highlighted) {
        stroke = ep.pass ? C.pass : C.highlight;
        width = 2;
      }
      ctx!.strokeStyle = stroke;
      ctx!.lineWidth = width;
      ctx!.stroke();

      if (!done) {
        ctx!.fillStyle = C.head;
        ctx!.beginPath();
        ctx!.arc(hx, hy, 1.8, 0, Math.PI * 2);
        ctx!.fill();
      } else if (!ep.pass) {
        const s = highlighted ? 4.5 : 3.5;
        ctx!.strokeStyle = C.fail;
        ctx!.lineWidth = 1.25;
        ctx!.beginPath();
        ctx!.moveTo(hx - s, hy - s);
        ctx!.lineTo(hx + s, hy + s);
        ctx!.moveTo(hx + s, hy - s);
        ctx!.lineTo(hx - s, hy + s);
        ctx!.stroke();
      }
    }

    function draw(time: number) {
      if (!run) return;
      ctx!.setTransform(1, 0, 0, 1, 0, 0);
      ctx!.clearRect(0, 0, canvas!.width, canvas!.height);
      if (lattice) ctx!.drawImage(lattice, 0, 0);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.lineJoin = "round";
      ctx!.lineCap = "round";

      const eps = run.episodes;
      const dim = hover >= 0;
      for (const ep of eps) if (!ep.pass && ep.id !== hover) drawEpisode(ep, time, false, dim);
      for (const ep of eps) if (ep.pass && ep.id !== hover) drawEpisode(ep, time, false, dim);
      if (hover >= 0) drawEpisode(eps[hover], time, true, false);

      // Start node.
      const sx = X(run.start);
      const sy = Y(run.start);
      ctx!.strokeStyle = C.head;
      ctx!.lineWidth = 1.25;
      ctx!.beginPath();
      ctx!.arc(sx, sy, 4.5, 0, Math.PI * 2);
      ctx!.stroke();

      // Goal node: fills once any passing episode arrives.
      const gx = X(run.goal);
      const gy = Y(run.goal);
      const reached = eps.some((ep) => ep.pass && progress(ep, time) >= ep.pts.length - 1);
      ctx!.strokeStyle = reached ? C.pass : C.head;
      ctx!.strokeRect(gx - 6, gy - 6, 12, 12);
      if (reached) {
        ctx!.fillStyle = C.pass;
        ctx!.fillRect(gx - 3, gy - 3, 6, 6);
      }

      ctx!.font = `500 10px ${font}`;
      ctx!.fillStyle = C.label;
      ctx!.textBaseline = "middle";
      ctx!.fillText("START", sx + 10, sy + 1);
      const label = "VERIFIER";
      ctx!.fillText(label, gx - 12 - ctx!.measureText(label).width, gy + 1);
    }

    function tick(now: number) {
      if (!running || !run) return;
      if (!t0) t0 = now - elapsed;
      elapsed = now - t0;
      draw(elapsed);
      if (elapsed >= run.duration) {
        finish();
        return;
      }
      frame = requestAnimationFrame(tick);
    }

    function play() {
      if (running || finished || paused || !visible || document.hidden) return;
      running = true;
      t0 = 0;
      frame = requestAnimationFrame(tick);
    }

    function pause() {
      if (!running) return;
      running = false;
      cancelAnimationFrame(frame);
    }

    function report() {
      if (!run) return;
      const s = { episodes: run.episodes.length, solved: run.solved };
      setStatus(s);
      if (userRun) {
        setAnnounce(`Re-run complete: ${s.solved} of ${s.episodes} simulated episodes solved.`);
      }
    }

    function autoRerun() {
      autoRuns += 1;
      start(seed + 1, false);
    }

    function scheduleRerun() {
      window.clearTimeout(rerunTimer);
      if (reduce || paused || autoRuns >= MAX_AUTO_RERUNS) return;
      rerunTimer = window.setTimeout(() => {
        if (hover >= 0) return scheduleRerun();
        if (visible && !document.hidden) autoRerun();
        else pendingRerun = true;
      }, RERUN_AFTER_MS);
    }

    function finish() {
      running = false;
      finished = true;
      elapsed = Infinity;
      draw(Infinity);
      report();
      scheduleRerun();
    }

    function start(nextSeed: number, byUser: boolean) {
      seed = nextSeed;
      userRun = byUser;
      pendingRerun = false;
      window.clearTimeout(rerunTimer);
      pause();
      generate();
      finished = false;
      elapsed = 0;
      setHover(-1);
      if (reduce) {
        finish();
        return;
      }
      setStatus(null);
      play();
    }

    function setHover(id: number) {
      if (id === hover) return;
      hover = id;
      if (id < 0) {
        tip!.dataset.show = "false";
        tipKey = "";
      }
      if (!running) requestAnimationFrame(() => draw(elapsed));
    }

    function showTip(ep: Episode, x: number, y: number) {
      const shown = Math.min(ep.log.length, Math.floor(progress(ep, elapsed)));
      // Rebuild the log only when the episode or its visible step count changes; otherwise just move it.
      const key = `${ep.id}:${shown}`;
      if (key !== tipKey) {
        tipKey = key;
        const lines = ep.log.slice(Math.max(0, shown - 5), shown);
        const head = document.createElement("p");
        head.className = "trajectory-tip-head";
        head.textContent = `ep ${pad2(ep.id + 1)} · ${ep.log.length} steps`;
        const list = document.createElement("ol");
        for (const cmd of lines) {
          const li = document.createElement("li");
          li.textContent = `$ ${cmd}`;
          list.append(li);
        }
        const verdict = document.createElement("p");
        const done = shown >= ep.log.length;
        verdict.className = done ? (ep.pass ? "is-pass" : "is-fail") : "is-run";
        verdict.textContent = done ? ep.verdict : "… running";
        tip!.replaceChildren(head, list, verdict);
      }
      // The tip lives outside the (behind-content) canvas layer, positioned against the host section.
      const hr = host.getBoundingClientRect();
      const cr = canvas!.getBoundingClientRect();
      const tw = tip!.offsetWidth || 240;
      const th = tip!.offsetHeight || 140;
      const left = x + 18 + tw > w ? x - 18 - tw : x + 18;
      const top = Math.min(Math.max(8, y - th / 2), h - th - 8);
      tip!.style.transform = `translate3d(${Math.max(8, left) + cr.left - hr.left}px, ${top + cr.top - hr.top}px, 0)`;
      tip!.dataset.show = "true";
    }

    function onPointerMove(e: PointerEvent) {
      if (e.pointerType !== "mouse" || !run) return;
      const r = canvas!.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      if (x < 0 || y < 0 || x > r.width || y > r.height) return setHover(-1);
      const time = elapsed;
      let best = -1;
      let bestD = HOVER_RADIUS * HOVER_RADIUS;
      for (const ep of run.episodes) {
        const n = Math.floor(progress(ep, time));
        for (let i = 0; i < n; i++) {
          const a = ep.pts[i];
          const b = ep.pts[i + 1];
          const d = segDist2(x, y, X(a), Y(a), X(b), Y(b));
          if (d < bestD || (d === bestD && ep.pass)) {
            bestD = d;
            best = ep.id;
          }
        }
      }
      setHover(best);
      if (best >= 0) showTip(run.episodes[best], x, y);
    }

    const onPointerLeave = () => setHover(-1);
    // The step log is hover-only content: dismissible with Escape, and gone on scroll (WCAG 1.4.13).
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setHover(-1);
    };
    const onScroll = () => {
      if (hover >= 0) setHover(-1);
    };

    const ro = new ResizeObserver(() => {
      if (!started) return;
      if (layout()) {
        if (finished) {
          draw(Infinity);
          userRun = false;
          report();
        } else if (!running) draw(elapsed);
      }
    });

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) return pause();
      if (pendingRerun && !paused) autoRerun();
      else play();
    });

    const onVisibility = () => {
      if (document.hidden) pause();
      else if (pendingRerun && visible && !paused) autoRerun();
      else play();
    };

    function init(runNow: boolean) {
      if (started) return;
      started = true;
      font = getComputedStyle(document.documentElement).getPropertyValue("--font-jetbrains").trim() || "monospace";
      layout();
      ro.observe(layer!);
      io.observe(layer!);
      document.addEventListener("visibilitychange", onVisibility);
      if (fine) {
        host.addEventListener("pointermove", onPointerMove, { passive: true });
        host.addEventListener("pointerleave", onPointerLeave);
        document.addEventListener("keydown", onKeyDown);
        window.addEventListener("scroll", onScroll, { passive: true });
      }
      if (runNow) start(seed, false);
    }

    // Start once the headline has landed and the page is idle, so the canvas never competes
    // with the hero text (LCP). Reduced motion draws its single static frame right away.
    const hasIdle = typeof window.requestIdleCallback === "function";
    let idleHandle = 0;
    const delayTimer = window.setTimeout(
      () => {
        idleHandle = hasIdle
          ? window.requestIdleCallback(() => init(true), { timeout: 1000 })
          : window.setTimeout(() => init(true), 0);
      },
      reduce ? 0 : START_DELAY_MS,
    );
    const cancelScheduledStart = () => {
      window.clearTimeout(delayTimer);
      if (hasIdle) window.cancelIdleCallback(idleHandle);
      else window.clearTimeout(idleHandle);
    };

    controlsRef.current = {
      // A user-requested run plays once and doesn't trigger further automatic runs.
      rerun: () => {
        if (!started) {
          cancelScheduledStart();
          init(false);
        }
        paused = false;
        autoRuns = MAX_AUTO_RERUNS;
        start(seed + 1, true);
      },
      setPaused: (next: boolean) => {
        paused = next;
        if (next) {
          pause();
          window.clearTimeout(rerunTimer);
          pendingRerun = false;
        } else if (finished) {
          scheduleRerun();
        } else {
          play();
        }
      },
    };

    return () => {
      cancelScheduledStart();
      window.clearTimeout(rerunTimer);
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      host.removeEventListener("pointermove", onPointerMove);
      host.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll);
      controlsRef.current = { rerun: () => {}, setPaused: () => {} };
    };
  }, []);

  const togglePause = () => {
    const next = !paused;
    setPaused(next);
    controlsRef.current.setPaused(next);
  };

  const rerun = () => {
    setPaused(false);
    controlsRef.current.rerun();
  };

  const rate = status ? ((status.solved / status.episodes) * 100).toFixed(1) : null;

  return (
    <>
      <div ref={layerRef} className="trajectory-layer">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Illustration: simulated AI agent episodes moving across a grid from a start node toward a verifier. Most stall; a few reach it and turn amber."
          className="trajectory-canvas"
        />
      </div>
      <div ref={tipRef} className="trajectory-tip" aria-hidden="true" data-show="false" />

      <div className="trajectory-panel enter-fade" style={{ "--i": 4 } as CSSProperties}>
        <p className="label-mono text-faint">
          Simulation <span aria-hidden="true">·</span> illustrative, not real data
        </p>
        <p className="data-mono text-mute">
          {status ? (
            <>
              Episodes <span className="text-paper">{status.episodes}</span>
              <span aria-hidden="true"> · </span>
              <span className="sr-only">, </span>
              Solved <span className="text-signal">{status.solved}</span>
              <span aria-hidden="true"> · </span>
              <span className="sr-only">, </span>
              pass rate {rate}%
            </>
          ) : (
            "Running episodes…"
          )}
        </p>
        <div className="trajectory-controls">
          <button type="button" onClick={rerun} className="trajectory-rerun label-mono">
            <span aria-hidden="true">↻</span> Re-run simulation
          </button>
          {!reducedMotion && (
            <button
              type="button"
              onClick={togglePause}
              aria-pressed={paused}
              className="trajectory-rerun trajectory-pause label-mono"
            >
              <span aria-hidden="true">{paused ? "▶" : "❚❚"}</span> Pause
            </button>
          )}
        </div>
        <p className="sr-only" aria-live="polite">
          {announce}
        </p>
      </div>
    </>
  );
}
