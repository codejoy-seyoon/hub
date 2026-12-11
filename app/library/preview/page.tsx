import { notFound } from 'next/navigation';
import LibraryPreview from '@/components/library/LibraryPreview';

export default function LibraryPreviewPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <LibraryPreview />;
}
