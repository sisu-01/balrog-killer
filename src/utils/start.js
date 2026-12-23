import { execFile } from 'node:child_process';

export function launchNexonGame() {
  execFile('schtasks.exe', [
    '/run',
    '/tn',
    'NexonGameLaunch'
  ], (error, stdout, stderr) => {
    if (error) {
      console.error('게임 실행 요청 실패:', stderr || error.message);
      return;
    }

    console.log('게임 실행 요청 완료');
  });
}