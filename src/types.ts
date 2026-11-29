export type FileType = 'md' | 'canvas';

export interface VaultFile {
  /** Relative path using forward slashes, e.g. "01 - Проекты/Идея.md" */
  path: string;
  /** File name with extension, e.g. "Идея.md" */
  name: string;
  /** Basename without extension, e.g. "Идея" */
  basename: string;
  /** Parent folder path, e.g. "01 - Проекты" or "" for root */
  folder: string;
  type: FileType;
  content: string;
  updatedAt: number;
}

export interface CanvasNode {
  id: string;
  type: 'text' | 'file' | 'group';
  x: number;
  y: number;
  width: number;
  height: number;
  text?: string;
  file?: string;
  label?: string;
  color?: string; // '1'..'6' or hex
}

export type CanvasSide = 'top' | 'right' | 'bottom' | 'left';

export interface CanvasEdge {
  id: string;
  fromNode: string;
  fromSide: CanvasSide;
  toNode: string;
  toSide: CanvasSide;
  label?: string;
  color?: string;
}

export interface CanvasData {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
}

export type ViewMode = 'source' | 'split' | 'reading';

export type TabKind = 'file' | 'graph';

export interface TabItem {
  id: string;
  kind: TabKind;
  /** For kind === 'file' */
  filePath?: string;
  title: string;
  viewMode: ViewMode;
}

export interface PaneState {
  id: string;
  tabs: TabItem[];
  activeTabId: string | null;
}

export interface HeadingItem {
  level: number;
  text: string;
  line: number;
  slug: string;
}

export interface WikiLinkMatch {
  raw: string;
  target: string;
  heading?: string;
  alias?: string;
  line: number;
  context: string;
}

export interface BacklinkEntry {
  sourcePath: string;
  sourceName: string;
  line: number;
  context: string;
}

export interface GraphGroup {
  id: string;
  query: string;
  color: string;
}

export interface GraphSettings {
  search: string;
  showTags: boolean;
  showOrphans: boolean;
  showUnresolved: boolean;
  showArrows: boolean;
  nodeSize: number;
  linkThickness: number;
  textFadeThreshold: number;
  centerForce: number;
  repelForce: number;
  linkForce: number;
  linkDistance: number;
  groups: GraphGroup[];
}

export interface AppSettings {
  theme: 'dark' | 'light';
  accentColor: string;
  fontSize: number;
  readableLineLength: boolean;
  showLineNumbers: boolean;
  defaultViewMode: ViewMode;
  vaultName: string;
}

export type LeftSidebarTab = 'files' | 'search' | 'tags' | 'bookmarks';
export type RightSidebarTab = 'backlinks' | 'outgoing' | 'outline' | 'local-graph';

export interface CommandItem {
  id: string;
  name: string;
  category: string;
  shortcut?: string;
  action: () => void;
}
