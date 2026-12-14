/**
 * Locale ('ko' | 'ja') and authentic hardware profile manager:
 * - ko: GoldStar FAMICOM FC-100 (GS-BASIC V1.0 By Microsoft(c))
 * - ja: SANYO PHC-25 (PHC-25 SANYO BASIC V1.3)
 */

import { resolveLocaleFromPath } from '../router/machineRouter.ts';

export type Locale = 'ko' | 'ja';

export interface MachineProfile {
  readonly locale: Locale;
  readonly routePath: string;
  readonly canonicalUrl: string;
  readonly brand: string;
  readonly brandAccent: string;
  readonly model: string;
  readonly rom: string;
  readonly bootLines: readonly string[];
  readonly pageTitle: string;
  readonly helpTitle: string;
  readonly helpButtonTitle: string;
  readonly helpCloseLabel: string;
  readonly insertTitleSuffix: string;
  readonly switchTooltip: string;
}

export const MACHINE_PROFILES: Record<Locale, MachineProfile> = {
  ko: {
    locale: 'ko',
    routePath: '/',
    canonicalUrl: 'https://gs-basic.nabenabi.com/',
    brand: 'GoldStar',
    brandAccent: '#e45735',
    model: 'FAMICOM FC-100',
    rom: 'GS-BASIC V1.0',
    bootLines: [
      'GS-BASIC V1.0 By Microsoft(c)',
      '15237 Bytes user memory',
      'Ready',
    ],
    pageTitle: 'GS-BASIC Web — GoldStar FC-100',
    helpTitle: 'GS-BASIC V1.0 명령어 사용 방법',
    helpButtonTitle: 'GS-BASIC 명령어 사용 방법',
    helpCloseLabel: '도움말 닫기',
    insertTitleSuffix: ' 입력',
    switchTooltip: 'SANYO PHC-25 (日本語) 모드로 전환',
  },
  ja: {
    locale: 'ja',
    routePath: '/phc-25',
    canonicalUrl: 'https://gs-basic.nabenabi.com/phc-25',
    brand: 'SANYO',
    brandAccent: '#e63b2e',
    model: 'PHC-25',
    rom: 'SANYO BASIC V1.3',
    bootLines: [
      'PHC-25 SANYO BASIC V1.3',
      '14265 Bytes user memory',
      'Ready',
    ],
    pageTitle: 'SANYO BASIC Web — PHC-25',
    helpTitle: 'SANYO BASIC V1.3 コマンドリファレンス',
    helpButtonTitle: 'コマンドヘルプを開く',
    helpCloseLabel: 'ヘルプを閉じる',
    insertTitleSuffix: ' を入力',
    switchTooltip: 'GoldStar FC-100 (한국어) モードへ切替',
  },
};

const STORAGE_KEY = 'gs-basic-locale';

type LocaleListener = (locale: Locale) => void;

class LocaleStore {
  private current: Locale = this.loadInitial();
  private readonly listeners = new Set<LocaleListener>();

  private loadInitial(): Locale {
    if (typeof window === 'undefined') return 'ko';
    return resolveLocaleFromPath(window.location.pathname) ?? 'ko';
  }

  get(): Locale {
    return this.current;
  }

  getProfile(): MachineProfile {
    return MACHINE_PROFILES[this.current];
  }

  set(next: Locale): void {
    if (this.current === next) return;
    this.current = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
    for (const listener of this.listeners) {
      listener(next);
    }
  }

  toggle(): Locale {
    const next: Locale = this.current === 'ko' ? 'ja' : 'ko';
    this.set(next);
    return next;
  }

  subscribe(listener: LocaleListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const localeStore = new LocaleStore();
