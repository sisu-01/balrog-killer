import sys
import interception

def main():
  if len(sys.argv) < 2:
    raise ValueError("입력할 키를 지정해주세요.")

  key = sys.argv[1].strip()

  if not key:
    raise ValueError("키 이름이 비어 있습니다.")

  # 키보드 장치 연결
  interception.auto_capture_devices(
    keyboard=True,
    mouse=False,
    verbose=True
  )

  # 대문자 알파벳은 Shift 조합으로 처리
  if len(key) == 1 and key.isalpha() and key.isupper():
    with interception.hold_key("shift"):
      interception.press(key.lower())
  else:
    interception.press(key.lower())

  # print(f"Interception 입력 완료: {key}")


if __name__ == "__main__":
  main()