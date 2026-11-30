import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import type { VaultIndex } from "@/lib/studies-contract";

type MarkdownNode = {
  type: string;
  value?: string;
  alt?: string;
  url?: string;
  children?: MarkdownNode[];
};

function wikiLinks() {
  function visit(node: MarkdownNode) {
    if (!node.children || node.type === "link" || node.type === "linkReference")
      return;
    node.children = node.children.flatMap((child) => {
      if (child.type !== "text" || !child.value) {
        visit(child);
        return [child];
      }
      const nodes: MarkdownNode[] = [];
      let start = 0;
      for (const match of child.value.matchAll(/(!?)\[\[([^\]\n]+)\]\]/g)) {
        const [target, alias] = match[2].split("|", 2);
        const title = target.split("/").at(-1)?.split("#")[0] || target;
        nodes.push({
          type: "text",
          value: child.value.slice(start, match.index),
        });
        const url = `eve-wiki:${encodeURIComponent(target)}`;
        nodes.push(
          match[1]
            ? {
                type: "image",
                url,
                alt: alias && !/^\d+(x\d+)?$/.test(alias) ? alias : title,
              }
            : {
                type: "link",
                url,
                children: [{ type: "text", value: alias || title }],
              },
        );
        start = match.index + match[0].length;
      }
      return start
        ? [...nodes, { type: "text", value: child.value.slice(start) }]
        : [child];
    });
  }
  return visit;
}

function decode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function normalize(path: string) {
  const segments: string[] = [];
  for (const part of path.split("/")) {
    if (part === "..") {
      if (!segments.length) return "";
      segments.pop();
    } else if (part && part !== ".") {
      segments.push(part);
    }
  }
  return segments.join("/");
}

function resolveLink(
  href: string,
  current: string,
  paths: string[],
  image: boolean,
) {
  const wiki = href.startsWith("eve-wiki:");
  if (!wiki && /^[a-z][a-z0-9+.-]*:|^\/\//i.test(href)) return;
  const [rawPath, fragment] = (wiki ? decode(href.slice(9)) : href).split(
    "#",
    2,
  );
  const decoded = wiki ? rawPath : decode(rawPath);
  if (!decoded && !image) return { path: current, fragment };
  const path = image || /\.md$/i.test(decoded) ? decoded : `${decoded}.md`;
  const parent = current.split("/").slice(0, -1).join("/");
  const relative = normalize(parent ? `${parent}/${path}` : path);
  const rooted = normalize(path);
  const ordered =
    path.startsWith("/") || (wiki && path.includes("/"))
      ? [rooted, relative]
      : [relative, rooted];
  for (const candidate of ordered) {
    if (candidate && paths.includes(candidate))
      return { path: candidate, fragment };
  }
  if (wiki && !path.includes("/")) {
    const matches = paths.filter((entry) => entry.split("/").at(-1) === path);
    if (matches.length === 1) return { path: matches[0], fragment };
  }
}

function headingId(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("pt-BR")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-");
}

export function StudyMarkdown({
  content,
  path,
  index,
  notebookId,
  openNote,
}: {
  content: string;
  path: string;
  index: VaultIndex;
  notebookId?: string;
  openNote?: (path: string, fragment?: string) => void;
}) {
  return (
    <div className="max-w-[70ch] break-words text-sm leading-7 [&_a]:text-accent-foreground [&_a]:underline [&_code]:rounded-sm [&_code]:bg-muted [&_h1]:mt-5 [&_h1]:text-2xl [&_h2]:mt-5 [&_h2]:text-xl [&_h3]:mt-4 [&_h3]:text-lg [&_:is(h1,h2,h3,h4,h5,h6)]:font-semibold [&_li]:ml-5 [&_ol]:list-decimal [&_p]:my-3 [&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-3 [&_ul]:list-disc">
      <ReactMarkdown
        skipHtml
        remarkPlugins={[wikiLinks]}
        urlTransform={(url) =>
          url.startsWith("eve-wiki:") ? url : defaultUrlTransform(url)
        }
        components={{
          a: ({ href = "", children }) => {
            const target = resolveLink(href, path, index.notes, false);
            if (target?.path && openNote) {
              const destination =
                target.path === path && target.fragment
                  ? `#${headingId(decode(target.fragment))}`
                  : "?" +
                    new URLSearchParams({
                      caderno: notebookId ?? "",
                      nota: target.path,
                    });
              return (
                <a
                  href={destination}
                  onClick={(event) => {
                    if (
                      event.metaKey ||
                      event.ctrlKey ||
                      event.shiftKey ||
                      event.altKey
                    )
                      return;
                    event.preventDefault();
                    openNote(target.path, target.fragment);
                  }}
                >
                  {children}
                </a>
              );
            }
            if (/^https?:\/\//i.test(href)) {
              return (
                <a href={href} target="_blank" rel="noreferrer">
                  {children}
                </a>
              );
            }
            return (
              <span
                title={target ? undefined : "Destino indisponível no vault"}
              >
                {children}
              </span>
            );
          },
          img: ({ src = "", alt = "" }) => {
            const target = resolveLink(src, path, index.images, true);
            return target ? (
              <img
                src={
                  "/api/studies/vault/image?path=" +
                  encodeURIComponent(target.path)
                }
                alt={alt}
                className="my-3 max-w-full rounded-md"
              />
            ) : (
              <span>{alt || "Imagem indisponível"}</span>
            );
          },
          ...Object.fromEntries(
            (["h1", "h2", "h3", "h4", "h5", "h6"] as const).map((Heading) => [
              Heading,
              ({
                node,
                children,
              }: {
                node?: { children: { type: string; value?: string }[] };
                children: React.ReactNode;
              }) => (
                <Heading
                  id={headingId(
                    node?.children.map((child) => child.value ?? "").join("") ??
                      "",
                  )}
                >
                  {children}
                </Heading>
              ),
            ]),
          ),
        }}
      >
        {content.replace(/^(?:\uFEFF)?---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, "")}
      </ReactMarkdown>
    </div>
  );
}

export function scrollToStudyHeading(fragment: string) {
  document.getElementById(headingId(decode(fragment)))?.scrollIntoView();
}
