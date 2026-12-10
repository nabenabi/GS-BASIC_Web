import './style.css';
import { DEFAULT_PALETTE, RetroScreen } from './display/RetroScreen.ts';

const app = document.querySelector<HTMLDivElement>('#app');

if (app) {
  app.innerHTML = `
    <main class="monitor">
      <div class="crt-bezel">
        <canvas id="retro-canvas" class="crt-canvas" aria-label="GS-BASIC V1.0 Display"></canvas>
        <div class="crt-scanlines" aria-hidden="true"></div>
      </div>
    </main>
  `;

  const canvas = document.querySelector<HTMLCanvasElement>('#retro-canvas');
  if (canvas) {
    const screen = new RetroScreen(canvas);
    screen.println('GS-BASIC V1.0 By Microsoft', DEFAULT_PALETTE.accent);
    screen.println('GoldStar FC-100 (금성 패미콤)', DEFAULT_PALETTE.foreground);
    screen.println('16384 Bytes free', DEFAULT_PALETTE.dim);
    screen.println('');
    screen.println('Ok', DEFAULT_PALETTE.foreground);
    screen.startCursorBlink();
  }
}
