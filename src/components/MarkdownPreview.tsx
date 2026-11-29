import React, { useEffect, useMemo, useRef } from 'react';
import mermaid from 'mermaid';
import type { VaultFile } from '../types';
import { renderMarkdownToHtml } from '../lib/parser';

interface MarkdownPreviewProps {
  content: string;
  files: VaultFile[];
  fontSize: number;
  readableLineLength: boolean;
  theme: 'dark' | 'light';
  scrollToSlug?: { slug: string; nonce: number } | null;
  onOpenWikiLink: (target: string) => void;
  onClickTag: (tag: string) => void;
  onToggleTask: (taskIndex: number) => void;
}

let mermaidSeq = 0;

export const MarkdownPreview: React.FC<MarkdownPreviewProps> = ({
  content,
  files,
  fontSize,
  readableLineLength,
  theme,
  scrollToSlug,
  onOpenWikiLink,
  onClickTag,
  onToggleTask,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const html = useMemo(() => renderMarkdownToHtml(content, files), [content, files]);

  // Render Mermaid diagrams after HTML mounts or theme changes
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const nodes = Array.from(root.querySelectorAll<HTMLElement>('.mermaid-container'));
    if (nodes.length === 0) return;

    let cancelled = false;
    mermaid.initialize({
      startOnLoad: false,
      theme: theme === 'dark' ? 'dark' : 'default',
      securityLevel: 'loose',
      fontFamily: 'Inter, sans-serif',
    });

    nodes.forEach(async (el) => {
      const encoded = el.getAttribute('data-mermaid-source');
      if (!encoded) return;
      const source = decodeURIComponent(encoded);
      try {
        const id = `obs-mermaid-${++mermaidSeq}`;
        const { svg } = await mermaid.render(id, source);
        if (!cancelled) {
          el.innerHTML = svg;
        }
      } catch (err) {
        if (!cancelled) {
          el.innerHTML = `<div class="mermaid-error">Ошибка Mermaid: ${String(err)}</div>`;
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [html, theme]);

  // Scroll to heading slug when clicked in Outline
  useEffect(() => {
    if (!scrollToSlug || !containerRef.current) return;
    const el = containerRef.current.querySelector<HTMLElement>(`#${CSS.escape(scrollToSlug.slug)}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [scrollToSlug]);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;

    const wikiEl = target.closest<HTMLElement>('[data-wikilink]');
    if (wikiEl) {
      e.preventDefault();
      const noteName = wikiEl.getAttribute('data-wikilink');
      if (noteName) onOpenWikiLink(noteName);
      return;
    }

    const tagEl = target.closest<HTMLElement>('[data-tag]');
    if (tagEl) {
      e.preventDefault();
      const tag = tagEl.getAttribute('data-tag');
      if (tag) onClickTag(tag);
      return;
    }

    if (target.matches('input.task-list-item-checkbox')) {
      const idx = Number(target.getAttribute('data-task-index'));
      if (!Number.isNaN(idx)) {
        onToggleTask(idx);
      }
    }
  };

  return (
    <div className="obs-preview-scroll">
      <div
        ref={containerRef}
        className={`obs-preview-content ${readableLineLength ? 'is-readable' : ''}`}
        style={{ fontSize: `${fontSize}px` }}
        onClick={handleClick}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
};
