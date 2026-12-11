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
    description: '한글 도트 폰트 + INPUT + PLAY',
    lines: [
      '10 CLS',
      '20 PRINT "금성 패미콤 FC-100 (1983)"',
      '30 PRINT "========================"',
      '40 INPUT "이름을 입력하세요"; N$',
      '50 PLAY "O5L16CEG"',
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
      '150 PLAY "O5L16C"',
    ],
  },
  {
    id: 'sound-melody',
    label: 'PSG 3화음',
    description: 'AY-3-8910 MML PLAY 3화음 연주',
    lines: [
      '10 CLS',
      '20 PRINT "PSG 3-VOICE MML (작은 별)"',
      '30 PRINT "PRESS ESC OR CTRL+C TO STOP"',
      '40 A$ = "T130O4L4CCGGAAG2FFEEDDC2"',
      '50 B$ = "T130O3L4EEFFEEE2DDCC<BB>C2"',
      '60 C$ = "T130O2L2CFECFGCC"',
      '70 PLAY A$, B$, C$',
      '80 PRINT "DONE!"',
    ],
  },
  {
    id: 'vivaldi-winter',
    label: '사계의 겨울',
    description: '비발디 사계 겨울 1악장 3화음 PSG 연주',
    lines: [
      '10 CLS',
      '20 PRINT "VIVALDI - FOUR SEASONS: WINTER"',
      '30 PRINT "비발디 사계의 겨울 (1악장)"',
      '40 PRINT "PRESS ESC OR CTRL+C TO STOP"',
      '50 A1$ = "T128O4L8R1CCCCCCCCD-D-D-D-D-D-D-D-EEEEEEEEFFFFFFFF"',
      '60 B1$ = "T128O3L8R2A-A-A-A-A-A-A-A-A-A-A-A-B-B-B-B-B-B-B-B-GGGGGGGGA-A-A-A-A-A-A-A-"',
      '70 C1$ = "T128O2L8FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF"',
      '80 PLAY A1$, B1$, C1$',
      '90 A2$ = "T128O5L16FCA-CFCA-CFCA-CFCA-CECB-CECB-CECB-CECB-CFCA-CFCA-CD-B-FB-D-B-FB-CGEGB-GEGF4R4"',
      '100 B2$ = "T128O3L4A-A-A-A-GGGG A-A-B-B- GGF4R4"',
      '110 C2$ = "T128O2L2FFCCFB-CF4R4"',
      '120 PLAY A2$, B2$, C2$',
      '130 PRINT "DONE!"',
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
