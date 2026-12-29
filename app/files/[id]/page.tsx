import { FileScreen } from '@/components/files/FileScreen';

export default async function Page({ params, searchParams }: PageProps<'/files/[id]'>) {
  const { id } = await params;
  const { view } = await searchParams;
  return <FileScreen key={id} id={id} first={view === 'sprint' || view === 'list' ? view : 'map'} />;
}
