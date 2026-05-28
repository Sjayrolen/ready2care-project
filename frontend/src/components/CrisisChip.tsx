import { useCallback, useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'crisis-chip-pos';
const DEFAULT_RIGHT = 16;
const DEFAULT_BOTTOM = 24;

function getDefaultPos() {
  return {
    x: window.innerWidth - DEFAULT_RIGHT - 160,
    y: window.innerHeight - DEFAULT_BOTTOM - 44,
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export default function CrisisChip() {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [dropping, setDropping] = useState(false);
  const dragged = useRef(false);
  const chipRef = useRef<HTMLDivElement>(null);
  const startPointer = useRef({ px: 0, py: 0, ox: 0, oy: 0 });

  // Initialise position once we know window size
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const p = JSON.parse(stored) as { x: number; y: number };
        const el = chipRef.current;
        const w = el ? el.offsetWidth : 160;
        const h = el ? el.offsetHeight : 44;
        setPos({
          x: clamp(p.x, 0, window.innerWidth - w),
          y: clamp(p.y, 0, window.innerHeight - h),
        });
        return;
      } catch {/* ignore */}
    }
    setPos(getDefaultPos());
  }, []);

  // Persist whenever position changes
  useEffect(() => {
    if (pos) localStorage.setItem(STORAGE_KEY, JSON.stringify(pos));
  }, [pos]);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if (!chipRef.current || !pos) return;
    e.preventDefault();
    dragged.current = false;
    setDragging(true);
    setDropping(false);
    chipRef.current.setPointerCapture(e.pointerId);
    startPointer.current = { px: e.clientX, py: e.clientY, ox: pos.x, oy: pos.y };
  }, [pos]);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - startPointer.current.px;
    const dy = e.clientY - startPointer.current.py;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragged.current = true;
    const el = chipRef.current;
    const w = el ? el.offsetWidth : 160;
    const h = el ? el.offsetHeight : 44;
    setPos({
      x: clamp(startPointer.current.ox + dx, 0, window.innerWidth - w),
      y: clamp(startPointer.current.oy + dy, 0, window.innerHeight - h),
    });
  }, [dragging]);

  const onPointerUp = useCallback(() => {
    if (!dragging) return;
    setDragging(false);
    setDropping(true);
    setTimeout(() => setDropping(false), 300);
  }, [dragging]);

  const onClick = useCallback(() => {
    if (dragged.current) return; // suppress click after drag
    window.location.href = 'tel:988';
  }, []);

  if (!pos) return null;

  return (
    <div
      ref={chipRef}
      role="link"
      tabIndex={0}
      aria-label="Call 988 Crisis & Suicide Lifeline"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onClick={onClick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') window.location.href = 'tel:988'; }}
      style={{
        position: 'fixed',
        left: pos.x,
        top: pos.y,
        zIndex: 9999,
        background: '#e89b7b',
        color: '#1f3a5f',
        fontFamily: 'Inter, system-ui, sans-serif',
        userSelect: 'none',
        touchAction: 'none',
        cursor: dragging ? 'grabbing' : 'grab',
        transition: dropping ? 'box-shadow 0.25s ease, transform 0.25s ease' : undefined,
        transform: dropping ? 'scale(1.04)' : dragging ? 'scale(1.06)' : 'scale(1)',
        boxShadow: dragging
          ? '0 12px 32px rgba(31,58,95,0.28)'
          : '0 4px 16px rgba(31,58,95,0.18)',
        borderRadius: '9999px',
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        padding: '10px 18px',
        fontWeight: 600,
        fontSize: '13px',
        whiteSpace: 'nowrap',
        willChange: 'transform',
      }}
    >
      {/* drag handle dots */}
      <svg
        width="12"
        height="12"
        viewBox="0 0 12 12"
        fill="none"
        aria-hidden="true"
        style={{ opacity: 0.55, flexShrink: 0 }}
      >
        <circle cx="3" cy="3" r="1.5" fill="#1f3a5f" />
        <circle cx="9" cy="3" r="1.5" fill="#1f3a5f" />
        <circle cx="3" cy="9" r="1.5" fill="#1f3a5f" />
        <circle cx="9" cy="9" r="1.5" fill="#1f3a5f" />
      </svg>

      {/* pulse dot */}
      <span
        style={{
          width: 8,
          height: 8,
          borderRadius: '50%',
          background: '#1f3a5f',
          opacity: 0.75,
          flexShrink: 0,
          animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        }}
      />

      {/* label — shorter on narrow screens via CSS */}
      <span className="hidden sm:inline">Crisis line: 988</span>
      <span className="inline sm:hidden">988</span>
    </div>
  );
}
