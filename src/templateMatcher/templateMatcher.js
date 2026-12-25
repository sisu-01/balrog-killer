
import screenshot from "screenshot-desktop";
import sharp from "sharp";
import cvModule from "@techstark/opencv-js";

import {
  mouse,
  Point,
  straightTo,
  Button,
} from "@nut-tree-fork/nut-js";

mouse.config.mouseSpeed = 700;

// OpenCV 초기화 결과 캐싱
let cvInstance = null;

async function getCV() {
  if (cvInstance) return cvInstance;

  if (cvModule instanceof Promise) {
    cvInstance = await cvModule;
  } else if (cvModule.Mat) {
    cvInstance = cvModule;
  } else {
    await new Promise((resolve) => {
      cvModule.onRuntimeInitialized = resolve;
    });

    cvInstance = cvModule;
  }

  return cvInstance;
}

/**
 * 이미지 Buffer를 OpenCV Grayscale Mat으로 변환
 */
async function toGrayMat(buffer) {
  const cv = await getCV();

  const { data, info } = await sharp(buffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rgba = new cv.Mat(
    info.height,
    info.width,
    cv.CV_8UC4
  );

  const gray = new cv.Mat();

  try {
    rgba.data.set(data);

    cv.cvtColor(
      rgba,
      gray,
      cv.COLOR_RGBA2GRAY
    );

    return gray;
  } finally {
    rgba.delete();
  }
}

/**
 * 현재 화면 캡처
 *
 * @param {object} options
 * @param {number|string} options.displayId 모니터 ID
 * @returns {Promise<Buffer>}
 */
export async function captureScreenshot({ displayId } = {}) {
  const options = { format: "png" };

  if (displayId !== undefined) {
    options.screen = displayId;
  }

  return await screenshot(options);
}

/**
 * 캡처된 스크린샷에서 템플릿 이미지 검색
 *
 * @param {Buffer} screenshotBuffer 캡처 이미지
 * @param {string} templatePath 템플릿 이미지 경로
 * @param {object} options
 * @param {number} options.threshold 매칭 신뢰도 (0~1)
 * @returns {Promise<object|null>}
 */
export async function findTemplateInScreenshot(
  screenshotBuffer,
  templatePath,
  { threshold = 0.9 } = {}
) {
  if (threshold < 0 || threshold > 1) {
    throw new RangeError("threshold는 0~1 사이여야 합니다.");
  }

  const cv = await getCV();

  let screenMat;
  let templateMat;
  let resultMat;

  try {
    screenMat = await toGrayMat(screenshotBuffer);
    templateMat = await toGrayMat(
      await sharp(templatePath).png().toBuffer()
    );

    if (
      templateMat.cols > screenMat.cols ||
      templateMat.rows > screenMat.rows
    ) {
      return null;
    }

    resultMat = new cv.Mat();

    // 템플릿 매칭 수행
    cv.matchTemplate(
      screenMat,
      templateMat,
      resultMat,
      cv.TM_CCOEFF_NORMED
    );

    // 가장 유사한 위치 검색
    const { maxVal, maxLoc } = cv.minMaxLoc(resultMat);

    // 신뢰도 검사
    if (!Number.isFinite(maxVal) || maxVal < threshold) {
      return null;
    }

    const width = templateMat.cols;
    const height = templateMat.rows;

    return {
      x: maxLoc.x,
      y: maxLoc.y,
      width,
      height,

      // 이미지 중심 좌표
      centerX: maxLoc.x + width / 2,
      centerY: maxLoc.y + height / 2,

      confidence: Number(maxVal.toFixed(4)),
    };
  } finally {
    screenMat?.delete();
    templateMat?.delete();
    resultMat?.delete();
  }
}

/**
 * 현재 화면에서 템플릿 이미지 검색
 */
export async function findTemplate(
  templatePath,
  { threshold = 0.9, displayId } = {}
) {
  const screenBuffer = await captureScreenshot({ displayId });

  return await findTemplateInScreenshot(
    screenBuffer,
    templatePath,
    { threshold }
  );
}

/**
 * 검색된 좌표를 한 번 클릭
 */
export async function clickMatch(match) {
  if (!match) {
    return false;
  }

  const x = Math.round(match.centerX);
  const y = Math.round(match.centerY);

  await moveCurvedTo(new Point(x, y));

  await mouse.click(Button.LEFT);

  return true;
}

/**
 * 템플릿 검색부터 더블클릭까지 수행
 */
export async function clickTemplate(
  templatePath,
  options = {}
) {
  const match = await findTemplate(
    templatePath,
    options
  );

  if (!match) {
    return {
      success: false,
      match: null,
    };
  }

  await clickMatch(match);

  return {
    success: true,
    match,
  };
}

/**
 * 검색된 좌표를 더블클릭
 */
export async function doubleClickMatch(match) {
  if (!match) {
    return false;
  }

  const x = Math.round(match.centerX);
  const y = Math.round(match.centerY);

  await moveCurvedTo(new Point(x, y));

  await mouse.doubleClick(Button.LEFT);

  return true;
}

/**
 * 템플릿 검색부터 더블클릭까지 수행
 */
export async function doubleClickTemplate(
  templatePath,
  options = {}
) {
  const match = await findTemplate(
    templatePath,
    options
  );

  if (!match) {
    return {
      success: false,
      match: null,
    };
  }

  await doubleClickMatch(match);

  return {
    success: true,
    match,
  };
}

/**
 * 시작과 끝이 느리고 중간이 빠른 이동 속도
 */
function easeInOutCubic(t) {
  return t < 0.5
    ? 4 * t * t * t
    : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * 두 지점 사이에 3차 베지어 곡선 생성
 */
function createBezierPath(start, end) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;

  const distance = Math.hypot(dx, dy);

  if (distance < 1) {
    return [new Point(end.x, end.y)];
  }

  // 이동 방향에 수직인 벡터
  const normalX = -dy / distance;
  const normalY = dx / distance;

  // 곡선의 휘어지는 정도
  const direction = Math.random() < 0.5 ? 1 : -1;
  const offset = Math.min(55, distance * 0.14) * direction;

  // 첫 번째 제어점
  const control1 = new Point(
    start.x + dx * 0.3 + normalX * offset,
    start.y + dy * 0.3 + normalY * offset
  );

  // 두 번째 제어점
  const control2 = new Point(
    start.x + dx * 0.7 + normalX * offset * 0.35,
    start.y + dy * 0.7 + normalY * offset * 0.35
  );

  const steps = Math.min(
    80,
    Math.max(25, Math.ceil(distance / 10))
  );

  const points = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;

    // 3차 베지어 곡선
    const x =
      u ** 3 * start.x +
      3 * u ** 2 * t * control1.x +
      3 * u * t ** 2 * control2.x +
      t ** 3 * end.x;

    const y =
      u ** 3 * start.y +
      3 * u ** 2 * t * control1.y +
      3 * u * t ** 2 * control2.y +
      t ** 3 * end.y;

    points.push(
      new Point(
        Math.round(x),
        Math.round(y)
      )
    );
  }

  return points;
}

/**
 * 곡선 경로를 따라 마우스 이동
 */
async function moveCurvedTo(target) {
  const start = await mouse.getPosition();

  const path = createBezierPath(start, target);

  await mouse.move(
    path,
    easeInOutCubic
  );
}