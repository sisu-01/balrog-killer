import {
    UiohookKey
} from "@fainthit/uiohook-napi-suppress";

import {
    Key
} from "@nut-tree-fork/nut-js";

// Nut-js Key: 직접 작성하는 단순 키 입력에 사용
// UiohookKey: 녹화 제어 키 또는 uIOhook 키 코드 조회에 사용
export { Key, UiohookKey };

/**
 * UiohookKey 이름을 숫자 키 코드로 변환한다.
 * 예: getUiohookKey("F8")
 */
export function getUiohookKey(name) {
    const keycode = UiohookKey[name];

    if (typeof keycode !== "number") {
        throw new Error(`알 수 없는 UiohookKey입니다: ${name}`);
    }

    return keycode;
}

/**
 * nut-js Key 이름을 가져온다.
 * 예: getNutKey("Enter")
 */
export function getNutKey(name) {
    const key = Key[name];

    if (key === undefined) {
        throw new Error(`알 수 없는 nut-js Key입니다: ${name}`);
    }

    return key;
}
