import ProfileNav from '@/components/account/ProfileNav';
import Breadcrumbs from '@/components/ui/Breadcrumbs';

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="wrap">
      <Breadcrumbs items={[{ label: 'Your account' }]} />
      <div className="grid items-start gap-6 lg:grid-cols-[15rem_1fr]">
        <ProfileNav />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
