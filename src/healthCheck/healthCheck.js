import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

export async function isMapleStoryRunning() {
  try {
    const { stdout } = await execFileAsync("tasklist", [
      "/FI", "IMAGENAME eq MapleStory.exe",
      "/FO", "CSV",
      "/NH"
    ]);

    return stdout.toLowerCase().includes('"maplestory.exe"');
  } catch {
    return false;
  }
}