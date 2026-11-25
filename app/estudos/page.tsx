import { LibraryView } from "@/components/library-view";

export const metadata = { title: "Estudos" };

export default async function StudiesPage({ searchParams }: { searchParams: Promise<{ item?: string | string[] }> }) {
  const { item } = await searchParams;
  return <LibraryView section="study" selectedId={item} />;
}
