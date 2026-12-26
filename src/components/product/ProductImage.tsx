import { ImageOff } from 'lucide-react';
import Image from 'next/image';

import { cn } from '@/lib/utils';

type Props = { src?: string; alt: string; sizes: string; className?: string; priority?: boolean };

/** Product picture on a white tile (the originals are cut out for white). Needs a positioned parent. */
export default function ProductImage({ src, alt, sizes, className, priority }: Props) {
  if (!src) {
    return (
      <span role="img" aria-label={alt ? `${alt}: no picture available` : undefined} className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[#f5f6f8] text-xs text-[#586272]">
        <ImageOff className="h-6 w-6" aria-hidden />
        No picture
      </span>
    );
  }
  return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={cn('object-contain', className)} />;
}
