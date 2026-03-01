import React, { useState } from "react";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";

const CUSTOM_THEME: Record<string, React.CSSProperties> = {
  'code[class*="language-"]': {
    color: "var(--text-primary)",
    fontFamily: "var(--font-mono)",
    fontSize: "var(--text-sm)",
    lineHeight: "1.55",
    background: "none",
  },
  'pre[class*="language-"]': {
    background: "none",
    margin: 0,
    padding: 0,
    overflow: "visible",
  },
  comment: { color: "var(--syntax-comment)", fontStyle: "italic" },
  keyword: { color: "var(--syntax-keyword)" },
  string: { color: "var(--syntax-string)" },
  number: { color: "var(--syntax-number)" },
  function: { color: "var(--syntax-function)" },
  variable: { color: "var(--syntax-variable)" },
  "class-name": { color: "var(--syntax-type)" },
  operator: { color: "var(--syntax-operator)" },
  punctuation: { color: "var(--syntax-punctuation)" },
  property: { color: "var(--syntax-property)" },
  regex: { color: "var(--syntax-regex)" },
  tag: { color: "var(--syntax-tag)" },
  "attr-name": { color: "var(--syntax-attr)" },
  builtin: { color: "var(--syntax-function)" },
  boolean: { color: "var(--syntax-number)" },
  constant: { color: "var(--syntax-number)" },
  symbol: { color: "var(--syntax-type)" },
  selector: { color: "var(--syntax-variable)" },
  "attr-value": { color: "var(--syntax-string)" },
  atrule: { color: "var(--syntax-keyword)" },
  important: { color: "var(--syntax-keyword)" },
  inserted: { color: "var(--syntax-string)" },
  deleted: { color: "var(--syntax-variable)" },
};

interface CodeBlockProps {
  code: string;
  language?: string;
  showLineNumbers?: boolean;
}

export function CodeBlock({
  code,
  language = "text",
  showLineNumbers = false,
}: CodeBlockProps): React.ReactElement {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      style={{
        background: "var(--color-code-bg)",
        border: "1px solid var(--border-default)",
        borderRadius: "var(--card-border-radius)",
        padding: "12px 14px",
        margin: "8px 0",
        overflowX: "auto",
        position: "relative",
      }}
    >
      {language && language !== "text" && (
        <div
          style={{
            fontSize: "var(--text-xs)",
            color: "var(--text-muted)",
            fontFamily: "var(--font-mono)",
            marginBottom: "6px",
          }}
        >
          {language}
        </div>
      )}
      <button
        onClick={handleCopy}
        style={{
          position: "absolute",
          top: "6px",
          right: "6px",
          padding: "4px 8px",
          fontFamily: "var(--font-mono)",
          fontSize: "var(--text-xs)",
          fontWeight: 500,
          color: copied ? "var(--color-success)" : "var(--text-muted)",
          background: "var(--bg-elevated)",
          border: "1px solid var(--border-default)",
          borderRadius: "2px",
          cursor: "pointer",
          opacity: 0.9,
          transition: "color var(--duration-fast) ease, border-color var(--duration-fast) ease",
        }}
      >
        {copied ? "Copied!" : "Copy"}
      </button>
      <SyntaxHighlighter
        language={language}
        style={CUSTOM_THEME}
        showLineNumbers={showLineNumbers}
        customStyle={{ margin: 0, padding: 0, background: "none", fontSize: "var(--text-sm)" }}
        lineNumberStyle={{
          color: "var(--text-muted)",
          fontFamily: "var(--font-mono)",
          fontSize: "var(--text-xs)",
          minWidth: "2rem",
          paddingRight: "16px",
          userSelect: "none",
        }}
        wrapLongLines={false}
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
}
