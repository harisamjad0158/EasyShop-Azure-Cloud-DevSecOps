import Link from 'next/link';

/** EasyShop mark: a shopping bag with a smile on a gold tile. */
export default function Logo({ onDark, onClick }: { onDark?: boolean; onClick?: () => void }) {
  return (
    <Link href="/" onClick={onClick} aria-label="EasyShop home" className="flex shrink-0 items-center gap-2.5">
      <svg viewBox="0 0 64 64" className="h-10 w-10" aria-hidden focusable="false">
        <rect width="64" height="64" rx="14" fill="#FFC400" />
        <path d="M23 22v-3.5a9 9 0 0 1 18 0V22" fill="none" stroke="#1F2937" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M15.6 22.5h32.8a2 2 0 0 1 2 1.86l1.9 25.5A4 4 0 0 1 48.3 54H15.7a4 4 0 0 1-4-4.14l1.9-25.5a2 2 0 0 1 2-1.86Z" fill="#1F2937" />
        <path d="M24 34.5c2.2 3.6 5 5.4 8 5.4s5.8-1.8 8-5.4" fill="none" stroke="#FFC400" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <span className={`text-xl font-bold tracking-tight sm:text-2xl ${onDark ? 'text-white' : 'text-ink'}`}>EasyShop</span>
    </Link>
  );
}
