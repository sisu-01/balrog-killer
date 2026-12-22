import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";

import {
    uIOhook,
    UiohookKey
} from "@fainthit/uiohook-napi-suppress";

import {
    keyboard
} from "@nut-tree-fork/nut-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MACROS_DIR = path.resolve(__dirname, "../macros");

function assertNotAborted(signal) {
    if (signal?.aborted) {
        const error = new Error("자동화가 사용자에 의해 중단되었습니다.");
        error.name = "AbortError";
        throw error;
    }
}

export function delay(ms, { signal } = {}) {
    if (!Number.isFinite(ms) || ms < 0) {
        throw new TypeError("딜레이는 0 이상의 숫자여야 합니다.");
    }

    assertNotAborted(signal);

    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            signal?.removeEventListener("abort", onAbort);
            resolve();
        }, ms);

        function onAbort() {
            clearTimeout(timer);
            signal?.removeEventListener("abort", onAbort);
            const error = new Error("자동화가 사용자에 의해 중단되었습니다.");
            error.name = "AbortError";
            reject(error);
        }

        signal?.addEventListener("abort", onAbort, { once: true });
    });
}

function validateMacroName(name) {
    if (typeof name !== "string" || !/^[a-zA-Z0-9_-]+$/.test(name)) {
        throw new Error("매크로 이름은 영문, 숫자, 하이픈(-), 밑줄(_)만 사용할 수 있습니다.");
    }
}

async function loadMacro(name) {
    validateMacroName(name);

    const filePath = path.join(MACROS_DIR, `${name}.json`);
    let raw;

    try {
        raw = await readFile(filePath, "utf8");
    } catch (error) {
        if (error.code === "ENOENT") {
            throw new Error(`매크로 파일을 찾을 수 없습니다: ${filePath}`);
        }
        throw error;
    }

    const parsed = JSON.parse(raw);
    const events = Array.isArray(parsed) ? parsed : parsed.events;

    if (!Array.isArray(events)) {
        throw new Error(`${name}.json에 events 배열이 없습니다.`);
    }

    let previousAt = -1;

    for (const [index, event] of events.entries()) {
        if (!event || !["down", "up"].includes(event.type)) {
            throw new Error(`${name}.json ${index}번째 이벤트의 type은 down 또는 up이어야 합니다.`);
        }
        if (!Number.isInteger(event.keycode) || event.keycode < 0) {
            throw new Error(`${name}.json ${index}번째 이벤트의 keycode가 올바르지 않습니다.`);
        }
        if (!Number.isFinite(event.at) || event.at < previousAt) {
            throw new Error(`${name}.json ${index}번째 이벤트의 at 값이 올바르지 않거나 순서가 뒤섞였습니다.`);
        }
        previousAt = event.at;
    }

    return events;
}

/**
 * 녹화한 키보드 이벤트를 원래 시간 간격에 맞춰 재생한다.
 * 이벤트는 uIOhook keycode로 저장되므로 같은 PC/키보드 배열에서 재생하는 것을 권장한다.
 */
export async function playMacro(name, { signal, onEvent } = {}) {
    const events = await loadMacro(name);
    assertNotAborted(signal);

    if (events.length === 0) {
        console.warn(`[매크로 건너뜀] ${name}: 녹화된 이벤트가 없습니다.`);
        return { name, played: 0 };
    }

    const playbackStartedAt = performance.now();
    const pressedKeys = new Set();
    let played = 0;

    try {
        for (const event of events) {
            assertNotAborted(signal);

            // 매번 직전 이벤트 기준으로 기다리지 않고 시작 시각 기준으로 계산해 누적 오차를 줄인다.
            const targetAt = playbackStartedAt + event.at;
            const remaining = targetAt - performance.now();

            if (remaining > 0) {
                await delay(remaining, { signal });
            }

            assertNotAborted(signal);
            uIOhook.keyToggle(event.keycode, event.type);

            if (event.type === "down") {
                pressedKeys.add(event.keycode);
            } else {
                pressedKeys.delete(event.keycode);
            }

            played += 1;
            onEvent?.(event, played, events.length);
        }

        return { name, played };
    } finally {
        // 중단되거나 JSON이 비정상이어도 눌린 상태로 남는 키가 없도록 정리한다.
        for (const keycode of pressedKeys) {
            try {
                uIOhook.keyToggle(keycode, "up");
            } catch (error) {
                console.error(`키 해제 실패 (${keycode}):`, error.message);
            }
        }
    }
}

// 아래 함수들은 코드에서 직접 키 입력을 추가할 때 사용한다.
// 예: await typeText("안녕하세요"); await tap(Key.Enter);
export async function typeText(text, { signal } = {}) {
    assertNotAborted(signal);
    await keyboard.type(String(text));
}

export async function tap(...keys) {
    await keyboard.type(...keys);
}

export async function press(...keys) {
    await keyboard.pressKey(...keys);
}

export async function release(...keys) {
    await keyboard.releaseKey(...keys);
}

export async function setTypingDelay(ms) {
    if (!Number.isFinite(ms) || ms < 0) {
        throw new TypeError("키 입력 간격은 0 이상의 숫자여야 합니다.");
    }
    keyboard.config.autoDelayMs = ms;
}

/**
 * F12를 누르면 현재 시나리오의 AbortController를 중단한다.
 * main.js에서 한 번만 호출한다.
 */
export function startEmergencyStop(controller) {
    uIOhook.on("keydown", (event) => {
        if (event.keycode === UiohookKey.F12 && !controller.signal.aborted) {
            console.warn("\nF12 감지: 자동화를 중단합니다.");
            controller.abort();
        }
    });

    uIOhook.start();
}
