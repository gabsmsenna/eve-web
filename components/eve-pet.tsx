import { useEffect, useRef, useState } from "react";

export type EvePetState =
  | "idle"
  | "waving"
  | "running"
  | "review"
  | "waiting"
  | "jumping"
  | "failed"
  | "running-left"
  | "running-right";

const SHEET_COLS = 8;
const SHEET_ROWS = 11;
const CELL_WIDTH = 96;
const CELL_HEIGHT = 104;

const STATE_CONFIG: Record<
  EvePetState,
  { row: number; frames: number; fps: number }
> = {
  idle: { row: 0, frames: 6, fps: 6 },
  "running-right": { row: 1, frames: 8, fps: 10 },
  "running-left": { row: 2, frames: 8, fps: 10 },
  waving: { row: 3, frames: 4, fps: 7 },
  jumping: { row: 4, frames: 5, fps: 9 },
  failed: { row: 5, frames: 8, fps: 8 },
  waiting: { row: 6, frames: 6, fps: 6 },
  running: { row: 7, frames: 6, fps: 9 },
  review: { row: 8, frames: 6, fps: 7 },
};

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return reduced;
}

export function EvePet({
  state,
  className = "",
}: {
  state: EvePetState;
  className?: string;
}) {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const reducedMotion = useReducedMotion();
  const [frame, setFrame] = useState(0);
  const [lookCell, setLookCell] = useState<{ row: number; col: number } | null>(
    null,
  );

  const config = STATE_CONFIG[state];

  useEffect(() => {
    if (reducedMotion) return;
    const interval = window.setInterval(
      () => {
        setFrame((current) => (current + 1) % config.frames);
      },
      Math.round(1000 / config.fps),
    );
    return () => window.clearInterval(interval);
  }, [config.frames, config.fps, reducedMotion]);

  useEffect(() => {
    if (reducedMotion || state !== "idle") {
      setLookCell(null);
      return;
    }

    let timeoutId: number | undefined;
    const onPointerMove = (event: PointerEvent) => {
      const element = containerRef.current;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const dx = event.clientX - centerX;
      const dy = event.clientY - centerY;
      if (Math.hypot(dx, dy) < 24) {
        setLookCell(null);
        return;
      }

      const rawAngle = (Math.atan2(dy, dx) * 180) / Math.PI;
      const normalized = ((rawAngle % 360) + 360) % 360;
      const index = Math.round(normalized / 22.5) % 16;
      const row = index < 8 ? 9 : 10;
      const col = index % 8;
      setLookCell({ row, col });

      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => setLookCell(null), 2500);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.clearTimeout(timeoutId);
    };
  }, [reducedMotion, state]);

  const activeRow = lookCell ? lookCell.row : config.row;
  const activeCol = lookCell
    ? lookCell.col
    : reducedMotion
      ? 0
      : frame % config.frames;

  return (
    <span
      ref={containerRef}
      aria-hidden="true"
      data-pet-state={lookCell ? "look" : state}
      className={`block shrink-0 select-none ${className}`}
      style={{
        width: `${CELL_WIDTH}px`,
        height: `${CELL_HEIGHT}px`,
        backgroundImage: "url(/eve-pet/spritesheet.png)",
        backgroundRepeat: "no-repeat",
        backgroundSize: `${SHEET_COLS * CELL_WIDTH}px ${SHEET_ROWS * CELL_HEIGHT}px`,
        backgroundPosition: `-${activeCol * CELL_WIDTH}px -${activeRow * CELL_HEIGHT}px`,
      }}
    />
  );
}
