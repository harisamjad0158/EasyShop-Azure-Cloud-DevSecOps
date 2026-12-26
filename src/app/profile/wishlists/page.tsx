import Wishlist from '@/components/account/Wishlist';

export const metadata = { title: 'Wishlist' };

export default function Page() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl">Wishlist</h1>
      <Wishlist />
    </div>
  );
}
