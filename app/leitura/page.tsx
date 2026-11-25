import { LibraryView } from "@/components/library-view";

export const metadata = { title: "Leitura" };

export default async function ReadingPage({ searchParams }: { searchParams: Promise<{ item?: string | string[] }> }) {
  const { item } = await searchParams;
  return <LibraryView section="reading" selectedId={item} />;
}
