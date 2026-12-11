/**
 * Bilingual (Korean / Japanese) interactive textbook chapters for
 * GoldStar FC-100 (GS-BASIC V1.0) and SANYO PHC-25 (SANYO BASIC V1.3).
 */

import type { Locale } from '../i18n/locale.ts';

export interface TextbookCommand {
  readonly syntax: string;
  readonly meaning: string;
  readonly sample?: string;
}

export interface TextbookLesson {
  readonly title: string;
  readonly lines: readonly string[];
  readonly note: string;
}

export interface TextbookChapter {
  readonly id: string;
  readonly tabLabel: string;
  readonly title: string;
  readonly intro: string;
  readonly commands: readonly TextbookCommand[];
  readonly lesson: TextbookLesson;
  readonly tip?: string;
}

export interface TextbookUiStrings {
  readonly bookTitle: string;
  readonly bookSubtitle: string;
  readonly lessonBadge: string;
  readonly runButton: string;
  readonly loadCodeButton: string;
  readonly prevChapter: string;
  readonly nextChapter: string;
  readonly tipLabel: string;
}

export const TEXTBOOK_UI: Record<Locale, TextbookUiStrings> = {
  ko: {
    bookTitle: 'GS-BASIC V1.0 입문 교과서',
    bookSubtitle: '금성 패미콤 FC-100 명령어와 실습 예문',
    lessonBadge: '실습 예문',
    runButton: '▶ 바로 실행',
    loadCodeButton: '코드 불러오기',
    prevChapter: '← 이전 장',
    nextChapter: '다음 장 →',
    tipLabel: '교과서 포인트',
  },
  ja: {
    bookTitle: 'SANYO BASIC V1.3 入門テキスト',
    bookSubtitle: 'サンヨー PHC-25 コマンド解説と実習サンプル',
    lessonBadge: '実習サンプル',
    runButton: '▶ すぐ実行',
    loadCodeButton: 'リスト読込',
    prevChapter: '← 前の章',
    nextChapter: '次の章 →',
    tipLabel: 'ワンポイント',
  },
};

export const TEXTBOOK_CHAPTERS: Record<Locale, readonly TextbookChapter[]> = {
  ko: [
    {
      id: 'basics',
      tabLabel: '1장 시작',
      title: '제1장. 화면 출력과 프로그램 편집',
      intro:
        'Ready 프롬프트에서 줄 번호 없이 명령을 치면 즉시 실행되고, 10·20처럼 줄 번호를 붙여 입력하면 메모리에 프로그램으로 저장됩니다.',
      commands: [
        {
          syntax: 'PRINT 식 [; | , 식]  (약칭 ?)',
          meaning: '문자열이나 계산 결과를 화면에 출력합니다. ; 는 붙여서, , 는 탭 간격으로 출력합니다.',
          sample: 'PRINT "2+3="; 2+3',
        },
        {
          syntax: 'CLS',
          meaning: '화면을 깨끗이 지우고 커서를 왼쪽 맨 위로 옮깁니다.',
        },
        {
          syntax: 'RUN [줄번호]  /  LIST [시작][-끝]',
          meaning: '저장된 프로그램을 실행(RUN)하거나 소스를 확인(LIST)합니다.',
          sample: 'LIST 10-30',
        },
        {
          syntax: 'NEW  /  CLEAR  /  DELETE 시작-끝',
          meaning: '전체 초기화(NEW), 변수만 초기화(CLEAR), 지정 줄 삭제(DELETE)를 수행합니다.',
          sample: 'DELETE 20-30',
        },
        {
          syntax: 'AUTO [시작[, 간격]]',
          meaning: '줄 번호를 자동으로 붙여주며 연속 입력합니다. STOP 키나 Ctrl+C / ESC로 종료합니다.',
          sample: 'AUTO 10, 10',
        },
      ],
      lesson: {
        title: '예문 1-1. 첫 번째 인사 프로그램',
        lines: [
          '10 CLS',
          '20 PRINT "=== 나의 첫 GS-BASIC ==="',
          '30 PRINT "10 + 20 ="; 10 + 20',
          '40 PRINT "금성", "FC-100", "1983"',
          '50 END',
        ],
        note: '세미콜론(;)은 값을 이어서 출력하고, 쉼표(,)는 일정 칸 간격으로 줄을 맞춰 출력합니다.',
      },
      tip: '줄 번호만 적고 Enter를 누르면(예: 30) 해당 줄이 삭제됩니다. 물음표(?)는 PRINT의 단축 기호입니다.',
    },
    {
      id: 'variables',
      tabLabel: '2장 변수',
      title: '제2장. 변수, 입력과 주석',
      intro:
        '숫자는 일반 변수(A, SCORE)에, 글자는 끝에 $를 붙인 문자열 변수(N$, MSG$)에 저장합니다. INPUT으로 키보드 입력을 받을 수 있습니다.',
      commands: [
        {
          syntax: '[LET] 변수 = 식',
          meaning: '변수에 숫자나 문자열 값을 저장합니다. LET은 생략할 수 있습니다.',
          sample: 'A = 100 : N$ = "금성"',
        },
        {
          syntax: 'INPUT ["안내문";] 변수[, 변수2...]',
          meaning: '사용자의 키보드 입력을 기다렸다가 변수에 저장합니다.',
          sample: 'INPUT "이름"; N$',
        },
        {
          syntax: "REM 설명  (또는 ' 설명)",
          meaning: '프로그램 안에 메모를 남기는 주석입니다. 실행에는 영향을 주지 않습니다.',
          sample: "' 합계 계산 구간",
        },
      ],
      lesson: {
        title: '예문 2-1. 나이 계산기 (INPUT + 문자열 결합)',
        lines: [
          '10 CLS',
          "20 ' 이름과 나이를 입력받아 인사합니다",
          '30 INPUT "이름을 입력하세요"; N$',
          '40 INPUT "올해 나이는"; AGE',
          '50 NEXTAGE = AGE + 1',
          '60 PRINT',
          '70 PRINT N$; "님, 내년에는"; NEXTAGE; "살이 됩니다!"',
        ],
        note: '문자열 변수에는 반드시 $를 붙여야 하며, 숫자 변수에 글자를 입력하면 ?Redo from start로 다시 묻습니다.',
      },
      tip: '한 줄에 여러 명령을 쓰고 싶을 때는 콜론(:)으로 구분할 수 있습니다. (예: A = 1 : B = 2 : PRINT A + B)',
    },
    {
      id: 'branch',
      tabLabel: '3장 분기',
      title: '제3장. 조건 판단과 흐름 제어',
      intro:
        'IF로 조건에 따라 다른 명령을 실행하고, GOTO나 GOSUB ~ RETURN으로 프로그램의 실행 흐름을 자유롭게 이동합니다.',
      commands: [
        {
          syntax: 'IF 조건 THEN 명령 [ELSE 명령]',
          meaning: '조건이 참이면 THEN 뒤를, 거짓이면 ELSE 뒤를 실행합니다. 줄 번호만 적으면 GOTO처럼 이동합니다.',
          sample: 'IF X >= 60 THEN PRINT "합격" ELSE PRINT "불합격"',
        },
        {
          syntax: 'GOTO 줄번호',
          meaning: '지정한 줄 번호로 무조건 점프합니다.',
          sample: 'GOTO 10',
        },
        {
          syntax: 'GOSUB 줄번호  ~  RETURN',
          meaning: '공통 기능(서브루틴)을 호출했다가 RETURN을 만나면 호출한 다음 위치로 돌아옵니다.',
          sample: 'GOSUB 100',
        },
        {
          syntax: 'STOP  /  CONT  /  END',
          meaning: '실행을 일시 정지(STOP)한 뒤 CONT로 이어서 실행하거나, 완전히 종료(END)합니다.',
        },
      ],
      lesson: {
        title: '예문 3-1. 짝수·홀수 판별과 서브루틴',
        lines: [
          '10 CLS',
          '20 INPUT "정수를 입력하세요"; N',
          '30 GOSUB 100',
          '40 IF N MOD 2 = 0 THEN PRINT N; "은(는) 짝수입니다" ELSE PRINT N; "은(는) 홀수입니다"',
          '50 GOSUB 100',
          '60 END',
          '100 PRINT "------------------------" : RETURN',
        ],
        note: '60번 줄에 END가 없으면 100번 서브루틴으로 그대로 내려가 ?RETURN without GOSUB 오류가 발생합니다.',
      },
      tip: '비교 연산자는 =, <>, <, <=, >, >= 를 사용하며 논리 연산자 AND, OR, NOT으로 조건을 조합할 수 있습니다.',
    },
    {
      id: 'loops',
      tabLabel: '4장 반복',
      title: '제4장. FOR ~ NEXT 반복문',
      intro:
        '같은 작업을 여러 번 되풀이할 때 FOR ~ TO ~ STEP ~ NEXT를 사용합니다. 반복문 안에 또 다른 반복문을 중첩할 수도 있습니다.',
      commands: [
        {
          syntax: 'FOR 변수 = 시작 TO 끝 [STEP 증감]',
          meaning: '변수를 시작값에서 끝값까지 증감(기본 1)시키며 구간을 반복합니다.',
          sample: 'FOR I = 10 TO 1 STEP -1',
        },
        {
          syntax: 'NEXT [변수[, 변수2...]]',
          meaning: '반복 변수를 증감시키고 조건이 남았으면 FOR 다음 줄로 되돌아갑니다.',
          sample: 'NEXT I',
        },
      ],
      lesson: {
        title: '예문 4-1. 카운트다운과 별 계단 그리기',
        lines: [
          '10 CLS',
          '20 PRINT "=== 카운트다운 ==="',
          '30 FOR I = 5 TO 1 STEP -1',
          '40 PRINT I; "... ";',
          '50 NEXT I',
          '60 PRINT "발사!"',
          '70 PRINT',
          '80 FOR R = 1 TO 5',
          '90 PRINT STRING$(R * 2, "*")',
          '100 NEXT R',
        ],
        note: 'STEP -1을 주면 거꾸로 감소하며 반복하고, STRING$(개수, 문자) 함수와 조합하면 도형 패턴을 쉽게 그릴 수 있습니다.',
      },
      tip: '무한 루프(예: 10 GOTO 10)에 빠졌을 때는 STOP 버튼, Ctrl+C 또는 ESC 키를 누르면 즉시 중단됩니다.',
    },
    {
      id: 'graphics',
      tabLabel: '5장 그래픽',
      title: '제5장. 화면 좌표와 픽셀 그래픽',
      intro:
        '320×240 픽셀 캔버스에 텍스트 위치를 지정하거나(LOCATE), 색상(COLOR)·점(PSET)·선과 사각형(LINE)을 직접 그릴 수 있습니다.',
      commands: [
        {
          syntax: 'LOCATE X, Y',
          meaning: '텍스트 커서를 가로 X(0~39), 세로 Y(0~13) 칸으로 이동합니다.',
          sample: 'LOCATE 12, 6 : PRINT "CENTER"',
        },
        {
          syntax: 'SCREEN 모드[, 페이지]',
          meaning: '화면 모드를 전환합니다. (1: 기본 레트로 그린, 2: 그래픽 고대비 모드)',
          sample: 'SCREEN 2',
        },
        {
          syntax: 'COLOR 전경색[, 배경색]',
          meaning: '0~15번 팔레트 번호로 글자색과 배경색을 지정합니다.',
          sample: 'COLOR 11, 1',
        },
        {
          syntax: 'PSET (X, Y)[, 색상]',
          meaning: '지정한 픽셀 좌표에 점을 찍습니다.',
          sample: 'PSET (160, 120), 15',
        },
        {
          syntax: 'LINE [(X1,Y1)]-(X2,Y2)[, 색[, B|BF]]',
          meaning: '두 점을 잇는 선을 그립니다. 끝에 B는 빈 사각형, BF는 채운 사각형입니다.',
          sample: 'LINE (40,40)-(280,180), 7, B',
        },
      ],
      lesson: {
        title: '예문 5-1. 사인파(SIN) 그래프 그리기',
        lines: [
          '10 SCREEN 2',
          '20 LOCATE 9, 0 : PRINT "SINE WAVE GRAPH"',
          '30 LINE (20, 120)-(300, 120), 14',
          '40 LINE (20, 40)-(20, 200), 14',
          '50 FOR X = 0 TO 280 STEP 2',
          '60 Y = 120 - INT(SIN(X * 3.14159 / 70) * 65)',
          '70 PSET (20 + X, Y), 11',
          '80 NEXT X',
          '90 LINE (230, 32)-(300, 56), 7, B',
        ],
        note: 'LINE -(X2, Y2)처럼 시작 좌표를 생략하면 직전에 PSET/LINE으로 찍은 끝점에서 선을 이어 그립니다.',
      },
      tip: '그래픽 모드(SCREEN 2)에서 원래 레트로 초록 화면으로 돌아오려면 SCREEN 1을 입력하면 됩니다.',
    },
    {
      id: 'sound',
      tabLabel: '6장 사운드',
      title: '제6장. PSG 3화음 음악과 레지스터 사운드',
      intro:
        '금성 FC-100과 산요 PHC-25(PSG-01)의 AY-3-8910 호환 사운드 칩을 Web Audio API로 재현했습니다. MML 악보(PLAY)와 레지스터 직접 제어(SOUND)를 지원합니다.',
      commands: [
        {
          syntax: 'PLAY "채널1"[, "채널2"[, "채널3"]]',
          meaning: '최대 3화음 동시 MML 연주를 수행합니다.',
          sample: 'PLAY "T120O4L4CDEFGAB>C"',
        },
        {
          syntax: 'MML 기호 안내',
          meaning: '음계 CDEFGAB(#/+/ -), 옥타브 O1~O8(<, >), 음길이 L1~L64(점음표 .), 템포 T32~255, 볼륨 V0~15, 쉼표 R',
        },
        {
          syntax: 'SOUND 레지스터, 값',
          meaning: 'AY-3-8910 레지스터(0~15)에 값(0~255)을 직접 씁니다. (R0~R5: 톤 주기, R7: 믹서, R8~R10: 볼륨)',
          sample: 'SOUND 0,254: SOUND 1,0: SOUND 7,62: SOUND 8,12',
        },
      ],
      lesson: {
        title: '예문 6-1. 도레미 음계와 3화음 화성 울리기',
        lines: [
          '10 CLS',
          '20 PRINT "=== PSG 3화음 테스트 ==="',
          '30 PRINT "1. 단음 도레미파솔라시도"',
          '40 PLAY "T140O4L8CDEFGAB>C4"',
          '50 PRINT "2. 3화음 C 메이저 코드!"',
          '60 PLAY "T120O4L2CEG>C", "T120O4L2EG>CE", "T120O3L2CGC2"',
          '70 PRINT "연주 완료!"',
        ],
        note: 'PLAY에 쉼표(,)로 문자열을 최대 3개 넘기면 세 채널이 정확한 박자로 동시에 화음을 연주합니다.',
      },
      tip: 'SOUND 레지스터로 켠 지속음은 SOUND 8, 0(볼륨 0) 또는 STOP / ESC 키로 끌 수 있습니다.',
    },
    {
      id: 'system',
      tabLabel: '7장 시스템',
      title: '제7장. 카세트, 메모리, 펑션키와 내장 함수',
      intro:
        '작성한 프로그램을 가상 카세트(브라우저 저장소)에 보관하거나, 64KB 가상 메모리와 하단 반전 펑션키 바를 직접 제어할 수 있습니다.',
      commands: [
        {
          syntax: 'CSAVE ["이름"]  /  CLOAD ["이름"]',
          meaning: '현재 프로그램을 브라우저 localStorage 카세트에 저장(CSAVE)하고 불러옵니다(CLOAD).',
          sample: 'CSAVE "MYPROG"',
        },
        {
          syntax: 'POKE 주소, 값  /  PEEK(주소)',
          meaning: '64KB 가상 메모리(0~65535)에 1바이트(0~255)를 쓰거나 읽습니다.',
          sample: 'POKE 49152, 65 : PRINT CHR$(PEEK(49152))',
        },
        {
          syntax: 'KEY ON | OFF | LIST | 번호, "문자열"',
          meaning: 'CRT 하단 반전 펑션키 바를 켜고 끄거나, F1~F10 키에 원하는 명령을 지정합니다.',
          sample: 'KEY 1, "PRINT "',
        },
        {
          syntax: '수학 내장 함수',
          meaning: 'INT, FIX, ABS, SGN, SQR, SIN, COS, TAN, ATN, EXP, LOG, RND',
        },
        {
          syntax: '문자열 / 서식 / 메모리 함수',
          meaning: 'LEN, LEFT$, RIGHT$, MID$, CHR$, ASC, STR$, VAL, SPC, STRING$, TAB, FRE, PEEK',
        },
      ],
      lesson: {
        title: '예문 7-1. 메모리 POKE/PEEK와 문자열 함수',
        lines: [
          '10 CLS',
          '20 S$ = "GOLDSTAR"',
          '30 FOR I = 1 TO LEN(S$)',
          '40 POKE 49152 + I, ASC(MID$(S$, I, 1))',
          '50 NEXT I',
          '60 PRINT "메모리 49153~49160에서 복원:"',
          '70 FOR I = 1 TO LEN(S$)',
          '80 PRINT CHR$(PEEK(49152 + I));',
          '90 NEXT I',
          '100 PRINT : PRINT "남은 메모리:"; FRE(0); "Bytes"',
        ],
        note: '문자열의 각 글자를 ASCII 코드(ASC)로 변환해 메모리에 POKE한 뒤, 다시 PEEK + CHR$로 복원하는 예제입니다.',
      },
      tip: '단축키: F1~F5(하단 펑션키 실행), Shift(뱅크 1↔2 전환), ↑/↓(이전 명령 불러오기), Ctrl+C / ESC(실행 중단).',
    },
  ],

  ja: [
    {
      id: 'basics',
      tabLabel: '1章 入門',
      title: '第1章. 画面表示とプログラム編集',
      intro:
        'Ready プロンプトで行番号なしに命令を入力するとすぐ実行され、10・20 のように行番号を付けるとメモリにプログラムとして保存されます。',
      commands: [
        {
          syntax: 'PRINT 式 [; | , 式]  (省略形 ?)',
          meaning: '文字や計算結果を表示します。; は詰めて表示、, はタブ区切りで表示します。',
          sample: 'PRINT "2+3="; 2+3',
        },
        {
          syntax: 'CLS',
          meaning: '画面を消去し、カーソルを左上に戻します。',
        },
        {
          syntax: 'RUN [行番号]  /  LIST [開始][-終了]',
          meaning: 'メモリ内のプログラムを実行(RUN)または一覧表示(LIST)します。',
          sample: 'LIST 10-30',
        },
        {
          syntax: 'NEW  /  CLEAR  /  DELETE 開始-終了',
          meaning: '全消去(NEW)、変数のみ初期化(CLEAR)、指定範囲の行削除(DELETE)を行います。',
          sample: 'DELETE 20-30',
        },
        {
          syntax: 'AUTO [開始[, 増分]]',
          meaning: '行番号を自動で振りながら入力できます。STOP キーまたは Ctrl+C / ESC で終了します。',
          sample: 'AUTO 10, 10',
        },
      ],
      lesson: {
        title: 'サンプル 1-1. はじめての表示プログラム',
        lines: [
          '10 CLS',
          '20 PRINT "=== はじめての PHC-25 ==="',
          '30 PRINT "10 + 20 ="; 10 + 20',
          '40 PRINT "サンヨー", "PHC-25", "1982"',
          '50 END',
        ],
        note: 'セミコロン(;)は値を続けて表示し、カンマ(,)は一定の間隔でそろえて表示します。',
      },
      tip: '行番号だけ打って Enter を押す（例: 30）とその行が消えます。? は PRINT の省略記号です。',
    },
    {
      id: 'variables',
      tabLabel: '2章 変数',
      title: '第2章. 変数・キーボード入力・注釈',
      intro:
        '数値は普通の変数(A, SCORE)に、文字列は末尾に $ を付けた文字列変数(N$, MSG$)へ格納します。INPUT でキーボードから値を受け取れます。',
      commands: [
        {
          syntax: '[LET] 変数 = 式',
          meaning: '変数へ数値または文字列を代入します。LET は省略できます。',
          sample: 'A = 100 : N$ = "サンヨー"',
        },
        {
          syntax: 'INPUT ["案内";] 変数[, 変数2...]',
          meaning: 'キーボード入力を待ち、入力された値を変数へ保存します。',
          sample: 'INPUT "おなまえは"; N$',
        },
        {
          syntax: "REM メモ  (または ' メモ)",
          meaning: 'プログラム内に説明を書く注釈です。実行には影響しません。',
          sample: "' ごうけい を けいさん",
        },
      ],
      lesson: {
        title: 'サンプル 2-1. 年齢メッセージ (INPUT + 文字列)',
        lines: [
          '10 CLS',
          "20 ' なまえ と とし を いれて あいさつ",
          '30 INPUT "おなまえは"; N$',
          '40 INPUT "いま なんさい"; AGE',
          '50 NEXTAGE = AGE + 1',
          '60 PRINT',
          '70 PRINT N$; "さん、らいねんは"; NEXTAGE; "さい ですね！"',
        ],
        note: '文字列変数には必ず $ を付けます。数値変数に文字を入力すると ?Redo from start と再入力を促します。',
      },
      tip: '1行に複数の命令を書くときはコロン(:)で区切ります。（例: A = 1 : B = 2 : PRINT A + B）',
    },
    {
      id: 'branch',
      tabLabel: '3章 分岐',
      title: '第3章. 条件分岐とサブルーチン',
      intro:
        'IF で条件に応じて処理を分け、GOTO や GOSUB ~ RETURN でプログラムの流れを自由に制御できます。',
      commands: [
        {
          syntax: 'IF 条件 THEN 命令 [ELSE 命令]',
          meaning: '条件が真なら THEN 側、偽なら ELSE 側を実行します。行番号だけ書くとジャンプします。',
          sample: 'IF X >= 60 THEN PRINT "OK" ELSE PRINT "NG"',
        },
        {
          syntax: 'GOTO 行番号',
          meaning: '指定した行番号へ無条件にジャンプします。',
          sample: 'GOTO 10',
        },
        {
          syntax: 'GOSUB 行番号  ~  RETURN',
          meaning: 'サブルーチンを呼び出し、RETURN で呼び出し元の次へ戻ります。',
          sample: 'GOSUB 100',
        },
        {
          syntax: 'STOP  /  CONT  /  END',
          meaning: '一時停止(STOP)から CONT で再開するか、プログラムを終了(END)します。',
        },
      ],
      lesson: {
        title: 'サンプル 3-1. 偶数・奇数判定とサブルーチン',
        lines: [
          '10 CLS',
          '20 INPUT "かずを いれて ください"; N',
          '30 GOSUB 100',
          '40 IF N MOD 2 = 0 THEN PRINT N; "は ぐうすう です" ELSE PRINT N; "は きすう です"',
          '50 GOSUB 100',
          '60 END',
          '100 PRINT "------------------------" : RETURN',
        ],
        note: '60行の END を忘れると 100行へそのまま進んで ?RETURN without GOSUB エラーになります。',
      },
      tip: '比較演算子 =, <>, <, <=, >, >= に加え、論理演算子 AND / OR / NOT も使えます。',
    },
    {
      id: 'loops',
      tabLabel: '4章 反復',
      title: '第4章. FOR ~ NEXT 繰り返し処理',
      intro:
        '同じ処理を決められた回数だけ繰り返すときに FOR ~ TO ~ STEP ~ NEXT を使います。入れ子（ネスト）にも対応しています。',
      commands: [
        {
          syntax: 'FOR 変数 = 初期値 TO 終了値 [STEP 増分]',
          meaning: '変数を初期値から終了値まで増分（省略時は 1）ずつ変化させながら繰り返します。',
          sample: 'FOR I = 10 TO 1 STEP -1',
        },
        {
          syntax: 'NEXT [変数[, 変数2...]]',
          meaning: 'カウンタ変数を更新し、終了値に達していなければ FOR の直後へ戻ります。',
          sample: 'NEXT I',
        },
      ],
      lesson: {
        title: 'サンプル 4-1. カウントダウンと星の階段',
        lines: [
          '10 CLS',
          '20 PRINT "=== カウントダウン ==="',
          '30 FOR I = 5 TO 1 STEP -1',
          '40 PRINT I; "... ";',
          '50 NEXT I',
          '60 PRINT "スタート！"',
          '70 PRINT',
          '80 FOR R = 1 TO 5',
          '90 PRINT STRING$(R * 2, "*")',
          '100 NEXT R',
        ],
        note: 'STEP -1 で逆順にカウントできます。STRING$(個数, 文字) と組み合わせると模様も簡単に描けます。',
      },
      tip: '無限ループ（例: 10 GOTO 10）に入ったときは STOP ボタン、Ctrl+C または ESC キーで中断できます。',
    },
    {
      id: 'graphics',
      tabLabel: '5章 描画',
      title: '第5章. 画面座標とドットグラフィック',
      intro:
        '320×240 ピクセルの画面上にカーソル位置(LOCATE)、色(COLOR)、点(PSET)、直線・四角形(LINE)を自由に描画できます。',
      commands: [
        {
          syntax: 'LOCATE X, Y',
          meaning: 'テキストカーソルを横 X(0~39)、縦 Y(0~13) へ移動します。',
          sample: 'LOCATE 12, 6 : PRINT "CENTER"',
        },
        {
          syntax: 'SCREEN モード[, ページ]',
          meaning: '画面モードを切り替えます。（1: 標準グリーン、2: グラフィックモード）',
          sample: 'SCREEN 2',
        },
        {
          syntax: 'COLOR 前景色[, 背景色]',
          meaning: '0~15 番のパレット番号で文字色と背景色を設定します。',
          sample: 'COLOR 11, 1',
        },
        {
          syntax: 'PSET (X, Y)[, 色]',
          meaning: '指定したピクセル座標に1ドット描画します。',
          sample: 'PSET (160, 120), 15',
        },
        {
          syntax: 'LINE [(X1,Y1)]-(X2,Y2)[, 色[, B|BF]]',
          meaning: '直線を描画します。末尾に B で枠線四角、BF で塗りつぶし四角になります。',
          sample: 'LINE (40,40)-(280,180), 7, B',
        },
      ],
      lesson: {
        title: 'サンプル 5-1. サイン波 (SIN) グラフ描画',
        lines: [
          '10 SCREEN 2',
          '20 LOCATE 9, 0 : PRINT "SINE WAVE GRAPH"',
          '30 LINE (20, 120)-(300, 120), 14',
          '40 LINE (20, 40)-(20, 200), 14',
          '50 FOR X = 0 TO 280 STEP 2',
          '60 Y = 120 - INT(SIN(X * 3.14159 / 70) * 65)',
          '70 PSET (20 + X, Y), 11',
          '80 NEXT X',
          '90 LINE (230, 32)-(300, 56), 7, B',
        ],
        note: 'LINE -(X2, Y2) のように始点を省略すると、直前に描いた点の続きから線を引けます。',
      },
      tip: 'SCREEN 2 から標準のグリーン画面へ戻すには SCREEN 1 を実行します。',
    },
    {
      id: 'sound',
      tabLabel: '6章 音楽',
      title: '第6章. PSG 3和音音楽とサウンド制御',
      intro:
        'AY-3-8910 互換 PSG 音源（PHC-25 PSG-01 / FC-100 内蔵）を Web Audio API で再現しています。MML 演奏(PLAY)とレジスタ制御(SOUND)が使えます。',
      commands: [
        {
          syntax: 'PLAY "ch1"[, "ch2"[, "ch3"]]',
          meaning: '最大3チャンネル同時発音の MML 音楽を演奏します。',
          sample: 'PLAY "T120O4L4CDEFGAB>C"',
        },
        {
          syntax: 'MML の記号',
          meaning: '音階 CDEFGAB(#/+/-)、オクターブ O1~O8(<, >)、音長 L1~L64(付点 .)、テンポ T32~255、音量 V0~15、休符 R',
        },
        {
          syntax: 'SOUND レジスタ, 値',
          meaning: 'AY-3-8910 レジスタ(0~15)へ値(0~255)を直接書き込みます。（R0~R5: 周期、R7: ミキサ、R8~R10: 音量）',
          sample: 'SOUND 0,254: SOUND 1,0: SOUND 7,62: SOUND 8,12',
        },
      ],
      lesson: {
        title: 'サンプル 6-1. ドレミ音階と 3和音コード',
        lines: [
          '10 CLS',
          '20 PRINT "=== PSG 3わおん テスト ==="',
          '30 PRINT "1. ドレミファソラシド"',
          '40 PLAY "T140O4L8CDEFGAB>C4"',
          '50 PRINT "2. 3わおん C メジャー！"',
          '60 PLAY "T120O4L2CEG>C", "T120O4L2EG>CE", "T120O3L2CGC2"',
          '70 PRINT "えんそう かんりょう！"',
        ],
        note: 'PLAY にカンマ(,)で最大3つの文字列を渡すと、3声の和音が同期して鳴ります。',
      },
      tip: 'SOUND で鳴らし続けた音は SOUND 8, 0 または STOP / ESC キーで止められます。',
    },
    {
      id: 'system',
      tabLabel: '7章 応用',
      title: '第7章. カセット・メモリ・キーと組み込み関数',
      intro:
        '仮想カセット(localStorage)への保存・読込、64KB 仮想メモリ操作、下部反転ファンクションキーバーの定義までサポートしています。',
      commands: [
        {
          syntax: 'CSAVE ["名前"]  /  CLOAD ["名前"]',
          meaning: 'ブラウザの仮想カセットにプログラムを保存(CSAVE)・読込(CLOAD)します。',
          sample: 'CSAVE "MYPROG"',
        },
        {
          syntax: 'POKE 番地, 値  /  PEEK(番地)',
          meaning: '64KB 仮想メモリ(0~65535)へ1バイト(0~255)を書き込んだり読み出したりします。',
          sample: 'POKE 49152, 65 : PRINT CHR$(PEEK(49152))',
        },
        {
          syntax: 'KEY ON | OFF | LIST | 番号, "文字列"',
          meaning: 'CRT 下部の反転キーバー表示切替や、F1~F10 への文字列割り当てを行います。',
          sample: 'KEY 1, "PRINT "',
        },
        {
          syntax: '数値関数',
          meaning: 'INT, FIX, ABS, SGN, SQR, SIN, COS, TAN, ATN, EXP, LOG, RND',
        },
        {
          syntax: '文字列・書式・メモリ関数',
          meaning: 'LEN, LEFT$, RIGHT$, MID$, CHR$, ASC, STR$, VAL, SPC, STRING$, TAB, FRE, PEEK',
        },
      ],
      lesson: {
        title: 'サンプル 7-1. POKE/PEEK と文字列関数',
        lines: [
          '10 CLS',
          '20 S$ = "SANYO"',
          '30 FOR I = 1 TO LEN(S$)',
          '40 POKE 49152 + I, ASC(MID$(S$, I, 1))',
          '50 NEXT I',
          '60 PRINT "メモリ 49153-49157 から ふくげん:"',
          '70 FOR I = 1 TO LEN(S$)',
          '80 PRINT CHR$(PEEK(49152 + I));',
          '90 NEXT I',
          '100 PRINT : PRINT "のこり メモリ:"; FRE(0); "Bytes"',
        ],
        note: '文字列を1文字ずつ ASCII コード(ASC)にしてメモリへ POKE し、PEEK と CHR$ で復元するサンプルです。',
      },
      tip: 'ショートカット: F1~F5(下部キー)、Shift(バンク1↔2切替)、↑/↓(入力履歴)、Ctrl+C / ESC(実行中断)。',
    },
  ],
};
