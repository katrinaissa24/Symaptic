import type { Metadata } from 'next';
import { FilesScreen } from '@/components/files/FilesScreen';

export const metadata: Metadata = { title: 'Your files · Symaptic' };
export default function Page() { return <FilesScreen />; }
