# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

EasyTypewriter for Vincent: 의사가 진료 기록을 메모장처럼 쓰면서 날짜·약어·간단 템플릿을 풀고, 검사 결과지를 줄여 EMR에 붙여 넣는 로컬 앱이다. 같은 화면(React + Vite)을 브라우저 판과 Tauri 데스크톱 판으로 낸다. 서버는 없다.

화면 문구, 주석, 커밋 메시지는 한국어로 쓴다.

## 명령

```bash
npm run dev                                   # 개발 서버 http://127.0.0.1:5174
npm run build                                 # tsc --noEmit + vite build → dist/
npm start                                     # dist/를 http://127.0.0.1:8788 에 띄운다
npm test                                      # vitest 전체
npx vitest run src/expand/labs.test.ts        # 파일 하나
npx vitest run -t "Corrected WBC"             # 이름으로 고르기
npm run desktop:build -- --no-bundle          # 데스크톱 실행 파일만
npm run desktop:build                         # 실행 파일 + NSIS 설치 파일
cd src-tauri && cargo test --release --lib    # Rust 시험(registry.rs). --release는 이미 빌드한 의존성을 다시 쓴다
```

- 린터는 없다. 타입 검사는 `npm run build`가 한다.
- 결과물: `src-tauri/target/release/EasyTypewriterForVincent.exe`, `src-tauri/target/release/bundle/nsis/`.
- 데스크톱 앱이 떠 있으면 실행 파일을 덮어쓰지 못해 `desktop:build`가 "액세스가 거부되었습니다"로 끝난다. 쓰던 글은 저장되지 않으므로 앱을 마음대로 끄지 않는다.
- 8788 서버는 `dist/`를 그대로 내보낸다. 떠 있는 동안 다시 빌드하면 새로고침만으로 새 판이 보인다.
- 버전은 `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json` 세 곳을 함께 올린다.

## 구조

**`src/expand/` — 화면과 떼어 놓은 순수 함수.** 규칙은 여기에 두고 시험한다.
- `engine.ts`: 커서 앞 토큰을 보고 확장을 `Edit`(바꿀 범위, 넣을 글, 선택할 범위, 원래 글자)로 돌려준다. 사전 타입 `Dict`도 여기 있다. 한글 상태로 친 글자도 같은 자판 자리의 영문으로 읽는다(`ui/hangul.ts`).
- `labs.ts`: 결과지 줄을 `NAMES`(이름 정규식 → 키)로 읽고 줄마다 요약을 만든다. 새 항목은 `NAMES`와 해당 줄의 묶음(`LFT`, `OTHERS` 등)에 함께 더한다.
- `reports.ts`: `[검사일시:…]`가 있는 CT·MRI 소견서를 날짜·검사명과 소견 목록으로 줄인다. 붙여 넣을 때 `labs.ts`보다 먼저 본다.

**`src/ui/Editor.tsx` — 노트패드.** `engine.ts`의 `Edit`을 `apply()`가 `document.execCommand`로 넣는다. React state를 직접 바꾸면 브라우저의 Ctrl+Z 기록이 끊기므로 이 길을 지킨다. 마지막 `Edit`은 `last`에 두어 바로 Backspace로 되돌린다.
- 영문 입력은 `onKeyDown`에서 막고 푼다. 한글 조합 중에는 바로 바꾸지 않고, 조합이 끝나 글자가 들어간 뒤 `onChange`(Tab은 `pendingTab`)에서 푼다. 입력 규칙을 고치면 두 길을 모두 본다.
- 칸은 1~3번(닫을 수 있음)과 "항상 보임" 4번(왼쪽)·5번(오른쪽)(`dict.pinned`의 템플릿이 미리 들어 있음)이다. 4·5번은 쪽마다 탭이 둘이고 탭마다 textarea가 따로 있다. `dict.pinned`의 순서는 왼쪽1, 오른쪽1, 왼쪽2, 오른쪽2다(탭이 없던 때의 두 개짜리가 그대로 읽히게). 닫은 칸과 고르지 않은 탭도 감추기만 하므로 글이 남아 있다. 감춘 textarea에는 포커스가 가지 않아 `execCommand`를 쓰면 다른 칸이 바뀐다.
- 열 블록(Alt+끌기, Alt+Shift+방향키)은 textarea의 선택이 아니다. `caret.ts`의 `measureRows()`로 잰 줄 위에 네모를 겹쳐 그리고, 범위 계산은 `expand/block.ts`가 한다. 지우기·붙여 넣기는 `Edit` 하나로 합쳐 `apply()`로 넣는다.

**사전 저장.** `App.tsx`가 `dict` state를 갖고 바뀔 때마다 localStorage에 쓴다(`dict/store.ts`). localStorage가 원본이다.
- 데스크톱 판은 `dict/registry.ts` → `src-tauri/src/registry.rs`로 `문서\EasyTypewriter\abbr-registry\my-dict.json`에도 쓰고, 그날 처음 고치기 직전의 것을 `backups\`에 10개까지 남긴다.
- `main.tsx`는 화면을 그리기 전에 `initRegistry()`를 기다린다. localStorage가 비었을 때 기본 사전이 파일을 덮지 않고 파일에서 되살리기 위해서다.
- 환경 변수 `EASYTYPEWRITER_REGISTRY_DIR`로 폴더를 바꿀 수 있다. 데스크톱 앱을 시험할 때는 이것과 `WEBVIEW2_USER_DATA_FOLDER`를 임시 폴더로 주어 사용자의 사전을 건드리지 않는다.
- 약어·템플릿의 화면 순서(알파벳)는 `DictEditor.tsx`가 따로 계산한다. 저장 순서는 바꾸지 않는다. 겹치는 약어는 먼저 등록한 것이 쓰이기 때문이다.

**한글 자판 전환.** 웹 페이지는 Windows의 한/영 상태를 바꿀 수 없다. 날짜·기간을 풀면 `Editor.tsx`가 창 제목을 잠깐 `<앱 이름> ⟦ko:번호⟧`로 바꾸고, `ui/desktop.ts`가 이를 Tauri 창 제목에 옮기며, `windows/penfree-ime.ahk`가 제목을 보고 자판을 한글로 돌린다. 앱 이름이나 실행 파일 이름을 바꾸면 이 스크립트의 정규식과 `ahk_exe`도 함께 고친다.

**사용법.** `Help.tsx`가 유일한 원본이고, `markdown.ts`가 그려진 화면을 Markdown으로 바꿔 내려받게 한다. `markdown.ts`가 아는 태그(h1~h3, p, ul·li, table, b, code, kbd, br)만 쓴다. 기능을 바꾸면 `Help.tsx`도 고친다.

## 지켜야 할 것

- **기록 본문은 파일이나 localStorage에 저장하지 않는다.** 환자 정보가 남지 않게 하려는 설계다. 저장하는 것은 사전과 화면 설정뿐이다.
- **옛 이름 `penfree`가 남은 식별자는 바꾸지 않는다.** localStorage 키(`penfree.*`)와 Tauri `identifier`(`app.penfree.desktop`)를 바꾸면 사용자가 등록한 사전이 사라진다. 사전 JSON의 `snippets` 이름도 이미 내보낸 파일 때문에 그대로 둔다(화면에서는 "간단 템플릿"이라고 부른다).
- **검사 요약은 결과지를 옮길 뿐 판단하지 않는다.** ↑↓는 결과지의 ▲▼(H/L)만 따르고 정상범위와 비교하지 않는다. 조건이 맞지 않으면 `null`을 돌려주어 원문이 그대로 붙게 한다.
- 시험과 문서의 검사 결과는 지어낸 숫자와 이름을 쓴다. 실제 결과지를 담은 파일은 커밋하지 않는다.
- `.bat`과 `.ahk`는 CRLF여야 한다(`.gitattributes`). Git Bash의 `sed -i`로 고치면 LF로 바뀔 수 있다.
