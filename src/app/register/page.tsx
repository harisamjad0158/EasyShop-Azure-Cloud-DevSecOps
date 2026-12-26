import AuthPage from '@/components/account/AuthPage';

export const metadata = { title: 'Create account' };

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <AuthPage mode="register" searchParams={searchParams} />;
}
