import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { CodeBlock } from "./CodeBlock.js";

interface MarkdownRendererProps {
  content: string;
}

export function MarkdownRenderer({ content }: MarkdownRendererProps): React.ReactElement {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        code({ className, children, ...props }) {
          const match = /language-(\w+)/.exec(className ?? "");
          const isInline = !className;
          const code = String(children).replace(/\n$/, "");
          if (!isInline && match) {
            return <CodeBlock code={code} language={match[1]} />;
          }
          return (
            <code
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "0.875em",
                background: "var(--color-code-bg)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "2px",
                padding: "1px 4px",
                color: "var(--syntax-string)",
              }}
              {...props}
            >
              {children}
            </code>
          );
        },
        pre({ children }) {
          return <>{children}</>;
        },
        a({ href, children }) {
          return (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "var(--accent-primary)", textDecoration: "underline" }}
            >
              {children}
            </a>
          );
        },
        table({ children }) {
          return (
            <div style={{ overflowX: "auto", margin: "8px 0" }}>
              <table
                style={{
                  borderCollapse: "collapse",
                  border: "1px solid var(--border-default)",
                  fontSize: "var(--text-sm)",
                  fontFamily: "var(--font-body)",
                }}
              >
                {children}
              </table>
            </div>
          );
        },
        th({ children }) {
          return (
            <th
              style={{
                padding: "6px 12px",
                background: "var(--bg-secondary)",
                borderBottom: "1px solid var(--border-default)",
                textAlign: "left",
                fontWeight: 500,
                color: "var(--text-secondary)",
                fontSize: "var(--text-xs)",
                textTransform: "uppercase",
                letterSpacing: "0.04em",
              }}
            >
              {children}
            </th>
          );
        },
        td({ children }) {
          return (
            <td
              style={{
                padding: "5px 12px",
                borderBottom: "1px solid var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              {children}
            </td>
          );
        },
        blockquote({ children }) {
          return (
            <blockquote
              style={{
                borderLeft: "3px solid var(--border-default)",
                paddingLeft: "12px",
                margin: "8px 0",
                color: "var(--text-secondary)",
                fontStyle: "italic",
              }}
            >
              {children}
            </blockquote>
          );
        },
        p({ children }) {
          return (
            <p style={{ margin: "4px 0", lineHeight: 1.65, color: "var(--text-primary)" }}>
              {children}
            </p>
          );
        },
      }}
    >
      {content}
    </ReactMarkdown>
  );
}
