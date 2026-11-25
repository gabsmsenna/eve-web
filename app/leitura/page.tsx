import { useSearchParams } from "react-router";
import { LibraryView } from "@/components/library-view";

export default function ReadingPage() {
  const [searchParams] = useSearchParams();
  const [item, ...otherItems] = searchParams.getAll("item");

  return (
    <>
      <title>Leitura · Eve</title>
      <LibraryView section="reading" selectedId={otherItems.length === 0 ? item : undefined} />
    </>
  );
}
