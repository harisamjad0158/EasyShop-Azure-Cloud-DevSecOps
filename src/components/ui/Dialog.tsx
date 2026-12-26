'use client';

import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { cn } from '@/lib/utils';

type Props = {
  title: string;
  onClose: () => void;
  side?: 'center' | 'left' | 'right';
  className?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
};

/** Modal built on the native dialog: focus trap, Escape and backdrop click included. */
export default function Dialog({ title, onClose, side = 'center', className, children, footer }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    const root = document.documentElement;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = '';
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => event.target === ref.current && ref.current?.close()}
      className={cn(
        'bg-page p-0 text-ink shadow-card',
        side === 'center' && 'm-auto max-h-[92dvh] w-[min(60rem,calc(100vw-1.5rem))] animate-fade-up rounded-lg',
        side !== 'center' && 'my-0 h-dvh max-h-none w-[min(26rem,100vw)] max-w-none',
        side === 'right' && 'ml-auto mr-0 animate-slide-in',
        side === 'left' && 'ml-0 mr-auto animate-fade-up',
        className,
      )}
    >
      <div className={cn('flex flex-col', side === 'center' ? 'max-h-[92dvh]' : 'h-full')}>
        <div className="flex items-center justify-between gap-4 border-b px-5 py-2.5">
          <h2 className="text-lg">{title}</h2>
          <button type="button" className="icon-btn -mr-2" aria-label="Close" onClick={() => ref.current?.close()}>
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="border-t p-5">{footer}</div>}
      </div>
    </dialog>
  );
}
