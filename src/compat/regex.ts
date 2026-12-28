export type RegexContainment =
  | { status: "subset" }
  | { status: "not-subset"; witness: string }
  | { status: "unknown"; reason: string };

const DEFAULT_MAX_STATES = 15_000;
const MAX_EXPANDED_BOUNDS = 64;
const MAX_PATTERN_LENGTH = 2_048;
const MAX_GROUP_DEPTH = 64;
const MAX_NFA_STATES = 8_192;
const MAX_CODE = 0xffff;

type Range = readonly [number, number];
type CharSet = readonly Range[];

type Node =
  | { kind: "empty" }
  | { kind: "chars"; set: CharSet }
  | { kind: "start" }
  | { kind: "end" }
  | { kind: "seq"; items: Node[] }
  | { kind: "alt"; items: Node[] }
  | { kind: "repeat"; body: Node; min: number; max: number };

class Unsupported extends Error {}

function fail(reason: string): never {
  throw new Unsupported(reason);
}

function normalizeRanges(ranges: Range[]): CharSet {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
  const out: Array<[number, number]> = [];
  for (const [lo, hi] of sorted) {
    const last = out[out.length - 1];
    if (last && lo <= last[1] + 1) last[1] = Math.max(last[1], hi);
    else out.push([lo, hi]);
  }
  return out;
}

function negate(set: CharSet): CharSet {
  const out: Range[] = [];
  let next = 0;
  for (const [lo, hi] of set) {
    if (lo > next) out.push([next, lo - 1]);
    next = hi + 1;
  }
  if (next <= MAX_CODE) out.push([next, MAX_CODE]);
  return out;
}

function contains(set: CharSet, code: number): boolean {
  let lo = 0;
  let hi = set.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const range = set[mid]!;
    if (code < range[0]) hi = mid - 1;
    else if (code > range[1]) lo = mid + 1;
    else return true;
  }
  return false;
}

function single(code: number): CharSet {
  return [[code, code]];
}

function isSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdfff;
}

const ANY: CharSet = [[0, MAX_CODE]];
const DIGIT: CharSet = [[0x30, 0x39]];
const WORD: CharSet = [
  [0x30, 0x39],
  [0x41, 0x5a],
  [0x5f, 0x5f],
  [0x61, 0x7a],
];
const SPACE: CharSet = [
  [0x09, 0x0d],
  [0x20, 0x20],
  [0xa0, 0xa0],
  [0x1680, 0x1680],
  [0x2000, 0x200a],
  [0x2028, 0x2029],
  [0x202f, 0x202f],
  [0x205f, 0x205f],
  [0x3000, 0x3000],
  [0xfeff, 0xfeff],
];
const DOT: CharSet = negate([
  [0x0a, 0x0a],
  [0x0d, 0x0d],
  [0x2028, 0x2029],
]);

const CLASS_ESCAPES: Record<string, CharSet> = {
  d: DIGIT,
  D: negate(DIGIT),
  w: WORD,
  W: negate(WORD),
  s: SPACE,
  S: negate(SPACE),
};

const CONTROL_ESCAPES: Record<string, number> = {
  n: 0x0a,
  r: 0x0d,
  t: 0x09,
  f: 0x0c,
  v: 0x0b,
};

type Escape = { code: number } | { set: CharSet };

class Parser {
  private pos = 0;
  private depth = 0;

  constructor(private readonly src: string) {}

  parse(): Node {
    const node = this.alternation();
    if (this.pos < this.src.length) fail(`Unexpected "${this.src[this.pos]}" at offset ${this.pos}`);
    return node;
  }

  private peek(offset = 0): string | undefined {
    return this.src[this.pos + offset];
  }

  private alternation(): Node {
    const items = [this.sequence()];
    while (this.peek() === "|") {
      this.pos += 1;
      items.push(this.sequence());
    }
    return items.length === 1 ? items[0]! : { kind: "alt", items };
  }

  private sequence(): Node {
    const items: Node[] = [];
    while (this.pos < this.src.length) {
      const ch = this.peek();
      if (ch === "|" || ch === ")") break;
      items.push(this.term());
    }
    if (items.length === 0) return { kind: "empty" };
    return items.length === 1 ? items[0]! : { kind: "seq", items };
  }

  private term(): Node {
    const atom = this.atom();
    const bounds = this.quantifier();
    if (!bounds) return atom;
    if (atom.kind === "start" || atom.kind === "end") fail("Anchors cannot be quantified");
    if (this.peek() === "?") this.pos += 1;
    return { kind: "repeat", body: atom, min: bounds[0], max: bounds[1] };
  }

  private quantifier(): [number, number] | undefined {
    const ch = this.peek();
    if (ch === "*") {
      this.pos += 1;
      return [0, Infinity];
    }
    if (ch === "+") {
      this.pos += 1;
      return [1, Infinity];
    }
    if (ch === "?") {
      this.pos += 1;
      return [0, 1];
    }
    if (ch !== "{") return undefined;
    const match = /^\{(\d+)(,(\d*))?\}/.exec(this.src.slice(this.pos));
    if (!match) fail(`Invalid quantifier at offset ${this.pos}`);
    const min = Number(match[1]);
    const max = match[2] === undefined ? min : match[3] === "" ? Infinity : Number(match[3]);
    if (max < min) fail("Quantifier range is out of order");
    const bound = max === Infinity ? min : max;
    if (bound > MAX_EXPANDED_BOUNDS) fail(`Repetition bound exceeds ${MAX_EXPANDED_BOUNDS}`);
    this.pos += match[0].length;
    return [min, max];
  }

  private atom(): Node {
    const ch = this.peek()!;
    switch (ch) {
      case "^":
        this.pos += 1;
        return { kind: "start" };
      case "$":
        this.pos += 1;
        return { kind: "end" };
      case ".":
        this.pos += 1;
        return { kind: "chars", set: DOT };
      case "(":
        return this.group();
      case "[":
        return this.charClass();
      case "\\": {
        const escape = this.escape();
        return { kind: "chars", set: "set" in escape ? escape.set : single(escape.code) };
      }
      case "*":
      case "+":
      case "?":
      case "{":
      case "}":
      case "]":
        fail(`Unexpected "${ch}" at offset ${this.pos}`);
    }
    this.pos += 1;
    return { kind: "chars", set: single(ch.charCodeAt(0)) };
  }

  private group(): Node {
    this.pos += 1;
    if (this.peek() === "?") {
      const next = this.peek(1);
      if (next !== ":") {
        if (next === "=" || next === "!") fail("Lookahead is not supported");
        if (next === "<") {
          const after = this.peek(2);
          fail(after === "=" || after === "!" ? "Lookbehind is not supported" : "Named groups are not supported");
        }
        fail("Inline flags and other group modifiers are not supported");
      }
      this.pos += 2;
    }
    this.depth += 1;
    if (this.depth > MAX_GROUP_DEPTH) fail("Group nesting is too deep");
    const body = this.alternation();
    this.depth -= 1;
    if (this.peek() !== ")") fail("Unterminated group");
    this.pos += 1;
    return body;
  }

  private charClass(): Node {
    this.pos += 1;
    let negated = false;
    if (this.peek() === "^") {
      negated = true;
      this.pos += 1;
    }
    const ranges: Range[] = [];
    while (this.peek() !== "]") {
      if (this.pos >= this.src.length) fail("Unterminated character class");
      const first = this.classAtom();
      if (this.peek() === "-" && this.peek(1) !== "]" && this.peek(1) !== undefined) {
        this.pos += 1;
        const second = this.classAtom();
        if (!("code" in first) || !("code" in second)) fail("Character class escape used as a range bound");
        if (second.code < first.code) fail("Character class range is out of order");
        ranges.push([first.code, second.code]);
        continue;
      }
      if ("code" in first) ranges.push([first.code, first.code]);
      else ranges.push(...first.set);
    }
    this.pos += 1;
    const set = normalizeRanges(ranges);
    return { kind: "chars", set: negated ? negate(set) : set };
  }

  private classAtom(): Escape {
    const ch = this.peek()!;
    if (ch === "\\") return this.escape();
    this.pos += 1;
    return { code: ch.charCodeAt(0) };
  }

  private escape(): Escape {
    this.pos += 1;
    const ch = this.peek();
    if (ch === undefined) fail("Trailing backslash");
    this.pos += 1;
    if (Object.hasOwn(CLASS_ESCAPES, ch)) return { set: CLASS_ESCAPES[ch]! };
    if (Object.hasOwn(CONTROL_ESCAPES, ch)) return { code: CONTROL_ESCAPES[ch]! };
    if (ch === "x") return { code: this.hex(2) };
    if (ch === "u") {
      if (this.peek() === "{") fail("Unicode code point escapes are not supported");
      return { code: this.hex(4) };
    }
    if (ch === "0") {
      const next = this.peek();
      if (next !== undefined && next >= "0" && next <= "9") fail("Octal escapes are not supported");
      return { code: 0 };
    }
    if (ch >= "1" && ch <= "9") fail("Backreferences are not supported");
    if (ch === "k") fail("Named backreferences are not supported");
    if (ch === "b" || ch === "B") fail("Word boundaries are not supported");
    if (ch === "p" || ch === "P") fail("Unicode property escapes are not supported");
    if (ch === "c") fail("Control escapes are not supported");
    const code = ch.charCodeAt(0);
    if (code >= 0x21 && code <= 0x7e && !/[A-Za-z0-9_]/.test(ch)) return { code };
    fail(`Unsupported escape "\\${ch}"`);
  }

  private hex(length: number): number {
    const digits = this.src.slice(this.pos, this.pos + length);
    if (digits.length !== length || !/^[0-9A-Fa-f]+$/.test(digits)) fail("Invalid hexadecimal escape");
    this.pos += length;
    const code = parseInt(digits, 16);
    if (isSurrogate(code)) fail("Surrogate code units are not supported");
    return code;
  }
}

function parsePattern(pattern: string): Node {
  if (pattern.length > MAX_PATTERN_LENGTH) fail("Pattern is too long");
  for (let index = 0; index < pattern.length; index += 1) {
    if (isSurrogate(pattern.charCodeAt(index))) fail("Surrogate code units are not supported");
  }
  const node = new Parser(pattern).parse();
  if (expandedBounds(node, 1) > MAX_EXPANDED_BOUNDS) {
    fail(`Expanded repetition bounds exceed ${MAX_EXPANDED_BOUNDS}`);
  }
  return node;
}

function expandedBounds(node: Node, multiplier: number): number {
  switch (node.kind) {
    case "seq":
    case "alt":
      return node.items.reduce((sum, item) => sum + expandedBounds(item, multiplier), 0);
    case "repeat": {
      const bound = node.max === Infinity ? node.min : node.max;
      const counted = bound > 1 ? bound : 0;
      const inner = expandedBounds(node.body, multiplier * Math.max(bound, 1));
      return counted * multiplier + inner;
    }
    default:
      return 0;
  }
}

interface NfaState {
  epsilon: number[];
  start: number[];
  end: number[];
  edges: Array<{ set: number; to: number }>;
}

interface Nfa {
  states: NfaState[];
  initial: number;
  accept: number;
}

class Alphabet {
  readonly sets: CharSet[] = [];
  private readonly index = new Map<string, number>();

  intern(set: CharSet): number {
    const key = set.map(([lo, hi]) => `${lo}-${hi}`).join(",");
    const known = this.index.get(key);
    if (known !== undefined) return known;
    const id = this.sets.length;
    this.sets.push(set);
    this.index.set(key, id);
    return id;
  }
}

function buildNfa(node: Node, alphabet: Alphabet): Nfa {
  const states: NfaState[] = [];
  const any = alphabet.intern(ANY);
  const create = (): number => {
    if (states.length >= MAX_NFA_STATES) fail("Automaton is too large");
    states.push({ epsilon: [], start: [], end: [], edges: [] });
    return states.length - 1;
  };
  const at = (id: number): NfaState => states[id]!;

  const emit = (current: Node, from: number): number => {
    switch (current.kind) {
      case "empty":
        return from;
      case "chars": {
        const to = create();
        if (current.set.length > 0) at(from).edges.push({ set: alphabet.intern(current.set), to });
        return to;
      }
      case "start": {
        const to = create();
        at(from).start.push(to);
        return to;
      }
      case "end": {
        const to = create();
        at(from).end.push(to);
        return to;
      }
      case "seq": {
        let cursor = from;
        for (const item of current.items) cursor = emit(item, cursor);
        return cursor;
      }
      case "alt": {
        const to = create();
        for (const item of current.items) {
          const branch = create();
          at(from).epsilon.push(branch);
          at(emit(item, branch)).epsilon.push(to);
        }
        return to;
      }
      case "repeat": {
        let cursor = from;
        for (let count = 0; count < current.min; count += 1) cursor = emit(current.body, cursor);
        if (current.max === Infinity) {
          const loop = create();
          const body = create();
          const to = create();
          at(cursor).epsilon.push(loop);
          at(loop).epsilon.push(body, to);
          at(emit(current.body, body)).epsilon.push(loop);
          return to;
        }
        const optional = current.max - current.min;
        if (optional === 0) return cursor;
        const to = create();
        for (let count = 0; count < optional; count += 1) {
          at(cursor).epsilon.push(to);
          const next = emit(current.body, cursor);
          if (next === cursor) break;
          cursor = next;
        }
        at(cursor).epsilon.push(to);
        return to;
      }
    }
  };

  // JSON Schema patterns are unanchored: [\s\S]*(?:pattern)[\s\S]*.
  const initial = create();
  at(initial).edges.push({ set: any, to: initial });
  const entry = create();
  at(initial).epsilon.push(entry);
  const exit = emit(node, entry);
  const accept = create();
  at(exit).epsilon.push(accept);
  at(accept).edges.push({ set: any, to: accept });
  return { states, initial, accept };
}

interface Minterm {
  ranges: Range[];
  members: Uint8Array;
  representative: number;
  rank: number;
}

const PREFERRED = (() => {
  const order: number[] = [];
  const add = (lo: number, hi: number) => {
    for (let code = lo; code <= hi; code += 1) if (!order.includes(code)) order.push(code);
  };
  add(0x61, 0x7a);
  add(0x30, 0x39);
  add(0x41, 0x5a);
  add(0x20, 0x20);
  for (const ch of "_-./:@") add(ch.charCodeAt(0), ch.charCodeAt(0));
  add(0x21, 0x7e);
  return order;
})();

function computeMinterms(alphabet: Alphabet): Minterm[] {
  const boundaries = new Set<number>([0, MAX_CODE + 1]);
  for (const set of alphabet.sets) {
    for (const [lo, hi] of set) {
      boundaries.add(lo);
      boundaries.add(hi + 1);
    }
  }
  const points = [...boundaries].sort((a, b) => a - b);
  const bySignature = new Map<string, Minterm>();
  for (let index = 0; index + 1 < points.length; index += 1) {
    const lo = points[index]!;
    const hi = points[index + 1]! - 1;
    const members = new Uint8Array(alphabet.sets.length);
    let signature = "";
    alphabet.sets.forEach((set, id) => {
      const member = contains(set, lo);
      members[id] = member ? 1 : 0;
      signature += member ? "1" : "0";
    });
    const existing = bySignature.get(signature);
    if (existing) existing.ranges.push([lo, hi]);
    else bySignature.set(signature, { ranges: [[lo, hi]], members, representative: lo, rank: 0 });
  }
  const minterms = [...bySignature.values()];
  for (const minterm of minterms) {
    const preferred = PREFERRED.findIndex((code) => contains(minterm.ranges, code));
    if (preferred >= 0) {
      minterm.representative = PREFERRED[preferred]!;
      minterm.rank = preferred;
      continue;
    }
    let chosen: number | undefined;
    for (const [lo, hi] of minterm.ranges) {
      for (let code = lo; code <= hi; code += 1) {
        if (!isSurrogate(code)) {
          chosen = code;
          break;
        }
      }
      if (chosen !== undefined) break;
    }
    if (chosen === undefined) fail("Pattern distinguishes surrogate code units");
    minterm.representative = chosen;
    minterm.rank = PREFERRED.length + chosen;
  }
  return minterms.sort((a, b) => a.rank - b.rank);
}

interface StateSet {
  states: number[];
  accepts: boolean;
  absorbing: boolean;
  next: Int32Array;
}

class Machine {
  readonly sets: StateSet[] = [];
  private readonly index = new Map<string, number>();
  private readonly seen: Uint32Array;
  private stamp = 0;

  constructor(
    private readonly nfa: Nfa,
    private readonly minterms: Minterm[],
  ) {
    this.seen = new Uint32Array(nfa.states.length);
  }

  initial(): number {
    return this.intern([this.nfa.initial], true);
  }

  step(id: number, minterm: number): number {
    const set = this.sets[id]!;
    const cached = set.next[minterm]!;
    if (cached >= 0) return cached;
    const members = this.minterms[minterm]!.members;
    const targets: number[] = [];
    for (const state of set.states) {
      for (const edge of this.nfa.states[state]!.edges) {
        if (members[edge.set] === 1) targets.push(edge.to);
      }
    }
    const result = this.intern(targets, false);
    set.next[minterm] = result;
    return result;
  }

  private closure(seeds: number[], atStart: boolean, atEnd: boolean): number[] {
    this.stamp += 1;
    const stack: number[] = [];
    const out: number[] = [];
    const visit = (state: number) => {
      if (this.seen[state] === this.stamp) return;
      this.seen[state] = this.stamp;
      stack.push(state);
      out.push(state);
    };
    for (const seed of seeds) visit(seed);
    while (stack.length > 0) {
      const state = this.nfa.states[stack.pop()!]!;
      for (const to of state.epsilon) visit(to);
      if (atStart) for (const to of state.start) visit(to);
      if (atEnd) for (const to of state.end) visit(to);
    }
    return out;
  }

  private intern(seeds: number[], atStart: boolean): number {
    const closed = this.closure(seeds, atStart, false);
    const absorbing = this.seen[this.nfa.accept] === this.stamp;
    // Only states that can still consume input or reach acceptance matter.
    const states = closed
      .filter((state) => {
        const node = this.nfa.states[state]!;
        return state === this.nfa.accept || node.edges.length > 0 || node.end.length > 0;
      })
      .sort((a, b) => a - b);
    const key = `${atStart ? "^" : ""}${states.join(",")}`;
    const known = this.index.get(key);
    if (known !== undefined) return known;
    let accepts = absorbing;
    if (!accepts) {
      this.closure(seeds, atStart, true);
      accepts = this.seen[this.nfa.accept] === this.stamp;
    }
    const id = this.sets.length;
    this.sets.push({ states, accepts, absorbing, next: new Int32Array(this.minterms.length).fill(-1) });
    this.index.set(key, id);
    return id;
  }
}

interface SearchOptions {
  maxStates?: number;
  minLength?: number;
  maxLength?: number;
  intersect?: boolean;
}

/**
 * Returns a shortest string matched by both patterns, null when the patterns are
 * provably disjoint, or undefined when the intersection cannot be decided.
 */
export function findCommonPatternMatch(left: string, right: string): string | null | undefined {
  const result = search(left, right, { intersect: true });
  if (result.status === "not-subset") return result.witness;
  return result.status === "subset" ? null : undefined;
}

/**
 * Decides whether every string matched by `oldPattern` is also matched by `newPattern`.
 * Both patterns use JSON Schema semantics, where a match may occur anywhere in the string.
 */
export function checkPatternContainment(
  oldPattern: string,
  newPattern: string,
  options?: { maxStates?: number },
): RegexContainment {
  return search(oldPattern, newPattern, options ?? {});
}

/** Containment restricted to strings whose length lies within the given bounds. */
export function checkBoundedPatternContainment(
  oldPattern: string,
  newPattern: string,
  minLength: number,
  maxLength: number,
): RegexContainment {
  return search(oldPattern, newPattern, { minLength, maxLength });
}

function compile(pattern: string): RegExp {
  try {
    return new RegExp(pattern);
  } catch {
    return fail("Invalid regular expression");
  }
}

function compileUnicode(pattern: string): RegExp | undefined {
  try {
    return new RegExp(pattern, "u");
  } catch {
    return undefined;
  }
}

function search(oldPattern: string, newPattern: string, options: SearchOptions): RegexContainment {
  try {
    const maxStates = options.maxStates ?? DEFAULT_MAX_STATES;
    const minLength = Math.max(0, Math.ceil(options.minLength ?? 0));
    const maxLength = options.maxLength ?? Infinity;
    if (minLength > maxStates) return { status: "unknown", reason: "Automaton state budget exceeded" };

    const oldNode = parsePattern(oldPattern);
    const newNode = parsePattern(newPattern);
    const oldRegex = compile(oldPattern);
    const newRegex = compile(newPattern);

    const alphabet = new Alphabet();
    const oldNfa = buildNfa(oldNode, alphabet);
    const newNfa = buildNfa(newNode, alphabet);
    const minterms = computeMinterms(alphabet);
    const left = new Machine(oldNfa, minterms);
    const right = new Machine(newNfa, minterms);

    const lefts: number[] = [];
    const rights: number[] = [];
    const parents: number[] = [];
    const chars: number[] = [];
    const depths: number[] = [];
    const visited = new Set<string>();

    const enqueue = (l: number, r: number, parent: number, char: number, depth: number): boolean => {
      const key = `${l}:${r}:${Math.min(depth, minLength)}`;
      if (visited.has(key)) return true;
      if (lefts.length >= maxStates) return false;
      visited.add(key);
      lefts.push(l);
      rights.push(r);
      parents.push(parent);
      chars.push(char);
      depths.push(depth);
      return true;
    };

    const witnessAt = (index: number): string => {
      const codes: number[] = [];
      for (let cursor = index; parents[cursor]! >= 0; cursor = parents[cursor]!) codes.push(chars[cursor]!);
      return codes
        .reverse()
        .map((code) => String.fromCharCode(code))
        .join("");
    };

    if (maxLength < minLength) return { status: "subset" };
    if (!enqueue(left.initial(), right.initial(), -1, 0, 0)) {
      return { status: "unknown", reason: "Automaton state budget exceeded" };
    }

    for (let head = 0; head < lefts.length; head += 1) {
      const l = lefts[head]!;
      const r = rights[head]!;
      const depth = depths[head]!;
      const leftSet = left.sets[l]!;
      const rightSet = right.sets[r]!;
      if (options.intersect) {
        if (leftSet.accepts && rightSet.accepts) {
          const witness = witnessAt(head);
          return oldRegex.test(witness) && newRegex.test(witness)
            ? { status: "not-subset", witness }
            : { status: "unknown", reason: "Witness was not confirmed by the JavaScript RegExp engine" };
        }
        if (leftSet.states.length === 0 || rightSet.states.length === 0) continue;
        for (let minterm = 0; minterm < minterms.length; minterm += 1) {
          const nextLeft = left.step(l, minterm);
          const nextRight = right.step(r, minterm);
          if (!enqueue(nextLeft, nextRight, head, minterms[minterm]!.representative, depth + 1)) {
            return { status: "unknown", reason: "Automaton state budget exceeded" };
          }
        }
        continue;
      }
      if (rightSet.absorbing) continue;
      if (depth >= minLength && leftSet.accepts && !rightSet.accepts) {
        const witness = witnessAt(head);
        if (oldRegex.test(witness) !== true || newRegex.test(witness) !== false) {
          return { status: "unknown", reason: "Witness was not confirmed by the JavaScript RegExp engine" };
        }
        const oldUnicode = compileUnicode(oldPattern);
        const newUnicode = compileUnicode(newPattern);
        if (oldUnicode && newUnicode && (oldUnicode.test(witness) !== true || newUnicode.test(witness) !== false)) {
          return { status: "unknown", reason: "Witness was not confirmed in Unicode mode" };
        }
        return { status: "not-subset", witness };
      }
      if (leftSet.states.length === 0 || depth >= maxLength) continue;
      for (let minterm = 0; minterm < minterms.length; minterm += 1) {
        const nextLeft = left.step(l, minterm);
        const nextLeftSet = left.sets[nextLeft]!;
        if (nextLeftSet.states.length === 0 && !nextLeftSet.accepts) continue;
        const nextRight = right.step(r, minterm);
        if (right.sets[nextRight]!.absorbing) continue;
        if (!enqueue(nextLeft, nextRight, head, minterms[minterm]!.representative, depth + 1)) {
          return { status: "unknown", reason: "Automaton state budget exceeded" };
        }
      }
    }
    return { status: "subset" };
  } catch (error) {
    if (error instanceof Unsupported) return { status: "unknown", reason: error.message };
    return { status: "unknown", reason: "Pattern analysis failed" };
  }
}
