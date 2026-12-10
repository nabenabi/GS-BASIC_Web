import './style.css';

const app = document.querySelector<HTMLDivElement>('#app');

if (app) {
  app.innerHTML = `
    <main class="screen">
      <pre class="boot-text">GS-BASIC V1.0 By Microsoft
Ok</pre>
    </main>
  `;
}
