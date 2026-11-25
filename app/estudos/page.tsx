import { useSearchParams } from "react-router";
import { LibraryView } from "@/components/library-view";

export default function StudiesPage() {
  const [searchParams] = useSearchParams();
  const [item, ...otherItems] = searchParams.getAll("item");

  return (
    <>
      <title>Estudos · Eve</title>
      <LibraryView section="study" selectedId={otherItems.length === 0 ? item : undefined} />
    </>
  );
}
