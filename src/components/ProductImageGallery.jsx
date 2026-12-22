import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, X, Maximize2 } from "lucide-react";

const MIN = 1;
const MAX = 4;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

// Full screen, with zoom in and out: buttons, mouse wheel, double tap, and
// two-finger pinch. When zoomed in, drag to look around.
function ZoomViewer({ images, start, alt, onClose }) {
  const [index, setIndex] = useState(start);
  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const lastTap = useRef(0);
  const many = images.length > 1;

  const zoomTo = (s) => {
    const next = clamp(s, MIN, MAX);
    setScale(next);
    if (next === 1) setPos({ x: 0, y: 0 });
  };
  const go = (step) => {
    setIndex((i) => (i + step + images.length) % images.length);
    zoomTo(1);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && many) go(1);
      if (e.key === "ArrowLeft" && many) go(-1);
      if (e.key === "+" || e.key === "=") setScale((s) => clamp(s + 0.5, MIN, MAX));
      if (e.key === "-") zoomTo(scale - 0.5);
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  });

  function down(e) {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    if (pts.length === 2) {
      gesture.current = { pinch: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), scale };
    } else {
      gesture.current = { x: e.clientX, y: e.clientY, pos, moved: false };
    }
  }
  function move(e) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    const g = gesture.current;
    if (!g) return;
    if (pts.length === 2 && g.pinch) {
      zoomTo(g.scale * (Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) / g.pinch));
    } else if (pts.length === 1 && g.pos) {
      const dx = e.clientX - g.x;
      const dy = e.clientY - g.y;
      if (Math.abs(dx) + Math.abs(dy) > 6) g.moved = true;
      if (scale > 1) setPos({ x: g.pos.x + dx, y: g.pos.y + dy });
    }
  }
  function up(e) {
    const g = gesture.current;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      // A swipe sideways at normal size moves to the next photo.
      if (g?.pos && scale === 1 && many && Math.abs(e.clientX - g.x) > 60) go(e.clientX < g.x ? 1 : -1);
      else if (g?.pos && !g.moved) {
        const now = Date.now();
        if (now - lastTap.current < 300) zoomTo(scale > 1 ? 1 : 2.5);
        lastTap.current = now;
      }
      gesture.current = null;
    } else {
      gesture.current = null;
    }
  }

  const btn = "bg-white/90 hover:bg-white text-gray-800 rounded-full p-2.5 shadow disabled:opacity-40";
  return (
    <div role="dialog" aria-modal="true" aria-label="Product photo" className="fixed inset-0 z-[60] bg-black/90 flex flex-col">
      <div className="relative z-10 bg-black/70 flex items-center justify-between p-3 text-white text-sm">
        <span>{many ? `${index + 1} / ${images.length}` : ""}</span>
        <button onClick={onClose} aria-label="Close" className={btn}><X size={20} /></button>
      </div>
      <div
        className="flex-1 overflow-hidden flex items-center justify-center select-none"
        style={{ touchAction: "none", cursor: scale > 1 ? "grab" : "zoom-in" }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onWheel={(e) => zoomTo(scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15))}
      >
        <img
          src={images[index]}
          alt={alt}
          draggable={false}
          className="max-w-full max-h-full object-contain bg-white rounded-lg"
          style={{ transform: `translate(${pos.x}px, ${pos.y}px) scale(${scale})`, transition: gesture.current ? "none" : "transform 0.15s ease-out" }}
        />
      </div>
      <div className="relative z-10 bg-black/70 flex items-center justify-center gap-3 p-4">
        {many && <button onClick={() => go(-1)} aria-label="Previous photo" className={btn}><ChevronLeft size={20} /></button>}
        <button onClick={() => zoomTo(scale - 0.5)} disabled={scale <= MIN} aria-label="Zoom out" className={btn}><ZoomOut size={20} /></button>
        <span className="text-white text-sm w-12 text-center">{Math.round(scale * 100)}%</span>
        <button onClick={() => zoomTo(scale + 0.5)} disabled={scale >= MAX} aria-label="Zoom in" className={btn}><ZoomIn size={20} /></button>
        {many && <button onClick={() => go(1)} aria-label="Next photo" className={btn}><ChevronRight size={20} /></button>}
      </div>
    </div>
  );
}

export default function ProductImageGallery({ images, alt, discountPct }) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  // Where the mouse is over the photo, as a percentage, for the hover zoom.
  const [lens, setLens] = useState(null);
  const hasMultiple = images.length > 1;

  function prev() {
    setActive((i) => (i - 1 + images.length) % images.length);
  }
  function next() {
    setActive((i) => (i + 1) % images.length);
  }
  function hover(e) {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    setLens({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  }

  return (
    <div className="max-w-sm mx-auto md:mx-0">
      <div className="bg-gray-50 rounded-2xl overflow-hidden relative group">
        {discountPct > 0 && (
          <span className="absolute top-3 left-3 badge bg-red-600 text-white z-10">
            {discountPct}% OFF
          </span>
        )}
        <button
          type="button"
          onClick={() => setOpen(true)}
          onPointerMove={hover}
          onPointerLeave={() => setLens(null)}
          aria-label="Open photo to zoom"
          className="block w-full overflow-hidden cursor-zoom-in"
        >
          <img
            key={active}
            src={images[active]}
            alt={alt}
            className="w-full aspect-square object-contain p-6 transition-transform duration-100"
            style={lens ? { transform: "scale(2)", transformOrigin: `${lens.x}% ${lens.y}%` } : undefined}
          />
        </button>
        <span className="absolute bottom-3 right-3 bg-white/90 text-gray-700 text-xs font-medium rounded-full px-2.5 py-1 flex items-center gap-1 pointer-events-none shadow-sm">
          <Maximize2 size={12} /> Tap to zoom
        </span>
        {hasMultiple && (
          <>
            <button
              onClick={prev}
              aria-label="Previous image"
              className="absolute left-2 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white rounded-full p-1.5 shadow-card opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              onClick={next}
              aria-label="Next image"
              className="absolute right-2 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white rounded-full p-1.5 shadow-card opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <ChevronRight size={18} />
            </button>
          </>
        )}
      </div>

      {hasMultiple && (
        <div className="flex gap-2 mt-3">
          {images.map((img, i) => (
            <button
              key={i}
              onClick={() => setActive(i)}
              className={`w-16 h-16 rounded-lg overflow-hidden border-2 shrink-0 transition-colors ${
                active === i ? "border-ayur-green" : "border-transparent hover:border-gray-200"
              }`}
              aria-label={`View image ${i + 1}`}
            >
              <img src={img} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {open && <ZoomViewer images={images} start={active} alt={alt} onClose={() => setOpen(false)} />}
    </div>
  );
}
