import './style.css';
import { RetroScreen } from './display/RetroScreen.ts';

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
    screen.println('GS-BASIC V1.0 By Microsoft(c)');
    screen.println('15237 Bytes user memory');
    screen.println('Ready');
    screen.startCursorBlink();
  }
}
