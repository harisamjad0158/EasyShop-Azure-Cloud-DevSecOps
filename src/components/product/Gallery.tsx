'use client';

import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';

import Dialog from '@/components/ui/Dialog';
import { CLICK_ZOOM, MAX_ZOOM, MIN_ZOOM, RESET_VIEW, ZOOM_STEP, clampView, distance, zoomAt, type Point, type ZoomView } from '@/lib/image-zoom';
import { cn } from '@/lib/utils';

import ProductImage from './ProductImage';

const ZOOM_KEYS: Record<string, number | undefined> = { '+': ZOOM_STEP, '=': ZOOM_STEP, '-': 1 / ZOOM_STEP };

/** Zoomable picture: buttons, wheel, click, pinch, drag and the + - 0 keys. */
function ZoomStage({ src, title }: { src: string; title: string }) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef({ start: { x: 0, y: 0 }, moved: false });
  const [view, setView] = useState<ZoomView>(RESET_VIEW);

  const rect = () => stage.current!.getBoundingClientRect();
  const box = () => ({ width: rect().width, height: rect().height });
  const fromCentre = (x: number, y: number): Point => ({ x: x - rect().left - rect().width / 2, y: y - rect().top - rect().height / 2 });
  const zoomBy = (factor: number) => setView((v) => zoomAt(v, v.scale * factor, { x: 0, y: 0 }, box()));

  // React adds wheel listeners as passive, so this one is added by hand.
  useEffect(() => {
    const element = stage.current!;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const area = element.getBoundingClientRect();
      const point = { x: event.clientX - area.left - area.width / 2, y: event.clientY - area.top - area.height / 2 };
      setView((v) => zoomAt(v, v.scale * Math.exp(-event.deltaY * 0.002), point, area));
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, []);

  // The keys work while the focus is on any of the zoom buttons.
  useEffect(() => {
    const element = root.current!;
    const onKeyDown = (event: KeyboardEvent) => {
      const factor = ZOOM_KEYS[event.key];
      if (event.key === '0') setView(RESET_VIEW);
      else if (factor) setView((v) => zoomAt(v, v.scale * factor, { x: 0, y: 0 }, stage.current!.getBoundingClientRect()));
    };
    element.addEventListener('keydown', onKeyDown);
    return () => element.removeEventListener('keydown', onKeyDown);
  }, []);

  const zoomed = view.scale > MIN_ZOOM;
  const control = 'flex h-11 w-11 items-center justify-center rounded-full border border-[#dfe3e9] bg-white text-[#1F2937] hover:bg-[#f5f6f8] disabled:opacity-40';

  return (
    <div ref={root}>
      <div
        ref={stage}
        className={cn('relative h-[min(70dvh,44rem)] touch-none select-none overflow-hidden bg-white', zoomed ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in')}
        data-testid="zoom-stage"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          const point = { x: event.clientX, y: event.clientY };
          if (!pointers.current.size) gesture.current = { start: point, moved: false };
          pointers.current.set(event.pointerId, point);
        }}
        onPointerMove={(event) => {
          const last = pointers.current.get(event.pointerId);
          if (!last) return;
          const now = { x: event.clientX, y: event.clientY };
          const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
          pointers.current.set(event.pointerId, now);
          if (other || distance(now, gesture.current.start) > 6) gesture.current.moved = true;
          if (other) {
            const centre = fromCentre((now.x + other.x) / 2, (now.y + other.y) / 2);
            const ratio = distance(now, other) / Math.max(1, distance(last, other));
            setView((v) => zoomAt(v, v.scale * ratio, centre, box()));
          } else {
            setView((v) => (v.scale > MIN_ZOOM ? clampView({ ...v, x: v.x + now.x - last.x, y: v.y + now.y - last.y }, box()) : v));
          }
        }}
        onPointerUp={(event) => {
          if (!pointers.current.delete(event.pointerId) || pointers.current.size || gesture.current.moved) return;
          const point = fromCentre(event.clientX, event.clientY);
          setView((v) => (v.scale > MIN_ZOOM ? RESET_VIEW : zoomAt(v, CLICK_ZOOM, point, box())));
        }}
        onPointerCancel={(event) => pointers.current.delete(event.pointerId)}
      >
        <Image src={src} alt={title} fill sizes="100vw" draggable={false} className="object-contain p-4" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }} />
      </div>
      <div className="flex items-center justify-center gap-3 border-t p-3">
        <button type="button" className={control} aria-label="Zoom out" disabled={!zoomed} onClick={() => zoomBy(1 / ZOOM_STEP)}><ZoomOut className="h-5 w-5" aria-hidden /></button>
        <output className="w-14 text-center text-sm font-medium tabular-nums" data-testid="zoom-level">{Math.round(view.scale * 100)}%</output>
        <button type="button" className={control} aria-label="Zoom in" disabled={view.scale >= MAX_ZOOM} onClick={() => zoomBy(ZOOM_STEP)}><ZoomIn className="h-5 w-5" aria-hidden /></button>
        <button type="button" className={control} aria-label="Reset zoom" disabled={!zoomed} onClick={() => setView(RESET_VIEW)}><RotateCcw className="h-5 w-5" aria-hidden /></button>
      </div>
    </div>
  );
}

export default function Gallery({ images, title }: { images: string[]; title: string }) {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const src = images[index];

  return (
    <div>
      <div className="relative aspect-square overflow-hidden rounded-lg border bg-white sm:aspect-[5/4] lg:aspect-square">
        <ProductImage src={src} alt={title} sizes="(min-width: 1024px) 620px, 95vw" className="p-6 sm:p-10" priority />
        {src && (
          <button type="button" className="absolute inset-0 cursor-zoom-in" aria-label={`Enlarge picture of ${title}`} onClick={() => setOpen(true)} data-testid="open-zoom">
            <span className="absolute bottom-3 right-3 flex items-center gap-2 rounded-full border border-[#dfe3e9] bg-white px-3 py-2 text-sm font-medium text-[#1F2937]"><ZoomIn className="h-4 w-4" aria-hidden /> Zoom</span>
          </button>
        )}
      </div>
      {images.length > 1 && (
        <ul className="mt-3 flex gap-2 overflow-x-auto">
          {images.map((image, i) => (
            <li key={image}>
              <button type="button" aria-label={`Show picture ${i + 1}`} aria-current={i === index || undefined} onClick={() => setIndex(i)} className={cn('relative block h-20 w-20 overflow-hidden rounded-md border-2 bg-white', i === index ? 'border-accent' : 'border-line')}>
                <ProductImage src={image} alt="" sizes="80px" className="p-1" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && src && <Dialog title={title} onClose={() => setOpen(false)}><ZoomStage src={src} title={title} /></Dialog>}
    </div>
  );
}
