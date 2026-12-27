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










# Node.js 프로젝트에서 Interception 사용하기

이 문서는 Windows 환경에서 Node.js 프로젝트가 Python의 `pyinterception` 패키지를 통해 Interception 드라이버를 사용하기 위한 설치 절차를 설명합니다.

설치는 다음 순서로 진행합니다.

1. Python용 Interception 패키지 설치
2. Windows API 의존 패키지인 `pywin32` 설치
3. Interception 커널 드라이버 설치
4. Windows 재부팅 및 설치 확인

## 1. 사전 준비

- Windows PC
- Python 3 설치 및 Python Launcher(`py`) 사용 가능
- 관리자 권한이 있는 Windows 계정
- Node.js 프로젝트

Python이 정상적으로 설치되어 있는지 확인합니다.

```cmd
py -3 --version
```

## 2. Python Interception 패키지 설치

명령 프롬프트 또는 PowerShell에서 다음 명령을 실행합니다.

```cmd
py -3 -m pip install interception-python
```

`interception-python`은 Python 코드에서 Interception 드라이버와 통신하기 위한 패키지입니다. 패키지 설치만으로 드라이버가 설치되는 것은 아닙니다.

## 3. pywin32 설치

다음 명령으로 `pywin32`를 설치합니다.

```cmd
py -3 -m pip install --upgrade pywin32
```

`pywin32`는 Python에서 Windows API를 사용할 수 있도록 하는 패키지입니다. `win32api` 모듈을 찾을 수 없다는 오류가 발생하면 이 패키지가 설치되어 있는지 확인합니다.

## 4. Interception 드라이버 다운로드

Interception 공식 릴리스 페이지에서 **v1.0.1**을 다운로드합니다.

- [Interception v1.0.1 다운로드](https://github.com/oblitum/Interception/releases/tag/v1.0.1)

다운로드한 ZIP 파일을 원하는 위치에 압축 해제합니다. 압축 해제 후 다음 폴더를 찾습니다.

```text
Interception
└── command line installer
    └── install-interception.exe
```

## 5. Interception 드라이버 설치

드라이버 설치에는 관리자 권한이 필요합니다.

1. Windows 시작 메뉴에서 `cmd`를 검색합니다.
2. **명령 프롬프트를 관리자 권한으로 실행**합니다.
3. 아래 명령에서 경로를 실제 압축 해제 위치로 바꾸어 실행합니다.

```cmd
cd /d "압축을 푼 경로\Interception\command line installer"
```

예를 들어 ZIP 파일을 `C:\Users\사용자\Downloads`에 압축 해제했다면 다음과 같습니다.

```cmd
cd /d "C:\Users\사용자\Downloads\Interception\command line installer"
```

이어서 드라이버 설치 명령을 실행합니다.

```cmd
install-interception.exe /install
```

설치 프로그램이 성공 메시지를 출력했는지 확인합니다.

> `cd /d`는 드라이브 문자가 다른 경로로 이동할 때도 사용할 수 있도록 하는 명령입니다. 경로에 공백이 있을 수 있으므로 큰따옴표를 유지합니다.

## 6. Windows 재부팅

드라이버 설치가 끝나면 Windows를 재부팅합니다. 재부팅한 뒤 Node.js 프로젝트에서 Interception 테스트를 진행합니다.

## 7. Python 패키지 설치 확인

재부팅 후 명령 프롬프트에서 다음 명령을 실행해 Python 패키지와 `win32api`를 불러올 수 있는지 확인합니다.

```cmd
py -3 -c "import interception; import win32api; print('Python 패키지 확인 완료')"
```

오류 없이 다음 메시지가 출력되면 Python 모듈을 정상적으로 불러온 것입니다.

```text
Python 패키지 확인 완료
```

이 확인은 Python 모듈의 설치 여부를 검사합니다. 드라이버가 실제로 연결되는지는 프로젝트의 Interception 테스트 코드를 실행해 별도로 확인해야 합니다.

## 8. Node.js 프로젝트에서 테스트

이 프로젝트에서는 Node.js가 Python 테스트 스크립트를 실행하는 형태로 Interception을 사용합니다.

예를 들어 다음과 같은 구조로 구성할 수 있습니다.

```text
src
└── keyboard
    └── backends
        ├── interceptionBackend.js
        └── interception_test.py
```

Node.js에서 테스트 함수를 실행한 뒤, Python 스크립트가 오류 없이 종료되는지 확인합니다. 실제 키 입력 테스트를 할 때는 메모장 등 입력 결과를 확인할 수 있는 프로그램을 먼저 열고 편집 영역에 포커스를 둡니다.

## 문제 해결

### `ModuleNotFoundError: No module named 'win32api'`

`pywin32`가 설치되지 않았거나 다른 Python 환경에 설치된 경우 발생할 수 있습니다.

```cmd
py -3 -m pip install --upgrade pywin32
```

설치와 실행에 동일한 Python Launcher 명령(`py -3`)을 사용하고 있는지 확인합니다.

### `interception.exceptions.DriverNotFoundError`

Python 패키지가 Interception 드라이버를 찾거나 열지 못할 때 발생합니다.

다음 항목을 확인합니다.

- Interception 드라이버 설치 명령을 관리자 권한 명령 프롬프트에서 실행했는지
- `install-interception.exe /install` 명령이 성공했는지
- 드라이버 설치 후 Windows를 재부팅했는지
- Interception 드라이버 설치 과정에서 오류가 발생하지 않았는지

단순히 Python 패키지를 다시 설치하는 것만으로는 드라이버 설치 문제가 해결되지 않을 수 있습니다.

### 설치 명령에서 권한 오류가 발생하는 경우

명령 프롬프트 제목에 `관리자`가 표시되는지 확인합니다. 일반 권한 터미널에서는 드라이버 파일을 설치하지 못할 수 있습니다.

## 참고 자료

- [pyinterception 프로젝트 및 사용법](https://github.com/kennyhml/pyinterception)
- [interception-python 패키지](https://pypi.org/project/interception-python/)
- [Interception 공식 저장소](https://github.com/oblitum/Interception)
- [Interception v1.0.1 릴리스](https://github.com/oblitum/Interception/releases/tag/v1.0.1)

## 호환성 및 라이선스 참고

Interception 공식 저장소 README에는 Windows XP부터 Windows 10까지 테스트했다고 기재되어 있습니다. Windows 11 환경에서는 PC 구성과 보안 설정 등에 따라 설치 또는 동작 여부가 달라질 수 있으므로 별도 확인이 필요합니다.

또한 Interception은 사용 목적에 따라 라이선스 조건이 다릅니다. 프로젝트를 배포하거나 상업적으로 사용하는 경우 [공식 저장소의 라이선스 안내](https://github.com/oblitum/Interception#license)를 확인하세요.
