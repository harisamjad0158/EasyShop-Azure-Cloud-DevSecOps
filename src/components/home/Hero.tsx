'use client';

import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import ProductImage from '@/components/product/ProductImage';
import { cn } from '@/lib/utils';

const SLIDES = [
  { title: 'Phones, laptops and smart watches', text: 'Compare models side by side and pay when your order arrives.', action: 'Shop electronics', href: '/shops/gadgets', image: '/gadgetsImages/AamazfitGTR3.png', tone: 'from-[#0f1a33] to-[#1d3a6b]' },
  { title: 'Furnish a room you love', text: 'Double beds, sofas and tables in solid wood and soft fabrics.', action: 'Shop furniture', href: '/shops/furniture', image: '/furnitureImages/furn1.png', tone: 'from-[#1F2937] to-[#4a3b2a]' },
  { title: 'Fresh food for the whole week', text: 'Fruit, vegetables, dairy, snacks and everything for the kitchen.', action: 'Shop groceries', href: '/shops/grocery', image: '/groceryImages/broccoli.png', tone: 'from-[#0f2a22] to-[#1f5a43]' },
];

export default function Hero() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (!playing || held || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % SLIDES.length), 6500);
    return () => clearInterval(timer);
  }, [playing, held]);

  const move = (step: number) => setIndex((i) => (i + step + SLIDES.length) % SLIDES.length);
  const control = 'flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30';

  return (
    <section
      aria-roledescription="carousel" aria-label="Departments in focus" data-testid="hero"
      className="relative grid overflow-hidden rounded-lg text-white"
      onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
    >
      {SLIDES.map((slide, i) => {
        const Heading = i === 0 ? 'h1' : 'h2';
        return (
          <div
            key={slide.href} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${SLIDES.length}`} inert={i !== index}
            className={cn('col-start-1 row-start-1 grid min-h-[27rem] items-center gap-4 bg-gradient-to-br p-6 pb-20 transition-opacity duration-500 sm:min-h-[25rem] sm:grid-cols-[1.1fr_1fr] sm:p-10 sm:pb-16', slide.tone, i === index ? 'opacity-100' : 'opacity-0')}
          >
            <div className="order-last sm:order-none">
              <Heading className="text-3xl font-bold leading-tight sm:text-4xl xl:text-5xl">{slide.title}</Heading>
              <p className="mt-3 max-w-sm text-white/85 sm:text-lg">{slide.text}</p>
              <Link href={slide.href} className="btn-accent mt-6 h-12 px-6 text-base">{slide.action} <ArrowRight className="h-4 w-4" aria-hidden /></Link>
            </div>
            <div className="relative mx-auto aspect-square w-40 overflow-hidden rounded-full bg-white shadow-2xl ring-8 ring-white/10 sm:w-full sm:max-w-[19rem]">
              <ProductImage src={slide.image} alt="" sizes="(min-width: 640px) 304px, 160px" className="p-[7%]" priority={i === 0} />
            </div>
          </div>
        );
      })}
      <div className="absolute bottom-4 left-6 flex items-center gap-2 sm:left-10">
        <button type="button" className={control} aria-label="Previous slide" onClick={() => move(-1)}><ChevronLeft className="h-5 w-5" aria-hidden /></button>
        <button type="button" className={control} aria-label={playing ? 'Pause slides' : 'Play slides'} onClick={() => setPlaying(!playing)}>{playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}</button>
        <button type="button" className={control} aria-label="Next slide" onClick={() => move(1)}><ChevronRight className="h-5 w-5" aria-hidden /></button>
        <span className="ml-2 text-sm tabular-nums text-white/80">{index + 1} / {SLIDES.length}</span>
      </div>
    </section>
  );
}
