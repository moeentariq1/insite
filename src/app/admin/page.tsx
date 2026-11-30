import type { Metadata } from 'next';
import { AdminView } from '@/components/views/admin/AdminView';

export const metadata: Metadata = { title: 'Connected runners', robots: { index: false, follow: false } };

export default function AdminPage() {
  return <AdminView />;
}
