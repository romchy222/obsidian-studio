import { marked } from 'marked';
import katex from 'katex';
import type { BacklinkEntry, HeadingItem, VaultFile, WikiLinkMatch } from '../types';

/** Strip fenced code blocks and inline code so links/tags inside code aren't parsed */
function stripCodeRegions(content: string): string {
  return content
    .replace(/```[\s\S]*?```/g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/`[^`\n]+`/g, (m) => ' '.repeat(m.length));
}

export function extractWikiLinks(content: string): WikiLinkMatch[] {
  const cleaned = stripCodeRegions(content);
  const lines = cleaned.split('\n');
  const rawLines = content.split('\n');
  const results: WikiLinkMatch[] = [];
  const regex = /\[\[([^\]|#]+?)(?:#([^\]|]+?))?(?:\|([^\]]+?))?\]\]/g;

  lines.forEach((line, idx) => {
    let match: RegExpExecArray | null;
    regex.lastIndex = 0;
    while ((match = regex.exec(line)) !== null) {
      results.push({
        raw: match[0],
        target: match[1].trim(),
        heading: match[2]?.trim(),
        alias: match[3]?.trim(),
        line: idx + 1,
        context: rawLines[idx].trim(),
      });
    }
  });

  return results;
}

export function extractTags(content: string): string[] {
  const cleaned = stripCodeRegions(content);
  const tags = new Set<string>();
  const regex = /(?:^|[\s(])#([a-zA-Zа-яА-ЯёЁ0-9_\-/]+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(cleaned)) !== null) {
    const tag = match[1];
    // Exclude pure numeric hex colors or numbers
    if (!/^[0-9a-fA-F]{3,8}$/.test(tag) && !/^\d+$/.test(tag)) {
      tags.add('#' + tag);
    }
  }
  return Array.from(tags);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\wа-яё\s-]/gi, '')
    .replace(/\s+/g, '-');
}

export function extractHeadings(content: string): HeadingItem[] {
  const lines = content.split('\n');
  const headings: HeadingItem[] = [];
  let inCode = false;

  lines.forEach((line, idx) => {
    if (line.trim().startsWith('```')) {
      inCode = !inCode;
      return;
    }
    if (inCode) return;
    const match = /^(#{1,6})\s+(.+)$/.exec(line.trim());
    if (match) {
      const text = match[2].replace(/[#*_`\[\]]/g, '').trim();
      headings.push({
        level: match[1].length,
        text,
        line: idx + 1,
        slug: slugify(text),
      });
    }
  });

  return headings;
}

export function resolveNotePath(target: string, files: VaultFile[]): VaultFile | undefined {
  const normalized = target.trim().toLowerCase().replace(/\.md$/i, '');
  // 1. Exact path match
  const byPath = files.find(
    (f) => f.path.toLowerCase() === target.trim().toLowerCase() || f.path.toLowerCase().replace(/\.md$/i, '') === normalized
  );
  if (byPath) return byPath;
  // 2. Basename match
  return files.find((f) => f.basename.toLowerCase() === normalized);
}

export function buildVaultIndex(files: VaultFile[]) {
  const outgoing = new Map<string, WikiLinkMatch[]>();
  const backlinks = new Map<string, BacklinkEntry[]>();
  const fileTags = new Map<string, string[]>();
  const tagCounts = new Map<string, number>();

  for (const file of files) {
    if (file.type !== 'md') continue;
    const links = extractWikiLinks(file.content);
    outgoing.set(file.path, links);

    for (const link of links) {
      const targetFile = resolveNotePath(link.target, files);
      if (targetFile) {
        const list = backlinks.get(targetFile.path) ?? [];
        list.push({
          sourcePath: file.path,
          sourceName: file.basename,
          line: link.line,
          context: link.context,
        });
        backlinks.set(targetFile.path, list);
      }
    }

    const tags = extractTags(file.content);
    fileTags.set(file.path, tags);
    for (const t of tags) {
      tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
    }
  }

  return { outgoing, backlinks, fileTags, tagCounts };
}

export function countWordsAndChars(content: string): { words: number; chars: number } {
  const chars = content.length;
  const trimmed = content.trim();
  if (!trimmed) return { words: 0, chars: 0 };
  const words = trimmed.split(/\s+/).filter(Boolean).length;
  return { words, chars };
}

export function getParentFolder(path: string): string {
  const idx = path.lastIndexOf('/');
  return idx === -1 ? '' : path.slice(0, idx);
}

export function getBasename(name: string): string {
  return name.replace(/\.(md|canvas)$/i, '');
}

export function createVaultFile(path: string, content: string): VaultFile {
  const cleanPath = path.replace(/^\/+/, '').replace(/\/+/g, '/');
  const idx = cleanPath.lastIndexOf('/');
  const name = idx === -1 ? cleanPath : cleanPath.slice(idx + 1);
  const folder = idx === -1 ? '' : cleanPath.slice(0, idx);
  const type = name.toLowerCase().endsWith('.canvas') ? 'canvas' : 'md';
  return {
    path: cleanPath,
    name,
    basename: getBasename(name),
    folder,
    type,
    content,
    updatedAt: Date.now(),
  };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Render Markdown to HTML with Obsidian extensions:
 * - KaTeX math ($$...$$ and $...$)
 * - Mermaid diagram blocks
 * - [[Wikilinks]] with resolved/unresolved state
 * - #tags as clickable pills
 * - Callouts (> [!note], > [!tip], > [!warning], > [!important], > [!danger])
 * - Interactive checkboxes with data-task-index
 */
export function renderMarkdownToHtml(content: string, files: VaultFile[]): string {
  const mathBlocks: string[] = [];
  const mermaidBlocks: string[] = [];

  // 1. Protect fenced code blocks & capture mermaid
  let processed = content.replace(/```(\w*)\r?\n([\s\S]*?)```/g, (match, lang, code) => {
    if (lang.toLowerCase() === 'mermaid') {
      const id = mermaidBlocks.length;
      mermaidBlocks.push(code.trim());
      return `\n\n<div class="mermaid-placeholder" data-mermaid-id="${id}"></div>\n\n`;
    }
    return match;
  });

  // 2. Display math $$...$$
  processed = processed.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => {
    const id = mathBlocks.length;
    try {
      mathBlocks.push(
        `<div class="katex-display-block">${katex.renderToString(tex.trim(), {
          displayMode: true,
          throwOnError: false,
        })}</div>`
      );
    } catch {
      mathBlocks.push(`<pre class="math-error">${escapeHtml(tex)}</pre>`);
    }
    return `%%MATH_BLOCK_${id}%%`;
  });

  // 3. Inline math $...$ (avoid matching inside code spans or escaped \$)
  const codeSpans: string[] = [];
  processed = processed.replace(/```[\s\S]*?```|`[^`\n]+`/g, (m) => {
    const id = codeSpans.length;
    codeSpans.push(m);
    return `%%CODE_SPAN_${id}%%`;
  });

  processed = processed.replace(/(?<!\\)\$(?!\s)([^$\n]+?)(?<!\s)\$/g, (_, tex) => {
    const id = mathBlocks.length;
    try {
      mathBlocks.push(
        katex.renderToString(tex.trim(), {
          displayMode: false,
          throwOnError: false,
        })
      );
    } catch {
      mathBlocks.push(`<code class="math-error">${escapeHtml(tex)}</code>`);
    }
    return `%%MATH_BLOCK_${id}%%`;
  });

  // 4. Wikilinks [[Target#Heading|Alias]]
  processed = processed.replace(
    /\[\[([^\]|#]+?)(?:#([^\]|]+?))?(?:\|([^\]]+?))?\]\]/g,
    (_, rawTarget, heading, alias) => {
      const target = rawTarget.trim();
      const resolved = resolveNotePath(target, files);
      const label = (alias ?? (heading ? `${target} > ${heading}` : target)).trim();
      const cls = resolved ? 'internal-link' : 'internal-link is-unresolved';
      return `<a href="#" class="${cls}" data-wikilink="${escapeHtml(target)}"${
        heading ? ` data-heading="${escapeHtml(heading.trim())}"` : ''
      }>${escapeHtml(label)}</a>`;
    }
  );

  // 5. Tags #tag
  processed = processed.replace(/(^|[\s(])#([a-zA-Zа-яА-ЯёЁ0-9_\-/]+)/g, (match, prefix, tag) => {
    if (/^[0-9a-fA-F]{3,8}$/.test(tag) || /^\d+$/.test(tag)) return match;
    return `${prefix}<a href="#" class="tag-pill" data-tag="#${escapeHtml(tag)}">#${escapeHtml(tag)}</a>`;
  });

  // Restore code spans before marked
  processed = processed.replace(/%%CODE_SPAN_(\d+)%%/g, (_, id) => codeSpans[Number(id)]);

  // Parse Markdown with marked
  marked.setOptions({
    gfm: true,
    breaks: true,
  });

  let html = marked.parse(processed) as string;

  // Restore math blocks
  html = html.replace(/%%MATH_BLOCK_(\d+)%%/g, (_, id) => mathBlocks[Number(id)]);

  // Restore mermaid blocks with raw source encoded in attribute
  html = html.replace(/<div class="mermaid-placeholder" data-mermaid-id="(\d+)"><\/div>/g, (_, id) => {
    const source = mermaidBlocks[Number(id)] ?? '';
    return `<div class="mermaid-container" data-mermaid-source="${encodeURIComponent(source)}"><div class="mermaid-loading">Рендеринг диаграммы Mermaid…</div></div>`;
  });

  // Add IDs to headings for Outline navigation
  html = html.replace(/<h([1-6])>([\s\S]*?)<\/h\1>/g, (_, lvl, inner) => {
    const plain = inner.replace(/<[^>]+>/g, '');
    return `<h${lvl} id="${slugify(plain)}">${inner}</h${lvl}>`;
  });

  // Transform Obsidian Callouts: <blockquote><p>[!type] Title<br>Body</p></blockquote>
  html = html.replace(
    /<blockquote>\s*<p>\[!(note|tip|info|warning|important|danger|quote|example)\]\s*([^\n<]*)(?:<br\s*\/?>)?([\s\S]*?)<\/blockquote>/gi,
    (_, rawType, rawTitle, rest) => {
      const type = rawType.toLowerCase();
      const title = rawTitle.trim() || type.toUpperCase();
      return `<div class="callout callout-${type}"><div class="callout-title">${escapeHtml(
        title
      )}</div><div class="callout-content"><p>${rest}</div></div>`;
    }
  );

  // Make task list checkboxes interactive with sequential index
  let taskIdx = 0;
  html = html.replace(/<input([^>]*?)type="checkbox"([^>]*?)>/gi, (m, before, after) => {
    const checked = /checked/i.test(m) ? 'checked' : '';
    const idx = taskIdx++;
    return `<input type="checkbox" class="task-list-item-checkbox" data-task-index="${idx}" ${checked} />`;
  });

  return html;
}
