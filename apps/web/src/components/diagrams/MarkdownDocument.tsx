import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSlug from "rehype-slug";
import { MermaidDiagramButton } from "@/components/diagrams/MermaidDiagramButton";
import { MarkdownSectionNavigation } from "@/components/diagrams/MarkdownSectionNavigation";
import { getMermaidDiagramIdForLink } from "@/lib/diagrams/diagramCatalog";
import { resolveMarkdownLink } from "@/lib/markdown/documentCatalog";

type MarkdownDocumentProps = {
  sourcePath: string;
  markdown: string;
};

export function MarkdownDocument({ sourcePath, markdown }: MarkdownDocumentProps) {
  const components: Components = {
    table: ({ children }) => (
      <div className="my-4 overflow-x-auto">
        <table>{children}</table>
      </div>
    ),
    a: ({ href, children, title }) => {
      const diagramId = getMermaidDiagramIdForLink(sourcePath, href);
      if (diagramId) {
        return (
          <MermaidDiagramButton diagramId={diagramId}>{children}</MermaidDiagramButton>
        );
      }

      return (
        <a href={resolveMarkdownLink(sourcePath, href)} title={title}>
          {children}
        </a>
      );
    },
  };

  return (
    <>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSlug]}
        components={components}
      >
        {markdown}
      </ReactMarkdown>
      <MarkdownSectionNavigation sourcePath={sourcePath} />
    </>
  );
}
