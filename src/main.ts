import './style.css';
import { RetroAudio } from './audio/RetroAudio.ts';
import { RetroScreen } from './display/RetroScreen.ts';
import { localeStore, MACHINE_PROFILES, type Locale } from './i18n/locale.ts';
import {
  navigateToLocale,
  normalizeInitialUrl,
  subscribePopState,
} from './router/machineRouter.ts';
import { RetroTerminal } from './terminal/RetroTerminal.ts';
import { mountControlDeck } from './ui/ControlDeck.ts';
import { createHelpModal } from './ui/HelpModal.ts';
import { mountSiteLogo } from './ui/SiteLogo.ts';

const app = document.querySelector<HTMLDivElement>('#app');

if (app) {
  app.innerHTML = `
    <div class="page-shell">
      <div class="top-bar">
        <div id="logo-mount"></div>
        <nav class="machine-nav" aria-label="Machine Edition">
          <a class="machine-tab" href="/" data-route-locale="ko">
            <span class="machine-tab-dot machine-tab-dot--ko" aria-hidden="true"></span>
            <span class="machine-tab-name">GoldStar FC-100</span>
            <span class="machine-tab-tag">KR</span>
          </a>
          <a class="machine-tab" href="/phc-25" data-route-locale="ja">
            <span class="machine-tab-dot machine-tab-dot--ja" aria-hidden="true"></span>
            <span class="machine-tab-name">SANYO PHC-25</span>
            <span class="machine-tab-tag">JP</span>
          </a>
        </nav>
      </div>
      <div class="workspace">
        <main class="monitor" id="monitor">
          <header class="hardware-badge">
            <span class="badge-brand" id="badge-brand">GoldStar</span>
            <span class="badge-model" id="badge-model">FAMICOM FC-100</span>
            <span class="badge-rom" id="badge-rom">GS-BASIC V1.0</span>
          </header>
          <div class="crt-bezel" id="crt-bezel">
            <canvas id="retro-canvas" class="crt-canvas" aria-label="BASIC Display"></canvas>
            <div class="crt-scanlines" aria-hidden="true"></div>
            <input
              id="terminal-input"
              class="terminal-input"
              type="text"
              autocomplete="off"
              autocorrect="off"
              autocapitalize="off"
              spellcheck="false"
              aria-label="BASIC Command Input"
            />
          </div>
          <div id="deck-mount"></div>
        </main>
        <aside class="side-actions" aria-label="Quick Actions">
          <button
            id="help-button"
            class="side-btn side-btn--help"
            type="button"
            title="GS-BASIC 명령어 사용 방법"
            aria-label="명령어 사용 방법 열기"
          >?</button>
          <button
            id="locale-button"
            class="side-btn side-btn--locale"
            type="button"
            title="SANYO PHC-25 (日本語) 모드로 전환"
            aria-label="언어 및 기종 전환 (KR / JP)"
          >KR</button>
        </aside>
      </div>
      <footer class="site-footer">
        Dev by <a class="footer-link" href="https://nabenabi.com" target="_blank" rel="noopener noreferrer">Nabenabi</a>
      </footer>
    </div>
  `;

  const logoMount = document.querySelector<HTMLDivElement>('#logo-mount');
  const bezel = document.querySelector<HTMLDivElement>('#crt-bezel');
  const canvas = document.querySelector<HTMLCanvasElement>('#retro-canvas');
  const input = document.querySelector<HTMLInputElement>('#terminal-input');
  const deckMount = document.querySelector<HTMLDivElement>('#deck-mount');
  const helpButton = document.querySelector<HTMLButtonElement>('#help-button');
  const localeButton = document.querySelector<HTMLButtonElement>('#locale-button');
  const brandEl = document.querySelector<HTMLSpanElement>('#badge-brand');
  const modelEl = document.querySelector<HTMLSpanElement>('#badge-model');
  const romEl = document.querySelector<HTMLSpanElement>('#badge-rom');
  const routeTabs = document.querySelectorAll<HTMLAnchorElement>('.machine-tab');
  const canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');

  if (bezel && canvas && input && deckMount) {
    const initialLocale = localeStore.get();
    normalizeInitialUrl(initialLocale);

    const screen = new RetroScreen(canvas);
    const audio = new RetroAudio();
    const terminal = new RetroTerminal(screen, audio, bezel, canvas, input);
    const deck = mountControlDeck(deckMount, terminal);
    const siteLogo = logoMount
      ? mountSiteLogo(logoMount, initialLocale, {
          onBoop: () => {
            if (!terminal.interpreter.isRunning()) {
              void audio.play(['T190O5L32CEG>C8']);
            }
            terminal.focus();
          },
        })
      : null;

    const helpModal = createHelpModal(app, {
      onClose: () => {
        terminal.focus();
      },
      onLoadLesson: (lines, autoRun) => {
        void terminal.loadProgram(lines, autoRun);
      },
    });

    const applyLocale = (locale: Locale, reboot: boolean): void => {
      const profile = MACHINE_PROFILES[locale];
      document.documentElement.lang = locale;
      document.title = profile.pageTitle;
      if (canonicalLink) {
        canonicalLink.href = profile.canonicalUrl;
      }

      if (brandEl) {
        brandEl.textContent = profile.brand;
        brandEl.style.color = profile.brandAccent;
      }
      if (modelEl) modelEl.textContent = profile.model;
      if (romEl) romEl.textContent = profile.rom;

      if (helpButton) {
        helpButton.title = profile.helpButtonTitle;
        helpButton.setAttribute('aria-label', profile.helpButtonTitle);
      }
      if (localeButton) {
        localeButton.textContent = locale === 'ko' ? 'KR' : 'JP';
        localeButton.title = profile.switchTooltip;
        localeButton.dataset.locale = locale;
      }

      routeTabs.forEach((tab) => {
        const isActive = tab.dataset.routeLocale === locale;
        tab.classList.toggle('machine-tab--active', isActive);
        tab.setAttribute('aria-current', isActive ? 'page' : 'false');
      });

      deck.setLocale(locale);
      helpModal.setLocale(locale);
      siteLogo?.setLocale(locale);

      if (reboot) {
        terminal.reset();
      }
    };

    const switchMachineRoute = (target: Locale): void => {
      if (localeStore.get() === target) {
        terminal.focus();
        return;
      }
      navigateToLocale(target);
      localeStore.set(target);
    };

    routeTabs.forEach((tab) => {
      tab.addEventListener('mousedown', (e) => {
        if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
          e.preventDefault();
        }
      });
      tab.addEventListener('click', (e) => {
        // Allow native new-tab behavior on modifier / middle clicks
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
          return;
        }
        e.preventDefault();
        const target = tab.dataset.routeLocale === 'ja' ? 'ja' : 'ko';
        switchMachineRoute(target);
      });
    });

    helpButton?.addEventListener('click', () => {
      helpModal.toggle();
    });

    localeButton?.addEventListener('mousedown', (e) => {
      e.preventDefault();
    });

    localeButton?.addEventListener('click', () => {
      const next: Locale = localeStore.get() === 'ko' ? 'ja' : 'ko';
      switchMachineRoute(next);
    });

    subscribePopState((nextLocale) => {
      localeStore.set(nextLocale);
    });

    localeStore.subscribe((nextLocale) => {
      applyLocale(nextLocale, true);
    });

    applyLocale(initialLocale, false);
    terminal.boot();
  }
}
