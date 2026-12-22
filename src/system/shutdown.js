import { execFile } from "node:child_process";

function runShutdownCommand(args) {
    if (process.platform !== "win32") {
        throw new Error("컴퓨터 종료 기능은 Windows에서만 사용할 수 있습니다.");
    }

    return new Promise((resolve, reject) => {
        execFile("shutdown.exe", args, { windowsHide: true }, (error, stdout, stderr) => {
            if (error) {
                reject(new Error(stderr?.trim() || error.message));
                return;
            }
            resolve(stdout);
        });
    });
}

/** Windows 종료 예약. force=false이면 실행 중인 앱에 강제 종료를 요청하지 않는다. */
export async function scheduleShutdown({ delaySeconds = 30, force = false } = {}) {
    if (!Number.isInteger(delaySeconds) || delaySeconds < 0 || delaySeconds > 315360000) {
        throw new TypeError("종료 대기 시간은 0~315360000초 사이의 정수여야 합니다.");
    }

    const args = ["/s", "/t", String(delaySeconds)];
    if (force) args.push("/f");

    await runShutdownCommand(args);
    console.log(`Windows 종료를 ${delaySeconds}초 후 실행하도록 예약했습니다.`);
}

/** 예약된 Windows 종료를 취소한다. */
export async function cancelShutdown() {
    await runShutdownCommand(["/a"]);
    console.log("예약된 Windows 종료를 취소했습니다.");
}
