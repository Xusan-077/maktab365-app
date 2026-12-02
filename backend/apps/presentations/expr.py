"""Xavfsiz matematik ifoda grammatikasi (graph, formulaLab, glossary demo). `eval` yo'q.

Grammatika frontend `features/presentations/lib/expr.ts` bilan bir xil; umumiy holatlar
`contracts/fixtures/presentation-expr.json` da (ikkala tomon testlari o'qiydi):

    expr   := term (('+' | '-') term)*
    term   := unary (('*' | '/' | yashirin ko'paytirish) unary)*
    unary  := ('-' | '+') unary | power
    power  := atom ('^' unary)?           # o'ngdan: 2^3^2 = 2^9; -x^2 = -(x^2)
    atom   := son | o'zgaruvchi | konstanta | funksiya '(' expr ')' | '(' expr ')'

Yashirin ko'paytirish: `2x`, `3(x+1)`, `(x+1)(x-1)`, `2pi`. Funksiyalar: sin cos tan sqrt abs log ln
exp. Konstantalar: pi, e. O'zgaruvchilar faqat e'lon qilinganlar (`x` va parametr kalitlari).
"""

import math
import re
from collections.abc import Callable, Iterable

FUNCTIONS: dict[str, Callable[[float], float]] = {
    "sin": math.sin,
    "cos": math.cos,
    "tan": math.tan,
    "sqrt": math.sqrt,
    "abs": abs,
    "log": math.log10,
    "ln": math.log,
    "exp": math.exp,
}
CONSTANTS = {"pi": math.pi, "e": math.e}
RESERVED = frozenset(FUNCTIONS) | frozenset(CONSTANTS)
MAX_LENGTH = 200
_TOKEN = re.compile(r"\s*(?:(\d+(?:\.\d+)?|\.\d+)|([A-Za-z_][A-Za-z0-9_]*)|(\S))")

Node = Callable[[dict[str, float]], float]


class ExprError(ValueError):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


def _tokens(source: str) -> list[tuple[str, str]]:
    out: list[tuple[str, str]] = []
    for number, name, op in _TOKEN.findall(source):
        if number:
            out.append(("num", number))
        elif name:
            out.append(("name", name))
        elif op:
            if op not in "+-*/^()":
                raise ExprError("expr_invalid_char")
            out.append(("op", op))
    return out


def _bin(op: str, left: Node, right: Node) -> Node:
    if op == "+":
        return lambda v: left(v) + right(v)
    if op == "-":
        return lambda v: left(v) - right(v)
    if op == "*":
        return lambda v: left(v) * right(v)
    if op == "/":
        return lambda v: left(v) / right(v)
    return lambda v: left(v) ** right(v)


class _Parser:
    def __init__(self, tokens: list[tuple[str, str]], variables: frozenset[str]):
        self.tokens = tokens
        self.pos = 0
        self.variables = variables

    def peek(self) -> tuple[str, str] | None:
        return self.tokens[self.pos] if self.pos < len(self.tokens) else None

    def take(self) -> tuple[str, str]:
        token = self.peek()
        if token is None:
            raise ExprError("expr_syntax")
        self.pos += 1
        return token

    def expect(self, op: str) -> None:
        if self.take() != ("op", op):
            raise ExprError("expr_syntax")

    def parse(self) -> Node:
        node = self.expr()
        if self.peek() is not None:
            raise ExprError("expr_syntax")
        return node

    def expr(self) -> Node:
        node = self.term()
        while (token := self.peek()) in (("op", "+"), ("op", "-")):
            self.pos += 1
            node = _bin(token[1], node, self.term())
        return node

    def term(self) -> Node:
        node = self.unary()
        while True:
            token = self.peek()
            if token in (("op", "*"), ("op", "/")):
                self.pos += 1
                node = _bin(token[1], node, self.unary())
            elif token is not None and (token[0] in ("num", "name") or token == ("op", "(")):
                node = _bin("*", node, self.power())
            else:
                return node

    def unary(self) -> Node:
        token = self.peek()
        if token in (("op", "-"), ("op", "+")):
            self.pos += 1
            inner = self.unary()
            if token[1] == "-":
                return lambda v: -inner(v)
            return inner
        return self.power()

    def power(self) -> Node:
        base = self.atom()
        if self.peek() == ("op", "^"):
            self.pos += 1
            return _bin("^", base, self.unary())
        return base

    def atom(self) -> Node:
        kind, value = self.take()
        if kind == "num":
            number = float(value)
            return lambda _v: number
        if kind == "name":
            if value in FUNCTIONS:
                self.expect("(")
                arg = self.expr()
                self.expect(")")
                fn = FUNCTIONS[value]
                return lambda v: fn(arg(v))
            if value in self.variables:
                return lambda v: v[value]
            if value in CONSTANTS:
                constant = CONSTANTS[value]
                return lambda _v: constant
            raise ExprError("expr_unknown_name")
        if value == "(":
            inner = self.expr()
            self.expect(")")
            return inner
        raise ExprError("expr_syntax")


def compile_expr(source: str, variables: Iterable[str]) -> Node:
    """Ifodani tekshiradi va hisoblovchi funksiyani qaytaradi; xato — `ExprError(code)`."""
    if not source.strip():
        raise ExprError("expr_empty")
    if len(source) > MAX_LENGTH:
        raise ExprError("expr_too_long")
    return _Parser(_tokens(source), frozenset(variables)).parse()


def evaluate(source: str, values: dict[str, float]) -> float:
    """Hisoblash; aniqlanmagan nuqta (0 ga bo'lish, manfiy son ildizi…) — `nan`."""
    node = compile_expr(source, values.keys())
    try:
        result = node(values)
    except (ZeroDivisionError, ValueError, OverflowError):
        return math.nan
    if isinstance(result, complex):
        return math.nan
    return float(result)
