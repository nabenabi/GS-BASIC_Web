import './style.css';
import { RetroAudio } from './audio/RetroAudio.ts';
import { RetroScreen } from './display/RetroScreen.ts';
import { RetroTerminal } from './terminal/RetroTerminal.ts';

const app = document.querySelector<HTMLDivElement>('#app');

if (app) {
  app.innerHTML = `
    <main class="monitor">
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
    </main>
  `;

  const bezel = document.querySelector<HTMLDivElement>('#crt-bezel');
  const canvas = document.querySelector<HTMLCanvasElement>('#retro-canvas');
  const input = document.querySelector<HTMLInputElement>('#terminal-input');

  if (bezel && canvas && input) {
    const screen = new RetroScreen(canvas);
    const audio = new RetroAudio();
    const terminal = new RetroTerminal(screen, audio, bezel, input);
    terminal.boot();
  }
}
