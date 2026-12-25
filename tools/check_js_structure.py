"""Lightweight structural check for JavaScript files when Node is unavailable.

Verifies that brackets, strings, template literals, and comments are balanced.
It is not a full parser, but it catches the common editing mistakes.

    python tools/check_js_structure.py script.js sound-effects.js
"""

import sys

PAIRS = {")": "(", "]": "[", "}": "{"}
REGEX_PREFIX = set("(,=:[!&|?{};+-*%<>~^")


def check(source):
    stack = []          # Brackets; "${" marks a template substitution.
    i, line = 0, 1
    last_significant = ""
    while i < len(source):
        ch = source[i]
        nxt = source[i + 1] if i + 1 < len(source) else ""
        if ch == "\n":
            line += 1
        if ch == "/" and nxt == "/":
            end = source.find("\n", i)
            i = len(source) if end == -1 else end
            continue
        if ch == "/" and nxt == "*":
            end = source.find("*/", i + 2)
            if end == -1:
                return f"line {line}: unterminated block comment"
            line += source.count("\n", i, end)
            i = end + 2
            continue
        if ch in "'\"":
            j = i + 1
            while j < len(source) and source[j] != ch:
                if source[j] == "\\":
                    j += 1
                if source[j] == "\n":
                    return f"line {line}: unterminated string"
                j += 1
            i = j + 1
            last_significant = "a"
            continue
        if ch == "`" or (ch == "}" and stack and stack[-1] == "${"):
            if ch == "}":
                stack.pop()
            j = i + 1
            while j < len(source):
                if source[j] == "\\":
                    j += 2
                    continue
                if source[j] == "\n":
                    line += 1
                if source[j] == "`":
                    break
                if source[j] == "$" and j + 1 < len(source) and source[j + 1] == "{":
                    stack.append("${")
                    break
                j += 1
            else:
                return f"line {line}: unterminated template literal"
            i = j + (2 if source[j] == "$" else 1)
            last_significant = "a"
            continue
        if ch == "/" and (last_significant in REGEX_PREFIX or last_significant == ""):
            j = i + 1
            in_class = False
            while j < len(source):
                c = source[j]
                if c == "\\":
                    j += 2
                    continue
                if c == "[":
                    in_class = True
                elif c == "]":
                    in_class = False
                elif c == "/" and not in_class:
                    break
                elif c == "\n":
                    return f"line {line}: unterminated regex"
                j += 1
            i = j + 1
            last_significant = "a"
            continue
        if ch in "([{":
            stack.append(ch)
        elif ch in ")]}":
            if not stack or stack[-1] != PAIRS[ch]:
                return f"line {line}: unexpected '{ch}'"
            stack.pop()
        if not ch.isspace():
            last_significant = ch if not (ch.isalnum() or ch in "_$") else "a"
        i += 1
    if stack:
        return f"unclosed {stack[-1]!r} at end of file"
    return None


if __name__ == "__main__":
    failed = False
    for path in sys.argv[1:]:
        error = check(open(path, encoding="utf-8").read())
        print(f"{path}: {'OK' if error is None else 'ERROR ' + error}")
        failed = failed or error is not None
    sys.exit(1 if failed else 0)
