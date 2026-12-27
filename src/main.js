import { delay, playMacro, setTypingDelay, startEmergencyStop } from "./keyboard/player.js";

import { uIOhook } from "@fainthit/uiohook-napi-suppress";
import { cancelShutdown } from "./system/shutdown.js";
import { launchNexonGame } from "./utils/start.js";

import { clickTemplate, doubleClickTemplate } from "./templateMatcher/templateMatcher.js";
import { isMapleStoryRunning } from "./healthCheck/healthCheck.js";

import { pressInterceptionKey } from "./keyboard/backends/interceptionBackend.js";
import "dotenv/config";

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
const initScenario = [
  {
    name: "게임 실행",
    run: async ({ signal }) => {
      launchNexonGame();
      while(true) {
        const loadComplete = await doubleClickTemplate( "./src/templates/전투력.png", { threshold: 0.9 } );
        if (loadComplete.success) {
          break
        }
        await delay(1000, { signal });
      }
    }
  },
  {
    name: "서버 선택",
    run: async ({ signal }) => {
      await doubleClickTemplate( "./src/templates/크로아1.png", { threshold: 0.9 } );
      await doubleClickTemplate( "./src/templates/크로아2.png", { threshold: 0.9 } );
      playMacro("choose-server", { signal })
    }
  },
  {
    name: "캐릭터 선택",
    run: async ({ signal }) => {
      while(true) {
        const loadComplete = await clickTemplate( "./src/templates/아란.png", { threshold: 0.9 } );
        if (loadComplete.success) {
          break
        }
        await delay(1000, { signal });
      }
      playMacro("movePortal", { signal });
      await delay(500, { signal });
      playMacro("enter", { signal });
      await delay(60000, { signal });
    }
  },
]
const scenario = [
  // {
  //   name: "테스트",
  //   run: async ({ signal }) => {
  //     if (signal.aborted) throw new Error("중단됨");
  //     // await pressInterceptionKey("3");  // 기본공격
  //     // await doubleClickTemplate( "./src/templates/메이플소식.png", { threshold: 0.9 } );
  //     // await delay(1233123, { signal });
  //     // console.log("3초 안에 메모장을 활성화하세요.");
  //     // await delay(3123, { signal });
  //     // await pressInterceptionKey("a");     // 소문자 a
  //     // await delay(3649, { signal });
  //     // await pressInterceptionKey("ctrl");  // Ctrl
  //     // await delay(3293, { signal });
  //     // await pressInterceptionKey("3");  // Ctrl
  //     // await delay(2040, { signal });
  //     // await pressInterceptionKey("space"); // Space
  //     // await delay(1050, { signal });
  //     // await pressInterceptionKey("esc");   // ESC
  //   }
  // },
  {
    name: "발록 선택",
    run: async ({ signal }) => {
      while(true) {
        const loadingComplete = await doubleClickTemplate( "./src/templates/onoff.png", { threshold: 0.9 } );
        if (loadingComplete.success) break;
        await delay(500, { signal });
      }
      const isInLoby = await doubleClickTemplate( "./src/templates/발록로비.png", { threshold: 0.9 } );
      const isInBoss = await doubleClickTemplate( "./src/templates/발록인게임.png", { threshold: 0.9 } );
      if (!isInLoby.success && !isInBoss.success) {
        await doubleClickTemplate( "./src/templates/보스아이콘.png", { threshold: 0.9 } );
        await doubleClickTemplate( "./src/templates/발록.png", { threshold: 0.9 } );
        await doubleClickTemplate( "./src/templates/보스이동.png", { threshold: 0.9 } );
        await doubleClickTemplate( "./src/templates/이미확인.png", { threshold: 0.9 } );
        await delay(1000, { signal });
      }
    }
  },
  {
    name: "채널 변경",
    run: async ({ signal }) => {
      while(true) {
        const loadingComplete = await doubleClickTemplate( "./src/templates/onoff.png", { threshold: 0.9 } );
        if (loadingComplete.success) break;
        await delay(500, { signal });
      }
      const isInGame = await doubleClickTemplate( "./src/templates/발록인게임.png", { threshold: 0.9 } );
      if (!isInGame.success) {
        await doubleClickTemplate( "./src/templates/채널이동아이콘.png", { threshold: 0.9 } );
        await playMacro("moveChannel", { signal });
        await delay(1000, { signal });
      }
    }
  },
  {
    name: "무영 말걸기",
    run: async ({ signal }) => {
      while(true) {
        const loadingComplete = await doubleClickTemplate( "./src/templates/onoff.png", { threshold: 0.9 } );
        if (loadingComplete.success) break;
        await delay(500, { signal });
      }
      const isInGame = await doubleClickTemplate( "./src/templates/발록인게임.png", { threshold: 0.9 } );
      if (!isInGame.success) {
        await doubleClickTemplate( "./src/templates/스킬북.png", { threshold: 0.9 } );
        await doubleClickTemplate( "./src/templates/1차1.png", { threshold:0.95 } );
        await doubleClickTemplate( "./src/templates/1차스키드대쉬.png", { threshold: 0.9 } );
        await delay(1519, { signal });
        await doubleClickTemplate( "./src/templates/무영.png", { threshold: 0.9 } );
        await doubleClickTemplate( "./src/templates/입장하기.png", { threshold: 0.9 } );
        await delay(1000, { signal });
      }
    }
  },
  {
    name: "자리잡기",
    run: async ({ signal }) => {
      while(true) {
        const loadingComplete = await doubleClickTemplate( "./src/templates/onoff.png", { threshold: 0.9 } );
        if (loadingComplete.success) break;
        await delay(500, { signal });
      }
      const isBossing = await doubleClickTemplate( "./src/templates/발록인게임.png", { threshold: 0.9 } );
      if (isBossing.success) {
        await playMacro("watchLeft", { signal });
        await doubleClickTemplate( "./src/templates/0차1.png", { threshold:0.95 } );
        for (let i = 0; i < 6; i++) {
          await doubleClickTemplate("./src/templates/0차제트부스터.png", { threshold: 0.9 });
        }
        await doubleClickTemplate( "./src/templates/1차1.png", { threshold: 0.9 } );
        await doubleClickTemplate( "./src/templates/1차로켓부스터.png", { threshold: 0.9 } );
        await playMacro("watchRight", { signal });
        await doubleClickTemplate( "./src/templates/4차1.png", { threshold: 0.9 } );
        await doubleClickTemplate( "./src/templates/4차디스토션필드.png", { threshold: 0.9 } );
        await delay(2000, { signal });
        await playMacro("watchLeft", { signal });
      }
    }
  },
  {
    name: "3분 대기",
    run: async ({ signal }) => {
      const isBossing = await doubleClickTemplate( "./src/templates/발록인게임.png", { threshold: 0.9 } );
      if (isBossing.success) {
        await delay(156000, { signal });  
      }
    }
  },
  {
    name: "발록 죽이기",
    run: async ({ signal }) => {
      const isBossing = await doubleClickTemplate( "./src/templates/발록인게임.png", { threshold: 0.9 } );
      if (isBossing.success) {
        while(true) {
          await delay(9000, { signal });
          await playMacro("watchRight", { signal });
          await doubleClickTemplate( "./src/templates/4차1.png", { threshold: 0.9 } );
          await doubleClickTemplate( "./src/templates/4차디스토션필드.png", { threshold: 0.9 } );
          await delay(11000, { signal });
          const isBossing2 = await doubleClickTemplate( "./src/templates/발록인게임.png", { threshold: 0.9 } );
          if (!isBossing2.success) {
            break
          }
        }
      }
    }
  },
  {
    name: "전리품 챙기기",
    run: async ({ signal }) => {
      const isEnd = await doubleClickTemplate( "./src/templates/발록보상.png", { threshold: 0.9 } );
      if (isEnd.success) {
        await playMacro("watchLeft", { signal });
        await doubleClickTemplate( "./src/templates/0차1.png", { threshold: 0.9 } );
        for (let i = 0; i < 6; i++) {
          await doubleClickTemplate("./src/templates/0차제트부스터.png", { threshold: 0.9 });
        }
        await playMacro("watchRight", { signal });
        for (let i = 0; i < 2; i++) {
          await doubleClickTemplate("./src/templates/0차제트부스터.png", { threshold: 0.9 });
        }
        await delay(1000, { signal });
        await pressInterceptionKey("3");  // 기본공격
        await delay(5000, { signal });
      }
    }
  },
  {
    name: "나가기",
    run: async ({ signal }) => {
      const isEnd = await doubleClickTemplate( "./src/templates/발록보상.png", { threshold: 0.9 } );
      if (isEnd.success) {
        while(true) {
          await playMacro("watchLeft", { signal });
          await doubleClickTemplate( "./src/templates/0차1.png", { threshold: 0.9 } );
          for (let i = 0; i < 6; i++) {
            await doubleClickTemplate("./src/templates/0차제트부스터.png", { threshold: 0.9 });
          }
          await doubleClickTemplate( "./src/templates/1차1.png", { threshold: 0.9 } );
          await doubleClickTemplate( "./src/templates/1차로켓부스터.png", { threshold: 0.9 } );
          await delay(1000, { signal });
          await playMacro("watchRight", { signal });
          await doubleClickTemplate( "./src/templates/1차스키드대쉬.png", { threshold: 0.9 } );
          await doubleClickTemplate( "./src/templates/0차1.png", { threshold: 0.9 } );
          await doubleClickTemplate( "./src/templates/0차제트부스터.png", { threshold: 0.9 } );
          await delay(1500, { signal });
          await playMacro("watchLeft", { signal });
          await doubleClickTemplate( "./src/templates/0차1.png", { threshold: 0.9 } );
          await doubleClickTemplate( "./src/templates/0차제트부스터.png", { threshold: 0.9 } );
          await delay(1000, { signal });
          await playMacro("movePortal", { signal });
          await playMacro("up", { signal });
          await delay(1000, { signal });

          const isStillHere = await doubleClickTemplate( "./src/templates/발록보상.png", { threshold: 0.9 } );
          if (!isStillHere.success) {
            break
          }
        }
        await delay(1000, { signal });
      }
    }
  },
  {
    name: "장비 분해",
    run: async ({ signal }) => {
      await doubleClickTemplate( "./src/templates/인벤토리.png", { threshold: 0.9 } );
      await doubleClickTemplate( "./src/templates/분해합성.png", { threshold: 0.9 } );
      await doubleClickTemplate( "./src/templates/일괄등록.png", { threshold: 0.9 } );
      await doubleClickTemplate( "./src/templates/인벤토리.png", { threshold: 0.9 } );
      await doubleClickTemplate( "./src/templates/분해.png", { threshold: 0.9 } );
      await doubleClickTemplate( "./src/templates/이미확인.png", { threshold: 0.9 } );
      await delay(3000, { signal }); // 분해 시간 걸리니까 기다려라잉
      await doubleClickTemplate( "./src/templates/분해완료.png", { threshold: 0.9 } );
      await pressInterceptionKey("esc");
      await delay(512, { signal });
      await pressInterceptionKey("esc");
      await delay(1012, { signal });
    }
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

  if (!(await isMapleStoryRunning())) {
    console.log("초기 시나리오 시작");
    for (const [index, step] of initScenario.entries()) {
      if (signal.aborted) {
        throw Object.assign(new Error("사용자에 의해 중단됨"), { name: "AbortError" });
      }
  
      console.log(`[${index + 1}/${initScenario.length}] ${step.name}`);
      await step.run({ signal });
  
      // 마지막 단계 도중 F12가 눌린 경우에도 종료 예약으로 넘어가지 않는다.
      if (signal.aborted) {
        throw Object.assign(new Error("사용자에 의해 중단됨"), { name: "AbortError" });
      }
    }
    console.log("초기 시나리오 실행 완료.");
  }

  let loopCount = 0;

  while (!signal.aborted) {
    loopCount++;
    console.log(`\n========== ${loopCount}회차 시작 ==========\n`);
    for (const [index, step] of scenario.entries()) {
      if (signal.aborted) {
        throw Object.assign(new Error("사용자에 의해 중단됨"), {
          name: "AbortError"
        });
      }
      // 실행 도중 게임이 종료되었는지도 확인
      if (!(await isMapleStoryRunning())) {
        console.log("MapleStory.exe가 종료되었습니다.");
        throw Object.assign(new Error("게임 종료 감지"), {
          name: "GameExitError"
        });
      }
      console.log(`[${index + 1}/${scenario.length}] ${step.name}`);
      await step.run({ signal });
    }
    console.log(`\n========== ${loopCount}회차 완료 ==========\n`);
  }


  // for (const [index, step] of scenario.entries()) {
  //   if (signal.aborted) {
  //     throw Object.assign(new Error("사용자에 의해 중단됨"), { name: "AbortError" });
  //   }

  //   console.log(`[${index + 1}/${scenario.length}] ${step.name}`);
  //   await step.run({ signal });

  //   // 마지막 단계 도중 F12가 눌린 경우에도 종료 예약으로 넘어가지 않는다.
  //   if (signal.aborted) {
  //     throw Object.assign(new Error("사용자에 의해 중단됨"), { name: "AbortError" });
  //   }
  // }

  // console.log("\n모든 시나리오 실행 완료.");

  // if (ENABLE_SHUTDOWN) {
  //   await scheduleShutdown({
  //     delaySeconds: SHUTDOWN_DELAY_SECONDS,
  //     force: FORCE_CLOSE_APPS
  //   });
  //   shutdownWasScheduled = true;

  //   console.log(`종료까지 ${SHUTDOWN_DELAY_SECONDS}초 남았습니다. 취소하려면 F12를 누르세요.`);
  //   await delay((SHUTDOWN_DELAY_SECONDS + 1) * 1000, { signal });
  // } else {
  //   console.log("종료 기능은 비활성화되어 있습니다. ENABLE_SHUTDOWN을 true로 바꾸면 종료됩니다.");
  // }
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
