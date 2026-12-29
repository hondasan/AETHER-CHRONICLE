import { useRef, useState } from 'react';

interface Props {
  onMove: (x: number, y: number) => void;
}

export function VirtualJoystick({ onMove }: Props) {
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const draggingRef = useRef(false);

  const update = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 12;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / maxR, -dy / maxR);
  };

  return (
    <div
      ref={baseRef}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        draggingRef.current = true;
        update(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        update(e.clientX, e.clientY);
      }}
      onPointerUp={() => {
        draggingRef.current = false;
        setKnob({ x: 0, y: 0 });
        onMove(0, 0);
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
        setKnob({ x: 0, y: 0 });
        onMove(0, 0);
      }}
      className="fixed bottom-24 left-4 z-20 w-24 h-24 rounded-full bg-white/40 border-2 border-[#111315]/50 backdrop-blur-sm flex items-center justify-center touch-none-canvas sm:hidden"
    >
      <div
        className="w-10 h-10 rounded-full bg-[#111315]/85 border-2 border-yellow-400 shadow"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
}
