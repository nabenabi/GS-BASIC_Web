/**
 * Interactive retro BASIC textbook modal with chapter navigation,
 * structured command explanations, and one-click runnable lessons
 * for both Korean (GoldStar FC-100) and Japanese (SANYO PHC-25).
 */

import { localeStore, MACHINE_PROFILES, type Locale } from '../i18n/locale.ts';
import { TEXTBOOK_CHAPTERS, TEXTBOOK_UI } from './textbookData.ts';

export interface HelpModalOptions {
  readonly onClose?: () => void;
  readonly onLoadLesson?: (lines: readonly string[], autoRun: boolean) => void;
}

export interface HelpModalController {
  open(): void;
  close(): void;
  toggle(): void;
  isOpen(): boolean;
  setLocale(locale: Locale): void;
}

export function createHelpModal(
  mountParent: HTMLElement,
  options: HelpModalOptions = {},
): HelpModalController {
  let currentLocale: Locale = localeStore.get();
  let activeChapterIndex = 0;

  const backdrop = document.createElement('div');
  backdrop.className = 'help-backdrop';
  backdrop.hidden = true;
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-labelledby', 'help-modal-title');

  const dialog = document.createElement('div');
  dialog.className = 'help-dialog help-dialog--textbook';

  // Header
  const header = document.createElement('div');
  header.className = 'help-header';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'help-title-wrap';

  const title = document.createElement('h2');
  title.id = 'help-modal-title';
  title.className = 'help-title';

  const subtitle = document.createElement('p');
  subtitle.className = 'help-subtitle';

  titleWrap.append(title, subtitle);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'help-close';
  closeBtn.textContent = '×';

  header.append(titleWrap, closeBtn);

  // Chapter navigation tabs
  const nav = document.createElement('nav');
  nav.className = 'textbook-tabs';
  nav.setAttribute('aria-label', 'Chapters');

  // Scrollable page body
  const body = document.createElement('div');
  body.className = 'help-body textbook-body';

  // Footer pagination bar
  const footer = document.createElement('div');
  footer.className = 'textbook-footer';

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'textbook-nav-btn';

  const pageIndicator = document.createElement('span');
  pageIndicator.className = 'textbook-page-num';

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'textbook-nav-btn';

  footer.append(prevBtn, pageIndicator, nextBtn);

  dialog.append(header, nav, body, footer);
  backdrop.appendChild(dialog);
  mountParent.appendChild(backdrop);

  const close = (): void => {
    if (backdrop.hidden) return;
    backdrop.hidden = true;
    options.onClose?.();
  };

  const render = (): void => {
    const profile = MACHINE_PROFILES[currentLocale];
    const ui = TEXTBOOK_UI[currentLocale];
    const chapters = TEXTBOOK_CHAPTERS[currentLocale];

    if (activeChapterIndex >= chapters.length) {
      activeChapterIndex = 0;
    }

    title.textContent = ui.bookTitle;
    subtitle.textContent = ui.bookSubtitle;
    closeBtn.setAttribute('aria-label', profile.helpCloseLabel);

    // Render tabs
    nav.innerHTML = '';
    chapters.forEach((ch, idx) => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className =
        idx === activeChapterIndex
          ? 'textbook-tab textbook-tab--active'
          : 'textbook-tab';
      tab.textContent = ch.tabLabel;
      tab.setAttribute('aria-current', idx === activeChapterIndex ? 'page' : 'false');
      tab.addEventListener('click', () => {
        activeChapterIndex = idx;
        render();
        body.scrollTop = 0;
      });
      nav.appendChild(tab);
    });

    const chapter = chapters[activeChapterIndex];
    body.innerHTML = '';

    // Chapter heading & intro
    const heading = document.createElement('h3');
    heading.className = 'chapter-heading';
    heading.textContent = chapter.title;

    const intro = document.createElement('p');
    intro.className = 'chapter-intro';
    intro.textContent = chapter.intro;

    body.append(heading, intro);

    // Command cards
    const cmdList = document.createElement('div');
    cmdList.className = 'chapter-commands';

    for (const cmd of chapter.commands) {
      const card = document.createElement('div');
      card.className = 'cmd-card';

      const syn = document.createElement('div');
      syn.className = 'cmd-syntax';
      syn.textContent = cmd.syntax;

      const meaning = document.createElement('p');
      meaning.className = 'cmd-meaning';
      meaning.textContent = cmd.meaning;

      card.append(syn, meaning);

      if (cmd.sample) {
        const sample = document.createElement('code');
        sample.className = 'cmd-sample';
        sample.textContent = cmd.sample;
        card.appendChild(sample);
      }

      cmdList.appendChild(card);
    }

    body.appendChild(cmdList);

    // Interactive runnable textbook lesson box
    const lessonBox = document.createElement('section');
    lessonBox.className = 'lesson-box';

    const lessonHeader = document.createElement('div');
    lessonHeader.className = 'lesson-header';

    const lessonTitleWrap = document.createElement('div');
    lessonTitleWrap.className = 'lesson-title-wrap';

    const badge = document.createElement('span');
    badge.className = 'lesson-badge';
    badge.textContent = ui.lessonBadge;

    const lessonTitle = document.createElement('h4');
    lessonTitle.className = 'lesson-title';
    lessonTitle.textContent = chapter.lesson.title;

    lessonTitleWrap.append(badge, lessonTitle);

    const actions = document.createElement('div');
    actions.className = 'lesson-actions';

    const loadBtn = document.createElement('button');
    loadBtn.type = 'button';
    loadBtn.className = 'lesson-btn lesson-btn--secondary';
    loadBtn.textContent = ui.loadCodeButton;
    loadBtn.addEventListener('click', () => {
      close();
      options.onLoadLesson?.(chapter.lesson.lines, false);
    });

    const runBtn = document.createElement('button');
    runBtn.type = 'button';
    runBtn.className = 'lesson-btn lesson-btn--primary';
    runBtn.textContent = ui.runButton;
    runBtn.addEventListener('click', () => {
      close();
      options.onLoadLesson?.(chapter.lesson.lines, true);
    });

    actions.append(loadBtn, runBtn);
    lessonHeader.append(lessonTitleWrap, actions);

    const codeBlock = document.createElement('pre');
    codeBlock.className = 'lesson-code';
    codeBlock.textContent = chapter.lesson.lines.join('\n');

    const note = document.createElement('p');
    note.className = 'lesson-note';
    note.textContent = chapter.lesson.note;

    lessonBox.append(lessonHeader, codeBlock, note);
    body.appendChild(lessonBox);

    // Optional textbook point tip
    if (chapter.tip) {
      const tipBox = document.createElement('aside');
      tipBox.className = 'chapter-tip';

      const tipLabel = document.createElement('span');
      tipLabel.className = 'chapter-tip-label';
      tipLabel.textContent = ui.tipLabel;

      const tipText = document.createElement('p');
      tipText.className = 'chapter-tip-text';
      tipText.textContent = chapter.tip;

      tipBox.append(tipLabel, tipText);
      body.appendChild(tipBox);
    }

    // Update footer navigation
    prevBtn.textContent = ui.prevChapter;
    prevBtn.disabled = activeChapterIndex === 0;

    nextBtn.textContent = ui.nextChapter;
    nextBtn.disabled = activeChapterIndex === chapters.length - 1;

    pageIndicator.textContent = `${activeChapterIndex + 1} / ${chapters.length}`;
  };

  prevBtn.addEventListener('click', () => {
    if (activeChapterIndex > 0) {
      activeChapterIndex--;
      render();
      body.scrollTop = 0;
    }
  });

  nextBtn.addEventListener('click', () => {
    const chapters = TEXTBOOK_CHAPTERS[currentLocale];
    if (activeChapterIndex < chapters.length - 1) {
      activeChapterIndex++;
      render();
      body.scrollTop = 0;
    }
  });

  render();

  const open = (): void => {
    backdrop.hidden = false;
    closeBtn.focus();
  };

  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) {
      close();
    }
  });

  window.addEventListener(
    'keydown',
    (e) => {
      if (!backdrop.hidden && e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
      }
    },
    true,
  );

  return {
    open,
    close,
    toggle: () => {
      if (backdrop.hidden) open();
      else close();
    },
    isOpen: () => !backdrop.hidden,
    setLocale: (locale: Locale) => {
      currentLocale = locale;
      render();
    },
  };
}
