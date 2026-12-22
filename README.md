# 키보드 매크로 자동화 (Windows)

키보드 동작을 여러 개의 JSON 매크로로 녹화해 두고, `src/main.js`에서 원하는 순서로 조합해 실행하는 Node.js 프로젝트입니다.

## 1. 설치

Node.js 18 이상을 설치한 뒤 프로젝트 폴더에서 실행합니다.

```bash
npm install
```

## 2. 매크로 녹화

매크로마다 별도로 녹화 명령을 실행합니다.

```bash
npm run record -- --name chrome-open
npm run record -- --name login
npm run record -- --name chat-hello
```

녹화 프로그램이 실행되면:

1. `F8`을 눌러 녹화를 시작합니다.
2. 실제 키보드로 원하는 동작을 입력합니다.
3. `F8`을 다시 눌러 녹화를 끝냅니다.
4. `src/macros/<이름>.json`에 저장됩니다.

이미 같은 이름의 파일이 있으면 기본적으로 덮어쓰지 않습니다. 기존 매크로를 다시 녹화하려면 다음처럼 실행하세요.

```bash
npm run record -- --name chrome-open --overwrite
```

녹화 도중 비밀번호, 인증 코드, 개인정보 등 민감한 내용을 입력하지 마세요. 키보드 이벤트가 JSON에 그대로 저장됩니다.

## 3. 매크로 조합 및 직접 입력

`src/main.js`의 `scenario` 배열을 수정합니다. 위에서 아래 순서대로 실행됩니다.

```js
const scenario = [
    { name: "Chrome", run: ({ signal }) => playMacro("chrome-open", { signal }) },
    { name: "대기", run: ({ signal }) => delay(2000, { signal }) },
    { name: "로그인", run: ({ signal }) => playMacro("login", { signal }) },
    {
        name: "채팅 직접 입력",
        run: async ({ signal }) => {
            await typeText("안녕하세요", { signal });
            await tap(Key.Enter);
        }
    },
    { name: "채팅 녹화", run: ({ signal }) => playMacro("chat-hello", { signal }) }
];
```

직접 작성할 수 있는 주요 함수:

- `playMacro("매크로이름", { signal })`: 저장된 녹화 재생
- `delay(1500, { signal })`: 1.5초 대기
- `typeText("문자열", { signal })`: 문자열 입력
- `tap(Key.Enter)`: 키 또는 키 조합 입력
- `press(Key.LeftShift)` / `release(Key.LeftShift)`: 키 누르기/떼기
- `setTypingDelay(30)`: nut-js 문자 입력 간격 설정

키 상수는 `src/keyboard/keyMapper.js`에서 `Key`, `UiohookKey`를 가져와 사용합니다.

## 4. 컴퓨터 종료 설정

`src/main.js` 상단의 설정을 수정합니다.

```js
const ENABLE_SHUTDOWN = true;
const SHUTDOWN_DELAY_SECONDS = 30;
const FORCE_CLOSE_APPS = false;
```

처음에는 `ENABLE_SHUTDOWN = false` 상태로 매크로를 충분히 테스트하세요.

- `ENABLE_SHUTDOWN`: 모든 시나리오가 끝난 뒤 Windows 종료 예약
- `SHUTDOWN_DELAY_SECONDS`: 종료 예약 후 대기 시간
- `FORCE_CLOSE_APPS = false`: 앱을 강제 종료하지 않음
- `FORCE_CLOSE_APPS = true`: `/f` 옵션을 사용해 앱을 강제로 닫을 수 있음. 저장하지 않은 데이터가 손실될 수 있습니다.

자동화 실행 중 또는 종료 대기 중 `F12`를 누르면 자동화를 중단합니다. 종료 예약이 이미 시작되었다면 `shutdown /a`로 취소합니다.

## 5. 폴더 구조

```text
keyboard-macro-automation/
├─ package.json
├─ README.md
└─ src/
   ├─ main.js
   ├─ keyboard/
   │  ├─ recorder.js
   │  ├─ player.js
   │  └─ keyMapper.js
   ├─ system/
   │  └─ shutdown.js
   └─ macros/
      ├─ macro-001.json
      ├─ macro-002.json
      └─ macro-003.json
```

## 참고 및 제한

- 녹화 파일은 실제 키 입력의 키 코드와 시간 간격을 저장합니다. 같은 Windows PC와 키보드 배열에서 재생하는 것을 권장합니다.
- 한글 입력은 키보드 이벤트를 재현하므로 Windows 입력기(IME) 상태와 대상 프로그램 상태에 영향을 받습니다.
- 녹화 매크로는 입력된 비밀번호를 포함할 수 있으므로 JSON 파일을 안전하게 보관하세요.
- 관리자 권한으로 실행되는 프로그램에는 일반 권한의 Node.js가 키 입력을 전달하지 못할 수 있습니다.
- 종료 기능은 Windows 전용입니다.
