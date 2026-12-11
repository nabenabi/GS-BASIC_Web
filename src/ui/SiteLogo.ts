/**
 * Playful interactive 8-bit pixel-art site logo header.
 * Features the GoldStar CRT mascot with animated sparkling star,
 * winking expression on click, retro speech bubble, and 8-bit PSG chime.
 */

import type { Locale } from '../i18n/locale.ts';

export interface SiteLogoOptions {
  readonly onBoop?: () => void;
}

export interface SiteLogoHandle {
  setLocale(locale: Locale): void;
}

const QUIPS: Record<Locale, readonly string[]> = {
  ko: ['Ready!', '1983 FC-100!', '8-BIT POWER!', 'PLAY MML!', '금성 패미콤!'],
  ja: ['Ready!', '1982 PHC-25!', '8-BIT POWER!', 'PLAY MML!', 'サンヨー!'],
};

const BRAND_TEXT: Record<Locale, { title: string; subtitle: string; hint: string }> = {
  ko: {
    title: 'GS-BASIC',
    subtitle: '1983 GoldStar FC-100 Web Interpreter',
    hint: '클릭해 보세요!',
  },
  ja: {
    title: 'SANYO BASIC',
    subtitle: '1982 SANYO PHC-25 Web Interpreter',
    hint: 'クリックしてみて！',
  },
};

function createMascotSvg(): string {
  return `
    <svg class="logo-svg" viewBox="0 0 16 16" width="44" height="44" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="2" y="1" width="11" height="9" fill="#181b1f" />
      <rect x="1" y="2" width="13" height="7" fill="#181b1f" />
      <rect x="2" y="2" width="11" height="7" fill="#3b4149" />
      <rect x="2" y="2" width="11" height="1" fill="#545c66" />
      <rect x="3" y="3" width="9" height="5" fill="#0a1e13" />
      <g class="mascot-face mascot-face--idle">
        <rect x="4" y="4" width="1" height="2" fill="#c0ff8c" />
        <rect x="5" y="4" width="1" height="1" fill="#c0ff8c" />
        <rect x="10" y="4" width="1" height="2" fill="#c0ff8c" />
        <rect x="9" y="4" width="1" height="1" fill="#c0ff8c" />
        <rect x="6" y="6" width="3" height="1" fill="#c0ff8c" />
      </g>
      <g class="mascot-face mascot-face--wink">
        <rect x="4" y="4" width="1" height="1" fill="#c0ff8c" />
        <rect x="5" y="5" width="1" height="1" fill="#c0ff8c" />
        <rect x="4" y="6" width="1" height="1" fill="#c0ff8c" />
        <rect x="9" y="5" width="2" height="1" fill="#c0ff8c" />
        <rect x="6" y="6" width="3" height="1" fill="#ffe29a" />
      </g>
      <rect x="11" y="8" width="1" height="1" fill="#ff5e42" />
      <rect x="5" y="10" width="5" height="1" fill="#25292e" />
      <rect x="1" y="11" width="13" height="4" fill="#181b1f" />
      <rect x="2" y="12" width="11" height="2" fill="#3b4149" />
      <rect x="3" y="12" width="2" height="1" fill="#e86f30" />
      <rect x="6" y="12" width="6" height="1" fill="#cfd6de" />
      <rect x="3" y="13" width="9" height="1" fill="#8f98a2" />
      <g class="mascot-star">
        <rect x="13" y="0" width="1" height="5" fill="#ffd24c" />
        <rect x="11" y="2" width="5" height="1" fill="#ffd24c" />
        <rect x="12" y="1" width="3" height="3" fill="#ffae2b" />
        <rect x="13" y="2" width="1" height="1" fill="#fff7cc" />
      </g>
    </svg>
  `;
}

export function mountSiteLogo(
  container: HTMLElement,
  initialLocale: Locale,
  options: SiteLogoOptions = {},
): SiteLogoHandle {
  let locale: Locale = initialLocale;
  let quipIdx = 0;
  let winkTimer: number | null = null;

  const header = document.createElement('header');
  header.className = 'site-logo';

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'logo-btn';
  button.innerHTML = createMascotSvg();

  const textWrap = document.createElement('div');
  textWrap.className = 'logo-wordmark';

  const titleRow = document.createElement('div');
  titleRow.className = 'logo-title-row';

  const titleEl = document.createElement('h1');
  titleEl.className = 'logo-title';

  const webPill = document.createElement('span');
  webPill.className = 'logo-pill';
  webPill.textContent = 'WEB';

  const bubble = document.createElement('span');
  bubble.className = 'logo-bubble';
  bubble.hidden = true;

  titleRow.append(titleEl, webPill, bubble);

  const subEl = document.createElement('p');
  subEl.className = 'logo-subtitle';

  textWrap.append(titleRow, subEl);
  button.appendChild(textWrap);
  header.appendChild(button);
  container.appendChild(header);

  const applyLocale = (next: Locale): void => {
    locale = next;
    const copy = BRAND_TEXT[locale];
    titleEl.textContent = copy.title;
    subEl.textContent = copy.subtitle;
    button.title = copy.hint;
  };

  button.addEventListener('mousedown', (e) => {
    e.preventDefault();
  });

  button.addEventListener('click', () => {
    const list = QUIPS[locale];
    bubble.textContent = list[quipIdx % list.length];
    quipIdx++;
    bubble.hidden = false;
    button.classList.add('logo-btn--winking');

    options.onBoop?.();

    if (winkTimer !== null) {
      window.clearTimeout(winkTimer);
    }
    winkTimer = window.setTimeout(() => {
      button.classList.remove('logo-btn--winking');
      bubble.hidden = true;
      winkTimer = null;
    }, 1100);
  });

  applyLocale(initialLocale);

  return {
    setLocale: applyLocale,
  };
}
