import './style.css';
import { RetroAudio } from './audio/RetroAudio.ts';
import { RetroScreen } from './display/RetroScreen.ts';
import { RetroTerminal } from './terminal/RetroTerminal.ts';
import { mountControlDeck } from './ui/ControlDeck.ts';
import { createHelpModal } from './ui/HelpModal.ts';

const app = document.querySelector<HTMLDivElement>('#app');

if (app) {
  app.innerHTML = `
    <div class="workspace">
      <main class="monitor" id="monitor">
        <header class="hardware-badge">
          <span class="badge-brand">GoldStar</span>
          <span class="badge-model">FAMICOM FC-100</span>
          <span class="badge-rom">GS-BASIC V1.0</span>
        </header>
        <div class="crt-bezel" id="crt-bezel">
          <canvas id="retro-canvas" class="crt-canvas" aria-label="GS-BASIC V1.0 Display"></canvas>
          <div class="crt-scanlines" aria-hidden="true"></div>
          <input
            id="terminal-input"
            class="terminal-input"
            type="text"
            autocomplete="off"
            autocorrect="off"
            autocapitalize="off"
            spellcheck="false"
            aria-label="GS-BASIC Command Input"
          />
        </div>
        <div id="deck-mount"></div>
      </main>
      <button
        id="help-button"
        class="help-trigger"
        type="button"
        title="GS-BASIC 명령어 사용 방법"
        aria-label="GS-BASIC 명령어 사용 방법 열기"
      >?</button>
    </div>
  `;

  const bezel = document.querySelector<HTMLDivElement>('#crt-bezel');
  const canvas = document.querySelector<HTMLCanvasElement>('#retro-canvas');
  const input = document.querySelector<HTMLInputElement>('#terminal-input');
  const deckMount = document.querySelector<HTMLDivElement>('#deck-mount');
  const helpButton = document.querySelector<HTMLButtonElement>('#help-button');

  if (bezel && canvas && input && deckMount) {
    const screen = new RetroScreen(canvas);
    const audio = new RetroAudio();
    const terminal = new RetroTerminal(screen, audio, bezel, canvas, input);
    mountControlDeck(deckMount, terminal);

    const helpModal = createHelpModal(app, () => {
      terminal.focus();
    });

    helpButton?.addEventListener('click', () => {
      helpModal.toggle();
    });

    terminal.boot();
  }
}
