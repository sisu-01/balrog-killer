import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { performance } from "node:perf_hooks";

import {
    uIOhook,
    UiohookKey
} from "@fainthit/uiohook-napi-suppress";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MACROS_DIR = path.resolve(__dirname, "../macros");

function parseArgs(argv) {
    const result = { name: null, overwrite: false };

    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];

        if (arg === "--name" && argv[i + 1]) {
            result.name = argv[i + 1];
            i += 1;
        } else if (arg.startsWith("--name=")) {
            result.name = arg.slice("--name=".length);
        } else if (arg === "--overwrite") {
            result.overwrite = true;
        }
    }

    return result;
}

function validateName(name) {
    if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
        throw new Error("매크로 이름은 영문, 숫자, 하이픈(-), 밑줄(_)만 사용할 수 있습니다.");
    }
}

function getModifiers(event) {
    return {
        ctrl: Boolean(event.ctrlKey),
        alt: Boolean(event.altKey),
        shift: Boolean(event.shiftKey),
        meta: Boolean(event.metaKey)
    };
}

const args = parseArgs(process.argv.slice(2));
let macroName = args.name;

if (!macroName) {
    const rl = readline.createInterface({ input, output });
    try {
        macroName = (await rl.question("저장할 매크로 이름을 입력하세요: ")).trim();
    } finally {
        rl.close();
    }
}

try {
    validateName(macroName);
} catch (error) {
    console.error(error.message);
    process.exit(1);
}

await mkdir(MACROS_DIR, { recursive: true });
const outputPath = path.join(MACROS_DIR, `${macroName}.json`);

if (!args.overwrite) {
    try {
        await access(outputPath);
        console.error(`이미 같은 이름의 매크로가 있습니다: ${outputPath}`);
        console.error("덮어쓰려면 --overwrite 옵션을 추가하세요.");
        process.exit(1);
    } catch (error) {
        if (error.code !== "ENOENT") throw error;
    }
}

let recording = false;
let f8IsDown = false;
let stopping = false;
let startedAt = 0;
let events = [];
const heldKeys = new Set();

function appendEvent(type, event, at = performance.now() - startedAt) {
    events.push({
        type,
        keycode: event.keycode,
        at: Math.max(0, Number(at.toFixed(3))),
        modifiers: getModifiers(event)
    });
}

function stopHook() {
    try {
        uIOhook.stop();
    } catch {
        // 이미 중지된 경우 무시
    }
}

async function stopRecording(reason = "F8") {
    if (!recording || stopping) return;

    stopping = true;
    recording = false;

    const stopAt = performance.now() - startedAt;

    // 종료 순간 아직 keyup이 기록되지 않은 키가 있으면 강제로 keyup 이벤트를 추가한다.
    for (const keycode of heldKeys) {
        events.push({
            type: "up",
            keycode,
            at: Math.max(0, Number(stopAt.toFixed(3))),
            modifiers: { ctrl: false, alt: false, shift: false, meta: false },
            synthetic: true
        });
    }
    heldKeys.clear();

    const macro = {
        version: 1,
        name: macroName,
        recordedAt: new Date().toISOString(),
        durationMs: Math.max(0, Number(stopAt.toFixed(3))),
        events
    };

    try {
        await writeFile(
            outputPath,
            JSON.stringify(macro, null, 2),
            { encoding: "utf8", flag: args.overwrite ? "w" : "wx" }
        );

        console.log(`\n녹화 저장 완료: ${outputPath}`);
        console.log(`이벤트 ${events.length}개 / ${macro.durationMs}ms`);
        console.log(`종료 방식: ${reason}`);
    } catch (error) {
        console.error("매크로 저장 실패:", error.message);
    } finally {
        stopHook();
    }
}

uIOhook.on("keydown", (event) => {
    if (event.keycode === UiohookKey.F8) {
        if (f8IsDown) return;
        f8IsDown = true;

        if (recording) {
            void stopRecording("F8");
        } else if (!stopping) {
            events = [];
            heldKeys.clear();
            startedAt = performance.now();
            recording = true;
            console.log("\n녹화 시작! 실제 키보드로 동작을 입력하세요.");
            console.log("녹화를 끝내려면 F8을 다시 누르세요.");
        }
        return;
    }

    if (!recording) return;

    appendEvent("down", event);
    heldKeys.add(event.keycode);
});

uIOhook.on("keyup", (event) => {
    if (event.keycode === UiohookKey.F8) {
        f8IsDown = false;
        return;
    }

    if (!recording) return;

    appendEvent("up", event);
    heldKeys.delete(event.keycode);
});

process.on("SIGINT", () => {
    if (recording) {
        void stopRecording("Ctrl+C");
    } else {
        stopHook();
    }
});

console.log(`매크로 이름: ${macroName}`);
console.log("F8을 눌러 녹화를 시작하세요.");
console.log("녹화 중 F8을 다시 누르면 JSON 파일로 저장됩니다.");
console.log("주의: 비밀번호 등 민감한 입력은 녹화하지 마세요.");

uIOhook.start();
