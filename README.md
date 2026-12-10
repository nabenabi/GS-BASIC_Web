# 🖥️ GS-BASIC Web

> **Status:** 🚧 개발 진행 중 (Work in Progress)

1983년 금성사(현 LG전자)의 8비트 가정용·교육용 컴퓨터 **금성 패미콤 FC-100**에 탑재되었던 **GS-BASIC V1.0 (By Microsoft)** 환경을 웹 브라우저에서 재현하는 오픈소스 인터프리터 및 레트로 컴퓨팅 프로젝트입니다.

🔗 **Repository:** [https://github.com/nabenabi/GS-BASIC_Web](https://github.com/nabenabi/GS-BASIC_Web)  
🌐 **Live Demo:** *(Vercel 배포 후 링크 업데이트 예정)*

---

## ✨ 기획 및 목표 기능

- [ ] **클래식 부팅 화면 재현:** 전원 인가 시 출력되는 `GS-BASIC V1.0 By Microsoft` 부팅 메시지와 `Ok` 프롬프트 구현
- [ ] **브라우저 기반 BASIC 인터프리터:** 별도 설치 없이 웹에서 직접 BASIC 코드를 작성하고 즉시 실행
- [ ] **레트로 디스플레이 & 사운드:** HTML5 Canvas 기반 화면 출력 및 Web Audio API 비프음 구현
- [ ] **FC-100 편의 기능 오마주:** 원키 명령어 단축 입력 지원 및 예제 코드 실행

---

## 📖 GS-BASIC 실행 예시 (목표)

부팅 후 `Ok` 프롬프트 상태에서 줄 번호와 함께 코드를 입력하고 `RUN`으로 실행합니다.

```basic
10 CLS
20 PRINT "GS-BASIC V1.0 BY MICROSOFT"
30 FOR I = 1 TO 5
40 PRINT "HELLO GOLDSTAR! "; I
50 NEXT I
RUN
