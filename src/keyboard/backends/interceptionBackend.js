
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const scriptPath = join(__dirname, "interception_test.py");

export function pressInterceptionKey(key) {
  if (typeof key !== "string" || !key.trim()) {
    return Promise.reject(new Error("입력할 키를 지정해야 합니다."));
  }

  return new Promise((resolve, reject) => {
    const child = spawn(
      "py",
      ["-3", scriptPath, key],
      {
        stdio: "inherit",
        windowsHide: true
      }
    );

    child.on("error", reject);

    child.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Interception 종료 코드: ${code}`));
      }
    });
  });
}
