import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import WindowTypeRulesPageContent from '@/components/aluminium/WindowTypeRulesPageContent';

export const metadata: Metadata = {
  title: 'Window Cutting Rules | Madina Glass And Aluminium',
  description: 'Configure cutting rules for a selected window type',
};

export default async function WindowTypeRulesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const typeId = Number(id);
  if (!Number.isSafeInteger(typeId) || typeId < 1) notFound();
  return <WindowTypeRulesPageContent key={typeId} typeId={typeId} />;
}
