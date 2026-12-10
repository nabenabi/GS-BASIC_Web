/**
 * Curated GS-BASIC V1.0 example programs for one-click loading and execution.
 */

export interface BasicExample {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly lines: readonly string[];
}

export const BASIC_EXAMPLES: readonly BasicExample[] = [
  {
    id: 'hello-goldstar',
    label: 'HELLO FC-100',
    description: 'README 기본 반복 출력 예제',
    lines: [
      '10 CLS',
      '20 PRINT "GS-BASIC V1.0 BY MICROSOFT"',
      '30 FOR I = 1 TO 5',
      '40 PRINT "HELLO GOLDSTAR! "; I',
      '50 NEXT I',
    ],
  },
  {
    id: 'hangul-greet',
    label: '한글 인사',
    description: '한글 도트 폰트 + INPUT + BEEP',
    lines: [
      '10 CLS',
      '20 PRINT "금성 패미콤 FC-100 (1983)"',
      '30 PRINT "========================"',
      '40 INPUT "이름을 입력하세요"; N$',
      '50 BEEP',
      '60 PRINT',
      '70 PRINT "반갑습니다, "; N$; "님!"',
      '80 PRINT "GS-BASIC 세계에 오신걸 환영합니다."',
    ],
  },
  {
    id: 'retro-graphics',
    label: '그래픽 데모',
    description: 'SCREEN / COLOR / LINE / PSET',
    lines: [
      '10 SCREEN 2',
      '20 PRINT "FC-100 GRAPHICS DEMO"',
      '30 FOR I = 0 TO 5',
      '40 C = I + 7',
      '50 LINE (30 + I * 12, 36 + I * 10)-(290 - I * 12, 210 - I * 10), C, B',
      '60 NEXT I',
      '70 FOR A = 0 TO 315 STEP 15',
      '80 X = 160 + INT(COS(A * 3.14159 / 180) * 55)',
      '90 Y = 123 + INT(SIN(A * 3.14159 / 180) * 40)',
      '100 LINE (160, 123)-(X, Y), 11',
      '110 NEXT A',
      '120 FOR I = 1 TO 40',
      '130 PSET (INT(RND(1) * 320), 24 + INT(RND(1) * 210)), 15',
      '140 NEXT I',
      '150 BEEP',
    ],
  },
  {
    id: 'sound-melody',
    label: '8비트 멜로디',
    description: 'Web Audio SOUND 작은 별 연주',
    lines: [
      '10 CLS',
      '20 PRINT "PLAYING: TWINKLE STAR (작은 별)"',
      '30 PRINT "PRESS ESC OR CTRL+C TO STOP"',
      '40 SOUND 262, 6 : SOUND 262, 6',
      '50 SOUND 392, 6 : SOUND 392, 6',
      '60 SOUND 440, 6 : SOUND 440, 6',
      '70 SOUND 392, 12',
      '80 SOUND 349, 6 : SOUND 349, 6',
      '90 SOUND 330, 6 : SOUND 330, 6',
      '100 SOUND 294, 6 : SOUND 294, 6',
      '110 SOUND 262, 12',
      '120 PRINT "DONE!"',
    ],
  },
  {
    id: 'gugudan',
    label: '구구단',
    description: 'INPUT + FOR/NEXT + GOSUB 교육 예제',
    lines: [
      '10 CLS',
      '20 PRINT "=== GS-BASIC 구구단 ==="',
      '30 INPUT "몇 단을 출력할까요 (2-9)"; D',
      '40 IF D < 2 OR D > 9 THEN PRINT "2~9 사이 숫자를 입력하세요": GOTO 30',
      '50 GOSUB 100',
      '60 FOR I = 1 TO 9',
      '70 PRINT D; "X"; I; "="; D * I',
      '80 NEXT I',
      '90 GOSUB 100 : END',
      '100 PRINT "----------------------" : RETURN',
    ],
  },
];
