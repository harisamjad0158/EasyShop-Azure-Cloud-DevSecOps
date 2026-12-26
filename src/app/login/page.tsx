import AuthPage from '@/components/account/AuthPage';

export const metadata = { title: 'Sign in' };

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <AuthPage mode="login" searchParams={searchParams} />;
}
