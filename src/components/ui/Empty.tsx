import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';

type Props = { icon: LucideIcon; title: string; text: string; href?: string; action?: string; as?: 'h1' | 'h2' };

export default function Empty({ icon: Icon, title, text, href = '/shops', action = 'Browse departments', as: Heading = 'h2' }: Props) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-16 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-surface">
        <Icon className="h-7 w-7 text-muted" aria-hidden />
      </span>
      <Heading className="text-xl">{title}</Heading>
      <p className="max-w-md text-muted">{text}</p>
      <Link href={href} className="btn-accent mt-2">{action}</Link>
    </div>
  );
}
