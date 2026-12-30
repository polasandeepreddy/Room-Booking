import Link from 'next/link';
import { Compass } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="max-w-md text-center">
        <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
          <Compass className="h-7 w-7" />
        </span>
        <p className="eyebrow">Error 404</p>
        <h1 className="mt-2 font-display text-3xl font-semibold">We can&apos;t find that page</h1>
        <p className="mt-2 text-stone-500">The link may be broken, or the page may have moved.</p>
        <div className="mt-8 flex flex-col justify-center gap-2 sm:flex-row">
          <Link href="/" className="btn btn-primary">Go to home</Link>
          
        </div>
      </div>
    </div>
  );
}
