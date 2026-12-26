export default function ListingSkeleton() {
  return (
    <div className="wrap py-10" role="status" aria-label="Loading products">
      <div className="mb-8 h-9 w-56 animate-pulse rounded bg-surface" />
      <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
        <div className="hidden h-96 animate-pulse rounded-lg bg-surface lg:block" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => <div key={i} className="aspect-[3/5] animate-pulse rounded-lg bg-surface" />)}
        </div>
      </div>
    </div>
  );
}
