# 🖥️ GS-BASIC Web

> **Status:** 🚧 개발 진행 중 (Work in Progress)

1983년 금성사(현 LG전자)의 8비트 가정용·교육용 컴퓨터 **금성 패미콤 FC-100**에 탑재되었던 **GS-BASIC V1.0 (By Microsoft)** 환경을 웹 브라우저에서 재현하는 오픈소스 인터프리터 및 레트로 컴퓨팅 프로젝트입니다.

🔗 **Repository:** [https://github.com/nabenabi/GS-BASIC_Web](https://github.com/nabenabi/GS-BASIC_Web)  
🌐 **Live Demo:** *(Vercel 배포 후 링크 업데이트 예정)*

---

## ✨ 기획 및 목표 기능

- [ ] **클래식 부팅 화면 재현:** 전원 인가 시 출력되는 `GS-BASIC V1.0 By Microsoft` 부팅 메시지와 `Ready` 프롬프트 구현
- [ ] **브라우저 기반 BASIC 인터프리터:** 별도 설치 없이 웹에서 직접 BASIC 코드를 작성하고 즉시 실행
- [ ] **레트로 디스플레이 & 사운드:** HTML5 Canvas 기반 화면 출력 및 Web Audio API 비프음 구현
- [ ] **FC-100 편의 기능 오마주:** 원키 명령어 단축 입력 지원 및 예제 코드 실행

---

## 📖 GS-BASIC 실행 예시 (목표)

부팅 후 `Ready` 프롬프트 상태에서 줄 번호와 함께 코드를 입력하고 `RUN`으로 실행합니다.

```basic
10 CLS
20 PRINT "GS-BASIC V1.0 BY MICROSOFT"
30 FOR I = 1 TO 5
40 PRINT "HELLO GOLDSTAR! "; I
50 NEXT I
RUN
```

### 구현 예정 명령어 목록
- **시스템 제어:** `RUN`, `LIST`, `NEW`, `CLS`, `STOP`, `CONT`
- **입출력 및 제어문:** `PRINT`, `INPUT`, `LET`, `IF ... THEN`, `GOTO`, `GOSUB`, `RETURN`, `FOR ... TO ... STEP ... NEXT`
- **그래픽 / 사운드:** `SCREEN`, `COLOR`, `PSET`, `LINE`, `BEEP`, `SOUND`

---

## 🛠️ 예정 기술 스택

- **Frontend:** TypeScript / Vite (또는 Vanilla JS)
- **Graphics & Audio:** HTML5 Canvas, Web Audio API
- **Deployment:** Vercel

---

## 🚀 로컬 실행 방법

*(프로젝트 초기 세팅 후 업데이트 예정)*

```bash
git clone https://github.com/nabenabi/GS-BASIC_Web.git
cd GS-BASIC_Web
npm install
npm run dev
```

---

## 📜 역사적 배경 (FC-100 & GS-BASIC)

- **GS-BASIC**은 1983년 금성사가 출시한 **금성 패미콤 FC-100**(산요 PHC-25 기반)의 24KB 내장 ROM에 탑재된 BASIC 인터프리터입니다.
- 마이크로소프트의 Sanyo PHC-25용 확장 BASIC을 기반으로 금성사(GoldStar) 브랜드에 맞게 로컬라이징되었습니다.

---

## 📄 라이선스

이 프로젝트는 [MIT License](LICENSE)를 따릅니다.  
*(※ 본 프로젝트는 교육 및 레트로 컴퓨팅 보존 목적의 팬 메이드 웹 구현체이며, GoldStar / LG전자 및 Microsoft와 공식적인 관련이 없습니다.)*