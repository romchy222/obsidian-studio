import type { KairosState } from './types';
import type { VaultFile } from '../types';

export interface KairosDesktopBridge {
  isDesktop: boolean;
  getDataDir: () => Promise<string>;
  chooseDataDir: () => Promise<string | null>;
  loadState: () => Promise<KairosState | null>;
  saveState: (state: KairosState) => Promise<boolean>;
  loadVaultFiles: () => Promise<VaultFile[]>;
  saveVaultFile: (relPath: string, content: string) => Promise<boolean>;
  deleteVaultFile: (relPath: string) => Promise<boolean>;
  notify: (title: string, body: string) => Promise<void>;
}

declare global {
  interface Window {
    kairosDesktop?: KairosDesktopBridge;
  }
}

export function getDesktopBridge(): KairosDesktopBridge | null {
  return typeof window !== 'undefined' && window.kairosDesktop?.isDesktop
    ? window.kairosDesktop
    : null;
}
