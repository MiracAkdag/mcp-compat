/**
 * Last-resort witness search: walk small edits of sampled values and keep the first one the caller's predicate
 * accepts. It knows nothing about schema keywords, so it finds breaks the targeted generators have no rule for.
 */

const ATOMS: readonly unknown[] = [
  null, true, false,
  0, 1, 2, 3, 5, 10, -1, 0.5, 11,
  "", "a", "aa", "ab", "11", "A", "a-b", "aaaaaaaa",
  [], ["a"], [1], {}, { id: "a" }, { id: 2 },
];

const EXTRA_KEYS = ["x", "zz"];
const MAX_EDIT_DEPTH = 3;

export interface Vocabulary {
  keys: readonly string[];
  atoms: readonly unknown[];
}

export interface SearchOptions {
  /** Upper bound on values tried. */
  budget?: number;
  vocabulary?: Vocabulary;
}

const MAX_WORDS = 64;
const MAX_LENGTH = 4096;

/** Names, literals and bounds the schemas mention, which fixed samples would never guess. */
export function searchVocabulary(schemas: readonly unknown[]): Vocabulary {
  const keys = new Set<string>(EXTRA_KEYS);
  const atoms = new Map<string, unknown>(ATOMS.map((atom) => [JSON.stringify(atom), atom]));
  const limit = atoms.size + MAX_WORDS;
  const addAtom = (atom: unknown): void => {
    if (atoms.size < limit) atoms.set(JSON.stringify(atom), atom);
  };
  const addKey = (key: unknown): void => {
    if (typeof key === "string" && keys.size < MAX_WORDS) keys.add(key);
  };
  const visit = (node: unknown, depth: number): void => {
    if (depth > 32 || node === null || typeof node !== "object") return;
    for (const [name, value] of Object.entries(node)) {
      if (name === "const" || name === "enum") {
        for (const literal of name === "enum" && Array.isArray(value) ? value : [value]) {
          addAtom(literal);
          addKey(literal);
        }
        continue;
      }
      if (name === "properties" && value && typeof value === "object") Object.keys(value).forEach(addKey);
      if (name === "required" && Array.isArray(value)) value.forEach(addKey);
      if (typeof value === "number" && Number.isFinite(value)) {
        for (const near of [value, value - 1, value + 1]) {
          addAtom(near);
          if (/length$/i.test(name) && near >= 0 && near <= MAX_LENGTH) addAtom("a".repeat(near));
        }
      }
      visit(value, depth + 1);
    }
  };
  schemas.forEach((schema) => visit(schema, 0));
  return { keys: [...keys], atoms: [...atoms.values()] };
}

export function searchWitness(
  seeds: readonly unknown[],
  isWitness: (value: unknown) => boolean,
  isPromising: (value: unknown) => boolean,
  options: SearchOptions = {},
): unknown | undefined {
  const budget = options.budget ?? 6000;
  const vocabulary = options.vocabulary ?? searchVocabulary([]);
  const seen = new Set<string>();
  const queue: unknown[] = [];
  let tried = 0;

  const visit = (value: unknown, expand: boolean): boolean => {
    if (value === undefined) return false;
    const key = JSON.stringify(value);
    if (seen.has(key)) return false;
    seen.add(key);
    tried += 1;
    if (isWitness(value)) return true;
    // Only values close to being accepted are worth editing further.
    if (expand || isPromising(value)) queue.push(value);
    return false;
  };

  for (const value of [...seeds, ...vocabulary.atoms]) {
    if (tried >= budget) return undefined;
    if (visit(value, seeds.includes(value))) return value;
  }
  for (let index = 0; index < queue.length; index += 1) {
    for (const value of edits(queue[index], vocabulary, 0)) {
      if (tried >= budget) return undefined;
      if (visit(value, false)) return value;
    }
  }
  return undefined;
}

/** Every value one edit away from `value`. */
function* edits(value: unknown, words: Vocabulary, depth: number): Generator<unknown> {
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      yield value.filter((_, other) => other !== index);
      yield [...value, value[index]];
      for (const next of replacements(value[index], words, depth)) {
        yield value.map((item, other) => (other === index ? next : item));
      }
    }
    for (const atom of words.atoms) yield [...value, atom];
    return;
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const name of Object.keys(record)) {
      const without = { ...record };
      delete without[name];
      yield without;
      for (const next of replacements(record[name], words, depth)) yield { ...record, [name]: next };
    }
    for (const name of words.keys) {
      if (Object.hasOwn(record, name)) continue;
      for (const atom of words.atoms) yield { ...record, [name]: atom };
    }
    return;
  }
  if (typeof value === "number") {
    yield value + 1;
    yield value - 1;
    yield value + 0.5;
    return;
  }
  if (typeof value === "string" && value.length > 0) {
    yield "1".repeat(value.length);
    yield "A".repeat(value.length);
    yield `${value}a`;
    yield value.slice(1);
  }
}

function* replacements(value: unknown, words: Vocabulary, depth: number): Generator<unknown> {
  yield* words.atoms;
  if (depth < MAX_EDIT_DEPTH) yield* edits(value, words, depth + 1);
}
