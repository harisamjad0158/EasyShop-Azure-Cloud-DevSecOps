'use client';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="wrap flex flex-col items-center gap-4 py-24 text-center" role="alert">
      <h1 className="text-3xl">The shop cannot load this page</h1>
      <p className="max-w-md text-muted">The product database may be starting. Your cart is safe. Please try again in a moment.</p>
      <button type="button" className="btn-accent" onClick={reset}>Try again</button>
    </div>
  );
}
