import { useSearchParams } from "react-router";
import { ReadingShelf } from "@/components/reading-shelf";

export default function ReadingPage() {
  const [searchParams] = useSearchParams();
  const [item, ...otherItems] = searchParams.getAll("item");
  const selectedId = otherItems.length === 0 ? item : undefined;

  return (
    <>
      <title>Leitura · Eve</title>
      <ReadingShelf key={selectedId ?? "shelf"} selectedId={selectedId} />
    </>
  );
}
