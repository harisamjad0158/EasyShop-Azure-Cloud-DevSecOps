import { Compass } from 'lucide-react';

import Empty from '@/components/ui/Empty';

export const metadata = { title: 'Page not found' };

export default function NotFound() {
  return <Empty as="h1" icon={Compass} title="This page does not exist" text="The product or page may have been removed, or the address is not complete." href="/" action="Go to the homepage" />;
}
