/**
 * Retro-styled command reference modal supporting Korean (GoldStar FC-100 / GS-BASIC)
 * and Japanese (SANYO PHC-25 / SANYO BASIC) localization.
 */

import { localeStore, MACHINE_PROFILES, type Locale } from '../i18n/locale.ts';

interface CommandDoc {
  readonly syntax: string;
  readonly summary: string;
  readonly example?: string;
}

interface CommandSection {
  readonly title: string;
  readonly items: readonly CommandDoc[];
}

const COMMAND_SECTIONS_BY_LOCALE: Record<Locale, readonly CommandSection[]> = {
  ko: [
    {
      title: '1. 프로그램 실행 및 편집',
      items: [
        { syntax: 'RUN [줄번호]', summary: '메모리의 프로그램을 처음(또는 지정 줄)부터 실행' },
        { syntax: 'LIST [시작][-끝]', summary: '프로그램 소스 출력', example: 'LIST 10-50' },
        { syntax: 'NEW', summary: '메모리의 프로그램과 변수를 모두 초기화' },
        { syntax: 'CLEAR', summary: '프로그램은 유지하고 변수만 초기화' },
        { syntax: 'AUTO [시작[, 간격]]', summary: '줄 번호 자동 생성 (종료: STOP / Ctrl+C / ESC)', example: 'AUTO 10, 10' },
        { syntax: 'DELETE [시작][-끝]', summary: '지정 범위의 줄 삭제', example: 'DELETE 20-40' },
        { syntax: 'CONT', summary: 'STOP / Break로 중단된 지점부터 이어서 실행' },
        { syntax: 'END / STOP', summary: '프로그램 종료(END) 또는 일시 중단(STOP)' },
        { syntax: "REM 내용  (또는 ' 내용)", summary: '실행에 영향을 주지 않는 주석' },
      ],
    },
    {
      title: '2. 입출력 및 화면 제어',
      items: [
        { syntax: 'PRINT 식 [; | , 식]  (또는 ?)', summary: '문자·숫자 출력 (; 붙임, , 탭 이동)', example: 'PRINT "HELLO"; 1+2' },
        { syntax: 'INPUT ["안내";] 변수[, ...]', summary: '키보드 입력을 받아 변수에 저장', example: 'INPUT "이름"; N$' },
        { syntax: 'CLS', summary: '화면을 지우고 커서를 왼쪽 위로 이동' },
        { syntax: 'LOCATE X, Y', summary: '텍스트 커서를 (가로 X, 세로 Y)로 이동', example: 'LOCATE 10, 5' },
        { syntax: 'COLOR 전경색[, 배경색]', summary: '글자/배경 색상 인덱스 지정 (0~15)', example: 'COLOR 11, 1' },
        { syntax: 'SCREEN 모드[, 페이지]', summary: '화면 모드 전환 (1: 기본 그린, 2: 흑백/컬러 그래픽)' },
      ],
    },
    {
      title: '3. 변수 및 흐름 제어',
      items: [
        { syntax: '[LET] 변수 = 식', summary: '숫자 변수(A) 또는 문자열 변수(A$) 대입', example: 'A$ = "GOLDSTAR"' },
        { syntax: 'IF 조건 THEN 명령 [ELSE 명령]', summary: '조건 분기 (THEN 뒤 줄 번호 단독 지정 가능)', example: 'IF X > 5 THEN 100' },
        { syntax: 'GOTO 줄번호', summary: '지정한 줄 번호로 무조건 이동' },
        { syntax: 'GOSUB 줄번호 ~ RETURN', summary: '서브루틴 호출 후 RETURN으로 복귀' },
        { syntax: 'FOR 변수 = 시작 TO 끝 [STEP 증감] ~ NEXT', summary: '지정 범위 반복 실행', example: 'FOR I=1 TO 5: PRINT I: NEXT I' },
      ],
    },
    {
      title: '4. 그래픽 및 PSG 사운드 (AY-3-8910)',
      items: [
        { syntax: 'PSET (X, Y)[, 색상]', summary: '좌표 (X, Y)에 점 찍기 (320×240)', example: 'PSET (160, 120), 15' },
        { syntax: 'LINE [(X1,Y1)]-(X2,Y2)[, 색[, B|BF]]', summary: '직선, 빈 사각형(B), 채운 사각형(BF) 그리기', example: 'LINE (20,20)-(100,80), 7, B' },
        { syntax: 'PLAY "채널1"[, "채널2"[, "채널3"]]', summary: 'MML 3화음 연주 (CDEFGAB, #/+/-, O1~8, L1~64, T32~255, R, <, >, .)', example: 'PLAY "T120O4L4CDEFGAB>C"' },
        { syntax: 'SOUND 레지스터, 값', summary: 'AY-3-8910 레지스터(0~15) 직접 제어', example: 'SOUND 0,254: SOUND 7,62: SOUND 8,12' },
      ],
    },
    {
      title: '5. 카세트·메모리·펑션키',
      items: [
        { syntax: 'CSAVE ["이름"] / CLOAD ["이름"]', summary: '브라우저 가상 카세트(localStorage)에 프로그램 저장/불러오기', example: 'CSAVE "GAME1"' },
        { syntax: 'POKE 주소, 값 / PEEK(주소)', summary: '64KB 가상 메모리(0~65535)에 1바이트 쓰기/읽기', example: 'POKE 49152, 65' },
        { syntax: 'KEY ON | OFF | LIST | 번호, "문자열"', summary: 'CRT 하단 반전 펑션키 바 표시/숨김 및 F1~F10 재정의', example: 'KEY 1, "PRINT "' },
      ],
    },
    {
      title: '6. 내장 함수 및 단축키',
      items: [
        { syntax: '수학 함수', summary: 'INT, FIX, ABS, SGN, SQR, SIN, COS, TAN, ATN, EXP, LOG, RND' },
        { syntax: '문자열 / 서식 / 메모리', summary: 'LEN, LEFT$, RIGHT$, MID$, CHR$, ASC, STR$, VAL, SPC, STRING$, TAB, FRE, PEEK' },
        { syntax: '키보드 단축키', summary: 'F1~F5(하단 펑션키), Shift(뱅크 1↔2 전환), ↑/↓(입력 히스토리), Ctrl+C / ESC(실행 중단)' },
      ],
    },
  ],
  ja: [
    {
      title: '1. プログラム実行・編集',
      items: [
        { syntax: 'RUN [行番号]', summary: 'メモリ上のプログラムを先頭（または指定行）から実行' },
        { syntax: 'LIST [開始][-終了]', summary: 'プログラムのリストを表示', example: 'LIST 10-50' },
        { syntax: 'NEW', summary: 'プログラムと変数をすべて消去して初期化' },
        { syntax: 'CLEAR', summary: 'プログラムを残して変数のみ初期化' },
        { syntax: 'AUTO [開始[, 増分]]', summary: '行番号を自動生成（終了: STOP / Ctrl+C / ESC）', example: 'AUTO 10, 10' },
        { syntax: 'DELETE [開始][-終了]', summary: '指定範囲の行を一括削除', example: 'DELETE 20-40' },
        { syntax: 'CONT', summary: 'STOP / Break で中断した位置から実行再開' },
        { syntax: 'END / STOP', summary: 'プログラムの終了(END)または一時停止(STOP)' },
        { syntax: "REM 内容  (または ' 内容)", summary: '実行に影響しない注釈（コメント）' },
      ],
    },
    {
      title: '2. 入出力・画面制御',
      items: [
        { syntax: 'PRINT 式 [; | , 式]  (または ?)', summary: '文字・数値を表示（; 連結、, タブ移動）', example: 'PRINT "ｺﾝﾆﾁﾊ"; 1+2' },
        { syntax: 'INPUT ["表示";] 変数[, ...]', summary: 'キーボード入力を変数へ読み込み', example: 'INPUT "おなまえは"; N$' },
        { syntax: 'CLS', summary: '画面を消去しカーソルを左上へ移動' },
        { syntax: 'LOCATE X, Y', summary: 'テキストカーソルを座標 (X, Y) へ移動', example: 'LOCATE 10, 5' },
        { syntax: 'COLOR 前景色[, 背景色]', summary: '文字色・背景色のカラー番号を指定 (0~15)', example: 'COLOR 11, 1' },
        { syntax: 'SCREEN モード[, ページ]', summary: '画面モード切替（1: 標準グリーン、2: グラフィック）' },
      ],
    },
    {
      title: '3. 変数・制御構文',
      items: [
        { syntax: '[LET] 変数 = 式', summary: '数値変数(A)または文字列変数(A$)へ代入', example: 'A$ = "SANYO"' },
        { syntax: 'IF 条件 THEN 命令 [ELSE 命令]', summary: '条件分岐（THEN の後に直接行番号も可）', example: 'IF X > 5 THEN 100' },
        { syntax: 'GOTO 行番号', summary: '指定した行番号へ無条件ジャンプ' },
        { syntax: 'GOSUB 行番号 ~ RETURN', summary: 'サブルーチン呼び出しと復帰' },
        { syntax: 'FOR 変数 = 初期値 TO 終了値 [STEP 増分] ~ NEXT', summary: '指定回数の繰り返し処理', example: 'FOR I=1 TO 5: PRINT I: NEXT I' },
      ],
    },
    {
      title: '4. グラフィック・PSGサウンド (AY-3-8910)',
      items: [
        { syntax: 'PSET (X, Y)[, 色]', summary: '座標 (X, Y) にドットを描画 (320×240)', example: 'PSET (160, 120), 15' },
        { syntax: 'LINE [(X1,Y1)]-(X2,Y2)[, 色[, B|BF]]', summary: '直線・矩形枠(B)・塗りつぶし矩形(BF)を描画', example: 'LINE (20,20)-(100,80), 7, B' },
        { syntax: 'PLAY "ch1"[, "ch2"[, "ch3"]]', summary: 'MML 3和音演奏 (CDEFGAB, #/+/-, O1~8, L1~64, T32~255, R, <, >, .)', example: 'PLAY "T120O4L4CDEFGAB>C"' },
        { syntax: 'SOUND レジスタ, 値', summary: 'AY-3-8910 レジスタ(0~15)を直接制御', example: 'SOUND 0,254: SOUND 7,62: SOUND 8,12' },
      ],
    },
    {
      title: '5. カセット・メモリ・ファンクションキー',
      items: [
        { syntax: 'CSAVE ["名前"] / CLOAD ["名前"]', summary: 'ブラウザ仮想カセット(localStorage)へ保存・読込', example: 'CSAVE "GAME1"' },
        { syntax: 'POKE 番地, 値 / PEEK(番地)', summary: '64KB 仮想メモリ(0~65535)への1バイト書込・読出', example: 'POKE 49152, 65' },
        { syntax: 'KEY ON | OFF | LIST | 番号, "文字列"', summary: 'CRT下部反転キーバーの表示切替および F1~F10 定義', example: 'KEY 1, "PRINT "' },
      ],
    },
    {
      title: '6. 組み込み関数・ショートカット',
      items: [
        { syntax: '数値関数', summary: 'INT, FIX, ABS, SGN, SQR, SIN, COS, TAN, ATN, EXP, LOG, RND' },
        { syntax: '文字列・書式・メモリ', summary: 'LEN, LEFT$, RIGHT$, MID$, CHR$, ASC, STR$, VAL, SPC, STRING$, TAB, FRE, PEEK' },
        { syntax: 'キーボード操作', summary: 'F1~F5(ファンクションキー), Shift(バンク1↔2切替), ↑/↓(入力履歴), Ctrl+C / ESC(実行中断)' },
      ],
    },
  ],
};

export interface HelpModalController {
  open(): void;
  close(): void;
  toggle(): void;
  isOpen(): boolean;
  setLocale(locale: Locale): void;
}

export function createHelpModal(
  mountParent: HTMLElement,
  onClose?: () => void,
): HelpModalController {
  const backdrop = document.createElement('div');
  backdrop.className = 'help-backdrop';
  backdrop.hidden = true;
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-labelledby', 'help-modal-title');

  const dialog = document.createElement('div');
  dialog.className = 'help-dialog';

  const header = document.createElement('div');
  header.className = 'help-header';

  const title = document.createElement('h2');
  title.id = 'help-modal-title';
  title.className = 'help-title';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'help-close';
  closeBtn.textContent = '×';

  header.append(title, closeBtn);

  const body = document.createElement('div');
  body.className = 'help-body';

  dialog.append(header, body);
  backdrop.appendChild(dialog);
  mountParent.appendChild(backdrop);

  const renderContent = (locale: Locale): void => {
    const profile = MACHINE_PROFILES[locale];
    title.textContent = profile.helpTitle;
    closeBtn.setAttribute('aria-label', profile.helpCloseLabel);
    body.innerHTML = '';

    for (const section of COMMAND_SECTIONS_BY_LOCALE[locale]) {
      const secEl = document.createElement('section');
      secEl.className = 'help-section';

      const secTitle = document.createElement('h3');
      secTitle.className = 'help-section-title';
      secTitle.textContent = section.title;
      secEl.appendChild(secTitle);

      const list = document.createElement('dl');
      list.className = 'help-list';

      for (const item of section.items) {
        const dt = document.createElement('dt');
        dt.className = 'help-syntax';
        dt.textContent = item.syntax;

        const dd = document.createElement('dd');
        dd.className = 'help-desc';
        dd.textContent = item.summary;

        if (item.example) {
          const code = document.createElement('code');
          code.className = 'help-example';
          code.textContent = item.example;
          dd.appendChild(document.createTextNode(' '));
          dd.appendChild(code);
        }

        list.append(dt, dd);
      }

      secEl.appendChild(list);
      body.appendChild(secEl);
    }
  };

  renderContent(localeStore.get());

  const close = (): void => {
    if (backdrop.hidden) return;
    backdrop.hidden = true;
    onClose?.();
  };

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

  // Intercept Escape in capture phase while modal is open so BASIC Break isn't triggered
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
    setLocale: renderContent,
  };
}
