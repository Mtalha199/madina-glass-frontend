import Link from "next/link";
import { COMPANY } from "@/components/site/content";

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center bg-white px-6 py-20 text-center">
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-brand-500">Error 404</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">Page not found</h1>
      <p className="mt-4 max-w-md text-base text-gray-600">We could not find the page you are looking for. It may have moved, or the link may be wrong.</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/" className="rounded-xl bg-brand-500 px-6 py-3 text-sm font-semibold text-white hover:bg-brand-600">Back to home</Link>
        <Link href="/contact" className="rounded-xl border border-gray-300 px-6 py-3 text-sm font-semibold text-gray-800 hover:bg-gray-50">Contact {COMPANY.name}</Link>
      </div>
    </div>
  );
}
