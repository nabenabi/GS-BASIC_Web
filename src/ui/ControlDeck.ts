/**
 * GoldStar FC-100 homage control deck:
 * - Immediate system control keys (RUN, LIST, CLS, NEW, CONT, STOP, RESET)
 * - One-key BASIC keyword shortcut bar (inserts keyword at current prompt cursor)
 * - Curated GS-BASIC example program launcher
 */

import { BASIC_EXAMPLES } from '../basic/examples.ts';
import type { RetroTerminal } from '../terminal/RetroTerminal.ts';

interface SystemKey {
  readonly label: string;
  readonly variant?: 'primary' | 'danger';
  readonly action: (terminal: RetroTerminal) => void;
}

interface KeywordShortcut {
  readonly label: string;
  readonly snippet: string;
}

const SYSTEM_KEYS: readonly SystemKey[] = [
  { label: 'RUN', variant: 'primary', action: (t) => void t.runCommand('RUN') },
  { label: 'LIST', action: (t) => void t.runCommand('LIST') },
  { label: 'CLS', action: (t) => void t.runCommand('CLS') },
  { label: 'CONT', action: (t) => void t.runCommand('CONT') },
  { label: 'NEW', action: (t) => void t.runCommand('NEW') },
  { label: 'STOP', variant: 'danger', action: (t) => t.breakExecution() },
  { label: 'RESET', action: (t) => t.reset() },
];

const KEYWORD_SHORTCUTS: readonly KeywordShortcut[] = [
  { label: 'PRINT', snippet: 'PRINT ' },
  { label: 'INPUT', snippet: 'INPUT ' },
  { label: 'LET', snippet: 'LET ' },
  { label: 'IF', snippet: 'IF ' },
  { label: 'THEN', snippet: 'THEN ' },
  { label: 'GOTO', snippet: 'GOTO ' },
  { label: 'GOSUB', snippet: 'GOSUB ' },
  { label: 'RETURN', snippet: 'RETURN' },
  { label: 'FOR', snippet: 'FOR ' },
  { label: 'TO', snippet: 'TO ' },
  { label: 'STEP', snippet: 'STEP ' },
  { label: 'NEXT', snippet: 'NEXT ' },
  { label: 'LOCATE', snippet: 'LOCATE ' },
  { label: 'SCREEN', snippet: 'SCREEN ' },
  { label: 'COLOR', snippet: 'COLOR ' },
  { label: 'PSET', snippet: 'PSET (' },
  { label: 'LINE', snippet: 'LINE (' },
  { label: 'BEEP', snippet: 'BEEP' },
  { label: 'PLAY', snippet: 'PLAY "' },
  { label: 'SOUND', snippet: 'SOUND ' },
];

function createKeyButton(
  label: string,
  className: string,
  onClick: () => void,
  title?: string,
): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = className;
  btn.textContent = label;
  if (title) {
    btn.title = title;
  }
  // Keep focus on the hidden terminal input when clicking keycaps
  btn.addEventListener('mousedown', (e) => {
    e.preventDefault();
  });
  btn.addEventListener('click', onClick);
  return btn;
}

export function mountControlDeck(
  container: HTMLElement,
  terminal: RetroTerminal,
): void {
  const deck = document.createElement('section');
  deck.className = 'control-deck';
  deck.setAttribute('aria-label', 'FC-100 Control Deck');

  // Row 1: System keys
  const sysRow = document.createElement('div');
  sysRow.className = 'deck-row';
  const sysLabel = document.createElement('span');
  sysLabel.className = 'deck-label';
  sysLabel.textContent = 'SYSTEM';
  const sysKeys = document.createElement('div');
  sysKeys.className = 'key-group';

  for (const key of SYSTEM_KEYS) {
    const variantClass = key.variant ? ` keycap--${key.variant}` : '';
    sysKeys.appendChild(
      createKeyButton(key.label, `keycap keycap--sys${variantClass}`, () => {
        key.action(terminal);
      }),
    );
  }
  sysRow.append(sysLabel, sysKeys);

  // Row 2: One-key BASIC keyword shortcuts
  const kwRow = document.createElement('div');
  kwRow.className = 'deck-row';
  const kwLabel = document.createElement('span');
  kwLabel.className = 'deck-label';
  kwLabel.textContent = 'ONE-KEY';
  const kwKeys = document.createElement('div');
  kwKeys.className = 'key-group';

  for (const kw of KEYWORD_SHORTCUTS) {
    kwKeys.appendChild(
      createKeyButton(
        kw.label,
        'keycap keycap--kw',
        () => {
          terminal.insertText(kw.snippet);
        },
        `${kw.label} 입력`,
      ),
    );
  }
  kwRow.append(kwLabel, kwKeys);

  // Row 3: Example program presets
  const exRow = document.createElement('div');
  exRow.className = 'deck-row';
  const exLabel = document.createElement('span');
  exLabel.className = 'deck-label';
  exLabel.textContent = 'EXAMPLES';
  const exKeys = document.createElement('div');
  exKeys.className = 'key-group';

  for (const ex of BASIC_EXAMPLES) {
    exKeys.appendChild(
      createKeyButton(
        ex.label,
        'keycap keycap--example',
        () => {
          void terminal.loadProgram(ex.lines, true);
        },
        ex.description,
      ),
    );
  }
  exRow.append(exLabel, exKeys);

  deck.append(sysRow, kwRow, exRow);
  container.appendChild(deck);
}
