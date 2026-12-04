/**
 * Xavfsiz matematik ifoda grammatikasi (graph, formulaLab, glossary demo). `eval` yo'q.
 * Backend `apps/presentations/expr.py` bilan bir xil; umumiy holatlar
 * `contracts/fixtures/presentation-expr.json` da (ikkala tomon testlari o'qiydi).
 *
 *     expr   := term (('+' | '-') term)*
 *     term   := unary (('*' | '/' | yashirin ko'paytirish) unary)*
 *     unary  := ('-' | '+') unary | power
 *     power  := atom ('^' unary)?           # o'ngdan: 2^3^2 = 2^9; -x^2 = -(x^2)
 *     atom   := son | o'zgaruvchi | konstanta | funksiya '(' expr ')' | '(' expr ')'
 */

export type ExprErrorCode =
  "expr_empty" | "expr_too_long" | "expr_syntax" | "expr_unknown_name" | "expr_invalid_char";

export class ExprError extends Error {
  constructor(readonly code: ExprErrorCode) {
    super(code);
    this.name = "ExprError";
  }
}

export type ExprValues = Readonly<Record<string, number>>;
export type CompiledExpr = (values: ExprValues) => number;

const FUNCTIONS: Readonly<Record<string, (value: number) => number>> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  sqrt: Math.sqrt,
  abs: Math.abs,
  log: Math.log10,
  ln: Math.log,
  exp: Math.exp,
};
const CONSTANTS: Readonly<Record<string, number>> = { pi: Math.PI, e: Math.E };
export const EXPR_MAX_LENGTH = 200;

type Token = readonly ["num" | "name" | "op", string];

const TOKEN = /\s*(?:(\d+(?:\.\d+)?|\.\d+)|([A-Za-z_][A-Za-z0-9_]*)|(\S))/gy;

function tokenize(source: string): Token[] {
  const out: Token[] = [];
  TOKEN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN.exec(source)) !== null) {
    const [, number, name, op] = match;
    if (number) out.push(["num", number]);
    else if (name) out.push(["name", name]);
    else if (op) {
      if (!"+-*/^()".includes(op)) throw new ExprError("expr_invalid_char");
      out.push(["op", op]);
    }
  }
  return out;
}

const binary = (op: string, left: CompiledExpr, right: CompiledExpr): CompiledExpr => {
  switch (op) {
    case "+":
      return (v) => left(v) + right(v);
    case "-":
      return (v) => left(v) - right(v);
    case "*":
      return (v) => left(v) * right(v);
    case "/":
      return (v) => left(v) / right(v);
    default:
      return (v) => Math.pow(left(v), right(v));
  }
};

const isOp = (token: Token | undefined, op: string) => token?.[0] === "op" && token[1] === op;

class Parser {
  private pos = 0;

  constructor(
    private readonly tokens: Token[],
    private readonly variables: ReadonlySet<string>,
  ) {}

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private take(): Token {
    const token = this.peek();
    if (!token) throw new ExprError("expr_syntax");
    this.pos += 1;
    return token;
  }

  private expect(op: string) {
    if (!isOp(this.take(), op)) throw new ExprError("expr_syntax");
  }

  parse(): CompiledExpr {
    const node = this.expr();
    if (this.peek()) throw new ExprError("expr_syntax");
    return node;
  }

  private expr(): CompiledExpr {
    let node = this.term();
    for (let token = this.peek(); isOp(token, "+") || isOp(token, "-"); token = this.peek()) {
      this.pos += 1;
      node = binary(token![1], node, this.term());
    }
    return node;
  }

  private term(): CompiledExpr {
    let node = this.unary();
    for (;;) {
      const token = this.peek();
      if (isOp(token, "*") || isOp(token, "/")) {
        this.pos += 1;
        node = binary(token![1], node, this.unary());
      } else if (token && (token[0] === "num" || token[0] === "name" || isOp(token, "("))) {
        node = binary("*", node, this.power());
      } else {
        return node;
      }
    }
  }

  private unary(): CompiledExpr {
    const token = this.peek();
    if (isOp(token, "-") || isOp(token, "+")) {
      this.pos += 1;
      const inner = this.unary();
      return token![1] === "-" ? (v) => -inner(v) : inner;
    }
    return this.power();
  }

  private power(): CompiledExpr {
    const base = this.atom();
    if (isOp(this.peek(), "^")) {
      this.pos += 1;
      return binary("^", base, this.unary());
    }
    return base;
  }

  private atom(): CompiledExpr {
    const [kind, value] = this.take();
    if (kind === "num") {
      const number = Number(value);
      return () => number;
    }
    if (kind === "name") {
      const fn = FUNCTIONS[value];
      if (fn) {
        this.expect("(");
        const arg = this.expr();
        this.expect(")");
        return (v) => fn(arg(v));
      }
      if (this.variables.has(value)) return (v) => v[value] ?? Number.NaN;
      const constant = CONSTANTS[value];
      if (constant !== undefined) return () => constant;
      throw new ExprError("expr_unknown_name");
    }
    if (value === "(") {
      const inner = this.expr();
      this.expect(")");
      return inner;
    }
    throw new ExprError("expr_syntax");
  }
}

/** Ifodani tekshiradi va hisoblovchi funksiyani qaytaradi; xato — `ExprError(code)`. */
export function compileExpr(source: string, variables: Iterable<string>): CompiledExpr {
  if (!source.trim()) throw new ExprError("expr_empty");
  if (source.length > EXPR_MAX_LENGTH) throw new ExprError("expr_too_long");
  const node = new Parser(tokenize(source), new Set(variables)).parse();
  // Backend kabi: 0 ga bo'lish, manfiy son ildizi, toshib ketish — aniqlanmagan (NaN).
  return (values) => {
    const result = node(values);
    return Number.isFinite(result) ? result : Number.NaN;
  };
}

/** Kompilyatsiya xatosida `null` (slayd baribir ko'rsatiladi, natija «—»). */
export function tryCompileExpr(source: string, variables: Iterable<string>): CompiledExpr | null {
  try {
    return compileExpr(source, variables);
  } catch (error) {
    if (error instanceof ExprError) return null;
    throw error;
  }
}

export function evaluateExpr(source: string, values: ExprValues): number {
  return compileExpr(source, Object.keys(values))(values);
}
