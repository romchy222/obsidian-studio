import React, { useEffect, useRef } from 'react';
import { EditorState, Compartment, RangeSetBuilder } from '@codemirror/state';
import {
  Decoration,
  EditorView,
  ViewPlugin,
  keymap,
  lineNumbers,
  highlightActiveLine,
  type DecorationSet,
  type ViewUpdate,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { languages } from '@codemirror/language-data';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { autocompletion, type CompletionContext } from '@codemirror/autocomplete';
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search';
import type { VaultFile } from '../types';

interface CodeMirrorEditorProps {
  value: string;
  onChange: (value: string) => void;
  files: VaultFile[];
  allTags: string[];
  fontSize: number;
  readableLineLength: boolean;
  showLineNumbers: boolean;
  theme: 'dark' | 'light';
  scrollToLine?: { line: number; nonce: number } | null;
  onOpenWikiLink: (target: string) => void;
}

const obsidianHighlightStyle = HighlightStyle.define([
  { tag: t.heading1, fontSize: '1.65em', fontWeight: '700', lineHeight: '1.3' },
  { tag: t.heading2, fontSize: '1.38em', fontWeight: '700', lineHeight: '1.35' },
  { tag: t.heading3, fontSize: '1.18em', fontWeight: '600' },
  { tag: [t.heading4, t.heading5, t.heading6], fontWeight: '600' },
  { tag: t.strong, fontWeight: '700' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strikethrough, textDecoration: 'line-through', opacity: '0.7' },
  { tag: t.link, color: 'var(--text-accent)', textDecoration: 'underline' },
  { tag: t.url, color: 'var(--text-accent)' },
  { tag: t.monospace, fontFamily: "'JetBrains Mono', monospace", fontSize: '0.9em', color: '#e09f5a' },
  { tag: t.quote, color: 'var(--text-muted)', fontStyle: 'italic' },
  { tag: t.meta, color: 'var(--text-faint)' },
  { tag: t.processingInstruction, color: 'var(--text-faint)' },
  { tag: t.keyword, color: '#c678dd' },
  { tag: t.string, color: '#98c379' },
  { tag: t.number, color: '#d19a66' },
  { tag: t.comment, color: 'var(--text-faint)', fontStyle: 'italic' },
]);

/** Highlight [[wikilinks]] and #tags inside CodeMirror 6 */
const wikilinkDeco = Decoration.mark({ class: 'cm-wikilink' });
const tagDeco = Decoration.mark({ class: 'cm-tag-token' });

function buildObsidianDecorations(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const matches: Array<{ from: number; to: number; deco: Decoration }> = [];

  for (const { from, to } of view.visibleRanges) {
    const text = view.state.doc.sliceString(from, to);

    const wikiRegex = /\[\[[^\]\n]+\]\]/g;
    let m: RegExpExecArray | null;
    while ((m = wikiRegex.exec(text)) !== null) {
      matches.push({ from: from + m.index, to: from + m.index + m[0].length, deco: wikilinkDeco });
    }

    const tagRegex = /(?:^|[\s(])(#[a-zA-Zа-яА-ЯёЁ0-9_\-/]+)/g;
    while ((m = tagRegex.exec(text)) !== null) {
      const tagStr = m[1];
      const raw = tagStr.slice(1);
      if (/^[0-9a-fA-F]{3,8}$/.test(raw) || /^\d+$/.test(raw)) continue;
      const startOffset = m[0].indexOf(tagStr);
      const start = from + m.index + startOffset;
      matches.push({ from: start, to: start + tagStr.length, deco: tagDeco });
    }
  }

  matches.sort((a, b) => a.from - b.from || a.to - b.to);
  let lastEnd = -1;
  for (const item of matches) {
    if (item.from >= lastEnd) {
      builder.add(item.from, item.to, item.deco);
      lastEnd = item.to;
    }
  }
  return builder.finish();
}

const obsidianInlineHighlighter = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = buildObsidianDecorations(view);
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = buildObsidianDecorations(update.view);
      }
    }
  },
  {
    decorations: (v) => v.decorations,
  }
);

export const CodeMirrorEditor: React.FC<CodeMirrorEditorProps> = ({
  value,
  onChange,
  files,
  allTags,
  fontSize,
  readableLineLength,
  showLineNumbers,
  theme,
  scrollToLine,
  onOpenWikiLink,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const filesRef = useRef(files);
  const tagsRef = useRef(allTags);
  const onChangeRef = useRef(onChange);
  const onOpenWikiLinkRef = useRef(onOpenWikiLink);
  const lineNumbersComp = useRef(new Compartment());
  const fontSizeComp = useRef(new Compartment());
  const externalValueRef = useRef(value);

  filesRef.current = files;
  tagsRef.current = allTags;
  onChangeRef.current = onChange;
  onOpenWikiLinkRef.current = onOpenWikiLink;

  useEffect(() => {
    if (!hostRef.current) return;

    const wikiCompletion = (context: CompletionContext) => {
      // Match [[...
      const wikiBefore = context.matchBefore(/\[\[[^\]\n]*/);
      if (wikiBefore) {
        const query = wikiBefore.text.slice(2).toLowerCase();
        const options = filesRef.current
          .filter((f) => f.basename.toLowerCase().includes(query) || f.path.toLowerCase().includes(query))
          .slice(0, 25)
          .map((f) => ({
            label: f.type === 'canvas' ? f.name : f.basename,
            detail: f.folder || 'корень',
            apply: (f.type === 'canvas' ? f.name : f.basename) + ']]',
          }));
        return {
          from: wikiBefore.from + 2,
          options,
        };
      }

      // Match #tag
      const tagBefore = context.matchBefore(/#[a-zA-Zа-яА-ЯёЁ0-9_\-/]*/);
      if (tagBefore && (tagBefore.text.length > 1 || context.explicit)) {
        const query = tagBefore.text.toLowerCase();
        const options = tagsRef.current
          .filter((tag) => tag.toLowerCase().includes(query))
          .slice(0, 20)
          .map((tag) => ({
            label: tag,
            type: 'keyword',
          }));
        return {
          from: tagBefore.from,
          options,
        };
      }

      return null;
    };

    const state = EditorState.create({
      doc: value,
      extensions: [
        history(),
        highlightActiveLine(),
        highlightSelectionMatches(),
        EditorView.lineWrapping,
        markdown({ base: markdownLanguage, codeLanguages: languages }),
        syntaxHighlighting(obsidianHighlightStyle),
        obsidianInlineHighlighter,
        autocompletion({ override: [wikiCompletion], activateOnTyping: true }),
        lineNumbersComp.current.of(showLineNumbers ? lineNumbers() : []),
        fontSizeComp.current.of(
          EditorView.theme({
            '&': { fontSize: `${fontSize}px` },
          })
        ),
        keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            const next = update.state.doc.toString();
            externalValueRef.current = next;
            onChangeRef.current(next);
          }
        }),
        EditorView.domEventHandlers({
          mousedown(event, view) {
            if (!(event.ctrlKey || event.metaKey)) return false;
            const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
            if (pos == null) return false;
            const line = view.state.doc.lineAt(pos);
            const relPos = pos - line.from;
            const regex = /\[\[([^\]|#]+?)(?:#[^\]|]+?)?(?:\|[^\]]+?)?\]\]/g;
            let m: RegExpExecArray | null;
            while ((m = regex.exec(line.text)) !== null) {
              if (relPos >= m.index && relPos <= m.index + m[0].length) {
                event.preventDefault();
                onOpenWikiLinkRef.current(m[1].trim());
                return true;
              }
            }
            return false;
          },
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: hostRef.current,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  // Sync external document changes (e.g., switching tabs or toggling checkbox in preview)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    if (value !== view.state.doc.toString()) {
      externalValueRef.current = value;
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: value },
      });
    }
  }, [value]);

  // Update line numbers & font size dynamically
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: [
        lineNumbersComp.current.reconfigure(showLineNumbers ? lineNumbers() : []),
        fontSizeComp.current.reconfigure(
          EditorView.theme({
            '&': { fontSize: `${fontSize}px` },
          })
        ),
      ],
    });
  }, [showLineNumbers, fontSize, theme]);

  // Scroll to line when Outline or Backlink is clicked
  useEffect(() => {
    if (!scrollToLine || !viewRef.current) return;
    const view = viewRef.current;
    const clampedLine = Math.max(1, Math.min(scrollToLine.line, view.state.doc.lines));
    const lineInfo = view.state.doc.line(clampedLine);
    view.dispatch({
      selection: { anchor: lineInfo.from },
      effects: EditorView.scrollIntoView(lineInfo.from, { y: 'center' }),
    });
  }, [scrollToLine]);

  return (
    <div
      ref={hostRef}
      className={`obs-cm-wrapper ${readableLineLength ? 'is-readable' : ''}`}
      title="Ctrl+Click по [[ссылке]] для перехода"
    />
  );
};
