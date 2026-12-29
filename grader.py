"""Chạy và chấm bài. Dùng chung cho trình duyệt (worker.js) và cho test.mjs trên máy thật."""
import contextlib
import io
import json
import math
import sys
import traceback

FILE = "bai.py"
MAX_OUT = 20000

HINTS = {
    "IndentationError": "Các dòng trong cùng một khối phải thụt vào bằng nhau, thường là 4 dấu cách.",
    "SyntaxError": "Python không đọc được dòng này. Xem lại dấu hai chấm, dấu ngoặc và dấu nháy, cả ở dòng ngay phía trên.",
    "NameError": "Tên này chưa được tạo. Kiểm tra chính tả, chữ hoa chữ thường, hoặc bạn quên dấu nháy quanh một chuỗi.",
    "TypeError": "Hai thứ khác kiểu đang bị dùng chung, hoặc gọi hàm sai số tham số. Nhớ rằng input() luôn trả về chuỗi.",
    "ValueError": "Kiểu thì đúng nhưng giá trị không dùng được, ví dụ int('abc').",
    "ZeroDivisionError": "Đang chia cho 0. Kiểm tra số chia trước khi chia.",
    "IndexError": "Vị trí nằm ngoài danh sách. Danh sách n phần tử có vị trí từ 0 đến n - 1.",
    "KeyError": "Dictionary không có khóa này. Dùng get() hoặc kiểm tra bằng in trước.",
    "AttributeError": "Đối tượng không có thuộc tính hay phương thức này. Có thể nó đang là None, hoặc bạn quên self.",
    "RecursionError": "Hàm gọi chính nó mãi không dừng. Kiểm tra điều kiện dừng.",
    "EOFError": "Chương trình gọi input() nhiều hơn số dòng dữ liệu nhập.",
}


class TooMuch(BaseException):
    pass


class Screen(io.StringIO):
    def write(self, text):
        if self.tell() + len(text) > MAX_OUT:
            raise TooMuch
        return super().write(text)


def explain(e):
    if isinstance(e, TooMuch):
        return {"line": None, "text": "In ra quá nhiều.", "hint": "Có vòng lặp nào không dừng không?"}
    if isinstance(e, SyntaxError) and e.filename == FILE:
        line, text = e.lineno, e.msg
    else:
        lines = [f.lineno for f in traceback.extract_tb(e.__traceback__) if f.filename == FILE]
        line, text = (lines[-1] if lines else None), str(e)
    hint = next((HINTS[c.__name__] for c in type(e).__mro__ if c.__name__ in HINTS), "")
    return {"line": line, "text": f"{type(e).__name__}: {text}", "hint": hint}


def execute(code, stdin="", echo=False):
    """Chạy cả chương trình. echo: in lại dữ liệu nhập cho giống cửa sổ lệnh; khi chấm thì bỏ qua lời nhắc."""
    lines = iter(stdin.splitlines())

    def read(prompt=""):
        try:
            value = next(lines)
        except StopIteration:
            raise EOFError("hết dữ liệu nhập") from None
        if echo:
            print(f"{prompt}{value}")
        return value

    space = {"__name__": "__main__", "input": read}
    screen, error = Screen(), None
    with contextlib.redirect_stdout(screen):
        try:
            exec(compile(code, FILE, "exec"), space)
        except SystemExit:
            pass
        except BaseException as e:
            error = explain(e)
    return space, screen.getvalue(), error


def same(got, want):
    if isinstance(got, bool) != isinstance(want, bool):
        return False
    if isinstance(got, float) or isinstance(want, float):
        try:
            return math.isclose(got, want, rel_tol=1e-6, abs_tol=1e-9)
        except TypeError:
            return False
    return type(got) is type(want) and got == want


def tidy(text):
    return "\n".join(line.rstrip() for line in text.strip().splitlines())


def check(code, tests):
    results, space = [], None
    for t in tests:
        if "call" not in t and "throws" not in t:
            _, out, error = execute(code, t.get("in", ""))
            results.append({"ok": not error and tidy(out) == tidy(t["out"]), "got": tidy(out), "want": tidy(t["out"]), "in": t.get("in", ""), "error": error})
            continue
        if space is None:
            space, _, error = execute(code)
            if error:
                return [{"ok": False, "error": error}]
        if "throws" in t:
            r = {"ok": False, "call": t["throws"], "do": t.get("do", ""), "want": "ValueError", "got": "không báo lỗi", "error": None}
            with contextlib.redirect_stdout(Screen()):
                try:
                    exec(t.get("do", ""), space)
                    eval(t["throws"], space)
                except ValueError:
                    r["ok"] = True
                except BaseException as e:
                    r["error"] = explain(e)
            results.append(r)
            continue
        r = {"ok": False, "call": t["call"], "do": t.get("do", ""), "want": t["want"], "error": None}
        want = eval(t["want"], {})
        with contextlib.redirect_stdout(Screen()):
            try:
                exec(t.get("do", ""), space)
                got = eval(t["call"], space)
                r["got"], r["ok"] = repr(got)[:500], same(got, want)
                if got is None and want is not None:
                    r["note"] = "Hàm trả về None. Bạn đã return kết quả chưa, hay mới chỉ print?"
            except BaseException as e:
                r["error"] = explain(e)
        results.append(r)
    return results


def database(schema):
    import sqlite3
    db = sqlite3.connect(":memory:", isolation_level=None)
    db.execute("PRAGMA foreign_keys = ON")
    db.executescript(schema)
    return db


def query(db, code):
    """Chạy lần lượt các lệnh, trả về bảng của từng lệnh SELECT."""
    import sqlite3
    tables, part = [], ""
    for piece in code.split(";"):
        part += piece + ";"
        if not sqlite3.complete_statement(part):
            continue  # dấu chấm phẩy nằm trong chuỗi
        cursor = db.execute(part)
        if cursor.description:
            tables.append({"columns": [c[0] for c in cursor.description], "rows": [list(r) for r in cursor.fetchmany(200)]})
        part = ""
    if part.strip("; \n\t"):
        db.execute(part)
    return tables


def sql(schema, code, answer=None, probe=None):
    import sqlite3
    db = database(schema)
    try:
        got = query(db, code)
        if answer is not None and probe:
            got = query(db, probe)
    except sqlite3.Error as e:
        return {"error": {"line": None, "text": str(e), "hint": sql_hint(str(e))}}
    if answer is None:
        return {"tables": got}
    good = database(schema)
    want = query(good, answer)
    if probe:
        want = query(good, probe)
    if not got:
        return {"ok": False, "tables": [], "note": "Câu lệnh chưa trả về bảng nào."}
    got, want = got[-1], want[-1]
    a, b = got["rows"], want["rows"]
    if len(got["columns"]) != len(want["columns"]):
        note = f"Cần {len(want['columns'])} cột, bạn đang có {len(got['columns'])}."
    elif len(a) != len(b):
        note = f"Cần {len(b)} dòng, bạn đang có {len(a)}."
    elif sorted(a, key=repr) != sorted(b, key=repr):
        note = "Đúng số dòng, số cột nhưng giá trị chưa khớp."
    elif "order by" in answer.lower() and a != b:
        note = "Dữ liệu đúng rồi, chỉ còn sai thứ tự."
    else:
        return {"ok": True, "tables": [got]}
    return {"ok": False, "tables": [got], "want": want, "note": note}


def sql_hint(text):
    if "no such column" in text:
        return "Không có cột này. Xem lại tên cột trong sơ đồ bảng, và đặt chuỗi trong dấu nháy đơn."
    if "no such table" in text:
        return "Không có bảng này. Xem lại tên bảng ở đầu bài."
    if "syntax error" in text:
        return "Sai cú pháp ngay tại hoặc trước chữ được nêu. Kiểm tra dấu phẩy và thứ tự SELECT, FROM, WHERE, GROUP BY, ORDER BY."
    if "ambiguous" in text:
        return "Cột này có ở cả hai bảng. Ghi rõ tên bảng, ví dụ khach.ten."
    if "constraint failed" in text:
        return "Dữ liệu vi phạm ràng buộc của bảng: trùng khóa, bỏ trống cột bắt buộc, hoặc khóa ngoại trỏ tới dòng không có."
    return ""


def handle(text):
    q = json.loads(text)
    if q["kind"] == "run":
        _, out, error = execute(q["code"], q.get("in", ""), echo=True)
        return json.dumps({"out": out, "error": error})
    if q["kind"] == "check":
        return json.dumps({"results": check(q["code"], q["tests"])})
    return json.dumps(sql(q["schema"], q["code"], q.get("answer"), q.get("probe")))


if __name__ == "__main__":
    # test.mjs gửi vào một mảng yêu cầu, nhận lại một mảng kết quả
    sys.stdin.reconfigure(encoding="utf-8")
    sys.stdout.reconfigure(encoding="utf-8")
    answers = [json.loads(handle(json.dumps(q))) for q in json.load(sys.stdin)]
    print(json.dumps(answers))
