import {
    delay,
    playMacro,
    typeText,
    tap,
    press,
    release,
    setTypingDelay,
    startEmergencyStop
} from "./keyboard/player.js";

import { Key } from "./keyboard/keyMapper.js";
import { uIOhook } from "@fainthit/uiohook-napi-suppress";
import { scheduleShutdown, cancelShutdown } from "./system/shutdown.js";

// ============================================================
// 사용자 설정
// ============================================================

// 처음에는 false로 두고 매크로 재생을 충분히 테스트하세요.
// 모든 동작이 정상임을 확인한 뒤 true로 바꾸면 마지막에 Windows 종료를 예약합니다.
const ENABLE_SHUTDOWN = false;

// 종료 예약 후 F12로 취소할 수 있도록 기본 30초 대기합니다.
const SHUTDOWN_DELAY_SECONDS = 30;

// false: 저장되지 않은 문서 등이 있으면 Windows가 종료를 보류할 수 있음
// true: 앱을 강제로 종료할 수 있어 저장하지 않은 데이터가 사라질 수 있음
const FORCE_CLOSE_APPS = true;

// nut-js로 직접 입력할 때 문자 사이의 기본 간격(ms)
await setTypingDelay(30);

// ============================================================
// 시나리오 구성
// 위에서 아래 순서대로 실행됩니다.
// 녹화 매크로와 직접 작성한 키 입력/딜레이를 자유롭게 섞을 수 있습니다.
// ============================================================

const scenario = [
    {
        name: "메모장 테스트1",
        run: ({ signal }) => playMacro("test", { signal })
    },
    {
        name: "화면 로딩 대기",
        run: ({ signal }) => delay(3000, { signal })
    },
    {
        name: "메모장 테스트2",
        run: ({ signal }) => playMacro("test", { signal })
    },

    // 직접 키 입력을 추가하고 싶다면 아래처럼 항목을 추가하세요.
    // ,{
    //     name: "주소창 열고 URL 입력",
    //     run: async ({ signal }) => {
    //         if (signal.aborted) throw new Error("중단됨");
    //         await tap(Key.LeftControl, Key.L); // Ctrl + L
    //         await typeText("https://example.com", { signal });
    //         await tap(Key.Enter);
    //     }
    // }
    // ,{
    //     name: "Shift를 누른 채 다른 키 입력",
    //     run: async () => {
    //         await press(Key.LeftShift);
    //         try {
    //             await tap(Key.A);
    //         } finally {
    //             await release(Key.LeftShift);
    //         }
    //     }
    // }
];

// ============================================================
// 실행기
// ============================================================

const controller = new AbortController();
const { signal } = controller;
let shutdownWasScheduled = false;

startEmergencyStop(controller);

try {
    console.log("자동화 시작. 중단하려면 F12를 누르세요.\n");

    for (const [index, step] of scenario.entries()) {
        if (signal.aborted) {
            throw Object.assign(new Error("사용자에 의해 중단됨"), { name: "AbortError" });
        }

        console.log(`[${index + 1}/${scenario.length}] ${step.name}`);
        await step.run({ signal });

        // 마지막 단계 도중 F12가 눌린 경우에도 종료 예약으로 넘어가지 않는다.
        if (signal.aborted) {
            throw Object.assign(new Error("사용자에 의해 중단됨"), { name: "AbortError" });
        }
    }

    console.log("\n모든 시나리오 실행 완료.");

    if (ENABLE_SHUTDOWN) {
        await scheduleShutdown({
            delaySeconds: SHUTDOWN_DELAY_SECONDS,
            force: FORCE_CLOSE_APPS
        });
        shutdownWasScheduled = true;

        console.log(`종료까지 ${SHUTDOWN_DELAY_SECONDS}초 남았습니다. 취소하려면 F12를 누르세요.`);
        await delay((SHUTDOWN_DELAY_SECONDS + 1) * 1000, { signal });
    } else {
        console.log("종료 기능은 비활성화되어 있습니다. ENABLE_SHUTDOWN을 true로 바꾸면 종료됩니다.");
    }
} catch (error) {
    if (error.name === "AbortError" || signal.aborted) {
        console.warn("\n자동화가 중단되었습니다.");
        if (shutdownWasScheduled) {
            try {
                await cancelShutdown();
            } catch (cancelError) {
                console.error("Windows 종료 예약 취소 실패:", cancelError.message);
                console.error("필요하면 명령 프롬프트에서 shutdown /a 를 실행하세요.");
            }
        }
    } else {
        console.error("자동화 오류:", error);
        if (shutdownWasScheduled) {
            try {
                await cancelShutdown();
            } catch (cancelError) {
                console.error("종료 예약 취소 실패:", cancelError.message);
            }
        }
        process.exitCode = 1;
    }
} finally {
    try {
        uIOhook.stop();
    } catch {
        // 이미 종료된 경우 무시
    }
}
