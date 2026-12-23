
import ctypes
from ctypes import wintypes
import time
import sys

user32 = ctypes.WinDLL("user32", use_last_error=True)

# Windows Input Constants
INPUT_KEYBOARD = 1
KEYEVENTF_EXTENDEDKEY = 0x0001
KEYEVENTF_KEYUP = 0x0002
KEYEVENTF_SCANCODE = 0x0008

ULONG_PTR = ctypes.c_size_t


# Windows Input Structures
class MOUSEINPUT(ctypes.Structure):
    _fields_ = [
        ("dx", wintypes.LONG),
        ("dy", wintypes.LONG),
        ("mouseData", wintypes.DWORD),
        ("dwFlags", wintypes.DWORD),
        ("time", wintypes.DWORD),
        ("dwExtraInfo", ULONG_PTR)
    ]


class KEYBDINPUT(ctypes.Structure):
    _fields_ = [
        ("wVk", wintypes.WORD),
        ("wScan", wintypes.WORD),
        ("dwFlags", wintypes.DWORD),
        ("time", wintypes.DWORD),
        ("dwExtraInfo", ULONG_PTR)
    ]


class HARDWAREINPUT(ctypes.Structure):
    _fields_ = [
        ("uMsg", wintypes.DWORD),
        ("wParamL", wintypes.WORD),
        ("wParamH", wintypes.WORD)
    ]


class INPUTUNION(ctypes.Union):
    _fields_ = [
        ("mi", MOUSEINPUT),
        ("ki", KEYBDINPUT),
        ("hi", HARDWAREINPUT)
    ]


class INPUT(ctypes.Structure):
    _fields_ = [
        ("type", wintypes.DWORD),
        ("union", INPUTUNION)
    ]


user32.SendInput.argtypes = [
    wintypes.UINT,
    ctypes.POINTER(INPUT),
    ctypes.c_int
]

user32.SendInput.restype = wintypes.UINT


# Keyboard Scan Codes
KEY_MAP = {
    "W": 0x11,
    "A": 0x1E,
    "S": 0x1F,
    "D": 0x20,
    "SPACE": 0x39,
    "SHIFT": 0x2A,
    "C": 0x2E,
    "R": 0x13,
    "M": 0x32,
    "ESC": 0x01,
    "UP": 0x48,
    "DOWN": 0x50,
    "LEFT": 0x4B,
    "RIGHT": 0x4D
}

EXTENDED_KEYS = {
    "UP",
    "DOWN",
    "LEFT",
    "RIGHT"
}

pressed_keys = set()


# Send keyboard input using scan codes
def send_key(key, release=False):
    if key not in KEY_MAP:
        return False

    flags = KEYEVENTF_SCANCODE

    if key in EXTENDED_KEYS:
        flags |= KEYEVENTF_EXTENDEDKEY

    if release:
        flags |= KEYEVENTF_KEYUP

    keyboard_input = KEYBDINPUT(
        wVk=0,
        wScan=KEY_MAP[key],
        dwFlags=flags,
        time=0,
        dwExtraInfo=0
    )

    input_event = INPUT(
        type=INPUT_KEYBOARD,
        union=INPUTUNION(ki=keyboard_input)
    )

    ctypes.set_last_error(0)

    result = user32.SendInput(
        1,
        ctypes.byref(input_event),
        ctypes.sizeof(INPUT)
    )

    if result != 1:
        error = ctypes.get_last_error()

        print(
            f"SendInput failed: {key}, Error: {error}",
            file=sys.stderr,
            flush=True
        )

        return False

    return True


# Press a key
def press_key(key):
    key = key.upper()

    if key in KEY_MAP and key not in pressed_keys:
        if send_key(key):
            pressed_keys.add(key)


# Release a key
def release_key(key):
    key = key.upper()

    if key in pressed_keys:
        if send_key(key, release=True):
            pressed_keys.discard(key)


# Emergency release
def release_all():
    for key in list(pressed_keys):
        release_key(key)


# Notepad test
def test_controller():
    print("VelocityX Input Engine Started")
    print("Input Mode: SendInput + Scan Codes")
    print("Open Notepad within 5 seconds...")

    time.sleep(5)

    for key in ["W", "A", "S", "D"]:
        press_key(key)
        time.sleep(0.1)
        release_key(key)
        time.sleep(0.3)

    print("Keyboard test completed!")


# Direct game test
def test_game():
    print("VelocityX Game Test Started")
    print("Focus the game within 5 seconds...")

    time.sleep(5)

    # Accelerate
    press_key("W")
    time.sleep(3)

    # Accelerate and turn left
    press_key("A")
    time.sleep(1)
    release_key("A")

    # Accelerate and turn right
    press_key("D")
    time.sleep(1)
    release_key("D")

    release_key("W")

    print("Game test completed!")


# Receive commands from Node.js
def start_engine():
    print("VelocityX Input Engine Ready", flush=True)
    print("Input Mode: SendInput + Scan Codes", flush=True)

    for line in sys.stdin:
        command = line.strip().upper().split()

        if not command:
            continue

        if command[0] == "RELEASE_ALL":
            release_all()

        elif len(command) == 2:
            action, key = command

            if action == "PRESS":
                press_key(key)

            elif action == "RELEASE":
                release_key(key)


if __name__ == "__main__":
    try:
        if "--test" in sys.argv:
            test_controller()

        elif "--game-test" in sys.argv:
            test_game()

        else:
            start_engine()

    except KeyboardInterrupt:
        pass

    finally:
        release_all()
