#!/usr/bin/env node
import { createRequire as __mcpCompatCreateRequire } from "node:module";
const require = __mcpCompatCreateRequire(import.meta.url);

var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/ajv/dist/compile/codegen/code.js
var require_code = __commonJS({
  "node_modules/ajv/dist/compile/codegen/code.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.regexpCode = exports.getEsmExportName = exports.getProperty = exports.safeStringify = exports.stringify = exports.strConcat = exports.addCodeArg = exports.str = exports._ = exports.nil = exports._Code = exports.Name = exports.IDENTIFIER = exports._CodeOrName = void 0;
    var _CodeOrName = class {
    };
    exports._CodeOrName = _CodeOrName;
    exports.IDENTIFIER = /^[a-z$_][a-z$_0-9]*$/i;
    var Name = class extends _CodeOrName {
      constructor(s) {
        super();
        if (!exports.IDENTIFIER.test(s))
          throw new Error("CodeGen: name must be a valid identifier");
        this.str = s;
      }
      toString() {
        return this.str;
      }
      emptyStr() {
        return false;
      }
      get names() {
        return { [this.str]: 1 };
      }
    };
    exports.Name = Name;
    var _Code = class extends _CodeOrName {
      constructor(code) {
        super();
        this._items = typeof code === "string" ? [code] : code;
      }
      toString() {
        return this.str;
      }
      emptyStr() {
        if (this._items.length > 1)
          return false;
        const item = this._items[0];
        return item === "" || item === '""';
      }
      get str() {
        var _a;
        return (_a = this._str) !== null && _a !== void 0 ? _a : this._str = this._items.reduce((s, c) => `${s}${c}`, "");
      }
      get names() {
        var _a;
        return (_a = this._names) !== null && _a !== void 0 ? _a : this._names = this._items.reduce((names, c) => {
          if (c instanceof Name)
            names[c.str] = (names[c.str] || 0) + 1;
          return names;
        }, {});
      }
    };
    exports._Code = _Code;
    exports.nil = new _Code("");
    function _(strs, ...args) {
      const code = [strs[0]];
      let i = 0;
      while (i < args.length) {
        addCodeArg(code, args[i]);
        code.push(strs[++i]);
      }
      return new _Code(code);
    }
    exports._ = _;
    var plus = new _Code("+");
    function str(strs, ...args) {
      const expr = [safeStringify(strs[0])];
      let i = 0;
      while (i < args.length) {
        expr.push(plus);
        addCodeArg(expr, args[i]);
        expr.push(plus, safeStringify(strs[++i]));
      }
      optimize(expr);
      return new _Code(expr);
    }
    exports.str = str;
    function addCodeArg(code, arg) {
      if (arg instanceof _Code)
        code.push(...arg._items);
      else if (arg instanceof Name)
        code.push(arg);
      else
        code.push(interpolate(arg));
    }
    exports.addCodeArg = addCodeArg;
    function optimize(expr) {
      let i = 1;
      while (i < expr.length - 1) {
        if (expr[i] === plus) {
          const res = mergeExprItems(expr[i - 1], expr[i + 1]);
          if (res !== void 0) {
            expr.splice(i - 1, 3, res);
            continue;
          }
          expr[i++] = "+";
        }
        i++;
      }
    }
    function mergeExprItems(a, b) {
      if (b === '""')
        return a;
      if (a === '""')
        return b;
      if (typeof a == "string") {
        if (b instanceof Name || a[a.length - 1] !== '"')
          return;
        if (typeof b != "string")
          return `${a.slice(0, -1)}${b}"`;
        if (b[0] === '"')
          return a.slice(0, -1) + b.slice(1);
        return;
      }
      if (typeof b == "string" && b[0] === '"' && !(a instanceof Name))
        return `"${a}${b.slice(1)}`;
      return;
    }
    function strConcat(c1, c2) {
      return c2.emptyStr() ? c1 : c1.emptyStr() ? c2 : str`${c1}${c2}`;
    }
    exports.strConcat = strConcat;
    function interpolate(x) {
      return typeof x == "number" || typeof x == "boolean" || x === null ? x : safeStringify(Array.isArray(x) ? x.join(",") : x);
    }
    function stringify(x) {
      return new _Code(safeStringify(x));
    }
    exports.stringify = stringify;
    function safeStringify(x) {
      return JSON.stringify(x).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
    }
    exports.safeStringify = safeStringify;
    function getProperty(key) {
      return typeof key == "string" && exports.IDENTIFIER.test(key) ? new _Code(`.${key}`) : _`[${key}]`;
    }
    exports.getProperty = getProperty;
    function getEsmExportName(key) {
      if (typeof key == "string" && exports.IDENTIFIER.test(key)) {
        return new _Code(`${key}`);
      }
      throw new Error(`CodeGen: invalid export name: ${key}, use explicit $id name mapping`);
    }
    exports.getEsmExportName = getEsmExportName;
    function regexpCode(rx) {
      return new _Code(rx.toString());
    }
    exports.regexpCode = regexpCode;
  }
});

// node_modules/ajv/dist/compile/codegen/scope.js
var require_scope = __commonJS({
  "node_modules/ajv/dist/compile/codegen/scope.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.ValueScope = exports.ValueScopeName = exports.Scope = exports.varKinds = exports.UsedValueState = void 0;
    var code_1 = require_code();
    var ValueError = class extends Error {
      constructor(name) {
        super(`CodeGen: "code" for ${name} not defined`);
        this.value = name.value;
      }
    };
    var UsedValueState;
    (function(UsedValueState2) {
      UsedValueState2[UsedValueState2["Started"] = 0] = "Started";
      UsedValueState2[UsedValueState2["Completed"] = 1] = "Completed";
    })(UsedValueState || (exports.UsedValueState = UsedValueState = {}));
    exports.varKinds = {
      const: new code_1.Name("const"),
      let: new code_1.Name("let"),
      var: new code_1.Name("var")
    };
    var Scope = class {
      constructor({ prefixes, parent } = {}) {
        this._names = {};
        this._prefixes = prefixes;
        this._parent = parent;
      }
      toName(nameOrPrefix) {
        return nameOrPrefix instanceof code_1.Name ? nameOrPrefix : this.name(nameOrPrefix);
      }
      name(prefix) {
        return new code_1.Name(this._newName(prefix));
      }
      _newName(prefix) {
        const ng = this._names[prefix] || this._nameGroup(prefix);
        return `${prefix}${ng.index++}`;
      }
      _nameGroup(prefix) {
        var _a, _b;
        if (((_b = (_a = this._parent) === null || _a === void 0 ? void 0 : _a._prefixes) === null || _b === void 0 ? void 0 : _b.has(prefix)) || this._prefixes && !this._prefixes.has(prefix)) {
          throw new Error(`CodeGen: prefix "${prefix}" is not allowed in this scope`);
        }
        return this._names[prefix] = { prefix, index: 0 };
      }
    };
    exports.Scope = Scope;
    var ValueScopeName = class extends code_1.Name {
      constructor(prefix, nameStr) {
        super(nameStr);
        this.prefix = prefix;
      }
      setValue(value, { property, itemIndex }) {
        this.value = value;
        this.scopePath = (0, code_1._)`.${new code_1.Name(property)}[${itemIndex}]`;
      }
    };
    exports.ValueScopeName = ValueScopeName;
    var line = (0, code_1._)`\n`;
    var ValueScope = class extends Scope {
      constructor(opts) {
        super(opts);
        this._values = {};
        this._scope = opts.scope;
        this.opts = { ...opts, _n: opts.lines ? line : code_1.nil };
      }
      get() {
        return this._scope;
      }
      name(prefix) {
        return new ValueScopeName(prefix, this._newName(prefix));
      }
      value(nameOrPrefix, value) {
        var _a;
        if (value.ref === void 0)
          throw new Error("CodeGen: ref must be passed in value");
        const name = this.toName(nameOrPrefix);
        const { prefix } = name;
        const valueKey = (_a = value.key) !== null && _a !== void 0 ? _a : value.ref;
        let vs = this._values[prefix];
        if (vs) {
          const _name = vs.get(valueKey);
          if (_name)
            return _name;
        } else {
          vs = this._values[prefix] = /* @__PURE__ */ new Map();
        }
        vs.set(valueKey, name);
        const s = this._scope[prefix] || (this._scope[prefix] = []);
        const itemIndex = s.length;
        s[itemIndex] = value.ref;
        name.setValue(value, { property: prefix, itemIndex });
        return name;
      }
      getValue(prefix, keyOrRef) {
        const vs = this._values[prefix];
        if (!vs)
          return;
        return vs.get(keyOrRef);
      }
      scopeRefs(scopeName, values = this._values) {
        return this._reduceValues(values, (name) => {
          if (name.scopePath === void 0)
            throw new Error(`CodeGen: name "${name}" has no value`);
          return (0, code_1._)`${scopeName}${name.scopePath}`;
        });
      }
      scopeCode(values = this._values, usedValues, getCode) {
        return this._reduceValues(values, (name) => {
          if (name.value === void 0)
            throw new Error(`CodeGen: name "${name}" has no value`);
          return name.value.code;
        }, usedValues, getCode);
      }
      _reduceValues(values, valueCode, usedValues = {}, getCode) {
        let code = code_1.nil;
        for (const prefix in values) {
          const vs = values[prefix];
          if (!vs)
            continue;
          const nameSet = usedValues[prefix] = usedValues[prefix] || /* @__PURE__ */ new Map();
          vs.forEach((name) => {
            if (nameSet.has(name))
              return;
            nameSet.set(name, UsedValueState.Started);
            let c = valueCode(name);
            if (c) {
              const def = this.opts.es5 ? exports.varKinds.var : exports.varKinds.const;
              code = (0, code_1._)`${code}${def} ${name} = ${c};${this.opts._n}`;
            } else if (c = getCode === null || getCode === void 0 ? void 0 : getCode(name)) {
              code = (0, code_1._)`${code}${c}${this.opts._n}`;
            } else {
              throw new ValueError(name);
            }
            nameSet.set(name, UsedValueState.Completed);
          });
        }
        return code;
      }
    };
    exports.ValueScope = ValueScope;
  }
});

// node_modules/ajv/dist/compile/codegen/index.js
var require_codegen = __commonJS({
  "node_modules/ajv/dist/compile/codegen/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.or = exports.and = exports.not = exports.CodeGen = exports.operators = exports.varKinds = exports.ValueScopeName = exports.ValueScope = exports.Scope = exports.Name = exports.regexpCode = exports.stringify = exports.getProperty = exports.nil = exports.strConcat = exports.str = exports._ = void 0;
    var code_1 = require_code();
    var scope_1 = require_scope();
    var code_2 = require_code();
    Object.defineProperty(exports, "_", { enumerable: true, get: function() {
      return code_2._;
    } });
    Object.defineProperty(exports, "str", { enumerable: true, get: function() {
      return code_2.str;
    } });
    Object.defineProperty(exports, "strConcat", { enumerable: true, get: function() {
      return code_2.strConcat;
    } });
    Object.defineProperty(exports, "nil", { enumerable: true, get: function() {
      return code_2.nil;
    } });
    Object.defineProperty(exports, "getProperty", { enumerable: true, get: function() {
      return code_2.getProperty;
    } });
    Object.defineProperty(exports, "stringify", { enumerable: true, get: function() {
      return code_2.stringify;
    } });
    Object.defineProperty(exports, "regexpCode", { enumerable: true, get: function() {
      return code_2.regexpCode;
    } });
    Object.defineProperty(exports, "Name", { enumerable: true, get: function() {
      return code_2.Name;
    } });
    var scope_2 = require_scope();
    Object.defineProperty(exports, "Scope", { enumerable: true, get: function() {
      return scope_2.Scope;
    } });
    Object.defineProperty(exports, "ValueScope", { enumerable: true, get: function() {
      return scope_2.ValueScope;
    } });
    Object.defineProperty(exports, "ValueScopeName", { enumerable: true, get: function() {
      return scope_2.ValueScopeName;
    } });
    Object.defineProperty(exports, "varKinds", { enumerable: true, get: function() {
      return scope_2.varKinds;
    } });
    exports.operators = {
      GT: new code_1._Code(">"),
      GTE: new code_1._Code(">="),
      LT: new code_1._Code("<"),
      LTE: new code_1._Code("<="),
      EQ: new code_1._Code("==="),
      NEQ: new code_1._Code("!=="),
      NOT: new code_1._Code("!"),
      OR: new code_1._Code("||"),
      AND: new code_1._Code("&&"),
      ADD: new code_1._Code("+")
    };
    var Node = class {
      optimizeNodes() {
        return this;
      }
      optimizeNames(_names, _constants) {
        return this;
      }
    };
    var Def = class extends Node {
      constructor(varKind, name, rhs) {
        super();
        this.varKind = varKind;
        this.name = name;
        this.rhs = rhs;
      }
      render({ es5, _n }) {
        const varKind = es5 ? scope_1.varKinds.var : this.varKind;
        const rhs = this.rhs === void 0 ? "" : ` = ${this.rhs}`;
        return `${varKind} ${this.name}${rhs};` + _n;
      }
      optimizeNames(names, constants3) {
        if (!names[this.name.str])
          return;
        if (this.rhs)
          this.rhs = optimizeExpr(this.rhs, names, constants3);
        return this;
      }
      get names() {
        return this.rhs instanceof code_1._CodeOrName ? this.rhs.names : {};
      }
    };
    var Assign = class extends Node {
      constructor(lhs, rhs, sideEffects) {
        super();
        this.lhs = lhs;
        this.rhs = rhs;
        this.sideEffects = sideEffects;
      }
      render({ _n }) {
        return `${this.lhs} = ${this.rhs};` + _n;
      }
      optimizeNames(names, constants3) {
        if (this.lhs instanceof code_1.Name && !names[this.lhs.str] && !this.sideEffects)
          return;
        this.rhs = optimizeExpr(this.rhs, names, constants3);
        return this;
      }
      get names() {
        const names = this.lhs instanceof code_1.Name ? {} : { ...this.lhs.names };
        return addExprNames(names, this.rhs);
      }
    };
    var AssignOp = class extends Assign {
      constructor(lhs, op, rhs, sideEffects) {
        super(lhs, rhs, sideEffects);
        this.op = op;
      }
      render({ _n }) {
        return `${this.lhs} ${this.op}= ${this.rhs};` + _n;
      }
    };
    var Label = class extends Node {
      constructor(label) {
        super();
        this.label = label;
        this.names = {};
      }
      render({ _n }) {
        return `${this.label}:` + _n;
      }
    };
    var Break = class extends Node {
      constructor(label) {
        super();
        this.label = label;
        this.names = {};
      }
      render({ _n }) {
        const label = this.label ? ` ${this.label}` : "";
        return `break${label};` + _n;
      }
    };
    var Throw = class extends Node {
      constructor(error) {
        super();
        this.error = error;
      }
      render({ _n }) {
        return `throw ${this.error};` + _n;
      }
      get names() {
        return this.error.names;
      }
    };
    var AnyCode = class extends Node {
      constructor(code) {
        super();
        this.code = code;
      }
      render({ _n }) {
        return `${this.code};` + _n;
      }
      optimizeNodes() {
        return `${this.code}` ? this : void 0;
      }
      optimizeNames(names, constants3) {
        this.code = optimizeExpr(this.code, names, constants3);
        return this;
      }
      get names() {
        return this.code instanceof code_1._CodeOrName ? this.code.names : {};
      }
    };
    var ParentNode = class extends Node {
      constructor(nodes = []) {
        super();
        this.nodes = nodes;
      }
      render(opts) {
        return this.nodes.reduce((code, n) => code + n.render(opts), "");
      }
      optimizeNodes() {
        const { nodes } = this;
        let i = nodes.length;
        while (i--) {
          const n = nodes[i].optimizeNodes();
          if (Array.isArray(n))
            nodes.splice(i, 1, ...n);
          else if (n)
            nodes[i] = n;
          else
            nodes.splice(i, 1);
        }
        return nodes.length > 0 ? this : void 0;
      }
      optimizeNames(names, constants3) {
        const { nodes } = this;
        let i = nodes.length;
        while (i--) {
          const n = nodes[i];
          if (n.optimizeNames(names, constants3))
            continue;
          subtractNames(names, n.names);
          nodes.splice(i, 1);
        }
        return nodes.length > 0 ? this : void 0;
      }
      get names() {
        return this.nodes.reduce((names, n) => addNames(names, n.names), {});
      }
    };
    var BlockNode = class extends ParentNode {
      render(opts) {
        return "{" + opts._n + super.render(opts) + "}" + opts._n;
      }
    };
    var Root = class extends ParentNode {
    };
    var Else = class extends BlockNode {
    };
    Else.kind = "else";
    var If = class _If extends BlockNode {
      constructor(condition, nodes) {
        super(nodes);
        this.condition = condition;
      }
      render(opts) {
        let code = `if(${this.condition})` + super.render(opts);
        if (this.else)
          code += "else " + this.else.render(opts);
        return code;
      }
      optimizeNodes() {
        super.optimizeNodes();
        const cond = this.condition;
        if (cond === true)
          return this.nodes;
        let e = this.else;
        if (e) {
          const ns = e.optimizeNodes();
          e = this.else = Array.isArray(ns) ? new Else(ns) : ns;
        }
        if (e) {
          if (cond === false)
            return e instanceof _If ? e : e.nodes;
          if (this.nodes.length)
            return this;
          return new _If(not(cond), e instanceof _If ? [e] : e.nodes);
        }
        if (cond === false || !this.nodes.length)
          return void 0;
        return this;
      }
      optimizeNames(names, constants3) {
        var _a;
        this.else = (_a = this.else) === null || _a === void 0 ? void 0 : _a.optimizeNames(names, constants3);
        if (!(super.optimizeNames(names, constants3) || this.else))
          return;
        this.condition = optimizeExpr(this.condition, names, constants3);
        return this;
      }
      get names() {
        const names = super.names;
        addExprNames(names, this.condition);
        if (this.else)
          addNames(names, this.else.names);
        return names;
      }
    };
    If.kind = "if";
    var For = class extends BlockNode {
    };
    For.kind = "for";
    var ForLoop = class extends For {
      constructor(iteration) {
        super();
        this.iteration = iteration;
      }
      render(opts) {
        return `for(${this.iteration})` + super.render(opts);
      }
      optimizeNames(names, constants3) {
        if (!super.optimizeNames(names, constants3))
          return;
        this.iteration = optimizeExpr(this.iteration, names, constants3);
        return this;
      }
      get names() {
        return addNames(super.names, this.iteration.names);
      }
    };
    var ForRange = class extends For {
      constructor(varKind, name, from, to) {
        super();
        this.varKind = varKind;
        this.name = name;
        this.from = from;
        this.to = to;
      }
      render(opts) {
        const varKind = opts.es5 ? scope_1.varKinds.var : this.varKind;
        const { name, from, to } = this;
        return `for(${varKind} ${name}=${from}; ${name}<${to}; ${name}++)` + super.render(opts);
      }
      get names() {
        const names = addExprNames(super.names, this.from);
        return addExprNames(names, this.to);
      }
    };
    var ForIter = class extends For {
      constructor(loop, varKind, name, iterable) {
        super();
        this.loop = loop;
        this.varKind = varKind;
        this.name = name;
        this.iterable = iterable;
      }
      render(opts) {
        return `for(${this.varKind} ${this.name} ${this.loop} ${this.iterable})` + super.render(opts);
      }
      optimizeNames(names, constants3) {
        if (!super.optimizeNames(names, constants3))
          return;
        this.iterable = optimizeExpr(this.iterable, names, constants3);
        return this;
      }
      get names() {
        return addNames(super.names, this.iterable.names);
      }
    };
    var Func = class extends BlockNode {
      constructor(name, args, async) {
        super();
        this.name = name;
        this.args = args;
        this.async = async;
      }
      render(opts) {
        const _async = this.async ? "async " : "";
        return `${_async}function ${this.name}(${this.args})` + super.render(opts);
      }
    };
    Func.kind = "func";
    var Return = class extends ParentNode {
      render(opts) {
        return "return " + super.render(opts);
      }
    };
    Return.kind = "return";
    var Try = class extends BlockNode {
      render(opts) {
        let code = "try" + super.render(opts);
        if (this.catch)
          code += this.catch.render(opts);
        if (this.finally)
          code += this.finally.render(opts);
        return code;
      }
      optimizeNodes() {
        var _a, _b;
        super.optimizeNodes();
        (_a = this.catch) === null || _a === void 0 ? void 0 : _a.optimizeNodes();
        (_b = this.finally) === null || _b === void 0 ? void 0 : _b.optimizeNodes();
        return this;
      }
      optimizeNames(names, constants3) {
        var _a, _b;
        super.optimizeNames(names, constants3);
        (_a = this.catch) === null || _a === void 0 ? void 0 : _a.optimizeNames(names, constants3);
        (_b = this.finally) === null || _b === void 0 ? void 0 : _b.optimizeNames(names, constants3);
        return this;
      }
      get names() {
        const names = super.names;
        if (this.catch)
          addNames(names, this.catch.names);
        if (this.finally)
          addNames(names, this.finally.names);
        return names;
      }
    };
    var Catch = class extends BlockNode {
      constructor(error) {
        super();
        this.error = error;
      }
      render(opts) {
        return `catch(${this.error})` + super.render(opts);
      }
    };
    Catch.kind = "catch";
    var Finally = class extends BlockNode {
      render(opts) {
        return "finally" + super.render(opts);
      }
    };
    Finally.kind = "finally";
    var CodeGen = class {
      constructor(extScope, opts = {}) {
        this._values = {};
        this._blockStarts = [];
        this._constants = {};
        this.opts = { ...opts, _n: opts.lines ? "\n" : "" };
        this._extScope = extScope;
        this._scope = new scope_1.Scope({ parent: extScope });
        this._nodes = [new Root()];
      }
      toString() {
        return this._root.render(this.opts);
      }
      // returns unique name in the internal scope
      name(prefix) {
        return this._scope.name(prefix);
      }
      // reserves unique name in the external scope
      scopeName(prefix) {
        return this._extScope.name(prefix);
      }
      // reserves unique name in the external scope and assigns value to it
      scopeValue(prefixOrName, value) {
        const name = this._extScope.value(prefixOrName, value);
        const vs = this._values[name.prefix] || (this._values[name.prefix] = /* @__PURE__ */ new Set());
        vs.add(name);
        return name;
      }
      getScopeValue(prefix, keyOrRef) {
        return this._extScope.getValue(prefix, keyOrRef);
      }
      // return code that assigns values in the external scope to the names that are used internally
      // (same names that were returned by gen.scopeName or gen.scopeValue)
      scopeRefs(scopeName) {
        return this._extScope.scopeRefs(scopeName, this._values);
      }
      scopeCode() {
        return this._extScope.scopeCode(this._values);
      }
      _def(varKind, nameOrPrefix, rhs, constant) {
        const name = this._scope.toName(nameOrPrefix);
        if (rhs !== void 0 && constant)
          this._constants[name.str] = rhs;
        this._leafNode(new Def(varKind, name, rhs));
        return name;
      }
      // `const` declaration (`var` in es5 mode)
      const(nameOrPrefix, rhs, _constant) {
        return this._def(scope_1.varKinds.const, nameOrPrefix, rhs, _constant);
      }
      // `let` declaration with optional assignment (`var` in es5 mode)
      let(nameOrPrefix, rhs, _constant) {
        return this._def(scope_1.varKinds.let, nameOrPrefix, rhs, _constant);
      }
      // `var` declaration with optional assignment
      var(nameOrPrefix, rhs, _constant) {
        return this._def(scope_1.varKinds.var, nameOrPrefix, rhs, _constant);
      }
      // assignment code
      assign(lhs, rhs, sideEffects) {
        return this._leafNode(new Assign(lhs, rhs, sideEffects));
      }
      // `+=` code
      add(lhs, rhs) {
        return this._leafNode(new AssignOp(lhs, exports.operators.ADD, rhs));
      }
      // appends passed SafeExpr to code or executes Block
      code(c) {
        if (typeof c == "function")
          c();
        else if (c !== code_1.nil)
          this._leafNode(new AnyCode(c));
        return this;
      }
      // returns code for object literal for the passed argument list of key-value pairs
      object(...keyValues) {
        const code = ["{"];
        for (const [key, value] of keyValues) {
          if (code.length > 1)
            code.push(",");
          (0, code_1.addCodeArg)(code, key);
          if (typeof key == "string" || key !== value || this.opts.es5) {
            code.push(":");
            (0, code_1.addCodeArg)(code, value);
          }
        }
        code.push("}");
        return new code_1._Code(code);
      }
      // `if` clause (or statement if `thenBody` and, optionally, `elseBody` are passed)
      if(condition, thenBody, elseBody) {
        this._blockNode(new If(condition));
        if (thenBody && elseBody) {
          this.code(thenBody).else().code(elseBody).endIf();
        } else if (thenBody) {
          this.code(thenBody).endIf();
        } else if (elseBody) {
          throw new Error('CodeGen: "else" body without "then" body');
        }
        return this;
      }
      // `else if` clause - invalid without `if` or after `else` clauses
      elseIf(condition) {
        return this._elseNode(new If(condition));
      }
      // `else` clause - only valid after `if` or `else if` clauses
      else() {
        return this._elseNode(new Else());
      }
      // end `if` statement (needed if gen.if was used only with condition)
      endIf() {
        return this._endBlockNode(If, Else);
      }
      _for(node, forBody) {
        this._blockNode(node);
        if (forBody)
          this.code(forBody).endFor();
        return this;
      }
      // a generic `for` clause (or statement if `forBody` is passed)
      for(iteration, forBody) {
        return this._for(new ForLoop(iteration), forBody);
      }
      // `for` statement for a range of values
      forRange(nameOrPrefix, from, to, forBody, varKind = this.opts.es5 ? scope_1.varKinds.var : scope_1.varKinds.let) {
        const name = this._scope.toName(nameOrPrefix);
        return this._for(new ForRange(varKind, name, from, to), () => forBody(name));
      }
      // `for-of` statement (in es5 mode replace with a normal for loop)
      forOf(nameOrPrefix, iterable, forBody, varKind = scope_1.varKinds.const) {
        const name = this._scope.toName(nameOrPrefix);
        if (this.opts.es5) {
          const arr = iterable instanceof code_1.Name ? iterable : this.var("_arr", iterable);
          return this.forRange("_i", 0, (0, code_1._)`${arr}.length`, (i) => {
            this.var(name, (0, code_1._)`${arr}[${i}]`);
            forBody(name);
          });
        }
        return this._for(new ForIter("of", varKind, name, iterable), () => forBody(name));
      }
      // `for-in` statement.
      // With option `ownProperties` replaced with a `for-of` loop for object keys
      forIn(nameOrPrefix, obj, forBody, varKind = this.opts.es5 ? scope_1.varKinds.var : scope_1.varKinds.const) {
        if (this.opts.ownProperties) {
          return this.forOf(nameOrPrefix, (0, code_1._)`Object.keys(${obj})`, forBody);
        }
        const name = this._scope.toName(nameOrPrefix);
        return this._for(new ForIter("in", varKind, name, obj), () => forBody(name));
      }
      // end `for` loop
      endFor() {
        return this._endBlockNode(For);
      }
      // `label` statement
      label(label) {
        return this._leafNode(new Label(label));
      }
      // `break` statement
      break(label) {
        return this._leafNode(new Break(label));
      }
      // `return` statement
      return(value) {
        const node = new Return();
        this._blockNode(node);
        this.code(value);
        if (node.nodes.length !== 1)
          throw new Error('CodeGen: "return" should have one node');
        return this._endBlockNode(Return);
      }
      // `try` statement
      try(tryBody, catchCode, finallyCode) {
        if (!catchCode && !finallyCode)
          throw new Error('CodeGen: "try" without "catch" and "finally"');
        const node = new Try();
        this._blockNode(node);
        this.code(tryBody);
        if (catchCode) {
          const error = this.name("e");
          this._currNode = node.catch = new Catch(error);
          catchCode(error);
        }
        if (finallyCode) {
          this._currNode = node.finally = new Finally();
          this.code(finallyCode);
        }
        return this._endBlockNode(Catch, Finally);
      }
      // `throw` statement
      throw(error) {
        return this._leafNode(new Throw(error));
      }
      // start self-balancing block
      block(body, nodeCount) {
        this._blockStarts.push(this._nodes.length);
        if (body)
          this.code(body).endBlock(nodeCount);
        return this;
      }
      // end the current self-balancing block
      endBlock(nodeCount) {
        const len = this._blockStarts.pop();
        if (len === void 0)
          throw new Error("CodeGen: not in self-balancing block");
        const toClose = this._nodes.length - len;
        if (toClose < 0 || nodeCount !== void 0 && toClose !== nodeCount) {
          throw new Error(`CodeGen: wrong number of nodes: ${toClose} vs ${nodeCount} expected`);
        }
        this._nodes.length = len;
        return this;
      }
      // `function` heading (or definition if funcBody is passed)
      func(name, args = code_1.nil, async, funcBody) {
        this._blockNode(new Func(name, args, async));
        if (funcBody)
          this.code(funcBody).endFunc();
        return this;
      }
      // end function definition
      endFunc() {
        return this._endBlockNode(Func);
      }
      optimize(n = 1) {
        while (n-- > 0) {
          this._root.optimizeNodes();
          this._root.optimizeNames(this._root.names, this._constants);
        }
      }
      _leafNode(node) {
        this._currNode.nodes.push(node);
        return this;
      }
      _blockNode(node) {
        this._currNode.nodes.push(node);
        this._nodes.push(node);
      }
      _endBlockNode(N1, N2) {
        const n = this._currNode;
        if (n instanceof N1 || N2 && n instanceof N2) {
          this._nodes.pop();
          return this;
        }
        throw new Error(`CodeGen: not in block "${N2 ? `${N1.kind}/${N2.kind}` : N1.kind}"`);
      }
      _elseNode(node) {
        const n = this._currNode;
        if (!(n instanceof If)) {
          throw new Error('CodeGen: "else" without "if"');
        }
        this._currNode = n.else = node;
        return this;
      }
      get _root() {
        return this._nodes[0];
      }
      get _currNode() {
        const ns = this._nodes;
        return ns[ns.length - 1];
      }
      set _currNode(node) {
        const ns = this._nodes;
        ns[ns.length - 1] = node;
      }
    };
    exports.CodeGen = CodeGen;
    function addNames(names, from) {
      for (const n in from)
        names[n] = (names[n] || 0) + (from[n] || 0);
      return names;
    }
    function addExprNames(names, from) {
      return from instanceof code_1._CodeOrName ? addNames(names, from.names) : names;
    }
    function optimizeExpr(expr, names, constants3) {
      if (expr instanceof code_1.Name)
        return replaceName(expr);
      if (!canOptimize(expr))
        return expr;
      return new code_1._Code(expr._items.reduce((items, c) => {
        if (c instanceof code_1.Name)
          c = replaceName(c);
        if (c instanceof code_1._Code)
          items.push(...c._items);
        else
          items.push(c);
        return items;
      }, []));
      function replaceName(n) {
        const c = constants3[n.str];
        if (c === void 0 || names[n.str] !== 1)
          return n;
        delete names[n.str];
        return c;
      }
      function canOptimize(e) {
        return e instanceof code_1._Code && e._items.some((c) => c instanceof code_1.Name && names[c.str] === 1 && constants3[c.str] !== void 0);
      }
    }
    function subtractNames(names, from) {
      for (const n in from)
        names[n] = (names[n] || 0) - (from[n] || 0);
    }
    function not(x) {
      return typeof x == "boolean" || typeof x == "number" || x === null ? !x : (0, code_1._)`!${par(x)}`;
    }
    exports.not = not;
    var andCode = mappend(exports.operators.AND);
    function and(...args) {
      return args.reduce(andCode);
    }
    exports.and = and;
    var orCode = mappend(exports.operators.OR);
    function or(...args) {
      return args.reduce(orCode);
    }
    exports.or = or;
    function mappend(op) {
      return (x, y) => x === code_1.nil ? y : y === code_1.nil ? x : (0, code_1._)`${par(x)} ${op} ${par(y)}`;
    }
    function par(x) {
      return x instanceof code_1.Name ? x : (0, code_1._)`(${x})`;
    }
  }
});

// node_modules/ajv/dist/compile/util.js
var require_util = __commonJS({
  "node_modules/ajv/dist/compile/util.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.checkStrictMode = exports.getErrorPath = exports.Type = exports.useFunc = exports.emptyObj = exports.nullPrototype = exports.setEvaluated = exports.evaluatedPropsToName = exports.mergeEvaluated = exports.eachItem = exports.unescapeJsonPointer = exports.escapeJsonPointer = exports.escapeFragment = exports.unescapeFragment = exports.schemaRefOrVal = exports.schemaHasRulesButRef = exports.schemaHasRules = exports.checkUnknownRules = exports.alwaysValidSchema = exports.toHash = void 0;
    var codegen_1 = require_codegen();
    var code_1 = require_code();
    function toHash(arr) {
      const hash = {};
      for (const item of arr)
        hash[item] = true;
      return hash;
    }
    exports.toHash = toHash;
    function alwaysValidSchema(it, schema) {
      if (typeof schema == "boolean")
        return schema;
      if (Object.keys(schema).length === 0)
        return true;
      checkUnknownRules(it, schema);
      return !schemaHasRules(schema, it.self.RULES.all);
    }
    exports.alwaysValidSchema = alwaysValidSchema;
    function checkUnknownRules(it, schema = it.schema) {
      const { opts, self } = it;
      if (!opts.strictSchema)
        return;
      if (typeof schema === "boolean")
        return;
      const rules = self.RULES.keywords;
      for (const key in schema) {
        if (!rules[key])
          checkStrictMode(it, `unknown keyword: "${key}"`);
      }
    }
    exports.checkUnknownRules = checkUnknownRules;
    function schemaHasRules(schema, rules) {
      if (typeof schema == "boolean")
        return !schema;
      for (const key in schema)
        if (rules[key])
          return true;
      return false;
    }
    exports.schemaHasRules = schemaHasRules;
    function schemaHasRulesButRef(schema, RULES2) {
      if (typeof schema == "boolean")
        return !schema;
      for (const key in schema)
        if (key !== "$ref" && RULES2.all[key])
          return true;
      return false;
    }
    exports.schemaHasRulesButRef = schemaHasRulesButRef;
    function schemaRefOrVal({ topSchemaRef, schemaPath }, schema, keyword, $data) {
      if (!$data) {
        if (typeof schema == "number" || typeof schema == "boolean")
          return schema;
        if (typeof schema == "string")
          return (0, codegen_1._)`${schema}`;
      }
      return (0, codegen_1._)`${topSchemaRef}${schemaPath}${(0, codegen_1.getProperty)(keyword)}`;
    }
    exports.schemaRefOrVal = schemaRefOrVal;
    function unescapeFragment(str) {
      return unescapeJsonPointer(decodeURIComponent(str));
    }
    exports.unescapeFragment = unescapeFragment;
    function escapeFragment(str) {
      return encodeURIComponent(escapeJsonPointer(str));
    }
    exports.escapeFragment = escapeFragment;
    function escapeJsonPointer(str) {
      if (typeof str == "number")
        return `${str}`;
      return str.replace(/~/g, "~0").replace(/\//g, "~1");
    }
    exports.escapeJsonPointer = escapeJsonPointer;
    function unescapeJsonPointer(str) {
      return str.replace(/~1/g, "/").replace(/~0/g, "~");
    }
    exports.unescapeJsonPointer = unescapeJsonPointer;
    function eachItem(xs, f) {
      if (Array.isArray(xs)) {
        for (const x of xs)
          f(x);
      } else {
        f(xs);
      }
    }
    exports.eachItem = eachItem;
    function makeMergeEvaluated({ mergeNames, mergeToName, mergeValues, resultToName }) {
      return (gen, from, to, toName) => {
        const res = to === void 0 ? from : to instanceof codegen_1.Name ? (from instanceof codegen_1.Name ? mergeNames(gen, from, to) : mergeToName(gen, from, to), to) : from instanceof codegen_1.Name ? (mergeToName(gen, to, from), from) : mergeValues(from, to);
        return toName === codegen_1.Name && !(res instanceof codegen_1.Name) ? resultToName(gen, res) : res;
      };
    }
    exports.mergeEvaluated = {
      props: makeMergeEvaluated({
        mergeNames: (gen, from, to) => gen.if((0, codegen_1._)`${to} !== true && ${from} !== undefined`, () => {
          gen.if((0, codegen_1._)`${from} === true`, () => gen.assign(to, true), () => gen.assign(to, (0, codegen_1._)`${to} || ${emptyObj(gen)}`).code((0, codegen_1._)`Object.assign(${to}, ${from})`));
        }),
        mergeToName: (gen, from, to) => gen.if((0, codegen_1._)`${to} !== true`, () => {
          if (from === true) {
            gen.assign(to, true);
          } else {
            gen.assign(to, (0, codegen_1._)`${to} || ${emptyObj(gen)}`);
            setEvaluated(gen, to, from);
          }
        }),
        mergeValues: (from, to) => from === true ? true : { ...from, ...to },
        resultToName: evaluatedPropsToName
      }),
      items: makeMergeEvaluated({
        mergeNames: (gen, from, to) => gen.if((0, codegen_1._)`${to} !== true && ${from} !== undefined`, () => gen.assign(to, (0, codegen_1._)`${from} === true ? true : ${to} > ${from} ? ${to} : ${from}`)),
        mergeToName: (gen, from, to) => gen.if((0, codegen_1._)`${to} !== true`, () => gen.assign(to, from === true ? true : (0, codegen_1._)`${to} > ${from} ? ${to} : ${from}`)),
        mergeValues: (from, to) => from === true ? true : Math.max(from, to),
        resultToName: (gen, items) => gen.var("items", items)
      })
    };
    function evaluatedPropsToName(gen, ps) {
      if (ps === true)
        return gen.var("props", true);
      const props = gen.var("props", emptyObj(gen));
      if (ps !== void 0)
        setEvaluated(gen, props, ps);
      return props;
    }
    exports.evaluatedPropsToName = evaluatedPropsToName;
    function setEvaluated(gen, props, ps) {
      Object.keys(ps).forEach((p) => gen.assign((0, codegen_1._)`${props}${(0, codegen_1.getProperty)(p)}`, true));
    }
    exports.setEvaluated = setEvaluated;
    exports.nullPrototype = /* @__PURE__ */ Object.create(null);
    function emptyObj(gen) {
      const proto = gen.scopeValue("emptyObj", { ref: exports.nullPrototype, code: (0, codegen_1._)`Object.create(null)` });
      return (0, codegen_1._)`Object.create(${proto})`;
    }
    exports.emptyObj = emptyObj;
    var snippets = {};
    function useFunc(gen, f) {
      return gen.scopeValue("func", {
        ref: f,
        code: snippets[f.code] || (snippets[f.code] = new code_1._Code(f.code))
      });
    }
    exports.useFunc = useFunc;
    var Type;
    (function(Type2) {
      Type2[Type2["Num"] = 0] = "Num";
      Type2[Type2["Str"] = 1] = "Str";
    })(Type || (exports.Type = Type = {}));
    function getErrorPath(dataProp, dataPropType, jsPropertySyntax) {
      if (dataProp instanceof codegen_1.Name) {
        const isNumber = dataPropType === Type.Num;
        return jsPropertySyntax ? isNumber ? (0, codegen_1._)`"[" + ${dataProp} + "]"` : (0, codegen_1._)`"['" + ${dataProp} + "']"` : isNumber ? (0, codegen_1._)`"/" + ${dataProp}` : (0, codegen_1._)`"/" + ${dataProp}.replace(/~/g, "~0").replace(/\\//g, "~1")`;
      }
      return jsPropertySyntax ? (0, codegen_1.getProperty)(dataProp).toString() : "/" + escapeJsonPointer(dataProp);
    }
    exports.getErrorPath = getErrorPath;
    function checkStrictMode(it, msg, mode = it.opts.strictSchema) {
      if (!mode)
        return;
      msg = `strict mode: ${msg}`;
      if (mode === true)
        throw new Error(msg);
      it.self.logger.warn(msg);
    }
    exports.checkStrictMode = checkStrictMode;
  }
});

// node_modules/ajv/dist/compile/names.js
var require_names = __commonJS({
  "node_modules/ajv/dist/compile/names.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var names = {
      // validation function arguments
      data: new codegen_1.Name("data"),
      // data passed to validation function
      // args passed from referencing schema
      valCxt: new codegen_1.Name("valCxt"),
      // validation/data context - should not be used directly, it is destructured to the names below
      instancePath: new codegen_1.Name("instancePath"),
      parentData: new codegen_1.Name("parentData"),
      parentDataProperty: new codegen_1.Name("parentDataProperty"),
      rootData: new codegen_1.Name("rootData"),
      // root data - same as the data passed to the first/top validation function
      dynamicAnchors: new codegen_1.Name("dynamicAnchors"),
      // used to support recursiveRef and dynamicRef
      // function scoped variables
      vErrors: new codegen_1.Name("vErrors"),
      // null or array of validation errors
      errors: new codegen_1.Name("errors"),
      // counter of validation errors
      this: new codegen_1.Name("this"),
      // "globals"
      self: new codegen_1.Name("self"),
      scope: new codegen_1.Name("scope"),
      // JTD serialize/parse name for JSON string and position
      json: new codegen_1.Name("json"),
      jsonPos: new codegen_1.Name("jsonPos"),
      jsonLen: new codegen_1.Name("jsonLen"),
      jsonPart: new codegen_1.Name("jsonPart")
    };
    exports.default = names;
  }
});

// node_modules/ajv/dist/compile/errors.js
var require_errors = __commonJS({
  "node_modules/ajv/dist/compile/errors.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.extendErrors = exports.resetErrorsCount = exports.reportExtraError = exports.reportError = exports.keyword$DataError = exports.keywordError = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var names_1 = require_names();
    exports.keywordError = {
      message: ({ keyword }) => (0, codegen_1.str)`must pass "${keyword}" keyword validation`
    };
    exports.keyword$DataError = {
      message: ({ keyword, schemaType }) => schemaType ? (0, codegen_1.str)`"${keyword}" keyword must be ${schemaType} ($data)` : (0, codegen_1.str)`"${keyword}" keyword is invalid ($data)`
    };
    function reportError(cxt, error = exports.keywordError, errorPaths, overrideAllErrors) {
      const { it } = cxt;
      const { gen, compositeRule, allErrors } = it;
      const errObj = errorObjectCode(cxt, error, errorPaths);
      if (overrideAllErrors !== null && overrideAllErrors !== void 0 ? overrideAllErrors : compositeRule || allErrors) {
        addError(gen, errObj);
      } else {
        returnErrors(it, (0, codegen_1._)`[${errObj}]`);
      }
    }
    exports.reportError = reportError;
    function reportExtraError(cxt, error = exports.keywordError, errorPaths) {
      const { it } = cxt;
      const { gen, compositeRule, allErrors } = it;
      const errObj = errorObjectCode(cxt, error, errorPaths);
      addError(gen, errObj);
      if (!(compositeRule || allErrors)) {
        returnErrors(it, names_1.default.vErrors);
      }
    }
    exports.reportExtraError = reportExtraError;
    function resetErrorsCount(gen, errsCount) {
      gen.assign(names_1.default.errors, errsCount);
      gen.if((0, codegen_1._)`${names_1.default.vErrors} !== null`, () => gen.if(errsCount, () => gen.assign((0, codegen_1._)`${names_1.default.vErrors}.length`, errsCount), () => gen.assign(names_1.default.vErrors, null)));
    }
    exports.resetErrorsCount = resetErrorsCount;
    function extendErrors({ gen, keyword, schemaValue, data, errsCount, it }) {
      if (errsCount === void 0)
        throw new Error("ajv implementation error");
      const err = gen.name("err");
      gen.forRange("i", errsCount, names_1.default.errors, (i) => {
        gen.const(err, (0, codegen_1._)`${names_1.default.vErrors}[${i}]`);
        gen.if((0, codegen_1._)`${err}.instancePath === undefined`, () => gen.assign((0, codegen_1._)`${err}.instancePath`, (0, codegen_1.strConcat)(names_1.default.instancePath, it.errorPath)));
        gen.assign((0, codegen_1._)`${err}.schemaPath`, (0, codegen_1.str)`${it.errSchemaPath}/${keyword}`);
        if (it.opts.verbose) {
          gen.assign((0, codegen_1._)`${err}.schema`, schemaValue);
          gen.assign((0, codegen_1._)`${err}.data`, data);
        }
      });
    }
    exports.extendErrors = extendErrors;
    function addError(gen, errObj) {
      const err = gen.const("err", errObj);
      gen.if((0, codegen_1._)`${names_1.default.vErrors} === null`, () => gen.assign(names_1.default.vErrors, (0, codegen_1._)`[${err}]`), (0, codegen_1._)`${names_1.default.vErrors}.push(${err})`);
      gen.code((0, codegen_1._)`${names_1.default.errors}++`);
    }
    function returnErrors(it, errs) {
      const { gen, validateName, schemaEnv } = it;
      if (schemaEnv.$async) {
        gen.throw((0, codegen_1._)`new ${it.ValidationError}(${errs})`);
      } else {
        gen.assign((0, codegen_1._)`${validateName}.errors`, errs);
        gen.return(false);
      }
    }
    var E = {
      keyword: new codegen_1.Name("keyword"),
      schemaPath: new codegen_1.Name("schemaPath"),
      // also used in JTD errors
      params: new codegen_1.Name("params"),
      propertyName: new codegen_1.Name("propertyName"),
      message: new codegen_1.Name("message"),
      schema: new codegen_1.Name("schema"),
      parentSchema: new codegen_1.Name("parentSchema")
    };
    function errorObjectCode(cxt, error, errorPaths) {
      const { createErrors } = cxt.it;
      if (createErrors === false)
        return (0, codegen_1._)`{}`;
      return errorObject(cxt, error, errorPaths);
    }
    function errorObject(cxt, error, errorPaths = {}) {
      const { gen, it } = cxt;
      const keyValues = [
        errorInstancePath(it, errorPaths),
        errorSchemaPath(cxt, errorPaths)
      ];
      extraErrorProps(cxt, error, keyValues);
      return gen.object(...keyValues);
    }
    function errorInstancePath({ errorPath }, { instancePath }) {
      const instPath = instancePath ? (0, codegen_1.str)`${errorPath}${(0, util_1.getErrorPath)(instancePath, util_1.Type.Str)}` : errorPath;
      return [names_1.default.instancePath, (0, codegen_1.strConcat)(names_1.default.instancePath, instPath)];
    }
    function errorSchemaPath({ keyword, it: { errSchemaPath } }, { schemaPath, parentSchema }) {
      let schPath = parentSchema ? errSchemaPath : (0, codegen_1.str)`${errSchemaPath}/${keyword}`;
      if (schemaPath) {
        schPath = (0, codegen_1.str)`${schPath}${(0, util_1.getErrorPath)(schemaPath, util_1.Type.Str)}`;
      }
      return [E.schemaPath, schPath];
    }
    function extraErrorProps(cxt, { params, message }, keyValues) {
      const { keyword, data, schemaValue, it } = cxt;
      const { opts, propertyName, topSchemaRef, schemaPath } = it;
      keyValues.push([E.keyword, keyword], [E.params, typeof params == "function" ? params(cxt) : params || (0, codegen_1._)`{}`]);
      if (opts.messages) {
        keyValues.push([E.message, typeof message == "function" ? message(cxt) : message]);
      }
      if (opts.verbose) {
        keyValues.push([E.schema, schemaValue], [E.parentSchema, (0, codegen_1._)`${topSchemaRef}${schemaPath}`], [names_1.default.data, data]);
      }
      if (propertyName)
        keyValues.push([E.propertyName, propertyName]);
    }
  }
});

// node_modules/ajv/dist/compile/validate/boolSchema.js
var require_boolSchema = __commonJS({
  "node_modules/ajv/dist/compile/validate/boolSchema.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.boolOrEmptySchema = exports.topBoolOrEmptySchema = void 0;
    var errors_1 = require_errors();
    var codegen_1 = require_codegen();
    var names_1 = require_names();
    var boolError = {
      message: "boolean schema is false"
    };
    function topBoolOrEmptySchema(it) {
      const { gen, schema, validateName } = it;
      if (schema === false) {
        falseSchemaError(it, false);
      } else if (typeof schema == "object" && schema.$async === true) {
        gen.return(names_1.default.data);
      } else {
        gen.assign((0, codegen_1._)`${validateName}.errors`, null);
        gen.return(true);
      }
    }
    exports.topBoolOrEmptySchema = topBoolOrEmptySchema;
    function boolOrEmptySchema(it, valid) {
      const { gen, schema } = it;
      if (schema === false) {
        gen.var(valid, false);
        falseSchemaError(it);
      } else {
        gen.var(valid, true);
      }
    }
    exports.boolOrEmptySchema = boolOrEmptySchema;
    function falseSchemaError(it, overrideAllErrors) {
      const { gen, data } = it;
      const cxt = {
        gen,
        keyword: "false schema",
        data,
        schema: false,
        schemaCode: false,
        schemaValue: false,
        params: {},
        it
      };
      (0, errors_1.reportError)(cxt, boolError, void 0, overrideAllErrors);
    }
  }
});

// node_modules/ajv/dist/compile/rules.js
var require_rules = __commonJS({
  "node_modules/ajv/dist/compile/rules.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.getRules = exports.isJSONType = void 0;
    var _jsonTypes = ["string", "number", "integer", "boolean", "null", "object", "array"];
    var jsonTypes = new Set(_jsonTypes);
    function isJSONType(x) {
      return typeof x == "string" && jsonTypes.has(x);
    }
    exports.isJSONType = isJSONType;
    function getRules() {
      const groups = {
        number: { type: "number", rules: [] },
        string: { type: "string", rules: [] },
        array: { type: "array", rules: [] },
        object: { type: "object", rules: [] }
      };
      return {
        types: { ...groups, integer: true, boolean: true, null: true },
        rules: [{ rules: [] }, groups.number, groups.string, groups.array, groups.object],
        post: { rules: [] },
        all: {},
        keywords: {}
      };
    }
    exports.getRules = getRules;
  }
});

// node_modules/ajv/dist/compile/validate/applicability.js
var require_applicability = __commonJS({
  "node_modules/ajv/dist/compile/validate/applicability.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.shouldUseRule = exports.shouldUseGroup = exports.schemaHasRulesForType = void 0;
    function schemaHasRulesForType({ schema, self }, type) {
      const group = self.RULES.types[type];
      return group && group !== true && shouldUseGroup(schema, group);
    }
    exports.schemaHasRulesForType = schemaHasRulesForType;
    function shouldUseGroup(schema, group) {
      return group.rules.some((rule) => shouldUseRule(schema, rule));
    }
    exports.shouldUseGroup = shouldUseGroup;
    function shouldUseRule(schema, rule) {
      var _a;
      return schema[rule.keyword] !== void 0 || ((_a = rule.definition.implements) === null || _a === void 0 ? void 0 : _a.some((kwd) => schema[kwd] !== void 0));
    }
    exports.shouldUseRule = shouldUseRule;
  }
});

// node_modules/ajv/dist/compile/validate/dataType.js
var require_dataType = __commonJS({
  "node_modules/ajv/dist/compile/validate/dataType.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.reportTypeError = exports.checkDataTypes = exports.checkDataType = exports.coerceAndCheckDataType = exports.getJSONTypes = exports.getSchemaTypes = exports.DataType = void 0;
    var rules_1 = require_rules();
    var applicability_1 = require_applicability();
    var errors_1 = require_errors();
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var DataType;
    (function(DataType2) {
      DataType2[DataType2["Correct"] = 0] = "Correct";
      DataType2[DataType2["Wrong"] = 1] = "Wrong";
    })(DataType || (exports.DataType = DataType = {}));
    function getSchemaTypes(schema) {
      const types = getJSONTypes(schema.type);
      const hasNull = types.includes("null");
      if (hasNull) {
        if (schema.nullable === false)
          throw new Error("type: null contradicts nullable: false");
      } else {
        if (!types.length && schema.nullable !== void 0) {
          throw new Error('"nullable" cannot be used without "type"');
        }
        if (schema.nullable === true)
          types.push("null");
      }
      return types;
    }
    exports.getSchemaTypes = getSchemaTypes;
    function getJSONTypes(ts) {
      const types = Array.isArray(ts) ? ts : ts ? [ts] : [];
      if (types.every(rules_1.isJSONType))
        return types;
      throw new Error("type must be JSONType or JSONType[]: " + types.join(","));
    }
    exports.getJSONTypes = getJSONTypes;
    function coerceAndCheckDataType(it, types) {
      const { gen, data, opts } = it;
      const coerceTo = coerceToTypes(types, opts.coerceTypes);
      const checkTypes = types.length > 0 && !(coerceTo.length === 0 && types.length === 1 && (0, applicability_1.schemaHasRulesForType)(it, types[0]));
      if (checkTypes) {
        const wrongType = checkDataTypes(types, data, opts.strictNumbers, DataType.Wrong);
        gen.if(wrongType, () => {
          if (coerceTo.length)
            coerceData(it, coerceTo);
          else
            reportTypeError(it);
        });
      }
      return checkTypes;
    }
    exports.coerceAndCheckDataType = coerceAndCheckDataType;
    var COERCIBLE = /* @__PURE__ */ new Set(["string", "number", "integer", "boolean", "null"]);
    function coerceToTypes(types, coerceTypes) {
      return coerceTypes ? types.filter((t) => COERCIBLE.has(t) || coerceTypes === "array" && t === "array") : [];
    }
    function coerceData(it, coerceTo) {
      const { gen, data, opts } = it;
      const dataType = gen.let("dataType", (0, codegen_1._)`typeof ${data}`);
      const coerced = gen.let("coerced", (0, codegen_1._)`undefined`);
      if (opts.coerceTypes === "array") {
        gen.if((0, codegen_1._)`${dataType} == 'object' && Array.isArray(${data}) && ${data}.length == 1`, () => gen.assign(data, (0, codegen_1._)`${data}[0]`).assign(dataType, (0, codegen_1._)`typeof ${data}`).if(checkDataTypes(coerceTo, data, opts.strictNumbers), () => gen.assign(coerced, data)));
      }
      gen.if((0, codegen_1._)`${coerced} !== undefined`);
      for (const t of coerceTo) {
        if (COERCIBLE.has(t) || t === "array" && opts.coerceTypes === "array") {
          coerceSpecificType(t);
        }
      }
      gen.else();
      reportTypeError(it);
      gen.endIf();
      gen.if((0, codegen_1._)`${coerced} !== undefined`, () => {
        gen.assign(data, coerced);
        assignParentData(it, coerced);
      });
      function coerceSpecificType(t) {
        switch (t) {
          case "string":
            gen.elseIf((0, codegen_1._)`${dataType} == "number" || ${dataType} == "boolean"`).assign(coerced, (0, codegen_1._)`"" + ${data}`).elseIf((0, codegen_1._)`${data} === null`).assign(coerced, (0, codegen_1._)`""`);
            return;
          case "number":
            gen.elseIf((0, codegen_1._)`${dataType} == "boolean" || ${data} === null
              || (${dataType} == "string" && ${data} && ${data} == +${data})`).assign(coerced, (0, codegen_1._)`+${data}`);
            return;
          case "integer":
            gen.elseIf((0, codegen_1._)`${dataType} === "boolean" || ${data} === null
              || (${dataType} === "string" && ${data} && ${data} == +${data} && !(${data} % 1))`).assign(coerced, (0, codegen_1._)`+${data}`);
            return;
          case "boolean":
            gen.elseIf((0, codegen_1._)`${data} === "false" || ${data} === 0 || ${data} === null`).assign(coerced, false).elseIf((0, codegen_1._)`${data} === "true" || ${data} === 1`).assign(coerced, true);
            return;
          case "null":
            gen.elseIf((0, codegen_1._)`${data} === "" || ${data} === 0 || ${data} === false`);
            gen.assign(coerced, null);
            return;
          case "array":
            gen.elseIf((0, codegen_1._)`${dataType} === "string" || ${dataType} === "number"
              || ${dataType} === "boolean" || ${data} === null`).assign(coerced, (0, codegen_1._)`[${data}]`);
        }
      }
    }
    function assignParentData({ gen, parentData, parentDataProperty }, expr) {
      gen.if((0, codegen_1._)`${parentData} !== undefined`, () => gen.assign((0, codegen_1._)`${parentData}[${parentDataProperty}]`, expr));
    }
    function checkDataType(dataType, data, strictNums, correct = DataType.Correct) {
      const EQ = correct === DataType.Correct ? codegen_1.operators.EQ : codegen_1.operators.NEQ;
      let cond;
      switch (dataType) {
        case "null":
          return (0, codegen_1._)`${data} ${EQ} null`;
        case "array":
          cond = (0, codegen_1._)`Array.isArray(${data})`;
          break;
        case "object":
          cond = (0, codegen_1._)`${data} && typeof ${data} == "object" && !Array.isArray(${data})`;
          break;
        case "integer":
          cond = numCond((0, codegen_1._)`!(${data} % 1) && !isNaN(${data})`);
          break;
        case "number":
          cond = numCond();
          break;
        default:
          return (0, codegen_1._)`typeof ${data} ${EQ} ${dataType}`;
      }
      return correct === DataType.Correct ? cond : (0, codegen_1.not)(cond);
      function numCond(_cond = codegen_1.nil) {
        return (0, codegen_1.and)((0, codegen_1._)`typeof ${data} == "number"`, _cond, strictNums ? (0, codegen_1._)`isFinite(${data})` : codegen_1.nil);
      }
    }
    exports.checkDataType = checkDataType;
    function checkDataTypes(dataTypes, data, strictNums, correct = DataType.Correct) {
      if (dataTypes.length === 1) {
        return checkDataType(dataTypes[0], data, strictNums, correct);
      }
      let cond;
      const types = (0, util_1.toHash)(dataTypes);
      const isCorrect = correct === DataType.Correct;
      if (types.array && types.object) {
        if (isCorrect) {
          const isObj = (0, codegen_1._)`typeof ${data} == "object"`;
          cond = types.null ? isObj : (0, codegen_1._)`${data} && ${isObj}`;
        } else {
          const notObj = (0, codegen_1._)`typeof ${data} != "object"`;
          cond = types.null ? notObj : (0, codegen_1._)`!${data} || ${notObj}`;
        }
        delete types.null;
        delete types.array;
        delete types.object;
      } else {
        cond = codegen_1.nil;
      }
      if (types.number)
        delete types.integer;
      const combine = isCorrect ? codegen_1.or : codegen_1.and;
      for (const t in types) {
        cond = combine(cond, checkDataType(t, data, strictNums, correct));
      }
      return cond;
    }
    exports.checkDataTypes = checkDataTypes;
    var typeError = {
      message: ({ schema }) => `must be ${schema}`,
      params: ({ schema, schemaValue }) => typeof schema == "string" ? (0, codegen_1._)`{type: ${schema}}` : (0, codegen_1._)`{type: ${schemaValue}}`
    };
    function reportTypeError(it) {
      const cxt = getTypeErrorContext(it);
      (0, errors_1.reportError)(cxt, typeError);
    }
    exports.reportTypeError = reportTypeError;
    function getTypeErrorContext(it) {
      const { gen, data, schema } = it;
      const schemaCode = (0, util_1.schemaRefOrVal)(it, schema, "type");
      return {
        gen,
        keyword: "type",
        data,
        schema: schema.type,
        schemaCode,
        schemaValue: schemaCode,
        parentSchema: schema,
        params: {},
        it
      };
    }
  }
});

// node_modules/ajv/dist/compile/validate/defaults.js
var require_defaults = __commonJS({
  "node_modules/ajv/dist/compile/validate/defaults.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.assignDefaults = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    function assignDefaults(it, ty) {
      const { properties, items } = it.schema;
      if (ty === "object" && properties) {
        for (const key in properties) {
          assignDefault(it, key, properties[key].default);
        }
      } else if (ty === "array" && Array.isArray(items)) {
        items.forEach((sch, i) => assignDefault(it, i, sch.default));
      }
    }
    exports.assignDefaults = assignDefaults;
    function assignDefault(it, prop, defaultValue) {
      const { gen, compositeRule, data, opts } = it;
      if (defaultValue === void 0)
        return;
      const childData = (0, codegen_1._)`${data}${(0, codegen_1.getProperty)(prop)}`;
      if (compositeRule) {
        (0, util_1.checkStrictMode)(it, `default is ignored for: ${childData}`);
        return;
      }
      let condition = (0, codegen_1._)`${childData} === undefined`;
      if (opts.useDefaults === "empty") {
        condition = (0, codegen_1._)`${condition} || ${childData} === null || ${childData} === ""`;
      }
      gen.if(condition, (0, codegen_1._)`${childData} = ${(0, codegen_1.stringify)(defaultValue)}`);
    }
  }
});

// node_modules/ajv/dist/vocabularies/code.js
var require_code2 = __commonJS({
  "node_modules/ajv/dist/vocabularies/code.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.validateUnion = exports.validateArray = exports.usePattern = exports.callValidateCode = exports.schemaProperties = exports.allSchemaProperties = exports.noPropertyInData = exports.propertyInData = exports.isOwnProperty = exports.hasPropFunc = exports.reportMissingProp = exports.checkMissingProp = exports.checkReportMissingProp = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var names_1 = require_names();
    var util_2 = require_util();
    function checkReportMissingProp(cxt, prop) {
      const { gen, data, it } = cxt;
      gen.if(noPropertyInData(gen, data, prop, it.opts.ownProperties), () => {
        cxt.setParams({ missingProperty: (0, codegen_1._)`${prop}` }, true);
        cxt.error();
      });
    }
    exports.checkReportMissingProp = checkReportMissingProp;
    function checkMissingProp({ gen, data, it: { opts } }, properties, missing) {
      return (0, codegen_1.or)(...properties.map((prop) => (0, codegen_1.and)(noPropertyInData(gen, data, prop, opts.ownProperties), (0, codegen_1._)`${missing} = ${prop}`)));
    }
    exports.checkMissingProp = checkMissingProp;
    function reportMissingProp(cxt, missing) {
      cxt.setParams({ missingProperty: missing }, true);
      cxt.error();
    }
    exports.reportMissingProp = reportMissingProp;
    function hasPropFunc(gen) {
      return gen.scopeValue("func", {
        // eslint-disable-next-line @typescript-eslint/unbound-method
        ref: Object.prototype.hasOwnProperty,
        code: (0, codegen_1._)`Object.prototype.hasOwnProperty`
      });
    }
    exports.hasPropFunc = hasPropFunc;
    function isOwnProperty(gen, data, property) {
      return (0, codegen_1._)`${hasPropFunc(gen)}.call(${data}, ${property})`;
    }
    exports.isOwnProperty = isOwnProperty;
    function propertyInData(gen, data, property, ownProperties) {
      const cond = (0, codegen_1._)`${data}${(0, codegen_1.getProperty)(property)} !== undefined`;
      return ownProperties ? (0, codegen_1._)`${cond} && ${isOwnProperty(gen, data, property)}` : cond;
    }
    exports.propertyInData = propertyInData;
    function noPropertyInData(gen, data, property, ownProperties) {
      const cond = (0, codegen_1._)`${data}${(0, codegen_1.getProperty)(property)} === undefined`;
      return ownProperties ? (0, codegen_1.or)(cond, (0, codegen_1.not)(isOwnProperty(gen, data, property))) : cond;
    }
    exports.noPropertyInData = noPropertyInData;
    function allSchemaProperties(schemaMap) {
      return schemaMap ? Object.keys(schemaMap).filter((p) => p !== "__proto__") : [];
    }
    exports.allSchemaProperties = allSchemaProperties;
    function schemaProperties(it, schemaMap) {
      return allSchemaProperties(schemaMap).filter((p) => !(0, util_1.alwaysValidSchema)(it, schemaMap[p]));
    }
    exports.schemaProperties = schemaProperties;
    function callValidateCode({ schemaCode, data, it: { gen, topSchemaRef, schemaPath, errorPath }, it }, func, context, passSchema) {
      const dataAndSchema = passSchema ? (0, codegen_1._)`${schemaCode}, ${data}, ${topSchemaRef}${schemaPath}` : data;
      const valCxt = [
        [names_1.default.instancePath, (0, codegen_1.strConcat)(names_1.default.instancePath, errorPath)],
        [names_1.default.parentData, it.parentData],
        [names_1.default.parentDataProperty, it.parentDataProperty],
        [names_1.default.rootData, names_1.default.rootData]
      ];
      if (it.opts.dynamicRef)
        valCxt.push([names_1.default.dynamicAnchors, names_1.default.dynamicAnchors]);
      const args = (0, codegen_1._)`${dataAndSchema}, ${gen.object(...valCxt)}`;
      return context !== codegen_1.nil ? (0, codegen_1._)`${func}.call(${context}, ${args})` : (0, codegen_1._)`${func}(${args})`;
    }
    exports.callValidateCode = callValidateCode;
    var newRegExp = (0, codegen_1._)`new RegExp`;
    function usePattern({ gen, it: { opts } }, pattern) {
      const u = opts.unicodeRegExp ? "u" : "";
      const { regExp } = opts.code;
      const rx = regExp(pattern, u);
      return gen.scopeValue("pattern", {
        key: rx.toString(),
        ref: rx,
        code: (0, codegen_1._)`${regExp.code === "new RegExp" ? newRegExp : (0, util_2.useFunc)(gen, regExp)}(${pattern}, ${u})`
      });
    }
    exports.usePattern = usePattern;
    function validateArray2(cxt) {
      const { gen, data, keyword, it } = cxt;
      const valid = gen.name("valid");
      if (it.allErrors) {
        const validArr = gen.let("valid", true);
        validateItems(() => gen.assign(validArr, false));
        return validArr;
      }
      gen.var(valid, true);
      validateItems(() => gen.break());
      return valid;
      function validateItems(notValid) {
        const len = gen.const("len", (0, codegen_1._)`${data}.length`);
        gen.forRange("i", 0, len, (i) => {
          cxt.subschema({
            keyword,
            dataProp: i,
            dataPropType: util_1.Type.Num
          }, valid);
          gen.if((0, codegen_1.not)(valid), notValid);
        });
      }
    }
    exports.validateArray = validateArray2;
    function validateUnion(cxt) {
      const { gen, schema, keyword, it } = cxt;
      if (!Array.isArray(schema))
        throw new Error("ajv implementation error");
      const alwaysValid = schema.some((sch) => (0, util_1.alwaysValidSchema)(it, sch));
      if (alwaysValid && !it.opts.unevaluated)
        return;
      const valid = gen.let("valid", false);
      const schValid = gen.name("_valid");
      gen.block(() => schema.forEach((_sch, i) => {
        const schCxt = cxt.subschema({
          keyword,
          schemaProp: i,
          compositeRule: true
        }, schValid);
        gen.assign(valid, (0, codegen_1._)`${valid} || ${schValid}`);
        const merged = cxt.mergeValidEvaluated(schCxt, schValid);
        if (!merged)
          gen.if((0, codegen_1.not)(valid));
      }));
      cxt.result(valid, () => cxt.reset(), () => cxt.error(true));
    }
    exports.validateUnion = validateUnion;
  }
});

// node_modules/ajv/dist/compile/validate/keyword.js
var require_keyword = __commonJS({
  "node_modules/ajv/dist/compile/validate/keyword.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.validateKeywordUsage = exports.validSchemaType = exports.funcKeywordCode = exports.macroKeywordCode = void 0;
    var codegen_1 = require_codegen();
    var names_1 = require_names();
    var code_1 = require_code2();
    var errors_1 = require_errors();
    function macroKeywordCode(cxt, def) {
      const { gen, keyword, schema, parentSchema, it } = cxt;
      const macroSchema = def.macro.call(it.self, schema, parentSchema, it);
      const schemaRef = useKeyword(gen, keyword, macroSchema);
      if (it.opts.validateSchema !== false)
        it.self.validateSchema(macroSchema, true);
      const valid = gen.name("valid");
      cxt.subschema({
        schema: macroSchema,
        schemaPath: codegen_1.nil,
        errSchemaPath: `${it.errSchemaPath}/${keyword}`,
        topSchemaRef: schemaRef,
        compositeRule: true
      }, valid);
      cxt.pass(valid, () => cxt.error(true));
    }
    exports.macroKeywordCode = macroKeywordCode;
    function funcKeywordCode(cxt, def) {
      var _a;
      const { gen, keyword, schema, parentSchema, $data, it } = cxt;
      checkAsyncKeyword(it, def);
      const validate2 = !$data && def.compile ? def.compile.call(it.self, schema, parentSchema, it) : def.validate;
      const validateRef2 = useKeyword(gen, keyword, validate2);
      const valid = gen.let("valid");
      cxt.block$data(valid, validateKeyword);
      cxt.ok((_a = def.valid) !== null && _a !== void 0 ? _a : valid);
      function validateKeyword() {
        if (def.errors === false) {
          assignValid();
          if (def.modifying)
            modifyData(cxt);
          reportErrs(() => cxt.error());
        } else {
          const ruleErrs = def.async ? validateAsync() : validateSync();
          if (def.modifying)
            modifyData(cxt);
          reportErrs(() => addErrs(cxt, ruleErrs));
        }
      }
      function validateAsync() {
        const ruleErrs = gen.let("ruleErrs", null);
        gen.try(() => assignValid((0, codegen_1._)`await `), (e) => gen.assign(valid, false).if((0, codegen_1._)`${e} instanceof ${it.ValidationError}`, () => gen.assign(ruleErrs, (0, codegen_1._)`${e}.errors`), () => gen.throw(e)));
        return ruleErrs;
      }
      function validateSync() {
        const validateErrs = (0, codegen_1._)`${validateRef2}.errors`;
        gen.assign(validateErrs, null);
        assignValid(codegen_1.nil);
        return validateErrs;
      }
      function assignValid(_await = def.async ? (0, codegen_1._)`await ` : codegen_1.nil) {
        const passCxt = it.opts.passContext ? names_1.default.this : names_1.default.self;
        const passSchema = !("compile" in def && !$data || def.schema === false);
        gen.assign(valid, (0, codegen_1._)`${_await}${(0, code_1.callValidateCode)(cxt, validateRef2, passCxt, passSchema)}`, def.modifying);
      }
      function reportErrs(errors) {
        var _a2;
        gen.if((0, codegen_1.not)((_a2 = def.valid) !== null && _a2 !== void 0 ? _a2 : valid), errors);
      }
    }
    exports.funcKeywordCode = funcKeywordCode;
    function modifyData(cxt) {
      const { gen, data, it } = cxt;
      gen.if(it.parentData, () => gen.assign(data, (0, codegen_1._)`${it.parentData}[${it.parentDataProperty}]`));
    }
    function addErrs(cxt, errs) {
      const { gen } = cxt;
      gen.if((0, codegen_1._)`Array.isArray(${errs})`, () => {
        gen.assign(names_1.default.vErrors, (0, codegen_1._)`${names_1.default.vErrors} === null ? ${errs} : ${names_1.default.vErrors}.concat(${errs})`).assign(names_1.default.errors, (0, codegen_1._)`${names_1.default.vErrors}.length`);
        (0, errors_1.extendErrors)(cxt);
      }, () => cxt.error());
    }
    function checkAsyncKeyword({ schemaEnv }, def) {
      if (def.async && !schemaEnv.$async)
        throw new Error("async keyword in sync schema");
    }
    function useKeyword(gen, keyword, result) {
      if (result === void 0)
        throw new Error(`keyword "${keyword}" failed to compile`);
      return gen.scopeValue("keyword", typeof result == "function" ? { ref: result } : { ref: result, code: (0, codegen_1.stringify)(result) });
    }
    function validSchemaType(schema, schemaType, allowUndefined = false) {
      return !schemaType.length || schemaType.some((st) => st === "array" ? Array.isArray(schema) : st === "object" ? schema && typeof schema == "object" && !Array.isArray(schema) : typeof schema == st || allowUndefined && typeof schema == "undefined");
    }
    exports.validSchemaType = validSchemaType;
    function validateKeywordUsage({ schema, opts, self, errSchemaPath }, def, keyword) {
      if (Array.isArray(def.keyword) ? !def.keyword.includes(keyword) : def.keyword !== keyword) {
        throw new Error("ajv implementation error");
      }
      const deps = def.dependencies;
      if (deps === null || deps === void 0 ? void 0 : deps.some((kwd) => !Object.prototype.hasOwnProperty.call(schema, kwd))) {
        throw new Error(`parent schema must have dependencies of ${keyword}: ${deps.join(",")}`);
      }
      if (def.validateSchema) {
        const valid = def.validateSchema(schema[keyword]);
        if (!valid) {
          const msg = `keyword "${keyword}" value is invalid at path "${errSchemaPath}": ` + self.errorsText(def.validateSchema.errors);
          if (opts.validateSchema === "log")
            self.logger.error(msg);
          else
            throw new Error(msg);
        }
      }
    }
    exports.validateKeywordUsage = validateKeywordUsage;
  }
});

// node_modules/ajv/dist/compile/validate/subschema.js
var require_subschema = __commonJS({
  "node_modules/ajv/dist/compile/validate/subschema.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.extendSubschemaMode = exports.extendSubschemaData = exports.getSubschema = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    function getSubschema(it, { keyword, schemaProp, schema, schemaPath, errSchemaPath, topSchemaRef }) {
      if (keyword !== void 0 && schema !== void 0) {
        throw new Error('both "keyword" and "schema" passed, only one allowed');
      }
      if (keyword !== void 0) {
        const sch = it.schema[keyword];
        return schemaProp === void 0 ? {
          schema: sch,
          schemaPath: (0, codegen_1._)`${it.schemaPath}${(0, codegen_1.getProperty)(keyword)}`,
          errSchemaPath: `${it.errSchemaPath}/${keyword}`
        } : {
          schema: sch[schemaProp],
          schemaPath: (0, codegen_1._)`${it.schemaPath}${(0, codegen_1.getProperty)(keyword)}${(0, codegen_1.getProperty)(schemaProp)}`,
          errSchemaPath: `${it.errSchemaPath}/${keyword}/${(0, util_1.escapeFragment)(schemaProp)}`
        };
      }
      if (schema !== void 0) {
        if (schemaPath === void 0 || errSchemaPath === void 0 || topSchemaRef === void 0) {
          throw new Error('"schemaPath", "errSchemaPath" and "topSchemaRef" are required with "schema"');
        }
        return {
          schema,
          schemaPath,
          topSchemaRef,
          errSchemaPath
        };
      }
      throw new Error('either "keyword" or "schema" must be passed');
    }
    exports.getSubschema = getSubschema;
    function extendSubschemaData(subschema, it, { dataProp, dataPropType: dpType, data, dataTypes, propertyName }) {
      if (data !== void 0 && dataProp !== void 0) {
        throw new Error('both "data" and "dataProp" passed, only one allowed');
      }
      const { gen } = it;
      if (dataProp !== void 0) {
        const { errorPath, dataPathArr, opts } = it;
        const nextData = gen.let("data", (0, codegen_1._)`${it.data}${(0, codegen_1.getProperty)(dataProp)}`, true);
        dataContextProps(nextData);
        subschema.errorPath = (0, codegen_1.str)`${errorPath}${(0, util_1.getErrorPath)(dataProp, dpType, opts.jsPropertySyntax)}`;
        subschema.parentDataProperty = (0, codegen_1._)`${dataProp}`;
        subschema.dataPathArr = [...dataPathArr, subschema.parentDataProperty];
      }
      if (data !== void 0) {
        const nextData = data instanceof codegen_1.Name ? data : gen.let("data", data, true);
        dataContextProps(nextData);
        if (propertyName !== void 0)
          subschema.propertyName = propertyName;
      }
      if (dataTypes)
        subschema.dataTypes = dataTypes;
      function dataContextProps(_nextData) {
        subschema.data = _nextData;
        subschema.dataLevel = it.dataLevel + 1;
        subschema.dataTypes = [];
        it.definedProperties = /* @__PURE__ */ new Set();
        subschema.parentData = it.data;
        subschema.dataNames = [...it.dataNames, _nextData];
      }
    }
    exports.extendSubschemaData = extendSubschemaData;
    function extendSubschemaMode(subschema, { jtdDiscriminator, jtdMetadata, compositeRule, createErrors, allErrors }) {
      if (compositeRule !== void 0)
        subschema.compositeRule = compositeRule;
      if (createErrors !== void 0)
        subschema.createErrors = createErrors;
      if (allErrors !== void 0)
        subschema.allErrors = allErrors;
      subschema.jtdDiscriminator = jtdDiscriminator;
      subschema.jtdMetadata = jtdMetadata;
    }
    exports.extendSubschemaMode = extendSubschemaMode;
  }
});

// node_modules/fast-deep-equal/index.js
var require_fast_deep_equal = __commonJS({
  "node_modules/fast-deep-equal/index.js"(exports, module) {
    "use strict";
    var objectPrototype = Object.prototype;
    var hasOwnProperty = objectPrototype.hasOwnProperty;
    module.exports = function equal(a, b) {
      if (a === b) return true;
      if (a && b && typeof a == "object" && typeof b == "object") {
        if (a.constructor !== b.constructor) return false;
        var length, i, keys;
        if (Array.isArray(a)) {
          length = a.length;
          if (length != b.length) return false;
          for (i = length; i-- !== 0; )
            if (!equal(a[i], b[i])) return false;
          return true;
        }
        if (a.constructor === RegExp) return a.source === b.source && a.flags === b.flags;
        if (a.valueOf !== objectPrototype.valueOf && typeof a.valueOf == "function" && typeof b.valueOf == "function") return a.valueOf() === b.valueOf();
        if (a.toString !== objectPrototype.toString && typeof a.toString == "function" && typeof b.toString == "function") return a.toString() === b.toString();
        keys = Object.keys(a);
        length = keys.length;
        if (length !== Object.keys(b).length) return false;
        for (i = length; i-- !== 0; )
          if (!hasOwnProperty.call(b, keys[i])) return false;
        for (i = length; i-- !== 0; ) {
          var key = keys[i];
          if (!equal(a[key], b[key])) return false;
        }
        return true;
      }
      return a !== a && b !== b;
    };
  }
});

// node_modules/json-schema-traverse/index.js
var require_json_schema_traverse = __commonJS({
  "node_modules/json-schema-traverse/index.js"(exports, module) {
    "use strict";
    var traverse = module.exports = function(schema, opts, cb) {
      if (typeof opts == "function") {
        cb = opts;
        opts = {};
      }
      cb = opts.cb || cb;
      var pre = typeof cb == "function" ? cb : cb.pre || function() {
      };
      var post = cb.post || function() {
      };
      _traverse(opts, pre, post, schema, "", schema);
    };
    traverse.keywords = {
      additionalItems: true,
      items: true,
      contains: true,
      additionalProperties: true,
      propertyNames: true,
      not: true,
      if: true,
      then: true,
      else: true
    };
    traverse.arrayKeywords = {
      items: true,
      allOf: true,
      anyOf: true,
      oneOf: true
    };
    traverse.propsKeywords = {
      $defs: true,
      definitions: true,
      properties: true,
      patternProperties: true,
      dependencies: true
    };
    traverse.skipKeywords = {
      default: true,
      enum: true,
      const: true,
      required: true,
      maximum: true,
      minimum: true,
      exclusiveMaximum: true,
      exclusiveMinimum: true,
      multipleOf: true,
      maxLength: true,
      minLength: true,
      pattern: true,
      format: true,
      maxItems: true,
      minItems: true,
      uniqueItems: true,
      maxProperties: true,
      minProperties: true
    };
    function _traverse(opts, pre, post, schema, jsonPtr, rootSchema, parentJsonPtr, parentKeyword, parentSchema, keyIndex) {
      if (schema && typeof schema == "object" && !Array.isArray(schema)) {
        pre(schema, jsonPtr, rootSchema, parentJsonPtr, parentKeyword, parentSchema, keyIndex);
        for (var key in schema) {
          var sch = schema[key];
          if (Array.isArray(sch)) {
            if (key in traverse.arrayKeywords) {
              for (var i = 0; i < sch.length; i++)
                _traverse(opts, pre, post, sch[i], jsonPtr + "/" + key + "/" + i, rootSchema, jsonPtr, key, schema, i);
            }
          } else if (key in traverse.propsKeywords) {
            if (sch && typeof sch == "object") {
              for (var prop in sch)
                _traverse(opts, pre, post, sch[prop], jsonPtr + "/" + key + "/" + escapeJsonPtr(prop), rootSchema, jsonPtr, key, schema, prop);
            }
          } else if (key in traverse.keywords || opts.allKeys && !(key in traverse.skipKeywords)) {
            _traverse(opts, pre, post, sch, jsonPtr + "/" + key, rootSchema, jsonPtr, key, schema);
          }
        }
        post(schema, jsonPtr, rootSchema, parentJsonPtr, parentKeyword, parentSchema, keyIndex);
      }
    }
    function escapeJsonPtr(str) {
      return str.replace(/~/g, "~0").replace(/\//g, "~1");
    }
  }
});

// node_modules/ajv/dist/compile/resolve.js
var require_resolve = __commonJS({
  "node_modules/ajv/dist/compile/resolve.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.getSchemaRefs = exports.resolveUrl = exports.normalizeId = exports._getFullPath = exports.getFullPath = exports.inlineRef = void 0;
    var util_1 = require_util();
    var equal = require_fast_deep_equal();
    var traverse = require_json_schema_traverse();
    var SIMPLE_INLINED = /* @__PURE__ */ new Set([
      "type",
      "format",
      "pattern",
      "maxLength",
      "minLength",
      "maxProperties",
      "minProperties",
      "maxItems",
      "minItems",
      "maximum",
      "minimum",
      "uniqueItems",
      "multipleOf",
      "required",
      "enum",
      "const"
    ]);
    function inlineRef(schema, limit = true) {
      if (typeof schema == "boolean")
        return true;
      if (limit === true)
        return !hasRef(schema);
      if (!limit)
        return false;
      return countKeys(schema) <= limit;
    }
    exports.inlineRef = inlineRef;
    var REF_KEYWORDS = /* @__PURE__ */ new Set([
      "$ref",
      "$recursiveRef",
      "$recursiveAnchor",
      "$dynamicRef",
      "$dynamicAnchor"
    ]);
    function hasRef(schema) {
      for (const key in schema) {
        if (REF_KEYWORDS.has(key))
          return true;
        const sch = schema[key];
        if (Array.isArray(sch) && sch.some(hasRef))
          return true;
        if (typeof sch == "object" && hasRef(sch))
          return true;
      }
      return false;
    }
    function countKeys(schema) {
      let count2 = 0;
      for (const key in schema) {
        if (key === "$ref")
          return Infinity;
        count2++;
        if (SIMPLE_INLINED.has(key))
          continue;
        if (typeof schema[key] == "object") {
          (0, util_1.eachItem)(schema[key], (sch) => count2 += countKeys(sch));
        }
        if (count2 === Infinity)
          return Infinity;
      }
      return count2;
    }
    function getFullPath(resolver, id = "", normalize2) {
      if (normalize2 !== false)
        id = normalizeId(id);
      const p = resolver.parse(id);
      return _getFullPath(resolver, p);
    }
    exports.getFullPath = getFullPath;
    function _getFullPath(resolver, p) {
      const serialized = resolver.serialize(p);
      return serialized.split("#")[0] + "#";
    }
    exports._getFullPath = _getFullPath;
    var TRAILING_SLASH_HASH = /#\/?$/;
    function normalizeId(id) {
      return id ? id.replace(TRAILING_SLASH_HASH, "") : "";
    }
    exports.normalizeId = normalizeId;
    function resolveUrl(resolver, baseId, id) {
      id = normalizeId(id);
      return resolver.resolve(baseId, id);
    }
    exports.resolveUrl = resolveUrl;
    var ANCHOR = /^[a-z_][-a-z0-9._]*$/i;
    function getSchemaRefs(schema, baseId) {
      if (typeof schema == "boolean")
        return {};
      const { schemaId, uriResolver } = this.opts;
      const schId = normalizeId(schema[schemaId] || baseId);
      const baseIds = { "": schId };
      const pathPrefix = getFullPath(uriResolver, schId, false);
      const localRefs = {};
      const schemaRefs = /* @__PURE__ */ new Set();
      traverse(schema, { allKeys: true }, (sch, jsonPtr, _, parentJsonPtr) => {
        if (parentJsonPtr === void 0)
          return;
        const fullPath = pathPrefix + jsonPtr;
        let innerBaseId = baseIds[parentJsonPtr];
        if (typeof sch[schemaId] == "string")
          innerBaseId = addRef.call(this, sch[schemaId]);
        addAnchor.call(this, sch.$anchor);
        addAnchor.call(this, sch.$dynamicAnchor);
        baseIds[jsonPtr] = innerBaseId;
        function addRef(ref) {
          const _resolve = this.opts.uriResolver.resolve;
          ref = normalizeId(innerBaseId ? _resolve(innerBaseId, ref) : ref);
          if (schemaRefs.has(ref))
            throw ambiguos(ref);
          schemaRefs.add(ref);
          let schOrRef = this.refs[ref];
          if (typeof schOrRef == "string")
            schOrRef = this.refs[schOrRef];
          if (typeof schOrRef == "object") {
            checkAmbiguosRef(sch, schOrRef.schema, ref);
          } else if (ref !== normalizeId(fullPath)) {
            if (ref[0] === "#") {
              checkAmbiguosRef(sch, localRefs[ref], ref);
              localRefs[ref] = sch;
            } else {
              this.refs[ref] = fullPath;
            }
          }
          return ref;
        }
        function addAnchor(anchor) {
          if (typeof anchor == "string") {
            if (!ANCHOR.test(anchor))
              throw new Error(`invalid anchor "${anchor}"`);
            addRef.call(this, `#${anchor}`);
          }
        }
      });
      return localRefs;
      function checkAmbiguosRef(sch1, sch2, ref) {
        if (sch2 !== void 0 && !equal(sch1, sch2))
          throw ambiguos(ref);
      }
      function ambiguos(ref) {
        return new Error(`reference "${ref}" resolves to more than one schema`);
      }
    }
    exports.getSchemaRefs = getSchemaRefs;
  }
});

// node_modules/ajv/dist/compile/validate/index.js
var require_validate = __commonJS({
  "node_modules/ajv/dist/compile/validate/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.getData = exports.KeywordCxt = exports.validateFunctionCode = void 0;
    var boolSchema_1 = require_boolSchema();
    var dataType_1 = require_dataType();
    var applicability_1 = require_applicability();
    var dataType_2 = require_dataType();
    var defaults_1 = require_defaults();
    var keyword_1 = require_keyword();
    var subschema_1 = require_subschema();
    var codegen_1 = require_codegen();
    var code_1 = require_code();
    var names_1 = require_names();
    var resolve_1 = require_resolve();
    var util_1 = require_util();
    var errors_1 = require_errors();
    function validateFunctionCode(it) {
      if (isSchemaObj(it)) {
        checkKeywords(it);
        if (schemaCxtHasRules(it)) {
          topSchemaObjCode(it);
          return;
        }
      }
      validateFunction(it, () => (0, boolSchema_1.topBoolOrEmptySchema)(it));
    }
    exports.validateFunctionCode = validateFunctionCode;
    function validateFunction({ gen, validateName, schema, schemaEnv, opts }, body) {
      if (opts.code.es5) {
        gen.func(validateName, (0, codegen_1._)`${names_1.default.data}, ${names_1.default.valCxt}`, schemaEnv.$async, () => {
          gen.code((0, codegen_1._)`"use strict"; ${funcSourceUrl(schema, opts)}`);
          destructureValCxtES5(gen, opts);
          gen.code(body);
        });
      } else {
        gen.func(validateName, (0, codegen_1._)`${names_1.default.data}, ${destructureValCxt(opts)}`, schemaEnv.$async, () => gen.code(funcSourceUrl(schema, opts)).code(body));
      }
    }
    function destructureValCxt(opts) {
      return (0, codegen_1._)`{${names_1.default.instancePath}="", ${names_1.default.parentData}, ${names_1.default.parentDataProperty}, ${names_1.default.rootData}=${names_1.default.data}${opts.dynamicRef ? (0, codegen_1._)`, ${names_1.default.dynamicAnchors}={}` : codegen_1.nil}}={}`;
    }
    function destructureValCxtES5(gen, opts) {
      gen.if(names_1.default.valCxt, () => {
        gen.var(names_1.default.instancePath, (0, codegen_1._)`${names_1.default.valCxt}.${names_1.default.instancePath}`);
        gen.var(names_1.default.parentData, (0, codegen_1._)`${names_1.default.valCxt}.${names_1.default.parentData}`);
        gen.var(names_1.default.parentDataProperty, (0, codegen_1._)`${names_1.default.valCxt}.${names_1.default.parentDataProperty}`);
        gen.var(names_1.default.rootData, (0, codegen_1._)`${names_1.default.valCxt}.${names_1.default.rootData}`);
        if (opts.dynamicRef)
          gen.var(names_1.default.dynamicAnchors, (0, codegen_1._)`${names_1.default.valCxt}.${names_1.default.dynamicAnchors}`);
      }, () => {
        gen.var(names_1.default.instancePath, (0, codegen_1._)`""`);
        gen.var(names_1.default.parentData, (0, codegen_1._)`undefined`);
        gen.var(names_1.default.parentDataProperty, (0, codegen_1._)`undefined`);
        gen.var(names_1.default.rootData, names_1.default.data);
        if (opts.dynamicRef)
          gen.var(names_1.default.dynamicAnchors, (0, codegen_1._)`{}`);
      });
    }
    function topSchemaObjCode(it) {
      const { schema, opts, gen } = it;
      validateFunction(it, () => {
        if (opts.$comment && schema.$comment)
          commentKeyword(it);
        checkNoDefault(it);
        gen.let(names_1.default.vErrors, null);
        gen.let(names_1.default.errors, 0);
        if (opts.unevaluated)
          resetEvaluated(it);
        typeAndKeywords(it);
        returnResults(it);
      });
      return;
    }
    function resetEvaluated(it) {
      const { gen, validateName } = it;
      it.evaluated = gen.const("evaluated", (0, codegen_1._)`${validateName}.evaluated`);
      gen.if((0, codegen_1._)`${it.evaluated}.dynamicProps`, () => gen.assign((0, codegen_1._)`${it.evaluated}.props`, (0, codegen_1._)`undefined`));
      gen.if((0, codegen_1._)`${it.evaluated}.dynamicItems`, () => gen.assign((0, codegen_1._)`${it.evaluated}.items`, (0, codegen_1._)`undefined`));
    }
    function funcSourceUrl(schema, opts) {
      const schId = typeof schema == "object" && schema[opts.schemaId];
      return schId && (opts.code.source || opts.code.process) ? (0, codegen_1._)`/*# sourceURL=${new code_1._Code((0, code_1.safeStringify)(schId).replace(/\*\//g, "*\\/"))} */` : codegen_1.nil;
    }
    function subschemaCode(it, valid) {
      if (isSchemaObj(it)) {
        checkKeywords(it);
        if (schemaCxtHasRules(it)) {
          subSchemaObjCode(it, valid);
          return;
        }
      }
      (0, boolSchema_1.boolOrEmptySchema)(it, valid);
    }
    function schemaCxtHasRules({ schema, self }) {
      if (typeof schema == "boolean")
        return !schema;
      for (const key in schema)
        if (self.RULES.all[key])
          return true;
      return false;
    }
    function isSchemaObj(it) {
      return typeof it.schema != "boolean";
    }
    function subSchemaObjCode(it, valid) {
      const { schema, gen, opts } = it;
      if (opts.$comment && schema.$comment)
        commentKeyword(it);
      updateContext(it);
      checkAsyncSchema(it);
      const errsCount = gen.const("_errs", names_1.default.errors);
      typeAndKeywords(it, errsCount);
      gen.var(valid, (0, codegen_1._)`${errsCount} === ${names_1.default.errors}`);
    }
    function checkKeywords(it) {
      (0, util_1.checkUnknownRules)(it);
      checkRefsAndKeywords(it);
    }
    function typeAndKeywords(it, errsCount) {
      if (it.opts.jtd)
        return schemaKeywords(it, [], false, errsCount);
      const types = (0, dataType_1.getSchemaTypes)(it.schema);
      const checkedTypes = (0, dataType_1.coerceAndCheckDataType)(it, types);
      schemaKeywords(it, types, !checkedTypes, errsCount);
    }
    function checkRefsAndKeywords(it) {
      const { schema, errSchemaPath, opts, self } = it;
      if (schema.$ref && opts.ignoreKeywordsWithRef && (0, util_1.schemaHasRulesButRef)(schema, self.RULES)) {
        self.logger.warn(`$ref: keywords ignored in schema at path "${errSchemaPath}"`);
      }
    }
    function checkNoDefault(it) {
      const { schema, opts } = it;
      if (schema.default !== void 0 && opts.useDefaults && opts.strictSchema) {
        (0, util_1.checkStrictMode)(it, "default is ignored in the schema root");
      }
    }
    function updateContext(it) {
      const schId = it.schema[it.opts.schemaId];
      if (schId)
        it.baseId = (0, resolve_1.resolveUrl)(it.opts.uriResolver, it.baseId, schId);
    }
    function checkAsyncSchema(it) {
      if (it.schema.$async && !it.schemaEnv.$async)
        throw new Error("async schema in sync schema");
    }
    function commentKeyword({ gen, schemaEnv, schema, errSchemaPath, opts }) {
      const msg = schema.$comment;
      if (opts.$comment === true) {
        gen.code((0, codegen_1._)`${names_1.default.self}.logger.log(${msg})`);
      } else if (typeof opts.$comment == "function") {
        const schemaPath = (0, codegen_1.str)`${errSchemaPath}/$comment`;
        const rootName = gen.scopeValue("root", { ref: schemaEnv.root });
        gen.code((0, codegen_1._)`${names_1.default.self}.opts.$comment(${msg}, ${schemaPath}, ${rootName}.schema)`);
      }
    }
    function returnResults(it) {
      const { gen, schemaEnv, validateName, ValidationError, opts } = it;
      if (schemaEnv.$async) {
        gen.if((0, codegen_1._)`${names_1.default.errors} === 0`, () => gen.return(names_1.default.data), () => gen.throw((0, codegen_1._)`new ${ValidationError}(${names_1.default.vErrors})`));
      } else {
        gen.assign((0, codegen_1._)`${validateName}.errors`, names_1.default.vErrors);
        if (opts.unevaluated)
          assignEvaluated(it);
        gen.return((0, codegen_1._)`${names_1.default.errors} === 0`);
      }
    }
    function assignEvaluated({ gen, evaluated, props, items }) {
      if (props instanceof codegen_1.Name)
        gen.assign((0, codegen_1._)`${evaluated}.props`, props);
      if (items instanceof codegen_1.Name)
        gen.assign((0, codegen_1._)`${evaluated}.items`, items);
    }
    function schemaKeywords(it, types, typeErrors, errsCount) {
      const { gen, schema, data, allErrors, opts, self } = it;
      const { RULES: RULES2 } = self;
      if (schema.$ref && (opts.ignoreKeywordsWithRef || !(0, util_1.schemaHasRulesButRef)(schema, RULES2))) {
        gen.block(() => keywordCode(it, "$ref", RULES2.all.$ref.definition));
        return;
      }
      if (!opts.jtd)
        checkStrictTypes(it, types);
      gen.block(() => {
        for (const group of RULES2.rules)
          groupKeywords(group);
        groupKeywords(RULES2.post);
      });
      function groupKeywords(group) {
        if (!(0, applicability_1.shouldUseGroup)(schema, group))
          return;
        if (group.type) {
          gen.if((0, dataType_2.checkDataType)(group.type, data, opts.strictNumbers));
          iterateKeywords(it, group);
          if (types.length === 1 && types[0] === group.type && typeErrors) {
            gen.else();
            (0, dataType_2.reportTypeError)(it);
          }
          gen.endIf();
        } else {
          iterateKeywords(it, group);
        }
        if (!allErrors)
          gen.if((0, codegen_1._)`${names_1.default.errors} === ${errsCount || 0}`);
      }
    }
    function iterateKeywords(it, group) {
      const { gen, schema, opts: { useDefaults } } = it;
      if (useDefaults)
        (0, defaults_1.assignDefaults)(it, group.type);
      gen.block(() => {
        for (const rule of group.rules) {
          if ((0, applicability_1.shouldUseRule)(schema, rule)) {
            keywordCode(it, rule.keyword, rule.definition, group.type);
          }
        }
      });
    }
    function checkStrictTypes(it, types) {
      if (it.schemaEnv.meta || !it.opts.strictTypes)
        return;
      checkContextTypes(it, types);
      if (!it.opts.allowUnionTypes)
        checkMultipleTypes(it, types);
      checkKeywordTypes(it, it.dataTypes);
    }
    function checkContextTypes(it, types) {
      if (!types.length)
        return;
      if (!it.dataTypes.length) {
        it.dataTypes = types;
        return;
      }
      types.forEach((t) => {
        if (!includesType(it.dataTypes, t)) {
          strictTypesError(it, `type "${t}" not allowed by context "${it.dataTypes.join(",")}"`);
        }
      });
      narrowSchemaTypes(it, types);
    }
    function checkMultipleTypes(it, ts) {
      if (ts.length > 1 && !(ts.length === 2 && ts.includes("null"))) {
        strictTypesError(it, "use allowUnionTypes to allow union type keyword");
      }
    }
    function checkKeywordTypes(it, ts) {
      const rules = it.self.RULES.all;
      for (const keyword in rules) {
        const rule = rules[keyword];
        if (typeof rule == "object" && (0, applicability_1.shouldUseRule)(it.schema, rule)) {
          const { type } = rule.definition;
          if (type.length && !type.some((t) => hasApplicableType(ts, t))) {
            strictTypesError(it, `missing type "${type.join(",")}" for keyword "${keyword}"`);
          }
        }
      }
    }
    function hasApplicableType(schTs, kwdT) {
      return schTs.includes(kwdT) || kwdT === "number" && schTs.includes("integer");
    }
    function includesType(ts, t) {
      return ts.includes(t) || t === "integer" && ts.includes("number");
    }
    function narrowSchemaTypes(it, withTypes) {
      const ts = [];
      for (const t of it.dataTypes) {
        if (includesType(withTypes, t))
          ts.push(t);
        else if (withTypes.includes("integer") && t === "number")
          ts.push("integer");
      }
      it.dataTypes = ts;
    }
    function strictTypesError(it, msg) {
      const schemaPath = it.schemaEnv.baseId + it.errSchemaPath;
      msg += ` at "${schemaPath}" (strictTypes)`;
      (0, util_1.checkStrictMode)(it, msg, it.opts.strictTypes);
    }
    var KeywordCxt = class {
      constructor(it, def, keyword) {
        (0, keyword_1.validateKeywordUsage)(it, def, keyword);
        this.gen = it.gen;
        this.allErrors = it.allErrors;
        this.keyword = keyword;
        this.data = it.data;
        this.schema = it.schema[keyword];
        this.$data = def.$data && it.opts.$data && this.schema && this.schema.$data;
        this.schemaValue = (0, util_1.schemaRefOrVal)(it, this.schema, keyword, this.$data);
        this.schemaType = def.schemaType;
        this.parentSchema = it.schema;
        this.params = {};
        this.it = it;
        this.def = def;
        if (this.$data) {
          this.schemaCode = it.gen.const("vSchema", getData(this.$data, it));
        } else {
          this.schemaCode = this.schemaValue;
          if (!(0, keyword_1.validSchemaType)(this.schema, def.schemaType, def.allowUndefined)) {
            throw new Error(`${keyword} value must be ${JSON.stringify(def.schemaType)}`);
          }
        }
        if ("code" in def ? def.trackErrors : def.errors !== false) {
          this.errsCount = it.gen.const("_errs", names_1.default.errors);
        }
      }
      result(condition, successAction, failAction) {
        this.failResult((0, codegen_1.not)(condition), successAction, failAction);
      }
      failResult(condition, successAction, failAction) {
        this.gen.if(condition);
        if (failAction)
          failAction();
        else
          this.error();
        if (successAction) {
          this.gen.else();
          successAction();
          if (this.allErrors)
            this.gen.endIf();
        } else {
          if (this.allErrors)
            this.gen.endIf();
          else
            this.gen.else();
        }
      }
      pass(condition, failAction) {
        this.failResult((0, codegen_1.not)(condition), void 0, failAction);
      }
      fail(condition) {
        if (condition === void 0) {
          this.error();
          if (!this.allErrors)
            this.gen.if(false);
          return;
        }
        this.gen.if(condition);
        this.error();
        if (this.allErrors)
          this.gen.endIf();
        else
          this.gen.else();
      }
      fail$data(condition) {
        if (!this.$data)
          return this.fail(condition);
        const { schemaCode } = this;
        this.fail((0, codegen_1._)`${schemaCode} !== undefined && (${(0, codegen_1.or)(this.invalid$data(), condition)})`);
      }
      error(append, errorParams, errorPaths) {
        if (errorParams) {
          this.setParams(errorParams);
          this._error(append, errorPaths);
          this.setParams({});
          return;
        }
        this._error(append, errorPaths);
      }
      _error(append, errorPaths) {
        ;
        (append ? errors_1.reportExtraError : errors_1.reportError)(this, this.def.error, errorPaths);
      }
      $dataError() {
        (0, errors_1.reportError)(this, this.def.$dataError || errors_1.keyword$DataError);
      }
      reset() {
        if (this.errsCount === void 0)
          throw new Error('add "trackErrors" to keyword definition');
        (0, errors_1.resetErrorsCount)(this.gen, this.errsCount);
      }
      ok(cond) {
        if (!this.allErrors)
          this.gen.if(cond);
      }
      setParams(obj, assign) {
        if (assign)
          Object.assign(this.params, obj);
        else
          this.params = obj;
      }
      block$data(valid, codeBlock, $dataValid = codegen_1.nil) {
        this.gen.block(() => {
          this.check$data(valid, $dataValid);
          codeBlock();
        });
      }
      check$data(valid = codegen_1.nil, $dataValid = codegen_1.nil) {
        if (!this.$data)
          return;
        const { gen, schemaCode, schemaType, def } = this;
        gen.if((0, codegen_1.or)((0, codegen_1._)`${schemaCode} === undefined`, $dataValid));
        if (valid !== codegen_1.nil)
          gen.assign(valid, true);
        if (schemaType.length || def.validateSchema) {
          gen.elseIf(this.invalid$data());
          this.$dataError();
          if (valid !== codegen_1.nil)
            gen.assign(valid, false);
        }
        gen.else();
      }
      invalid$data() {
        const { gen, schemaCode, schemaType, def, it } = this;
        return (0, codegen_1.or)(wrong$DataType(), invalid$DataSchema());
        function wrong$DataType() {
          if (schemaType.length) {
            if (!(schemaCode instanceof codegen_1.Name))
              throw new Error("ajv implementation error");
            const st = Array.isArray(schemaType) ? schemaType : [schemaType];
            return (0, codegen_1._)`${(0, dataType_2.checkDataTypes)(st, schemaCode, it.opts.strictNumbers, dataType_2.DataType.Wrong)}`;
          }
          return codegen_1.nil;
        }
        function invalid$DataSchema() {
          if (def.validateSchema) {
            const validateSchemaRef = gen.scopeValue("validate$data", { ref: def.validateSchema });
            return (0, codegen_1._)`!${validateSchemaRef}(${schemaCode})`;
          }
          return codegen_1.nil;
        }
      }
      subschema(appl, valid) {
        const subschema = (0, subschema_1.getSubschema)(this.it, appl);
        (0, subschema_1.extendSubschemaData)(subschema, this.it, appl);
        (0, subschema_1.extendSubschemaMode)(subschema, appl);
        const nextContext = { ...this.it, ...subschema, items: void 0, props: void 0 };
        subschemaCode(nextContext, valid);
        return nextContext;
      }
      mergeEvaluated(schemaCxt, toName) {
        const { it, gen } = this;
        if (!it.opts.unevaluated)
          return;
        if (it.props !== true && schemaCxt.props !== void 0) {
          it.props = util_1.mergeEvaluated.props(gen, schemaCxt.props, it.props, toName);
        }
        if (it.items !== true && schemaCxt.items !== void 0) {
          it.items = util_1.mergeEvaluated.items(gen, schemaCxt.items, it.items, toName);
        }
      }
      mergeValidEvaluated(schemaCxt, valid) {
        const { it, gen } = this;
        if (it.opts.unevaluated && (it.props !== true || it.items !== true)) {
          gen.if(valid, () => this.mergeEvaluated(schemaCxt, codegen_1.Name));
          return true;
        }
      }
    };
    exports.KeywordCxt = KeywordCxt;
    function keywordCode(it, keyword, def, ruleType) {
      const cxt = new KeywordCxt(it, def, keyword);
      if ("code" in def) {
        def.code(cxt, ruleType);
      } else if (cxt.$data && def.validate) {
        (0, keyword_1.funcKeywordCode)(cxt, def);
      } else if ("macro" in def) {
        (0, keyword_1.macroKeywordCode)(cxt, def);
      } else if (def.compile || def.validate) {
        (0, keyword_1.funcKeywordCode)(cxt, def);
      }
    }
    var JSON_POINTER = /^\/(?:[^~]|~0|~1)*$/;
    var RELATIVE_JSON_POINTER = /^([0-9]+)(#|\/(?:[^~]|~0|~1)*)?$/;
    function getData($data, { dataLevel, dataNames, dataPathArr }) {
      let jsonPointer;
      let data;
      if ($data === "")
        return names_1.default.rootData;
      if ($data[0] === "/") {
        if (!JSON_POINTER.test($data))
          throw new Error(`Invalid JSON-pointer: ${$data}`);
        jsonPointer = $data;
        data = names_1.default.rootData;
      } else {
        const matches = RELATIVE_JSON_POINTER.exec($data);
        if (!matches)
          throw new Error(`Invalid JSON-pointer: ${$data}`);
        const up = +matches[1];
        jsonPointer = matches[2];
        if (jsonPointer === "#") {
          if (up >= dataLevel)
            throw new Error(errorMsg("property/index", up));
          return dataPathArr[dataLevel - up];
        }
        if (up > dataLevel)
          throw new Error(errorMsg("data", up));
        data = dataNames[dataLevel - up];
        if (!jsonPointer)
          return data;
      }
      let expr = data;
      const segments = jsonPointer.split("/");
      for (const segment of segments) {
        if (segment) {
          data = (0, codegen_1._)`${data}${(0, codegen_1.getProperty)((0, util_1.unescapeJsonPointer)(segment))}`;
          expr = (0, codegen_1._)`${expr} && ${data}`;
        }
      }
      return expr;
      function errorMsg(pointerType, up) {
        return `Cannot access ${pointerType} ${up} levels up, current level is ${dataLevel}`;
      }
    }
    exports.getData = getData;
  }
});

// node_modules/ajv/dist/runtime/validation_error.js
var require_validation_error = __commonJS({
  "node_modules/ajv/dist/runtime/validation_error.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var ValidationError = class extends Error {
      constructor(errors) {
        super("validation failed");
        this.errors = errors;
        this.ajv = this.validation = true;
      }
    };
    exports.default = ValidationError;
  }
});

// node_modules/ajv/dist/compile/ref_error.js
var require_ref_error = __commonJS({
  "node_modules/ajv/dist/compile/ref_error.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var resolve_1 = require_resolve();
    var MissingRefError = class extends Error {
      constructor(resolver, baseId, ref, msg) {
        super(msg || `can't resolve reference ${ref} from id ${baseId}`);
        this.missingRef = (0, resolve_1.resolveUrl)(resolver, baseId, ref);
        this.missingSchema = (0, resolve_1.normalizeId)((0, resolve_1.getFullPath)(resolver, this.missingRef));
      }
    };
    exports.default = MissingRefError;
  }
});

// node_modules/ajv/dist/compile/index.js
var require_compile = __commonJS({
  "node_modules/ajv/dist/compile/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.resolveSchema = exports.getCompilingSchema = exports.resolveRef = exports.compileSchema = exports.SchemaEnv = void 0;
    var codegen_1 = require_codegen();
    var validation_error_1 = require_validation_error();
    var names_1 = require_names();
    var resolve_1 = require_resolve();
    var util_1 = require_util();
    var validate_1 = require_validate();
    var SchemaEnv = class {
      constructor(env) {
        var _a;
        this.refs = {};
        this.dynamicAnchors = {};
        let schema;
        if (typeof env.schema == "object")
          schema = env.schema;
        this.schema = env.schema;
        this.schemaId = env.schemaId;
        this.root = env.root || this;
        this.baseId = (_a = env.baseId) !== null && _a !== void 0 ? _a : (0, resolve_1.normalizeId)(schema === null || schema === void 0 ? void 0 : schema[env.schemaId || "$id"]);
        this.schemaPath = env.schemaPath;
        this.localRefs = env.localRefs;
        this.meta = env.meta;
        this.$async = schema === null || schema === void 0 ? void 0 : schema.$async;
        this.refs = {};
      }
    };
    exports.SchemaEnv = SchemaEnv;
    function compileSchema(sch) {
      const _sch = getCompilingSchema.call(this, sch);
      if (_sch)
        return _sch;
      const rootId = (0, resolve_1.getFullPath)(this.opts.uriResolver, sch.root.baseId);
      const { es5, lines } = this.opts.code;
      const { ownProperties } = this.opts;
      const gen = new codegen_1.CodeGen(this.scope, { es5, lines, ownProperties });
      let _ValidationError;
      if (sch.$async) {
        _ValidationError = gen.scopeValue("Error", {
          ref: validation_error_1.default,
          code: (0, codegen_1._)`require("ajv/dist/runtime/validation_error").default`
        });
      }
      const validateName = gen.scopeName("validate");
      sch.validateName = validateName;
      const schemaCxt = {
        gen,
        allErrors: this.opts.allErrors,
        data: names_1.default.data,
        parentData: names_1.default.parentData,
        parentDataProperty: names_1.default.parentDataProperty,
        dataNames: [names_1.default.data],
        dataPathArr: [codegen_1.nil],
        // TODO can its length be used as dataLevel if nil is removed?
        dataLevel: 0,
        dataTypes: [],
        definedProperties: /* @__PURE__ */ new Set(),
        topSchemaRef: gen.scopeValue("schema", this.opts.code.source === true ? { ref: sch.schema, code: (0, codegen_1.stringify)(sch.schema) } : { ref: sch.schema }),
        validateName,
        ValidationError: _ValidationError,
        schema: sch.schema,
        schemaEnv: sch,
        rootId,
        baseId: sch.baseId || rootId,
        schemaPath: codegen_1.nil,
        errSchemaPath: sch.schemaPath || (this.opts.jtd ? "" : "#"),
        errorPath: (0, codegen_1._)`""`,
        opts: this.opts,
        self: this
      };
      let sourceCode;
      try {
        this._compilations.add(sch);
        (0, validate_1.validateFunctionCode)(schemaCxt);
        gen.optimize(this.opts.code.optimize);
        const validateCode = gen.toString();
        sourceCode = `${gen.scopeRefs(names_1.default.scope)}return ${validateCode}`;
        if (this.opts.code.process)
          sourceCode = this.opts.code.process(sourceCode, sch);
        const makeValidate = new Function(`${names_1.default.self}`, `${names_1.default.scope}`, sourceCode);
        const validate2 = makeValidate(this, this.scope.get());
        this.scope.value(validateName, { ref: validate2 });
        validate2.errors = null;
        validate2.schema = sch.schema;
        validate2.schemaEnv = sch;
        if (sch.$async)
          validate2.$async = true;
        if (this.opts.code.source === true) {
          validate2.source = { validateName, validateCode, scopeValues: gen._values };
        }
        if (this.opts.unevaluated) {
          const { props, items } = schemaCxt;
          const evaluated = evaluatedRecord(gen, {
            props: props instanceof codegen_1.Name ? void 0 : props,
            items: items instanceof codegen_1.Name ? void 0 : items,
            dynamicProps: props instanceof codegen_1.Name,
            dynamicItems: items instanceof codegen_1.Name
          });
          validate2.evaluated = evaluated.ref;
          if (validate2.source)
            validate2.source.evaluated = evaluated.code;
        }
        sch.validate = validate2;
        return sch;
      } catch (e) {
        delete sch.validate;
        delete sch.validateName;
        if (sourceCode)
          this.logger.error("Error compiling schema, function code:", sourceCode);
        throw e;
      } finally {
        this._compilations.delete(sch);
      }
    }
    exports.compileSchema = compileSchema;
    function evaluatedRecord(gen, evaluated) {
      const { props, ...rest } = evaluated;
      if (typeof props != "object")
        return { ref: evaluated, code: (0, codegen_1.stringify)(evaluated) };
      const propsCode = (0, codegen_1._)`Object.assign(${(0, util_1.emptyObj)(gen)}, ${(0, codegen_1.stringify)(props)})`;
      return {
        ref: { ...rest, props: Object.assign(Object.create(util_1.nullPrototype), props) },
        code: (0, codegen_1._)`Object.assign(${(0, codegen_1.stringify)(rest)}, {props: ${propsCode}})`
      };
    }
    function resolveRef(root, baseId, ref) {
      var _a;
      ref = (0, resolve_1.resolveUrl)(this.opts.uriResolver, baseId, ref);
      const schOrFunc = root.refs[ref];
      if (schOrFunc)
        return schOrFunc;
      let _sch = resolve5.call(this, root, ref);
      if (_sch === void 0) {
        const schema = (_a = root.localRefs) === null || _a === void 0 ? void 0 : _a[ref];
        const { schemaId } = this.opts;
        if (schema)
          _sch = new SchemaEnv({ schema, schemaId, root, baseId });
      }
      if (_sch === void 0)
        return;
      return root.refs[ref] = inlineOrCompile.call(this, _sch);
    }
    exports.resolveRef = resolveRef;
    function inlineOrCompile(sch) {
      if ((0, resolve_1.inlineRef)(sch.schema, this.opts.inlineRefs))
        return sch.schema;
      return sch.validate ? sch : compileSchema.call(this, sch);
    }
    function getCompilingSchema(schEnv) {
      for (const sch of this._compilations) {
        if (sameSchemaEnv(sch, schEnv))
          return sch;
      }
    }
    exports.getCompilingSchema = getCompilingSchema;
    function sameSchemaEnv(s1, s2) {
      return s1.schema === s2.schema && s1.root === s2.root && s1.baseId === s2.baseId;
    }
    function resolve5(root, ref) {
      let sch;
      while (typeof (sch = this.refs[ref]) == "string")
        ref = sch;
      return sch || this.schemas[ref] || resolveSchema.call(this, root, ref);
    }
    function resolveSchema(root, ref) {
      const p = this.opts.uriResolver.parse(ref);
      const refPath = (0, resolve_1._getFullPath)(this.opts.uriResolver, p);
      let baseId = (0, resolve_1.getFullPath)(this.opts.uriResolver, root.baseId, void 0);
      if (Object.keys(root.schema).length > 0 && refPath === baseId) {
        return getJsonPointer.call(this, p, root);
      }
      const id = (0, resolve_1.normalizeId)(refPath);
      const schOrRef = this.refs[id] || this.schemas[id];
      if (typeof schOrRef == "string") {
        const sch = resolveSchema.call(this, root, schOrRef);
        if (typeof (sch === null || sch === void 0 ? void 0 : sch.schema) !== "object")
          return;
        return getJsonPointer.call(this, p, sch);
      }
      if (typeof (schOrRef === null || schOrRef === void 0 ? void 0 : schOrRef.schema) !== "object")
        return;
      if (!schOrRef.validate)
        compileSchema.call(this, schOrRef);
      if (id === (0, resolve_1.normalizeId)(ref)) {
        const { schema } = schOrRef;
        const { schemaId } = this.opts;
        const schId = schema[schemaId];
        if (schId)
          baseId = (0, resolve_1.resolveUrl)(this.opts.uriResolver, baseId, schId);
        return new SchemaEnv({ schema, schemaId, root, baseId });
      }
      return getJsonPointer.call(this, p, schOrRef);
    }
    exports.resolveSchema = resolveSchema;
    var PREVENT_SCOPE_CHANGE = /* @__PURE__ */ new Set([
      "properties",
      "patternProperties",
      "enum",
      "dependencies",
      "definitions"
    ]);
    function getJsonPointer(parsedRef, { baseId, schema, root }) {
      var _a;
      if (((_a = parsedRef.fragment) === null || _a === void 0 ? void 0 : _a[0]) !== "/")
        return;
      for (const part of parsedRef.fragment.slice(1).split("/")) {
        if (typeof schema === "boolean")
          return;
        const partSchema = schema[(0, util_1.unescapeFragment)(part)];
        if (partSchema === void 0)
          return;
        schema = partSchema;
        const schId = typeof schema === "object" && schema[this.opts.schemaId];
        if (!PREVENT_SCOPE_CHANGE.has(part) && schId) {
          baseId = (0, resolve_1.resolveUrl)(this.opts.uriResolver, baseId, schId);
        }
      }
      let env;
      if (typeof schema != "boolean" && schema.$ref && !(0, util_1.schemaHasRulesButRef)(schema, this.RULES)) {
        const $ref = (0, resolve_1.resolveUrl)(this.opts.uriResolver, baseId, schema.$ref);
        env = resolveSchema.call(this, root, $ref);
      }
      const { schemaId } = this.opts;
      env = env || new SchemaEnv({ schema, schemaId, root, baseId });
      if (env.schema !== env.root.schema)
        return env;
      return void 0;
    }
  }
});

// node_modules/ajv/dist/refs/data.json
var require_data = __commonJS({
  "node_modules/ajv/dist/refs/data.json"(exports, module) {
    module.exports = {
      $id: "https://raw.githubusercontent.com/ajv-validator/ajv/master/lib/refs/data.json#",
      description: "Meta-schema for $data reference (JSON AnySchema extension proposal)",
      type: "object",
      required: ["$data"],
      properties: {
        $data: {
          type: "string",
          anyOf: [{ format: "relative-json-pointer" }, { format: "json-pointer" }]
        }
      },
      additionalProperties: false
    };
  }
});

// node_modules/fast-uri/lib/utils.js
var require_utils = __commonJS({
  "node_modules/fast-uri/lib/utils.js"(exports, module) {
    "use strict";
    var isUUID = RegExp.prototype.test.bind(/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/iu);
    var isIPv4 = RegExp.prototype.test.bind(/^(?:(?:25[0-5]|2[0-4]\d|1\d{2}|[1-9]\d|\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d{2}|[1-9]\d|\d)$/u);
    var isPort = RegExp.prototype.test.bind(/^\d*$/u);
    var isHexPair = RegExp.prototype.test.bind(/^[\da-f]{2}$/iu);
    var isUnreserved = RegExp.prototype.test.bind(/^[\da-z\-._~]$/iu);
    var isPathCharacter = RegExp.prototype.test.bind(/^[A-Za-z0-9\-._~!$&'()*+,;=:@/]$/u);
    var isQueryFragmentCharacter = RegExp.prototype.test.bind(/^[A-Za-z0-9\-._~!$&'()*+,;=:@/?]$/u);
    var isUserinfoCharacter = RegExp.prototype.test.bind(/^[A-Za-z0-9\-._~!$&'()*+,;=:]$/u);
    var BYTE_HEX = new Array(256);
    {
      const HEX_DIGITS = "0123456789ABCDEF";
      for (let i = 0; i < 256; i++) {
        BYTE_HEX[i] = "%" + HEX_DIGITS[i >> 4] + HEX_DIGITS[i & 15];
      }
    }
    function percentEncodeNonAscii(cp) {
      if (cp < 2048) {
        return BYTE_HEX[192 | cp >> 6] + BYTE_HEX[128 | cp & 63];
      }
      if (cp < 65536) {
        return BYTE_HEX[224 | cp >> 12] + BYTE_HEX[128 | cp >> 6 & 63] + BYTE_HEX[128 | cp & 63];
      }
      return BYTE_HEX[240 | cp >> 18] + BYTE_HEX[128 | cp >> 12 & 63] + BYTE_HEX[128 | cp >> 6 & 63] + BYTE_HEX[128 | cp & 63];
    }
    function stringArrayToHexStripped(input) {
      let acc = "";
      let code = 0;
      let i = 0;
      for (i = 0; i < input.length; i++) {
        code = input[i].charCodeAt(0);
        if (code === 48) {
          continue;
        }
        if (!(code >= 48 && code <= 57 || code >= 65 && code <= 70 || code >= 97 && code <= 102)) {
          return "";
        }
        acc += input[i];
        break;
      }
      for (i += 1; i < input.length; i++) {
        code = input[i].charCodeAt(0);
        if (!(code >= 48 && code <= 57 || code >= 65 && code <= 70 || code >= 97 && code <= 102)) {
          return "";
        }
        acc += input[i];
      }
      return acc;
    }
    var isHextet = RegExp.prototype.test.bind(/^[\dA-Fa-f]{1,4}$/);
    var isIPvFuture = RegExp.prototype.test.bind(/^[vV][\dA-Fa-f]+\.[A-Za-z\d\-._~!$&'()*+,;=:]+$/);
    var isZoneCharacter = RegExp.prototype.test.bind(/^[A-Za-z\d\-._~]$/);
    var nonSimpleDomain = RegExp.prototype.test.bind(/[^!"$&'()*+,\-.;=_`a-z{}~]/u);
    function isZoneIdentifier(zone) {
      if (zone.length === 0) return false;
      for (let i = 0; i < zone.length; i++) {
        if (isZoneCharacter(zone[i])) continue;
        if (zone[i] === "%" && i + 2 < zone.length && isHexPair(zone.slice(i + 1, i + 3))) {
          i += 2;
          continue;
        }
        return false;
      }
      return true;
    }
    function compressIPv6ZeroRun(hextets) {
      let bestStart = -1;
      let bestLength = 0;
      let runStart = -1;
      let runLength = 0;
      for (let i = 0; i < hextets.length; i++) {
        if (hextets[i] === "0") {
          if (runStart === -1) runStart = i;
          runLength++;
          if (runLength > bestLength) {
            bestLength = runLength;
            bestStart = runStart;
          }
        } else {
          runStart = -1;
          runLength = 0;
        }
      }
      if (bestLength < 2) return hextets.join(":");
      const head = hextets.slice(0, bestStart).join(":");
      const tail = hextets.slice(bestStart + bestLength).join(":");
      return head + "::" + tail;
    }
    function normalizeIPv6Address(input) {
      const compression = input.indexOf("::");
      if (compression !== -1 && input.indexOf("::", compression + 1) !== -1) return void 0;
      const left = compression === -1 ? input.split(":") : input.slice(0, compression).split(":");
      const right = compression === -1 ? [] : input.slice(compression + 2).split(":");
      if (compression !== -1) {
        if (left.length === 1 && left[0] === "") left.length = 0;
        if (right.length === 1 && right[0] === "") right.length = 0;
      }
      const parts = left.concat(right);
      let hextetCount = 0;
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        if (part === "") return void 0;
        if (part.indexOf(".") !== -1) {
          if (i !== parts.length - 1 || compression !== -1 && right.length === 0 || !isIPv4(part)) return void 0;
          hextetCount += 2;
          continue;
        }
        if (!isHextet(part)) return void 0;
        parts[i] = parseInt(part, 16).toString(16);
        hextetCount++;
      }
      if (compression === -1) {
        if (hextetCount !== 8) return void 0;
        return compressIPv6ZeroRun(parts);
      }
      if (hextetCount >= 8) return void 0;
      const expanded = parts.slice(0, left.length);
      for (let i = hextetCount; i < 8; i++) expanded.push("0");
      for (let i = left.length; i < parts.length; i++) expanded.push(parts[i]);
      return compressIPv6ZeroRun(expanded);
    }
    function normalizeIPv6(host) {
      const bracketed = host[0] === "[" && host[host.length - 1] === "]";
      const hasBracket = host[0] === "[" || host[host.length - 1] === "]";
      if (hasBracket && !bracketed) return { host, isIPV6: false, error: true };
      let input = bracketed ? host.slice(1, -1) : host;
      if (bracketed && isIPvFuture(input)) {
        input = input.toLowerCase();
        return { host: `[${input}]`, escapedHost: input, isIPV6: false, isIPVFuture: true };
      }
      if (findToken(input, ":") < 2) {
        return { host, isIPV6: false, error: bracketed };
      }
      let zoneIdentifier = "";
      const zoneSeparator = input.indexOf("%");
      if (zoneSeparator !== -1) {
        const separatorLength = input.slice(zoneSeparator, zoneSeparator + 3).toLowerCase() === "%25" ? 3 : 1;
        zoneIdentifier = input.slice(zoneSeparator + separatorLength);
        if (!isZoneIdentifier(zoneIdentifier)) return { host, isIPV6: false, error: true };
        input = input.slice(0, zoneSeparator);
      }
      const address = normalizeIPv6Address(input);
      if (address === void 0) return { host, isIPV6: false, error: true };
      return {
        host: address + (zoneIdentifier ? "%" + zoneIdentifier : ""),
        escapedHost: address + (zoneIdentifier ? "%25" + zoneIdentifier : ""),
        isIPV6: true
      };
    }
    function findToken(str, token) {
      let ind = 0;
      for (let i = 0; i < str.length; i++) {
        if (str[i] === token) ind++;
      }
      return ind;
    }
    function removeDotSegments(path) {
      let input = path;
      const output = [];
      let nextSlash = -1;
      let len = 0;
      while (len = input.length) {
        if (len === 1) {
          if (input === ".") {
            break;
          } else if (input === "/") {
            output.push("/");
            break;
          } else {
            output.push(input);
            break;
          }
        } else if (len === 2) {
          if (input[0] === ".") {
            if (input[1] === ".") {
              break;
            } else if (input[1] === "/") {
              input = input.slice(2);
              continue;
            }
          } else if (input[0] === "/") {
            if (input[1] === "." || input[1] === "/") {
              output.push("/");
              break;
            }
          }
        } else if (len === 3) {
          if (input === "/..") {
            if (output.length !== 0) {
              output.pop();
            }
            output.push("/");
            break;
          }
        }
        if (input[0] === ".") {
          if (input[1] === ".") {
            if (input[2] === "/") {
              input = input.slice(3);
              continue;
            }
          } else if (input[1] === "/") {
            input = input.slice(2);
            continue;
          }
        } else if (input[0] === "/") {
          if (input[1] === ".") {
            if (input[2] === "/") {
              input = input.slice(2);
              continue;
            } else if (input[2] === ".") {
              if (input[3] === "/") {
                input = input.slice(3);
                if (output.length !== 0) {
                  output.pop();
                }
                continue;
              }
            }
          }
        }
        if ((nextSlash = input.indexOf("/", 1)) === -1) {
          output.push(input);
          break;
        } else {
          output.push(input.slice(0, nextSlash));
          input = input.slice(nextSlash);
        }
      }
      return output.join("");
    }
    function removeDotSegmentsRelative(path) {
      if (path === "" || path[0] === "/") {
        return removeDotSegments(path);
      }
      const segments = path.split("/");
      const last = segments.length - 1;
      const output = [];
      let trailingDirectory = false;
      for (let i = 0; i <= last; i++) {
        const segment = segments[i];
        if (segment === "." || segment === "..") {
          if (segment === "..") {
            if (output.length !== 0 && output[output.length - 1] !== "..") {
              output.pop();
            } else {
              output.push("..");
            }
          }
          trailingDirectory = i === last;
        } else {
          output.push(segment);
        }
      }
      if (trailingDirectory && output[output.length - 1] !== "..") {
        output.push("");
      }
      if (output.length === 0 || output[0] === "" || output[0].includes(":")) {
        output.unshift(".");
      }
      return output.join("/");
    }
    var HOST_DELIMS = { "@": "%40", "/": "%2F", "?": "%3F", "#": "%23", ":": "%3A" };
    var HOST_DELIM_RE = /[@/?#:]/g;
    var HOST_DELIM_NO_COLON_RE = /[@/?#]/g;
    function reescapeHostDelimiters(host, isIP2) {
      const re = isIP2 ? HOST_DELIM_NO_COLON_RE : HOST_DELIM_RE;
      re.lastIndex = 0;
      return host.replace(re, (ch) => HOST_DELIMS[ch]);
    }
    function normalizePercentEncoding(input, decodeUnreserved = false) {
      if (input.indexOf("%") === -1) {
        return input;
      }
      let output = "";
      for (let i = 0; i < input.length; i++) {
        if (input[i] === "%" && i + 2 < input.length) {
          const hex = input.slice(i + 1, i + 3);
          if (isHexPair(hex)) {
            const normalizedHex = hex.toUpperCase();
            const decoded = String.fromCharCode(parseInt(normalizedHex, 16));
            if (decodeUnreserved && isUnreserved(decoded)) {
              output += decoded;
            } else {
              output += "%" + normalizedHex;
            }
            i += 2;
            continue;
          }
        }
        output += input[i];
      }
      return output;
    }
    function normalizePathEncoding(input) {
      let output = "";
      for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === "%" && i + 2 < input.length) {
          const hex = input.slice(i + 1, i + 3);
          if (isHexPair(hex)) {
            const normalizedHex = hex.toUpperCase();
            const decoded = String.fromCharCode(parseInt(normalizedHex, 16));
            if (decoded !== "." && isUnreserved(decoded)) {
              output += decoded;
            } else {
              output += "%" + normalizedHex;
            }
            i += 2;
            continue;
          }
        }
        if (isPathCharacter(ch)) {
          output += ch;
        } else {
          const code = input.charCodeAt(i);
          if (code < 128) {
            output += isEscapeSafe(code) ? ch : BYTE_HEX[code];
          } else if (code < 55296 || code > 57343) {
            output += percentEncodeNonAscii(code);
          } else if (code <= 56319 && i + 1 < input.length) {
            const low = input.charCodeAt(i + 1);
            if (low >= 56320 && low <= 57343) {
              output += percentEncodeNonAscii(65536 + (code - 55296 << 10) + (low - 56320));
              i++;
            } else {
              output += percentEncodeNonAscii(65533);
            }
          } else {
            output += percentEncodeNonAscii(65533);
          }
        }
      }
      return output;
    }
    function serializePathEncoding(input, pathNoScheme = false) {
      let output = "";
      let firstSegment = pathNoScheme && input[0] !== "/";
      for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === "%" && i + 2 < input.length) {
          const hex = input.slice(i + 1, i + 3);
          if (isHexPair(hex)) {
            output += "%" + hex.toUpperCase();
            i += 2;
            continue;
          }
        }
        if (ch === "/") {
          firstSegment = false;
        }
        if (isPathCharacter(ch) && (ch !== ":" || !firstSegment)) {
          output += ch;
        } else {
          const code = input.charCodeAt(i);
          if (code < 128) {
            output += BYTE_HEX[code];
          } else if (code < 55296 || code > 57343) {
            output += percentEncodeNonAscii(code);
          } else if (code <= 56319 && i + 1 < input.length) {
            const low = input.charCodeAt(i + 1);
            if (low >= 56320 && low <= 57343) {
              output += percentEncodeNonAscii(65536 + (code - 55296 << 10) + (low - 56320));
              i++;
            } else {
              output += percentEncodeNonAscii(65533);
            }
          } else {
            output += percentEncodeNonAscii(65533);
          }
        }
      }
      return output;
    }
    function encodeComponent(input, isAllowed) {
      let output = "";
      for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === "%" && i + 2 < input.length) {
          const hex = input.slice(i + 1, i + 3);
          if (isHexPair(hex)) {
            output += "%" + hex.toUpperCase();
            i += 2;
            continue;
          }
        }
        if (isAllowed(ch)) {
          output += ch;
        } else {
          const code = input.charCodeAt(i);
          if (code < 128) {
            output += BYTE_HEX[code];
          } else if (code < 55296 || code > 57343) {
            output += percentEncodeNonAscii(code);
          } else if (code <= 56319 && i + 1 < input.length) {
            const low = input.charCodeAt(i + 1);
            if (low >= 56320 && low <= 57343) {
              output += percentEncodeNonAscii(65536 + (code - 55296 << 10) + (low - 56320));
              i++;
            } else {
              output += percentEncodeNonAscii(65533);
            }
          } else {
            output += percentEncodeNonAscii(65533);
          }
        }
      }
      return output;
    }
    function encodeUserinfo(input) {
      return encodeComponent(input, isUserinfoCharacter);
    }
    function encodeQuery(input) {
      return encodeComponent(input, isQueryFragmentCharacter);
    }
    function encodeFragment(input) {
      return encodeComponent(input, isQueryFragmentCharacter);
    }
    function isEscapeSafe(cp) {
      return cp >= 48 && cp <= 57 || cp >= 65 && cp <= 90 || cp >= 97 && cp <= 122 || cp === 42 || cp === 43 || cp === 45 || cp === 46 || cp === 47 || cp === 64 || cp === 95;
    }
    function normalizeQueryFragmentEncoding(input) {
      let output = "";
      for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === "%" && i + 2 < input.length) {
          const hex = input.slice(i + 1, i + 3);
          if (isHexPair(hex)) {
            const normalizedHex = hex.toUpperCase();
            const decoded = String.fromCharCode(parseInt(normalizedHex, 16));
            if (isUnreserved(decoded)) {
              output += decoded;
            } else {
              output += "%" + normalizedHex;
            }
            i += 2;
            continue;
          }
        }
        if (isQueryFragmentCharacter(ch)) {
          output += ch;
        } else {
          const code = input.charCodeAt(i);
          if (code < 128) {
            output += isEscapeSafe(code) ? ch : BYTE_HEX[code];
          } else if (code < 55296 || code > 57343) {
            output += percentEncodeNonAscii(code);
          } else if (code <= 56319 && i + 1 < input.length) {
            const low = input.charCodeAt(i + 1);
            if (low >= 56320 && low <= 57343) {
              output += percentEncodeNonAscii(65536 + (code - 55296 << 10) + (low - 56320));
              i++;
            } else {
              output += percentEncodeNonAscii(65533);
            }
          } else {
            output += percentEncodeNonAscii(65533);
          }
        }
      }
      return output;
    }
    function escapePreservingEscapes(input) {
      let output = "";
      for (let i = 0; i < input.length; i++) {
        if (input[i] === "%" && i + 2 < input.length) {
          const hex = input.slice(i + 1, i + 3);
          if (isHexPair(hex)) {
            output += "%" + hex.toUpperCase();
            i += 2;
            continue;
          }
        }
        output += escape(input[i]);
      }
      return output;
    }
    function recomposeAuthority(component) {
      const uriTokens = [];
      if (component.userinfo !== void 0) {
        uriTokens.push(encodeUserinfo(component.userinfo));
        uriTokens.push("@");
      }
      if (component.host !== void 0) {
        let host = component.host;
        if (!isIPv4(host)) {
          let ipV6res = normalizeIPv6(host);
          if (ipV6res.isIPV6 !== true && ipV6res.isIPVFuture !== true) {
            host = normalizePercentEncoding(host, true);
            ipV6res = normalizeIPv6(host);
          }
          if (ipV6res.isIPV6 === true || ipV6res.isIPVFuture === true) {
            host = `[${ipV6res.escapedHost}]`;
          } else {
            host = reescapeHostDelimiters(host, false);
          }
        }
        uriTokens.push(host);
      }
      if (typeof component.port === "number" || typeof component.port === "string") {
        const port = String(component.port);
        if (!isPort(port)) {
          throw new TypeError("URI port is malformed.");
        }
        uriTokens.push(":");
        uriTokens.push(port);
      }
      return uriTokens.length ? uriTokens.join("") : void 0;
    }
    module.exports = {
      nonSimpleDomain,
      recomposeAuthority,
      reescapeHostDelimiters,
      normalizePercentEncoding,
      normalizePathEncoding,
      serializePathEncoding,
      normalizeQueryFragmentEncoding,
      encodeUserinfo,
      encodeQuery,
      encodeFragment,
      escapePreservingEscapes,
      removeDotSegments,
      removeDotSegmentsRelative,
      isIPv4,
      isUUID,
      normalizeIPv6,
      stringArrayToHexStripped
    };
  }
});

// node_modules/fast-uri/lib/schemes.js
var require_schemes = __commonJS({
  "node_modules/fast-uri/lib/schemes.js"(exports, module) {
    "use strict";
    var { isUUID } = require_utils();
    var URN_REG = /^([\da-z][\d\-a-z]{0,31}):((?:[\w!$'()*+,\-./:;=@]|%[\da-f]{2})+)$/iu;
    var supportedSchemeNames = (
      /** @type {const} */
      [
        "http",
        "https",
        "ws",
        "wss",
        "urn",
        "urn:uuid"
      ]
    );
    function isValidSchemeName(name) {
      return supportedSchemeNames.indexOf(
        /** @type {*} */
        name
      ) !== -1;
    }
    function wsIsSecure(wsComponent) {
      if (wsComponent.secure === true) {
        return true;
      } else if (wsComponent.secure === false) {
        return false;
      } else if (wsComponent.scheme) {
        return wsComponent.scheme.length === 3 && (wsComponent.scheme[0] === "w" || wsComponent.scheme[0] === "W") && (wsComponent.scheme[1] === "s" || wsComponent.scheme[1] === "S") && (wsComponent.scheme[2] === "s" || wsComponent.scheme[2] === "S");
      } else {
        return false;
      }
    }
    function httpParse(component) {
      if (!component.host) {
        component.error = component.error || "HTTP URIs must have a host.";
      }
      return component;
    }
    function httpSerialize(component) {
      const secure = String(component.scheme).toLowerCase() === "https";
      if (component.port === (secure ? 443 : 80) || component.port === "") {
        component.port = void 0;
      }
      if (!component.path) {
        component.path = "/";
      }
      return component;
    }
    function wsParse(wsComponent) {
      wsComponent.secure = wsIsSecure(wsComponent);
      wsComponent.resourceName = (wsComponent.path || "/") + (wsComponent.query ? "?" + wsComponent.query : "");
      wsComponent.path = void 0;
      wsComponent.query = void 0;
      return wsComponent;
    }
    function wsSerialize(wsComponent) {
      if (wsComponent.port === (wsIsSecure(wsComponent) ? 443 : 80) || wsComponent.port === "") {
        wsComponent.port = void 0;
      }
      if (typeof wsComponent.secure === "boolean") {
        wsComponent.scheme = wsComponent.secure ? "wss" : "ws";
        wsComponent.secure = void 0;
      }
      if (wsComponent.resourceName) {
        const queryIndex = wsComponent.resourceName.indexOf("?");
        const path = queryIndex === -1 ? wsComponent.resourceName : wsComponent.resourceName.slice(0, queryIndex);
        wsComponent.path = path && path !== "/" ? path : void 0;
        wsComponent.query = queryIndex === -1 ? void 0 : wsComponent.resourceName.slice(queryIndex + 1);
        wsComponent.resourceName = void 0;
      }
      wsComponent.fragment = void 0;
      return wsComponent;
    }
    function urnParse(urnComponent, options) {
      if (!urnComponent.path) {
        urnComponent.error = "URN can not be parsed";
        return urnComponent;
      }
      const matches = urnComponent.path.match(URN_REG);
      if (matches && matches[0] === urnComponent.path) {
        const scheme = options.scheme || urnComponent.scheme || "urn";
        urnComponent.nid = matches[1].toLowerCase();
        urnComponent.nss = matches[2];
        const urnScheme = `${scheme}:${options.nid || urnComponent.nid}`;
        const schemeHandler = getSchemeHandler(urnScheme);
        urnComponent.path = void 0;
        if (schemeHandler) {
          urnComponent = schemeHandler.parse(urnComponent, options);
        }
      } else {
        urnComponent.error = urnComponent.error || "URN can not be parsed.";
      }
      return urnComponent;
    }
    function urnSerialize(urnComponent, options) {
      if (urnComponent.nid === void 0) {
        throw new Error("URN without nid cannot be serialized");
      }
      const scheme = options.scheme || urnComponent.scheme || "urn";
      const nid = urnComponent.nid.toLowerCase();
      const urnScheme = `${scheme}:${options.nid || nid}`;
      const schemeHandler = getSchemeHandler(urnScheme);
      if (schemeHandler) {
        urnComponent = schemeHandler.serialize(urnComponent, options);
      }
      const uriComponent = urnComponent;
      const nss = urnComponent.nss;
      uriComponent.path = `${nid || options.nid}:${nss}`;
      options.skipEscape = true;
      return uriComponent;
    }
    function urnuuidParse(urnComponent, options) {
      const uuidComponent = urnComponent;
      uuidComponent.uuid = uuidComponent.nss;
      uuidComponent.nss = void 0;
      if (!options.tolerant && (!uuidComponent.uuid || !isUUID(uuidComponent.uuid))) {
        uuidComponent.error = uuidComponent.error || "UUID is not valid.";
      }
      return uuidComponent;
    }
    function urnuuidSerialize(uuidComponent) {
      const urnComponent = uuidComponent;
      urnComponent.nss = (uuidComponent.uuid || "").toLowerCase();
      return urnComponent;
    }
    var http2 = (
      /** @type {SchemeHandler} */
      {
        scheme: "http",
        domainHost: true,
        parse: httpParse,
        serialize: httpSerialize
      }
    );
    var https2 = (
      /** @type {SchemeHandler} */
      {
        scheme: "https",
        domainHost: http2.domainHost,
        parse: httpParse,
        serialize: httpSerialize
      }
    );
    var ws = (
      /** @type {SchemeHandler} */
      {
        scheme: "ws",
        domainHost: true,
        parse: wsParse,
        serialize: wsSerialize
      }
    );
    var wss = (
      /** @type {SchemeHandler} */
      {
        scheme: "wss",
        domainHost: ws.domainHost,
        parse: ws.parse,
        serialize: ws.serialize
      }
    );
    var urn = (
      /** @type {SchemeHandler} */
      {
        scheme: "urn",
        parse: urnParse,
        serialize: urnSerialize,
        skipNormalize: true
      }
    );
    var urnuuid = (
      /** @type {SchemeHandler} */
      {
        scheme: "urn:uuid",
        parse: urnuuidParse,
        serialize: urnuuidSerialize,
        skipNormalize: true
      }
    );
    var SCHEMES = (
      /** @type {Record<SchemeName, SchemeHandler>} */
      {
        http: http2,
        https: https2,
        ws,
        wss,
        urn,
        "urn:uuid": urnuuid
      }
    );
    Object.setPrototypeOf(SCHEMES, null);
    function getSchemeHandler(scheme) {
      return scheme && (SCHEMES[
        /** @type {SchemeName} */
        scheme
      ] || SCHEMES[
        /** @type {SchemeName} */
        scheme.toLowerCase()
      ]) || void 0;
    }
    module.exports = {
      wsIsSecure,
      SCHEMES,
      isValidSchemeName,
      getSchemeHandler
    };
  }
});

// node_modules/fast-uri/index.js
var require_fast_uri = __commonJS({
  "node_modules/fast-uri/index.js"(exports, module) {
    "use strict";
    var { normalizeIPv6, removeDotSegments, removeDotSegmentsRelative, recomposeAuthority, normalizePercentEncoding, normalizePathEncoding, serializePathEncoding, normalizeQueryFragmentEncoding, encodeQuery, encodeFragment, reescapeHostDelimiters, isIPv4, nonSimpleDomain } = require_utils();
    var { SCHEMES, getSchemeHandler } = require_schemes();
    var VALID_SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*$/u;
    var MALFORMED_SCHEME_ERROR = "URI scheme is malformed.";
    var MALFORMED_HOST_ERROR = "URI host is malformed.";
    var FORBIDDEN_DOMAIN_HOST_CHARACTER = /[\0-\x20"#/:<>?@[\\\]^`{|}\x7F]/u;
    function validateScheme(scheme) {
      const stringScheme = String(scheme);
      if (!VALID_SCHEME.test(stringScheme)) {
        throw new TypeError(MALFORMED_SCHEME_ERROR);
      }
      return stringScheme;
    }
    function normalize2(uri, options) {
      if (typeof uri === "string") {
        uri = /** @type {T} */
        normalizeString(uri, options);
      } else if (typeof uri === "object") {
        uri = /** @type {T} */
        parse(serialize(uri, options), options);
      }
      return uri;
    }
    function resolve5(baseURI, relativeURI, options) {
      const schemelessOptions = options ? Object.assign({ scheme: "null" }, options) : { scheme: "null" };
      const {
        parsed: baseParsed,
        malformedAuthorityOrPort: baseMalformed,
        malformedPercentEncoding: baseMalformedPercentEncoding,
        malformedSchemeSpecific: baseMalformedSchemeSpecific,
        malformedHost: baseMalformedHost,
        malformedScheme: baseMalformedScheme
      } = parseWithStatus(baseURI, schemelessOptions);
      const {
        parsed: relativeParsed,
        malformedAuthorityOrPort: relativeMalformed,
        malformedPercentEncoding: relativeMalformedPercentEncoding,
        malformedSchemeSpecific: relativeMalformedSchemeSpecific,
        malformedHost: relativeMalformedHost,
        malformedScheme: relativeMalformedScheme
      } = parseWithStatus(relativeURI, schemelessOptions);
      if (baseMalformed || relativeMalformed || baseMalformedPercentEncoding || relativeMalformedPercentEncoding || baseMalformedSchemeSpecific || relativeMalformedSchemeSpecific || baseMalformedHost || relativeMalformedHost || baseMalformedScheme || relativeMalformedScheme) {
        throw new Error(baseParsed.error || relativeParsed.error || "URI is malformed.");
      }
      const resolved = resolveComponent(baseParsed, relativeParsed, schemelessOptions, true);
      const resolvedSchemeHandler = getSchemeHandler(options && options.scheme || resolved.scheme);
      const resolvedHost = resolved.host;
      const resolvedHostIsIP = resolvedHost !== void 0 && resolvedHost !== "" && (isIPv4(resolvedHost) || normalizeIPv6(resolvedHost).isIPV6);
      if (hasForbiddenDomainHost(resolved, options || {}, resolvedSchemeHandler, resolvedHostIsIP)) {
        throw new Error(MALFORMED_HOST_ERROR);
      }
      canonicalizeHost(resolved, options || {}, resolvedSchemeHandler, resolvedHostIsIP);
      const encodedASCIIHost = resolvedHost && resolvedHost.indexOf("%") !== -1 && !new RegExp("\\P{ASCII}", "u").test(resolvedHost);
      if (resolved.error && !encodedASCIIHost) {
        throw new Error(resolved.error);
      }
      schemelessOptions.skipEscape = true;
      return serialize(resolved, schemelessOptions);
    }
    function resolveComponent(base, relative2, options, skipNormalization) {
      const target = {};
      if (!skipNormalization) {
        base = parse(serialize(base, options), options);
        relative2 = parse(serialize(relative2, options), options);
      }
      options = options || {};
      if (!options.tolerant && relative2.scheme) {
        target.scheme = relative2.scheme;
        target.userinfo = relative2.userinfo;
        target.host = relative2.host;
        target.port = relative2.port;
        target.path = removeDotSegments(relative2.path || "");
        target.query = relative2.query;
      } else {
        if (relative2.userinfo !== void 0 || relative2.host !== void 0 || relative2.port !== void 0) {
          target.userinfo = relative2.userinfo;
          target.host = relative2.host;
          target.port = relative2.port;
          target.path = removeDotSegments(relative2.path || "");
          target.query = relative2.query;
        } else {
          if (!relative2.path) {
            target.path = base.path;
            if (relative2.query !== void 0) {
              target.query = relative2.query;
            } else {
              target.query = base.query;
            }
          } else {
            if (relative2.path[0] === "/") {
              target.path = removeDotSegments(relative2.path);
            } else {
              const baseHasAuthority = base.userinfo !== void 0 || base.host !== void 0 || base.port !== void 0;
              if (baseHasAuthority && !base.path) {
                target.path = "/" + relative2.path;
              } else if (!base.path) {
                target.path = relative2.path;
              } else {
                target.path = base.path.slice(0, base.path.lastIndexOf("/") + 1) + relative2.path;
              }
              target.path = base.scheme === void 0 && !baseHasAuthority && target.path[0] !== "/" ? removeDotSegmentsRelative(target.path) : removeDotSegments(target.path);
            }
            target.query = relative2.query;
          }
          target.userinfo = base.userinfo;
          target.host = base.host;
          target.port = base.port;
        }
        target.scheme = base.scheme;
      }
      target.fragment = relative2.fragment;
      return target;
    }
    function equal(uriA, uriB, options) {
      const normalizedA = normalizeComparableURI(uriA, options);
      const normalizedB = normalizeComparableURI(uriB, options);
      return normalizedA !== void 0 && normalizedB !== void 0 && normalizedA === normalizedB;
    }
    function serialize(cmpts, opts) {
      const component = {
        host: cmpts.host,
        scheme: cmpts.scheme,
        userinfo: cmpts.userinfo,
        port: cmpts.port,
        path: cmpts.path,
        query: cmpts.query,
        nid: cmpts.nid,
        nss: cmpts.nss,
        uuid: cmpts.uuid,
        fragment: cmpts.fragment,
        reference: cmpts.reference,
        resourceName: cmpts.resourceName,
        secure: cmpts.secure,
        error: ""
      };
      const options = Object.assign({}, opts);
      const uriTokens = [];
      if (component.scheme) {
        component.scheme = validateScheme(component.scheme);
      }
      const schemeHandler = getSchemeHandler(options.scheme || component.scheme);
      if (schemeHandler && schemeHandler.serialize) schemeHandler.serialize(component, options);
      const hasAuthority = component.userinfo !== void 0 || component.host !== void 0 || component.port !== void 0;
      const schemelessReference = (component.scheme === void 0 || options.reference === "suffix") && !hasAuthority;
      const pathNoScheme = !options.skipEscape && schemelessReference;
      if (component.path !== void 0) {
        if (!options.skipEscape) {
          component.path = serializePathEncoding(component.path, pathNoScheme);
        } else {
          component.path = normalizePercentEncoding(component.path);
        }
      }
      if (options.reference !== "suffix" && component.scheme) {
        component.scheme = validateScheme(component.scheme);
        uriTokens.push(component.scheme, ":");
      }
      const authority = recomposeAuthority(component);
      if (authority !== void 0) {
        if (options.reference !== "suffix") {
          uriTokens.push("//");
        }
        uriTokens.push(authority);
        if (component.path && component.path[0] !== "/") {
          uriTokens.push("/");
        }
      }
      if (component.path !== void 0) {
        let s = component.path;
        if (!options.absolutePath && (!schemeHandler || !schemeHandler.absolutePath)) {
          s = schemelessReference && s[0] !== "/" ? removeDotSegmentsRelative(s) : removeDotSegments(s);
        }
        if (schemelessReference) {
          s = serializePathEncoding(s, true);
        }
        if (authority === void 0 && s[0] === "/" && s[1] === "/") {
          s = "/%2F" + s.slice(2);
        }
        uriTokens.push(s);
      }
      if (component.query !== void 0) {
        uriTokens.push("?", encodeQuery(component.query));
      }
      if (component.fragment !== void 0) {
        uriTokens.push("#", encodeFragment(component.fragment));
      }
      return uriTokens.join("");
    }
    var URI_PARSE = /^(?:([^#/:?]+):)?(?:\/\/((?:([^#/?@]*)@)?(\[[^#/?\]]+\]|[^#/:?]*)(?::(\d*))?))?([^#?]*)(?:\?([^#]*))?(?:#((?:.|[\n\r])*))?/u;
    var AUTHORITY_PREFIX = /^(?:[^#/:?]+:)?\/\/([^/?#]*)/;
    var AUTHORITY_INTRODUCER_REGION = /^(?:[^#/:?]+:)?([/\\\t\n\r]*)/;
    function getParseError(parsed, matches) {
      if (matches[2] !== void 0 && parsed.path && parsed.path[0] !== "/") {
        return 'URI path must start with "/" when authority is present.';
      }
      if (typeof parsed.port === "number" && (parsed.port < 0 || parsed.port > 65535)) {
        return "URI port is malformed.";
      }
      return void 0;
    }
    function hasMalformedPercentEncoding(component) {
      if (component === void 0) return false;
      let percent = component.indexOf("%");
      while (percent !== -1) {
        if (percent + 2 >= component.length || !/^[\da-f]{2}$/iu.test(component.slice(percent + 1, percent + 3))) {
          return true;
        }
        percent = component.indexOf("%", percent + 3);
      }
      return false;
    }
    function isIPLiteral(host) {
      return host[0] === "[" && host[host.length - 1] === "]";
    }
    function hasMalformedComponentPercentEncoding(matches) {
      const host = matches[4];
      return hasMalformedPercentEncoding(matches[3]) || host !== void 0 && !isIPLiteral(host) && hasMalformedPercentEncoding(host) || hasMalformedPercentEncoding(matches[6]) || hasMalformedPercentEncoding(matches[7]) || hasMalformedPercentEncoding(matches[8]);
    }
    function canonicalizeHost(parsed, options, schemeHandler, isIP2) {
      if (hasForbiddenDomainHost(parsed, options, schemeHandler, isIP2)) {
        parsed.error = parsed.error || MALFORMED_HOST_ERROR;
        return true;
      }
      if (!options.unicodeSupport && (!schemeHandler || !schemeHandler.unicodeSupport) && parsed.host && !isIPLiteral(parsed.host) && (options.domainHost || schemeHandler && schemeHandler.domainHost) && isIP2 === false && nonSimpleDomain(parsed.host)) {
        let url;
        try {
          url = new URL("http://" + parsed.host);
        } catch (e) {
          parsed.error = parsed.error || "Host's domain name can not be converted to ASCII: " + e;
          return true;
        }
        if (!isHostOnlyURL(url)) {
          parsed.error = parsed.error || MALFORMED_HOST_ERROR;
          return true;
        }
        parsed.host = url.hostname;
      }
      return false;
    }
    function hasForbiddenDomainHost(parsed, options, schemeHandler, isIP2) {
      return Boolean(
        parsed.host && isIP2 === false && !isIPLiteral(parsed.host) && (options.domainHost || schemeHandler && schemeHandler.domainHost) && FORBIDDEN_DOMAIN_HOST_CHARACTER.test(parsed.host)
      );
    }
    function isHostOnlyURL(url) {
      return url.username === "" && url.password === "" && url.port === "" && url.pathname === "/" && url.search === "" && url.hash === "" && url.hostname !== "";
    }
    function parseWithStatus(uri, opts) {
      const options = Object.assign({}, opts);
      const parsed = {
        scheme: void 0,
        userinfo: void 0,
        host: "",
        port: void 0,
        path: "",
        query: void 0,
        fragment: void 0
      };
      let malformedAuthorityOrPort = false;
      let malformedPercentEncoding = false;
      let malformedSchemeSpecific = false;
      let malformedHost = false;
      let malformedIPLiteral = false;
      let malformedScheme = false;
      let isIP2 = false;
      if (options.reference === "suffix") {
        if (options.scheme) {
          uri = options.scheme + ":" + uri;
        } else {
          uri = "//" + uri;
        }
      }
      const authorityMatch = uri.match(AUTHORITY_PREFIX);
      if (authorityMatch !== null && authorityMatch[1].indexOf("\\") !== -1) {
        parsed.error = "URI authority must not contain a literal backslash.";
        malformedAuthorityOrPort = true;
      }
      const introducerMatch = uri.match(AUTHORITY_INTRODUCER_REGION);
      if (introducerMatch !== null) {
        const region = introducerMatch[1];
        const normalizedRegion = region.replace(/[\t\n\r]/g, "");
        if (normalizedRegion.length >= 2) {
          if (normalizedRegion.slice(0, 2) !== "//") {
            parsed.error = parsed.error || "URI authority must not contain a literal backslash.";
            malformedAuthorityOrPort = true;
          } else if (region.length !== normalizedRegion.length) {
            parsed.error = parsed.error || "URI authority introducer must not contain whitespace.";
            malformedAuthorityOrPort = true;
          }
        }
      }
      const matches = uri.match(URI_PARSE);
      if (matches) {
        parsed.scheme = matches[1];
        parsed.userinfo = matches[3];
        parsed.host = matches[4];
        parsed.port = parseInt(matches[5], 10);
        parsed.path = matches[6] || "";
        parsed.query = matches[7];
        parsed.fragment = matches[8];
        if (parsed.scheme !== void 0) {
          if (VALID_SCHEME.test(parsed.scheme)) {
            parsed.scheme = parsed.scheme.toLowerCase();
          } else {
            parsed.error = parsed.error || MALFORMED_SCHEME_ERROR;
            malformedScheme = true;
          }
        }
        malformedPercentEncoding = hasMalformedComponentPercentEncoding(matches);
        if (malformedPercentEncoding) {
          parsed.error = parsed.error || "URI contains malformed percent-encoding.";
        }
        if (isNaN(parsed.port)) {
          parsed.port = matches[5];
        }
        const parseError = getParseError(parsed, matches);
        if (parseError !== void 0) {
          parsed.error = parsed.error || parseError;
          malformedAuthorityOrPort = true;
        }
        if (parsed.host) {
          const ipv4result = isIPv4(parsed.host);
          if (ipv4result === false) {
            const bracketedIPLiteral = isIPLiteral(parsed.host);
            const hasIPLiteralBracket = parsed.host.indexOf("[") !== -1 || parsed.host.indexOf("]") !== -1;
            const ipv6result = normalizeIPv6(parsed.host);
            isIP2 = ipv6result.isIPV6 || ipv6result.isIPVFuture === true;
            malformedIPLiteral = hasIPLiteralBracket && (!bracketedIPLiteral || ipv6result.error === true);
            parsed.host = isIP2 ? ipv6result.host : ipv6result.host.toLowerCase();
            if (malformedIPLiteral) {
              parsed.error = parsed.error || MALFORMED_HOST_ERROR;
              malformedAuthorityOrPort = true;
            }
          } else {
            isIP2 = true;
          }
        }
        if (parsed.scheme === void 0 && parsed.userinfo === void 0 && parsed.host === void 0 && parsed.port === void 0 && parsed.query === void 0 && !parsed.path) {
          parsed.reference = "same-document";
        } else if (parsed.scheme === void 0) {
          parsed.reference = "relative";
        } else if (parsed.fragment === void 0) {
          parsed.reference = "absolute";
        } else {
          parsed.reference = "uri";
        }
        if (options.reference && options.reference !== "suffix" && options.reference !== parsed.reference) {
          parsed.error = parsed.error || "URI is not a " + options.reference + " reference.";
        }
        const schemeHandler = getSchemeHandler(options.scheme || parsed.scheme);
        if (!malformedIPLiteral) {
          malformedHost = canonicalizeHost(parsed, options, schemeHandler, isIP2);
        }
        if (uri.indexOf("%") !== -1 && parsed.host !== void 0 && !malformedIPLiteral) {
          let host = isIP2 ? parsed.host : normalizePercentEncoding(parsed.host, true);
          if (!isIP2) {
            host = normalizePercentEncoding(host.toLowerCase());
          }
          parsed.host = isIP2 || options.scheme !== "null" ? reescapeHostDelimiters(host, isIP2) : host;
        }
        if (!schemeHandler || schemeHandler && !schemeHandler.skipNormalize) {
          if (parsed.path) {
            parsed.path = normalizePathEncoding(parsed.path);
          }
          if (parsed.query) {
            parsed.query = normalizeQueryFragmentEncoding(parsed.query);
          }
          if (parsed.fragment) {
            parsed.fragment = normalizeQueryFragmentEncoding(parsed.fragment);
          }
        }
        if (schemeHandler && schemeHandler.parse) {
          schemeHandler.parse(parsed, options);
          if (schemeHandler === SCHEMES.urn && parsed.nid === void 0) {
            malformedSchemeSpecific = true;
          }
        }
      } else {
        parsed.error = parsed.error || "URI can not be parsed.";
      }
      return { parsed, malformedAuthorityOrPort, malformedPercentEncoding, malformedSchemeSpecific, malformedHost, malformedScheme };
    }
    function parse(uri, opts) {
      return parseWithStatus(uri, opts).parsed;
    }
    function normalizeString(uri, opts) {
      return normalizeStringWithStatus(uri, opts).normalized;
    }
    function normalizeStringWithStatus(uri, opts) {
      const { parsed, malformedAuthorityOrPort, malformedPercentEncoding, malformedSchemeSpecific, malformedHost, malformedScheme } = parseWithStatus(uri, opts);
      return {
        normalized: malformedAuthorityOrPort || malformedPercentEncoding || malformedSchemeSpecific || malformedHost || malformedScheme ? uri : serialize(parsed, opts),
        malformedAuthorityOrPort,
        malformedPercentEncoding,
        malformedSchemeSpecific,
        malformedHost,
        malformedScheme
      };
    }
    function normalizeComparableURI(uri, opts) {
      if (typeof uri !== "string" && typeof uri !== "object") {
        return void 0;
      }
      let value;
      try {
        value = typeof uri === "string" ? uri : serialize(uri, opts);
      } catch {
        return void 0;
      }
      const { normalized, malformedAuthorityOrPort, malformedPercentEncoding, malformedSchemeSpecific, malformedHost, malformedScheme } = normalizeStringWithStatus(value, opts);
      return malformedAuthorityOrPort || malformedPercentEncoding || malformedSchemeSpecific || malformedHost || malformedScheme ? void 0 : normalized;
    }
    var fastUri = {
      SCHEMES,
      normalize: normalize2,
      resolve: resolve5,
      resolveComponent,
      equal,
      serialize,
      parse
    };
    module.exports = fastUri;
    module.exports.default = fastUri;
    module.exports.fastUri = fastUri;
  }
});

// node_modules/ajv/dist/runtime/uri.js
var require_uri = __commonJS({
  "node_modules/ajv/dist/runtime/uri.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var uri = require_fast_uri();
    uri.code = 'require("ajv/dist/runtime/uri").default';
    exports.default = uri;
  }
});

// node_modules/ajv/dist/core.js
var require_core = __commonJS({
  "node_modules/ajv/dist/core.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.not = exports.or = exports.and = exports.ValueScope = exports.CodeGen = exports.Name = exports.nil = exports.stringify = exports.str = exports._ = exports.KeywordCxt = void 0;
    var validate_1 = require_validate();
    Object.defineProperty(exports, "KeywordCxt", { enumerable: true, get: function() {
      return validate_1.KeywordCxt;
    } });
    var codegen_1 = require_codegen();
    Object.defineProperty(exports, "_", { enumerable: true, get: function() {
      return codegen_1._;
    } });
    Object.defineProperty(exports, "str", { enumerable: true, get: function() {
      return codegen_1.str;
    } });
    Object.defineProperty(exports, "stringify", { enumerable: true, get: function() {
      return codegen_1.stringify;
    } });
    Object.defineProperty(exports, "nil", { enumerable: true, get: function() {
      return codegen_1.nil;
    } });
    Object.defineProperty(exports, "Name", { enumerable: true, get: function() {
      return codegen_1.Name;
    } });
    Object.defineProperty(exports, "CodeGen", { enumerable: true, get: function() {
      return codegen_1.CodeGen;
    } });
    var codegen_2 = require_codegen();
    Object.defineProperty(exports, "ValueScope", { enumerable: true, get: function() {
      return codegen_2.ValueScope;
    } });
    Object.defineProperty(exports, "and", { enumerable: true, get: function() {
      return codegen_2.and;
    } });
    Object.defineProperty(exports, "or", { enumerable: true, get: function() {
      return codegen_2.or;
    } });
    Object.defineProperty(exports, "not", { enumerable: true, get: function() {
      return codegen_2.not;
    } });
    var validation_error_1 = require_validation_error();
    var ref_error_1 = require_ref_error();
    var rules_1 = require_rules();
    var compile_1 = require_compile();
    var codegen_3 = require_codegen();
    var resolve_1 = require_resolve();
    var dataType_1 = require_dataType();
    var util_1 = require_util();
    var $dataRefSchema = require_data();
    var uri_1 = require_uri();
    var defaultRegExp = (str, flags) => new RegExp(str, flags);
    defaultRegExp.code = "new RegExp";
    var META_IGNORE_OPTIONS = ["removeAdditional", "useDefaults", "coerceTypes"];
    var EXT_SCOPE_NAMES = /* @__PURE__ */ new Set([
      "validate",
      "serialize",
      "parse",
      "wrapper",
      "root",
      "schema",
      "keyword",
      "pattern",
      "formats",
      "validate$data",
      "func",
      "obj",
      "emptyObj",
      "Error"
    ]);
    var removedOptions = {
      errorDataPath: "",
      format: "`validateFormats: false` can be used instead.",
      nullable: '"nullable" keyword is supported by default.',
      jsonPointers: "Deprecated jsPropertySyntax can be used instead.",
      extendRefs: "Deprecated ignoreKeywordsWithRef can be used instead.",
      missingRefs: "Pass empty schema with $id that should be ignored to ajv.addSchema.",
      processCode: "Use option `code: {process: (code, schemaEnv: object) => string}`",
      sourceCode: "Use option `code: {source: true}`",
      strictDefaults: "It is default now, see option `strict`.",
      strictKeywords: "It is default now, see option `strict`.",
      uniqueItems: '"uniqueItems" keyword is always validated.',
      unknownFormats: "Disable strict mode or pass `true` to `ajv.addFormat` (or `formats` option).",
      cache: "Map is used as cache, schema object as key.",
      serialize: "Map is used as cache, schema object as key.",
      ajvErrors: "It is default now."
    };
    var deprecatedOptions = {
      ignoreKeywordsWithRef: "",
      jsPropertySyntax: "",
      unicode: '"minLength"/"maxLength" account for unicode characters by default.'
    };
    var MAX_EXPRESSION = 200;
    function requiredOptions(o) {
      var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _0;
      const s = o.strict;
      const _optz = (_a = o.code) === null || _a === void 0 ? void 0 : _a.optimize;
      const optimize = _optz === true || _optz === void 0 ? 1 : _optz || 0;
      const regExp = (_c = (_b = o.code) === null || _b === void 0 ? void 0 : _b.regExp) !== null && _c !== void 0 ? _c : defaultRegExp;
      const uriResolver = (_d = o.uriResolver) !== null && _d !== void 0 ? _d : uri_1.default;
      return {
        strictSchema: (_f = (_e = o.strictSchema) !== null && _e !== void 0 ? _e : s) !== null && _f !== void 0 ? _f : true,
        strictNumbers: (_h = (_g = o.strictNumbers) !== null && _g !== void 0 ? _g : s) !== null && _h !== void 0 ? _h : true,
        strictTypes: (_k = (_j = o.strictTypes) !== null && _j !== void 0 ? _j : s) !== null && _k !== void 0 ? _k : "log",
        strictTuples: (_m = (_l = o.strictTuples) !== null && _l !== void 0 ? _l : s) !== null && _m !== void 0 ? _m : "log",
        strictRequired: (_p = (_o = o.strictRequired) !== null && _o !== void 0 ? _o : s) !== null && _p !== void 0 ? _p : false,
        code: o.code ? { ...o.code, optimize, regExp } : { optimize, regExp },
        loopRequired: (_q = o.loopRequired) !== null && _q !== void 0 ? _q : MAX_EXPRESSION,
        loopEnum: (_r = o.loopEnum) !== null && _r !== void 0 ? _r : MAX_EXPRESSION,
        meta: (_s = o.meta) !== null && _s !== void 0 ? _s : true,
        messages: (_t = o.messages) !== null && _t !== void 0 ? _t : true,
        inlineRefs: (_u = o.inlineRefs) !== null && _u !== void 0 ? _u : true,
        schemaId: (_v = o.schemaId) !== null && _v !== void 0 ? _v : "$id",
        addUsedSchema: (_w = o.addUsedSchema) !== null && _w !== void 0 ? _w : true,
        validateSchema: (_x = o.validateSchema) !== null && _x !== void 0 ? _x : true,
        validateFormats: (_y = o.validateFormats) !== null && _y !== void 0 ? _y : true,
        unicodeRegExp: (_z = o.unicodeRegExp) !== null && _z !== void 0 ? _z : true,
        int32range: (_0 = o.int32range) !== null && _0 !== void 0 ? _0 : true,
        uriResolver
      };
    }
    var Ajv = class {
      constructor(opts = {}) {
        this.schemas = {};
        this.refs = {};
        this.formats = /* @__PURE__ */ Object.create(null);
        this._compilations = /* @__PURE__ */ new Set();
        this._loading = {};
        this._cache = /* @__PURE__ */ new Map();
        opts = this.opts = { ...opts, ...requiredOptions(opts) };
        const { es5, lines } = this.opts.code;
        this.scope = new codegen_3.ValueScope({ scope: {}, prefixes: EXT_SCOPE_NAMES, es5, lines });
        this.logger = getLogger(opts.logger);
        const formatOpt = opts.validateFormats;
        opts.validateFormats = false;
        this.RULES = (0, rules_1.getRules)();
        checkOptions.call(this, removedOptions, opts, "NOT SUPPORTED");
        checkOptions.call(this, deprecatedOptions, opts, "DEPRECATED", "warn");
        this._metaOpts = getMetaSchemaOptions.call(this);
        if (opts.formats)
          addInitialFormats.call(this);
        this._addVocabularies();
        this._addDefaultMetaSchema();
        if (opts.keywords)
          addInitialKeywords.call(this, opts.keywords);
        if (typeof opts.meta == "object")
          this.addMetaSchema(opts.meta);
        addInitialSchemas.call(this);
        opts.validateFormats = formatOpt;
      }
      _addVocabularies() {
        this.addKeyword("$async");
      }
      _addDefaultMetaSchema() {
        const { $data, meta, schemaId } = this.opts;
        let _dataRefSchema = $dataRefSchema;
        if (schemaId === "id") {
          _dataRefSchema = { ...$dataRefSchema };
          _dataRefSchema.id = _dataRefSchema.$id;
          delete _dataRefSchema.$id;
        }
        if (meta && $data)
          this.addMetaSchema(_dataRefSchema, _dataRefSchema[schemaId], false);
      }
      defaultMeta() {
        const { meta, schemaId } = this.opts;
        return this.opts.defaultMeta = typeof meta == "object" ? meta[schemaId] || meta : void 0;
      }
      validate(schemaKeyRef, data) {
        let v;
        if (typeof schemaKeyRef == "string") {
          v = this.getSchema(schemaKeyRef);
          if (!v)
            throw new Error(`no schema with key or ref "${schemaKeyRef}"`);
        } else {
          v = this.compile(schemaKeyRef);
        }
        const valid = v(data);
        if (!("$async" in v))
          this.errors = v.errors;
        return valid;
      }
      compile(schema, _meta) {
        const sch = this._addSchema(schema, _meta);
        return sch.validate || this._compileSchemaEnv(sch);
      }
      compileAsync(schema, meta) {
        if (typeof this.opts.loadSchema != "function") {
          throw new Error("options.loadSchema should be a function");
        }
        const { loadSchema } = this.opts;
        return runCompileAsync.call(this, schema, meta);
        async function runCompileAsync(_schema, _meta) {
          await loadMetaSchema.call(this, _schema.$schema);
          const sch = this._addSchema(_schema, _meta);
          return sch.validate || _compileAsync.call(this, sch);
        }
        async function loadMetaSchema($ref) {
          if ($ref && !this.getSchema($ref)) {
            await runCompileAsync.call(this, { $ref }, true);
          }
        }
        async function _compileAsync(sch) {
          try {
            return this._compileSchemaEnv(sch);
          } catch (e) {
            if (!(e instanceof ref_error_1.default))
              throw e;
            checkLoaded.call(this, e);
            await loadMissingSchema.call(this, e.missingSchema);
            return _compileAsync.call(this, sch);
          }
        }
        function checkLoaded({ missingSchema: ref, missingRef }) {
          if (this.refs[ref]) {
            throw new Error(`AnySchema ${ref} is loaded but ${missingRef} cannot be resolved`);
          }
        }
        async function loadMissingSchema(ref) {
          const _schema = await _loadSchema.call(this, ref);
          if (!this.refs[ref])
            await loadMetaSchema.call(this, _schema.$schema);
          if (!this.refs[ref])
            this.addSchema(_schema, ref, meta);
        }
        async function _loadSchema(ref) {
          const p = this._loading[ref];
          if (p)
            return p;
          try {
            return await (this._loading[ref] = loadSchema(ref));
          } finally {
            delete this._loading[ref];
          }
        }
      }
      // Adds schema to the instance
      addSchema(schema, key, _meta, _validateSchema = this.opts.validateSchema) {
        if (Array.isArray(schema)) {
          for (const sch of schema)
            this.addSchema(sch, void 0, _meta, _validateSchema);
          return this;
        }
        let id;
        if (typeof schema === "object") {
          const { schemaId } = this.opts;
          id = schema[schemaId];
          if (id !== void 0 && typeof id != "string") {
            throw new Error(`schema ${schemaId} must be string`);
          }
        }
        key = (0, resolve_1.normalizeId)(key || id);
        this._checkUnique(key);
        this.schemas[key] = this._addSchema(schema, _meta, key, _validateSchema, true);
        return this;
      }
      // Add schema that will be used to validate other schemas
      // options in META_IGNORE_OPTIONS are alway set to false
      addMetaSchema(schema, key, _validateSchema = this.opts.validateSchema) {
        this.addSchema(schema, key, true, _validateSchema);
        return this;
      }
      //  Validate schema against its meta-schema
      validateSchema(schema, throwOrLogError) {
        if (typeof schema == "boolean")
          return true;
        let $schema;
        $schema = schema.$schema;
        if ($schema !== void 0 && typeof $schema != "string") {
          throw new Error("$schema must be a string");
        }
        $schema = $schema || this.opts.defaultMeta || this.defaultMeta();
        if (!$schema) {
          this.logger.warn("meta-schema not available");
          this.errors = null;
          return true;
        }
        const valid = this.validate($schema, schema);
        if (!valid && throwOrLogError) {
          const message = "schema is invalid: " + this.errorsText();
          if (this.opts.validateSchema === "log")
            this.logger.error(message);
          else
            throw new Error(message);
        }
        return valid;
      }
      // Get compiled schema by `key` or `ref`.
      // (`key` that was passed to `addSchema` or full schema reference - `schema.$id` or resolved id)
      getSchema(keyRef) {
        let sch;
        while (typeof (sch = getSchEnv.call(this, keyRef)) == "string")
          keyRef = sch;
        if (sch === void 0) {
          const { schemaId } = this.opts;
          const root = new compile_1.SchemaEnv({ schema: {}, schemaId });
          sch = compile_1.resolveSchema.call(this, root, keyRef);
          if (!sch)
            return;
          this.refs[keyRef] = sch;
        }
        return sch.validate || this._compileSchemaEnv(sch);
      }
      // Remove cached schema(s).
      // If no parameter is passed all schemas but meta-schemas are removed.
      // If RegExp is passed all schemas with key/id matching pattern but meta-schemas are removed.
      // Even if schema is referenced by other schemas it still can be removed as other schemas have local references.
      removeSchema(schemaKeyRef) {
        if (schemaKeyRef instanceof RegExp) {
          this._removeAllSchemas(this.schemas, schemaKeyRef);
          this._removeAllSchemas(this.refs, schemaKeyRef);
          return this;
        }
        switch (typeof schemaKeyRef) {
          case "undefined":
            this._removeAllSchemas(this.schemas);
            this._removeAllSchemas(this.refs);
            this._cache.clear();
            return this;
          case "string": {
            const sch = getSchEnv.call(this, schemaKeyRef);
            if (typeof sch == "object")
              this._cache.delete(sch.schema);
            delete this.schemas[schemaKeyRef];
            delete this.refs[schemaKeyRef];
            return this;
          }
          case "object": {
            const cacheKey = schemaKeyRef;
            this._cache.delete(cacheKey);
            let id = schemaKeyRef[this.opts.schemaId];
            if (id) {
              id = (0, resolve_1.normalizeId)(id);
              delete this.schemas[id];
              delete this.refs[id];
            }
            return this;
          }
          default:
            throw new Error("ajv.removeSchema: invalid parameter");
        }
      }
      // add "vocabulary" - a collection of keywords
      addVocabulary(definitions) {
        for (const def of definitions)
          this.addKeyword(def);
        return this;
      }
      addKeyword(kwdOrDef, def) {
        let keyword;
        if (typeof kwdOrDef == "string") {
          keyword = kwdOrDef;
          if (typeof def == "object") {
            this.logger.warn("these parameters are deprecated, see docs for addKeyword");
            def.keyword = keyword;
          }
        } else if (typeof kwdOrDef == "object" && def === void 0) {
          def = kwdOrDef;
          keyword = def.keyword;
          if (Array.isArray(keyword) && !keyword.length) {
            throw new Error("addKeywords: keyword must be string or non-empty array");
          }
        } else {
          throw new Error("invalid addKeywords parameters");
        }
        checkKeyword.call(this, keyword, def);
        if (!def) {
          (0, util_1.eachItem)(keyword, (kwd) => addRule.call(this, kwd));
          return this;
        }
        keywordMetaschema.call(this, def);
        const definition = {
          ...def,
          type: (0, dataType_1.getJSONTypes)(def.type),
          schemaType: (0, dataType_1.getJSONTypes)(def.schemaType)
        };
        (0, util_1.eachItem)(keyword, definition.type.length === 0 ? (k) => addRule.call(this, k, definition) : (k) => definition.type.forEach((t) => addRule.call(this, k, definition, t)));
        return this;
      }
      getKeyword(keyword) {
        const rule = this.RULES.all[keyword];
        return typeof rule == "object" ? rule.definition : !!rule;
      }
      // Remove keyword
      removeKeyword(keyword) {
        const { RULES: RULES2 } = this;
        delete RULES2.keywords[keyword];
        delete RULES2.all[keyword];
        for (const group of RULES2.rules) {
          const i = group.rules.findIndex((rule) => rule.keyword === keyword);
          if (i >= 0)
            group.rules.splice(i, 1);
        }
        return this;
      }
      // Add format
      addFormat(name, format) {
        if (typeof format == "string")
          format = new RegExp(format);
        this.formats[name] = format;
        return this;
      }
      errorsText(errors = this.errors, { separator = ", ", dataVar = "data" } = {}) {
        if (!errors || errors.length === 0)
          return "No errors";
        return errors.map((e) => `${dataVar}${e.instancePath} ${e.message}`).reduce((text, msg) => text + separator + msg);
      }
      $dataMetaSchema(metaSchema, keywordsJsonPointers) {
        const rules = this.RULES.all;
        metaSchema = JSON.parse(JSON.stringify(metaSchema));
        for (const jsonPointer of keywordsJsonPointers) {
          const segments = jsonPointer.split("/").slice(1);
          let keywords = metaSchema;
          for (const seg of segments)
            keywords = keywords[seg];
          for (const key in rules) {
            const rule = rules[key];
            if (typeof rule != "object")
              continue;
            const { $data } = rule.definition;
            const schema = keywords[key];
            if ($data && schema)
              keywords[key] = schemaOrData(schema);
          }
        }
        return metaSchema;
      }
      _removeAllSchemas(schemas, regex) {
        for (const keyRef in schemas) {
          const sch = schemas[keyRef];
          if (!regex || regex.test(keyRef)) {
            if (typeof sch == "string") {
              delete schemas[keyRef];
            } else if (sch && !sch.meta) {
              this._cache.delete(sch.schema);
              delete schemas[keyRef];
            }
          }
        }
      }
      _addSchema(schema, meta, baseId, validateSchema = this.opts.validateSchema, addSchema = this.opts.addUsedSchema) {
        let id;
        const { schemaId } = this.opts;
        if (typeof schema == "object") {
          id = schema[schemaId];
        } else {
          if (this.opts.jtd)
            throw new Error("schema must be object");
          else if (typeof schema != "boolean")
            throw new Error("schema must be object or boolean");
        }
        let sch = this._cache.get(schema);
        if (sch !== void 0)
          return sch;
        baseId = (0, resolve_1.normalizeId)(id || baseId);
        const localRefs = resolve_1.getSchemaRefs.call(this, schema, baseId);
        sch = new compile_1.SchemaEnv({ schema, schemaId, meta, baseId, localRefs });
        this._cache.set(sch.schema, sch);
        if (addSchema && !baseId.startsWith("#")) {
          if (baseId)
            this._checkUnique(baseId);
          this.refs[baseId] = sch;
        }
        if (validateSchema)
          this.validateSchema(schema, true);
        return sch;
      }
      _checkUnique(id) {
        if (this.schemas[id] || this.refs[id]) {
          throw new Error(`schema with key or id "${id}" already exists`);
        }
      }
      _compileSchemaEnv(sch) {
        if (sch.meta)
          this._compileMetaSchema(sch);
        else
          compile_1.compileSchema.call(this, sch);
        if (!sch.validate)
          throw new Error("ajv implementation error");
        return sch.validate;
      }
      _compileMetaSchema(sch) {
        const currentOpts = this.opts;
        this.opts = this._metaOpts;
        try {
          compile_1.compileSchema.call(this, sch);
        } finally {
          this.opts = currentOpts;
        }
      }
    };
    Ajv.ValidationError = validation_error_1.default;
    Ajv.MissingRefError = ref_error_1.default;
    exports.default = Ajv;
    function checkOptions(checkOpts, options, msg, log = "error") {
      for (const key in checkOpts) {
        const opt = key;
        if (opt in options)
          this.logger[log](`${msg}: option ${key}. ${checkOpts[opt]}`);
      }
    }
    function getSchEnv(keyRef) {
      keyRef = (0, resolve_1.normalizeId)(keyRef);
      return this.schemas[keyRef] || this.refs[keyRef];
    }
    function addInitialSchemas() {
      const optsSchemas = this.opts.schemas;
      if (!optsSchemas)
        return;
      if (Array.isArray(optsSchemas))
        this.addSchema(optsSchemas);
      else
        for (const key in optsSchemas)
          this.addSchema(optsSchemas[key], key);
    }
    function addInitialFormats() {
      for (const name in this.opts.formats) {
        const format = this.opts.formats[name];
        if (format)
          this.addFormat(name, format);
      }
    }
    function addInitialKeywords(defs) {
      if (Array.isArray(defs)) {
        this.addVocabulary(defs);
        return;
      }
      this.logger.warn("keywords option as map is deprecated, pass array");
      for (const keyword in defs) {
        const def = defs[keyword];
        if (!def.keyword)
          def.keyword = keyword;
        this.addKeyword(def);
      }
    }
    function getMetaSchemaOptions() {
      const metaOpts = { ...this.opts };
      for (const opt of META_IGNORE_OPTIONS)
        delete metaOpts[opt];
      return metaOpts;
    }
    var noLogs = { log() {
    }, warn() {
    }, error() {
    } };
    function getLogger(logger) {
      if (logger === false)
        return noLogs;
      if (logger === void 0)
        return console;
      if (logger.log && logger.warn && logger.error)
        return logger;
      throw new Error("logger must implement log, warn and error methods");
    }
    var KEYWORD_NAME = /^[a-z_$][a-z0-9_$:-]*$/i;
    function checkKeyword(keyword, def) {
      const { RULES: RULES2 } = this;
      (0, util_1.eachItem)(keyword, (kwd) => {
        if (RULES2.keywords[kwd])
          throw new Error(`Keyword ${kwd} is already defined`);
        if (!KEYWORD_NAME.test(kwd))
          throw new Error(`Keyword ${kwd} has invalid name`);
      });
      if (!def)
        return;
      if (def.$data && !("code" in def || "validate" in def)) {
        throw new Error('$data keyword must have "code" or "validate" function');
      }
    }
    function addRule(keyword, definition, dataType) {
      var _a;
      const post = definition === null || definition === void 0 ? void 0 : definition.post;
      if (dataType && post)
        throw new Error('keyword with "post" flag cannot have "type"');
      const { RULES: RULES2 } = this;
      let ruleGroup = post ? RULES2.post : RULES2.rules.find(({ type: t }) => t === dataType);
      if (!ruleGroup) {
        ruleGroup = { type: dataType, rules: [] };
        RULES2.rules.push(ruleGroup);
      }
      RULES2.keywords[keyword] = true;
      if (!definition)
        return;
      const rule = {
        keyword,
        definition: {
          ...definition,
          type: (0, dataType_1.getJSONTypes)(definition.type),
          schemaType: (0, dataType_1.getJSONTypes)(definition.schemaType)
        }
      };
      if (definition.before)
        addBeforeRule.call(this, ruleGroup, rule, definition.before);
      else
        ruleGroup.rules.push(rule);
      RULES2.all[keyword] = rule;
      (_a = definition.implements) === null || _a === void 0 ? void 0 : _a.forEach((kwd) => this.addKeyword(kwd));
    }
    function addBeforeRule(ruleGroup, rule, before) {
      const i = ruleGroup.rules.findIndex((_rule) => _rule.keyword === before);
      if (i >= 0) {
        ruleGroup.rules.splice(i, 0, rule);
      } else {
        ruleGroup.rules.push(rule);
        this.logger.warn(`rule ${before} is not defined`);
      }
    }
    function keywordMetaschema(def) {
      let { metaSchema } = def;
      if (metaSchema === void 0)
        return;
      if (def.$data && this.opts.$data)
        metaSchema = schemaOrData(metaSchema);
      def.validateSchema = this.compile(metaSchema, true);
    }
    var $dataRef = {
      $ref: "https://raw.githubusercontent.com/ajv-validator/ajv/master/lib/refs/data.json#"
    };
    function schemaOrData(schema) {
      return { anyOf: [schema, $dataRef] };
    }
  }
});

// node_modules/ajv/dist/vocabularies/core/id.js
var require_id = __commonJS({
  "node_modules/ajv/dist/vocabularies/core/id.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var def = {
      keyword: "id",
      code() {
        throw new Error('NOT SUPPORTED: keyword "id", use "$id" for schema ID');
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/core/ref.js
var require_ref = __commonJS({
  "node_modules/ajv/dist/vocabularies/core/ref.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.callRef = exports.getValidate = void 0;
    var ref_error_1 = require_ref_error();
    var code_1 = require_code2();
    var codegen_1 = require_codegen();
    var names_1 = require_names();
    var compile_1 = require_compile();
    var util_1 = require_util();
    var def = {
      keyword: "$ref",
      schemaType: "string",
      code(cxt) {
        const { gen, schema: $ref, it } = cxt;
        const { baseId, schemaEnv: env, validateName, opts, self } = it;
        const { root } = env;
        if (($ref === "#" || $ref === "#/") && baseId === root.baseId)
          return callRootRef();
        const schOrEnv = compile_1.resolveRef.call(self, root, baseId, $ref);
        if (schOrEnv === void 0)
          throw new ref_error_1.default(it.opts.uriResolver, baseId, $ref);
        if (schOrEnv instanceof compile_1.SchemaEnv)
          return callValidate(schOrEnv);
        return inlineRefSchema(schOrEnv);
        function callRootRef() {
          if (env === root)
            return callRef(cxt, validateName, env, env.$async);
          const rootName = gen.scopeValue("root", { ref: root });
          return callRef(cxt, (0, codegen_1._)`${rootName}.validate`, root, root.$async);
        }
        function callValidate(sch) {
          const v = getValidate(cxt, sch);
          callRef(cxt, v, sch, sch.$async);
        }
        function inlineRefSchema(sch) {
          const schName = gen.scopeValue("schema", opts.code.source === true ? { ref: sch, code: (0, codegen_1.stringify)(sch) } : { ref: sch });
          const valid = gen.name("valid");
          const schCxt = cxt.subschema({
            schema: sch,
            dataTypes: [],
            schemaPath: codegen_1.nil,
            topSchemaRef: schName,
            errSchemaPath: $ref
          }, valid);
          cxt.mergeEvaluated(schCxt);
          cxt.ok(valid);
        }
      }
    };
    function getValidate(cxt, sch) {
      const { gen } = cxt;
      return sch.validate ? gen.scopeValue("validate", { ref: sch.validate }) : (0, codegen_1._)`${gen.scopeValue("wrapper", { ref: sch })}.validate`;
    }
    exports.getValidate = getValidate;
    function callRef(cxt, v, sch, $async) {
      const { gen, it } = cxt;
      const { allErrors, schemaEnv: env, opts } = it;
      const passCxt = opts.passContext ? names_1.default.this : codegen_1.nil;
      if ($async)
        callAsyncRef();
      else
        callSyncRef();
      function callAsyncRef() {
        if (!env.$async)
          throw new Error("async schema referenced by sync schema");
        const valid = gen.let("valid");
        gen.try(() => {
          gen.code((0, codegen_1._)`await ${(0, code_1.callValidateCode)(cxt, v, passCxt)}`);
          addEvaluatedFrom(v);
          if (!allErrors)
            gen.assign(valid, true);
        }, (e) => {
          gen.if((0, codegen_1._)`!(${e} instanceof ${it.ValidationError})`, () => gen.throw(e));
          addErrorsFrom(e);
          if (!allErrors)
            gen.assign(valid, false);
        });
        cxt.ok(valid);
      }
      function callSyncRef() {
        cxt.result((0, code_1.callValidateCode)(cxt, v, passCxt), () => addEvaluatedFrom(v), () => addErrorsFrom(v));
      }
      function addErrorsFrom(source) {
        const errs = (0, codegen_1._)`${source}.errors`;
        gen.assign(names_1.default.vErrors, (0, codegen_1._)`${names_1.default.vErrors} === null ? ${errs} : ${names_1.default.vErrors}.concat(${errs})`);
        gen.assign(names_1.default.errors, (0, codegen_1._)`${names_1.default.vErrors}.length`);
      }
      function addEvaluatedFrom(source) {
        var _a;
        if (!it.opts.unevaluated)
          return;
        const schEvaluated = (_a = sch === null || sch === void 0 ? void 0 : sch.validate) === null || _a === void 0 ? void 0 : _a.evaluated;
        if (it.props !== true) {
          if (schEvaluated && !schEvaluated.dynamicProps) {
            if (schEvaluated.props !== void 0) {
              it.props = util_1.mergeEvaluated.props(gen, schEvaluated.props, it.props);
            }
          } else {
            const props = gen.var("props", (0, codegen_1._)`${source}.evaluated.props`);
            it.props = util_1.mergeEvaluated.props(gen, props, it.props, codegen_1.Name);
          }
        }
        if (it.items !== true) {
          if (schEvaluated && !schEvaluated.dynamicItems) {
            if (schEvaluated.items !== void 0) {
              it.items = util_1.mergeEvaluated.items(gen, schEvaluated.items, it.items);
            }
          } else {
            const items = gen.var("items", (0, codegen_1._)`${source}.evaluated.items`);
            it.items = util_1.mergeEvaluated.items(gen, items, it.items, codegen_1.Name);
          }
        }
      }
    }
    exports.callRef = callRef;
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/core/index.js
var require_core2 = __commonJS({
  "node_modules/ajv/dist/vocabularies/core/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var id_1 = require_id();
    var ref_1 = require_ref();
    var core = [
      "$schema",
      "$id",
      "$defs",
      "$vocabulary",
      { keyword: "$comment" },
      "definitions",
      id_1.default,
      ref_1.default
    ];
    exports.default = core;
  }
});

// node_modules/ajv/dist/vocabularies/validation/limitNumber.js
var require_limitNumber = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/limitNumber.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var ops = codegen_1.operators;
    var KWDs = {
      maximum: { okStr: "<=", ok: ops.LTE, fail: ops.GT },
      minimum: { okStr: ">=", ok: ops.GTE, fail: ops.LT },
      exclusiveMaximum: { okStr: "<", ok: ops.LT, fail: ops.GTE },
      exclusiveMinimum: { okStr: ">", ok: ops.GT, fail: ops.LTE }
    };
    var error = {
      message: ({ keyword, schemaCode }) => (0, codegen_1.str)`must be ${KWDs[keyword].okStr} ${schemaCode}`,
      params: ({ keyword, schemaCode }) => (0, codegen_1._)`{comparison: ${KWDs[keyword].okStr}, limit: ${schemaCode}}`
    };
    var def = {
      keyword: Object.keys(KWDs),
      type: "number",
      schemaType: "number",
      $data: true,
      error,
      code(cxt) {
        const { keyword, data, schemaCode } = cxt;
        cxt.fail$data((0, codegen_1._)`${data} ${KWDs[keyword].fail} ${schemaCode} || isNaN(${data})`);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/multipleOf.js
var require_multipleOf = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/multipleOf.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var error = {
      message: ({ schemaCode }) => (0, codegen_1.str)`must be multiple of ${schemaCode}`,
      params: ({ schemaCode }) => (0, codegen_1._)`{multipleOf: ${schemaCode}}`
    };
    var def = {
      keyword: "multipleOf",
      type: "number",
      schemaType: "number",
      $data: true,
      error,
      code(cxt) {
        const { gen, data, schemaCode, it } = cxt;
        const prec = it.opts.multipleOfPrecision;
        const res = gen.let("res");
        const invalid = prec ? (0, codegen_1._)`Math.abs(Math.round(${res}) - ${res}) > 1e-${prec}` : (0, codegen_1._)`${res} !== parseInt(${res})`;
        cxt.fail$data((0, codegen_1._)`(${schemaCode} === 0 || (${res} = ${data}/${schemaCode}, ${invalid}))`);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/runtime/ucs2length.js
var require_ucs2length = __commonJS({
  "node_modules/ajv/dist/runtime/ucs2length.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    function ucs2length(str) {
      const len = str.length;
      let length = 0;
      let pos = 0;
      let value;
      while (pos < len) {
        length++;
        value = str.charCodeAt(pos++);
        if (value >= 55296 && value <= 56319 && pos < len) {
          value = str.charCodeAt(pos);
          if ((value & 64512) === 56320)
            pos++;
        }
      }
      return length;
    }
    exports.default = ucs2length;
    ucs2length.code = 'require("ajv/dist/runtime/ucs2length").default';
  }
});

// node_modules/ajv/dist/vocabularies/validation/limitLength.js
var require_limitLength = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/limitLength.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var ucs2length_1 = require_ucs2length();
    var error = {
      message({ keyword, schemaCode }) {
        const comp = keyword === "maxLength" ? "more" : "fewer";
        return (0, codegen_1.str)`must NOT have ${comp} than ${schemaCode} characters`;
      },
      params: ({ schemaCode }) => (0, codegen_1._)`{limit: ${schemaCode}}`
    };
    var def = {
      keyword: ["maxLength", "minLength"],
      type: "string",
      schemaType: "number",
      $data: true,
      error,
      code(cxt) {
        const { keyword, data, schemaCode, it } = cxt;
        const op = keyword === "maxLength" ? codegen_1.operators.GT : codegen_1.operators.LT;
        const len = it.opts.unicode === false ? (0, codegen_1._)`${data}.length` : (0, codegen_1._)`${(0, util_1.useFunc)(cxt.gen, ucs2length_1.default)}(${data})`;
        cxt.fail$data((0, codegen_1._)`${len} ${op} ${schemaCode}`);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/pattern.js
var require_pattern = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/pattern.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var code_1 = require_code2();
    var util_1 = require_util();
    var codegen_1 = require_codegen();
    var error = {
      message: ({ schemaCode }) => (0, codegen_1.str)`must match pattern "${schemaCode}"`,
      params: ({ schemaCode }) => (0, codegen_1._)`{pattern: ${schemaCode}}`
    };
    var def = {
      keyword: "pattern",
      type: "string",
      schemaType: "string",
      $data: true,
      error,
      code(cxt) {
        const { gen, data, $data, schema, schemaCode, it } = cxt;
        const u = it.opts.unicodeRegExp ? "u" : "";
        if ($data) {
          const { regExp } = it.opts.code;
          const regExpCode = regExp.code === "new RegExp" ? (0, codegen_1._)`new RegExp` : (0, util_1.useFunc)(gen, regExp);
          const valid = gen.let("valid");
          gen.try(() => gen.assign(valid, (0, codegen_1._)`${regExpCode}(${schemaCode}, ${u}).test(${data})`), () => gen.assign(valid, false));
          cxt.fail$data((0, codegen_1._)`!${valid}`);
        } else {
          const regExp = (0, code_1.usePattern)(cxt, schema);
          cxt.fail$data((0, codegen_1._)`!${regExp}.test(${data})`);
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/limitProperties.js
var require_limitProperties = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/limitProperties.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var error = {
      message({ keyword, schemaCode }) {
        const comp = keyword === "maxProperties" ? "more" : "fewer";
        return (0, codegen_1.str)`must NOT have ${comp} than ${schemaCode} properties`;
      },
      params: ({ schemaCode }) => (0, codegen_1._)`{limit: ${schemaCode}}`
    };
    var def = {
      keyword: ["maxProperties", "minProperties"],
      type: "object",
      schemaType: "number",
      $data: true,
      error,
      code(cxt) {
        const { keyword, data, schemaCode } = cxt;
        const op = keyword === "maxProperties" ? codegen_1.operators.GT : codegen_1.operators.LT;
        cxt.fail$data((0, codegen_1._)`Object.keys(${data}).length ${op} ${schemaCode}`);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/required.js
var require_required = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/required.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var code_1 = require_code2();
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var error = {
      message: ({ params: { missingProperty } }) => (0, codegen_1.str)`must have required property '${missingProperty}'`,
      params: ({ params: { missingProperty } }) => (0, codegen_1._)`{missingProperty: ${missingProperty}}`
    };
    var def = {
      keyword: "required",
      type: "object",
      schemaType: "array",
      $data: true,
      error,
      code(cxt) {
        const { gen, schema, schemaCode, data, $data, it } = cxt;
        const { opts } = it;
        if (!$data && schema.length === 0)
          return;
        const useLoop = schema.length >= opts.loopRequired;
        if (it.allErrors)
          allErrorsMode();
        else
          exitOnErrorMode();
        if (opts.strictRequired) {
          const props = cxt.parentSchema.properties;
          const { definedProperties } = cxt.it;
          for (const requiredKey of schema) {
            if ((props === null || props === void 0 ? void 0 : props[requiredKey]) === void 0 && !definedProperties.has(requiredKey)) {
              const schemaPath = it.schemaEnv.baseId + it.errSchemaPath;
              const msg = `required property "${requiredKey}" is not defined at "${schemaPath}" (strictRequired)`;
              (0, util_1.checkStrictMode)(it, msg, it.opts.strictRequired);
            }
          }
        }
        function allErrorsMode() {
          if (useLoop || $data) {
            cxt.block$data(codegen_1.nil, loopAllRequired);
          } else {
            for (const prop of schema) {
              (0, code_1.checkReportMissingProp)(cxt, prop);
            }
          }
        }
        function exitOnErrorMode() {
          const missing = gen.let("missing");
          if (useLoop || $data) {
            const valid = gen.let("valid", true);
            cxt.block$data(valid, () => loopUntilMissing(missing, valid));
            cxt.ok(valid);
          } else {
            gen.if((0, code_1.checkMissingProp)(cxt, schema, missing));
            (0, code_1.reportMissingProp)(cxt, missing);
            gen.else();
          }
        }
        function loopAllRequired() {
          gen.forOf("prop", schemaCode, (prop) => {
            cxt.setParams({ missingProperty: prop });
            gen.if((0, code_1.noPropertyInData)(gen, data, prop, opts.ownProperties), () => cxt.error());
          });
        }
        function loopUntilMissing(missing, valid) {
          cxt.setParams({ missingProperty: missing });
          gen.forOf(missing, schemaCode, () => {
            gen.assign(valid, (0, code_1.propertyInData)(gen, data, missing, opts.ownProperties));
            gen.if((0, codegen_1.not)(valid), () => {
              cxt.error();
              gen.break();
            });
          }, codegen_1.nil);
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/limitItems.js
var require_limitItems = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/limitItems.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var error = {
      message({ keyword, schemaCode }) {
        const comp = keyword === "maxItems" ? "more" : "fewer";
        return (0, codegen_1.str)`must NOT have ${comp} than ${schemaCode} items`;
      },
      params: ({ schemaCode }) => (0, codegen_1._)`{limit: ${schemaCode}}`
    };
    var def = {
      keyword: ["maxItems", "minItems"],
      type: "array",
      schemaType: "number",
      $data: true,
      error,
      code(cxt) {
        const { keyword, data, schemaCode } = cxt;
        const op = keyword === "maxItems" ? codegen_1.operators.GT : codegen_1.operators.LT;
        cxt.fail$data((0, codegen_1._)`${data}.length ${op} ${schemaCode}`);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/runtime/equal.js
var require_equal = __commonJS({
  "node_modules/ajv/dist/runtime/equal.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var equal = require_fast_deep_equal();
    equal.code = 'require("ajv/dist/runtime/equal").default';
    exports.default = equal;
  }
});

// node_modules/ajv/dist/vocabularies/validation/uniqueItems.js
var require_uniqueItems = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/uniqueItems.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var dataType_1 = require_dataType();
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var equal_1 = require_equal();
    var error = {
      message: ({ params: { i, j } }) => (0, codegen_1.str)`must NOT have duplicate items (items ## ${j} and ${i} are identical)`,
      params: ({ params: { i, j } }) => (0, codegen_1._)`{i: ${i}, j: ${j}}`
    };
    var def = {
      keyword: "uniqueItems",
      type: "array",
      schemaType: "boolean",
      $data: true,
      error,
      code(cxt) {
        const { gen, data, $data, schema, parentSchema, schemaCode, it } = cxt;
        if (!$data && !schema)
          return;
        const valid = gen.let("valid");
        const itemTypes = parentSchema.items ? (0, dataType_1.getSchemaTypes)(parentSchema.items) : [];
        cxt.block$data(valid, validateUniqueItems, (0, codegen_1._)`${schemaCode} === false`);
        cxt.ok(valid);
        function validateUniqueItems() {
          const i = gen.let("i", (0, codegen_1._)`${data}.length`);
          const j = gen.let("j");
          cxt.setParams({ i, j });
          gen.assign(valid, true);
          gen.if((0, codegen_1._)`${i} > 1`, () => (canOptimize() ? loopN : loopN2)(i, j));
        }
        function canOptimize() {
          return itemTypes.length > 0 && !itemTypes.some((t) => t === "object" || t === "array");
        }
        function loopN(i, j) {
          const item = gen.name("item");
          const wrongType = (0, dataType_1.checkDataTypes)(itemTypes, item, it.opts.strictNumbers, dataType_1.DataType.Wrong);
          const indices = gen.const("indices", itemTypes.includes("string") ? (0, util_1.emptyObj)(gen) : (0, codegen_1._)`{}`);
          gen.for((0, codegen_1._)`;${i}--;`, () => {
            gen.let(item, (0, codegen_1._)`${data}[${i}]`);
            gen.if(wrongType, (0, codegen_1._)`continue`);
            if (itemTypes.length > 1)
              gen.if((0, codegen_1._)`typeof ${item} == "string"`, (0, codegen_1._)`${item} += "_"`);
            gen.if((0, codegen_1._)`typeof ${indices}[${item}] == "number"`, () => {
              gen.assign(j, (0, codegen_1._)`${indices}[${item}]`);
              cxt.error();
              gen.assign(valid, false).break();
            }).code((0, codegen_1._)`${indices}[${item}] = ${i}`);
          });
        }
        function loopN2(i, j) {
          const eql = (0, util_1.useFunc)(gen, equal_1.default);
          const outer = gen.name("outer");
          gen.label(outer).for((0, codegen_1._)`;${i}--;`, () => gen.for((0, codegen_1._)`${j} = ${i}; ${j}--;`, () => gen.if((0, codegen_1._)`${eql}(${data}[${i}], ${data}[${j}])`, () => {
            cxt.error();
            gen.assign(valid, false).break(outer);
          })));
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/const.js
var require_const = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/const.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var equal_1 = require_equal();
    var error = {
      message: "must be equal to constant",
      params: ({ schemaCode }) => (0, codegen_1._)`{allowedValue: ${schemaCode}}`
    };
    var def = {
      keyword: "const",
      $data: true,
      error,
      code(cxt) {
        const { gen, data, $data, schemaCode, schema } = cxt;
        if ($data || schema && typeof schema == "object") {
          cxt.fail$data((0, codegen_1._)`!${(0, util_1.useFunc)(gen, equal_1.default)}(${data}, ${schemaCode})`);
        } else {
          cxt.fail((0, codegen_1._)`${schema} !== ${data}`);
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/enum.js
var require_enum = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/enum.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var equal_1 = require_equal();
    var error = {
      message: "must be equal to one of the allowed values",
      params: ({ schemaCode }) => (0, codegen_1._)`{allowedValues: ${schemaCode}}`
    };
    var def = {
      keyword: "enum",
      schemaType: "array",
      $data: true,
      error,
      code(cxt) {
        const { gen, data, $data, schema, schemaCode, it } = cxt;
        if (!$data && schema.length === 0)
          throw new Error("enum must have non-empty array");
        const useLoop = schema.length >= it.opts.loopEnum;
        let eql;
        const getEql = () => eql !== null && eql !== void 0 ? eql : eql = (0, util_1.useFunc)(gen, equal_1.default);
        let valid;
        if (useLoop || $data) {
          valid = gen.let("valid");
          cxt.block$data(valid, loopEnum);
        } else {
          if (!Array.isArray(schema))
            throw new Error("ajv implementation error");
          const vSchema = gen.const("vSchema", schemaCode);
          valid = (0, codegen_1.or)(...schema.map((_x, i) => equalCode(vSchema, i)));
        }
        cxt.pass(valid);
        function loopEnum() {
          gen.assign(valid, false);
          gen.forOf("v", schemaCode, (v) => gen.if((0, codegen_1._)`${getEql()}(${data}, ${v})`, () => gen.assign(valid, true).break()));
        }
        function equalCode(vSchema, i) {
          const sch = schema[i];
          return typeof sch === "object" && sch !== null ? (0, codegen_1._)`${getEql()}(${data}, ${vSchema}[${i}])` : (0, codegen_1._)`${data} === ${sch}`;
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/index.js
var require_validation = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var limitNumber_1 = require_limitNumber();
    var multipleOf_1 = require_multipleOf();
    var limitLength_1 = require_limitLength();
    var pattern_1 = require_pattern();
    var limitProperties_1 = require_limitProperties();
    var required_1 = require_required();
    var limitItems_1 = require_limitItems();
    var uniqueItems_1 = require_uniqueItems();
    var const_1 = require_const();
    var enum_1 = require_enum();
    var validation = [
      // number
      limitNumber_1.default,
      multipleOf_1.default,
      // string
      limitLength_1.default,
      pattern_1.default,
      // object
      limitProperties_1.default,
      required_1.default,
      // array
      limitItems_1.default,
      uniqueItems_1.default,
      // any
      { keyword: "type", schemaType: ["string", "array"] },
      { keyword: "nullable", schemaType: "boolean" },
      const_1.default,
      enum_1.default
    ];
    exports.default = validation;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/additionalItems.js
var require_additionalItems = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/additionalItems.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.validateAdditionalItems = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var error = {
      message: ({ params: { len } }) => (0, codegen_1.str)`must NOT have more than ${len} items`,
      params: ({ params: { len } }) => (0, codegen_1._)`{limit: ${len}}`
    };
    var def = {
      keyword: "additionalItems",
      type: "array",
      schemaType: ["boolean", "object"],
      before: "uniqueItems",
      error,
      code(cxt) {
        const { parentSchema, it } = cxt;
        const { items } = parentSchema;
        if (!Array.isArray(items)) {
          (0, util_1.checkStrictMode)(it, '"additionalItems" is ignored when "items" is not an array of schemas');
          return;
        }
        validateAdditionalItems(cxt, items);
      }
    };
    function validateAdditionalItems(cxt, items) {
      const { gen, schema, data, keyword, it } = cxt;
      it.items = true;
      const len = gen.const("len", (0, codegen_1._)`${data}.length`);
      if (schema === false) {
        cxt.setParams({ len: items.length });
        cxt.pass((0, codegen_1._)`${len} <= ${items.length}`);
      } else if (typeof schema == "object" && !(0, util_1.alwaysValidSchema)(it, schema)) {
        const valid = gen.var("valid", (0, codegen_1._)`${len} <= ${items.length}`);
        gen.if((0, codegen_1.not)(valid), () => validateItems(valid));
        cxt.ok(valid);
      }
      function validateItems(valid) {
        gen.forRange("i", items.length, len, (i) => {
          cxt.subschema({ keyword, dataProp: i, dataPropType: util_1.Type.Num }, valid);
          if (!it.allErrors)
            gen.if((0, codegen_1.not)(valid), () => gen.break());
        });
      }
    }
    exports.validateAdditionalItems = validateAdditionalItems;
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/items.js
var require_items = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/items.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.validateTuple = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var code_1 = require_code2();
    var def = {
      keyword: "items",
      type: "array",
      schemaType: ["object", "array", "boolean"],
      before: "uniqueItems",
      code(cxt) {
        const { schema, it } = cxt;
        if (Array.isArray(schema))
          return validateTuple2(cxt, "additionalItems", schema);
        it.items = true;
        if ((0, util_1.alwaysValidSchema)(it, schema))
          return;
        cxt.ok((0, code_1.validateArray)(cxt));
      }
    };
    function validateTuple2(cxt, extraItems, schArr = cxt.schema) {
      const { gen, parentSchema, data, keyword, it } = cxt;
      checkStrictTuple(parentSchema);
      if (it.opts.unevaluated && schArr.length && it.items !== true) {
        it.items = util_1.mergeEvaluated.items(gen, schArr.length, it.items);
      }
      const valid = gen.name("valid");
      const len = gen.const("len", (0, codegen_1._)`${data}.length`);
      schArr.forEach((sch, i) => {
        if ((0, util_1.alwaysValidSchema)(it, sch))
          return;
        gen.if((0, codegen_1._)`${len} > ${i}`, () => cxt.subschema({
          keyword,
          schemaProp: i,
          dataProp: i
        }, valid));
        cxt.ok(valid);
      });
      function checkStrictTuple(sch) {
        const { opts, errSchemaPath } = it;
        const l = schArr.length;
        const fullTuple = l === sch.minItems && (l === sch.maxItems || sch[extraItems] === false);
        if (opts.strictTuples && !fullTuple) {
          const msg = `"${keyword}" is ${l}-tuple, but minItems or maxItems/${extraItems} are not specified or different at path "${errSchemaPath}"`;
          (0, util_1.checkStrictMode)(it, msg, opts.strictTuples);
        }
      }
    }
    exports.validateTuple = validateTuple2;
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/prefixItems.js
var require_prefixItems = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/prefixItems.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var items_1 = require_items();
    var def = {
      keyword: "prefixItems",
      type: "array",
      schemaType: ["array"],
      before: "uniqueItems",
      code: (cxt) => (0, items_1.validateTuple)(cxt, "items")
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/items2020.js
var require_items2020 = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/items2020.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var code_1 = require_code2();
    var additionalItems_1 = require_additionalItems();
    var error = {
      message: ({ params: { len } }) => (0, codegen_1.str)`must NOT have more than ${len} items`,
      params: ({ params: { len } }) => (0, codegen_1._)`{limit: ${len}}`
    };
    var def = {
      keyword: "items",
      type: "array",
      schemaType: ["object", "boolean"],
      before: "uniqueItems",
      error,
      code(cxt) {
        const { schema, parentSchema, it } = cxt;
        const { prefixItems } = parentSchema;
        it.items = true;
        if ((0, util_1.alwaysValidSchema)(it, schema))
          return;
        if (prefixItems)
          (0, additionalItems_1.validateAdditionalItems)(cxt, prefixItems);
        else
          cxt.ok((0, code_1.validateArray)(cxt));
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/contains.js
var require_contains = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/contains.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var error = {
      message: ({ params: { min, max } }) => max === void 0 ? (0, codegen_1.str)`must contain at least ${min} valid item(s)` : (0, codegen_1.str)`must contain at least ${min} and no more than ${max} valid item(s)`,
      params: ({ params: { min, max } }) => max === void 0 ? (0, codegen_1._)`{minContains: ${min}}` : (0, codegen_1._)`{minContains: ${min}, maxContains: ${max}}`
    };
    var def = {
      keyword: "contains",
      type: "array",
      schemaType: ["object", "boolean"],
      before: "uniqueItems",
      trackErrors: true,
      error,
      code(cxt) {
        const { gen, schema, parentSchema, data, it } = cxt;
        let min;
        let max;
        const { minContains, maxContains } = parentSchema;
        if (it.opts.next) {
          min = minContains === void 0 ? 1 : minContains;
          max = maxContains;
        } else {
          min = 1;
        }
        const len = gen.const("len", (0, codegen_1._)`${data}.length`);
        cxt.setParams({ min, max });
        if (max === void 0 && min === 0) {
          (0, util_1.checkStrictMode)(it, `"minContains" == 0 without "maxContains": "contains" keyword ignored`);
          return;
        }
        if (max !== void 0 && min > max) {
          (0, util_1.checkStrictMode)(it, `"minContains" > "maxContains" is always invalid`);
          cxt.fail();
          return;
        }
        if ((0, util_1.alwaysValidSchema)(it, schema)) {
          let cond = (0, codegen_1._)`${len} >= ${min}`;
          if (max !== void 0)
            cond = (0, codegen_1._)`${cond} && ${len} <= ${max}`;
          cxt.pass(cond);
          return;
        }
        it.items = true;
        const valid = gen.name("valid");
        if (max === void 0 && min === 1) {
          validateItems(valid, () => gen.if(valid, () => gen.break()));
        } else if (min === 0) {
          gen.let(valid, true);
          if (max !== void 0)
            gen.if((0, codegen_1._)`${data}.length > 0`, validateItemsWithCount);
        } else {
          gen.let(valid, false);
          validateItemsWithCount();
        }
        cxt.result(valid, () => cxt.reset());
        function validateItemsWithCount() {
          const schValid = gen.name("_valid");
          const count2 = gen.let("count", 0);
          validateItems(schValid, () => gen.if(schValid, () => checkLimits(count2)));
        }
        function validateItems(_valid, block) {
          gen.forRange("i", 0, len, (i) => {
            cxt.subschema({
              keyword: "contains",
              dataProp: i,
              dataPropType: util_1.Type.Num,
              compositeRule: true
            }, _valid);
            block();
          });
        }
        function checkLimits(count2) {
          gen.code((0, codegen_1._)`${count2}++`);
          if (max === void 0) {
            gen.if((0, codegen_1._)`${count2} >= ${min}`, () => gen.assign(valid, true).break());
          } else {
            gen.if((0, codegen_1._)`${count2} > ${max}`, () => gen.assign(valid, false).break());
            if (min === 1)
              gen.assign(valid, true);
            else
              gen.if((0, codegen_1._)`${count2} >= ${min}`, () => gen.assign(valid, true));
          }
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/dependencies.js
var require_dependencies = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/dependencies.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.validateSchemaDeps = exports.validatePropertyDeps = exports.error = void 0;
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var code_1 = require_code2();
    exports.error = {
      message: ({ params: { property, depsCount, deps } }) => {
        const property_ies = depsCount === 1 ? "property" : "properties";
        return (0, codegen_1.str)`must have ${property_ies} ${deps} when property ${property} is present`;
      },
      params: ({ params: { property, depsCount, deps, missingProperty } }) => (0, codegen_1._)`{property: ${property},
    missingProperty: ${missingProperty},
    depsCount: ${depsCount},
    deps: ${deps}}`
      // TODO change to reference
    };
    var def = {
      keyword: "dependencies",
      type: "object",
      schemaType: "object",
      error: exports.error,
      code(cxt) {
        const [propDeps, schDeps] = splitDependencies(cxt);
        validatePropertyDeps(cxt, propDeps);
        validateSchemaDeps(cxt, schDeps);
      }
    };
    function splitDependencies({ schema }) {
      const propertyDeps = {};
      const schemaDeps = {};
      for (const key in schema) {
        if (key === "__proto__")
          continue;
        const deps = Array.isArray(schema[key]) ? propertyDeps : schemaDeps;
        deps[key] = schema[key];
      }
      return [propertyDeps, schemaDeps];
    }
    function validatePropertyDeps(cxt, propertyDeps = cxt.schema) {
      const { gen, data, it } = cxt;
      if (Object.keys(propertyDeps).length === 0)
        return;
      const missing = gen.let("missing");
      for (const prop in propertyDeps) {
        const deps = propertyDeps[prop];
        if (deps.length === 0)
          continue;
        const hasProperty = (0, code_1.propertyInData)(gen, data, prop, it.opts.ownProperties);
        cxt.setParams({
          property: prop,
          depsCount: deps.length,
          deps: deps.join(", ")
        });
        if (it.allErrors) {
          gen.if(hasProperty, () => {
            for (const depProp of deps) {
              (0, code_1.checkReportMissingProp)(cxt, depProp);
            }
          });
        } else {
          gen.if((0, codegen_1._)`${hasProperty} && (${(0, code_1.checkMissingProp)(cxt, deps, missing)})`);
          (0, code_1.reportMissingProp)(cxt, missing);
          gen.else();
        }
      }
    }
    exports.validatePropertyDeps = validatePropertyDeps;
    function validateSchemaDeps(cxt, schemaDeps = cxt.schema) {
      const { gen, data, keyword, it } = cxt;
      const valid = gen.name("valid");
      for (const prop in schemaDeps) {
        if ((0, util_1.alwaysValidSchema)(it, schemaDeps[prop]))
          continue;
        gen.if(
          (0, code_1.propertyInData)(gen, data, prop, it.opts.ownProperties),
          () => {
            const schCxt = cxt.subschema({ keyword, schemaProp: prop }, valid);
            cxt.mergeValidEvaluated(schCxt, valid);
          },
          () => gen.var(valid, true)
          // TODO var
        );
        cxt.ok(valid);
      }
    }
    exports.validateSchemaDeps = validateSchemaDeps;
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/propertyNames.js
var require_propertyNames = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/propertyNames.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var error = {
      message: "property name must be valid",
      params: ({ params }) => (0, codegen_1._)`{propertyName: ${params.propertyName}}`
    };
    var def = {
      keyword: "propertyNames",
      type: "object",
      schemaType: ["object", "boolean"],
      error,
      code(cxt) {
        const { gen, schema, data, it } = cxt;
        if ((0, util_1.alwaysValidSchema)(it, schema))
          return;
        const valid = gen.name("valid");
        gen.forIn("key", data, (key) => {
          cxt.setParams({ propertyName: key });
          cxt.subschema({
            keyword: "propertyNames",
            data: key,
            dataTypes: ["string"],
            propertyName: key,
            compositeRule: true
          }, valid);
          gen.if((0, codegen_1.not)(valid), () => {
            cxt.error(true);
            if (!it.allErrors)
              gen.break();
          });
        });
        cxt.ok(valid);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/additionalProperties.js
var require_additionalProperties = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/additionalProperties.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var code_1 = require_code2();
    var codegen_1 = require_codegen();
    var names_1 = require_names();
    var util_1 = require_util();
    var error = {
      message: "must NOT have additional properties",
      params: ({ params }) => (0, codegen_1._)`{additionalProperty: ${params.additionalProperty}}`
    };
    var def = {
      keyword: "additionalProperties",
      type: ["object"],
      schemaType: ["boolean", "object"],
      allowUndefined: true,
      trackErrors: true,
      error,
      code(cxt) {
        const { gen, schema, parentSchema, data, errsCount, it } = cxt;
        if (!errsCount)
          throw new Error("ajv implementation error");
        const { allErrors, opts } = it;
        it.props = true;
        if (opts.removeAdditional !== "all" && (0, util_1.alwaysValidSchema)(it, schema))
          return;
        const props = (0, code_1.allSchemaProperties)(parentSchema.properties);
        const patProps = (0, code_1.allSchemaProperties)(parentSchema.patternProperties);
        checkAdditionalProperties();
        cxt.ok((0, codegen_1._)`${errsCount} === ${names_1.default.errors}`);
        function checkAdditionalProperties() {
          gen.forIn("key", data, (key) => {
            if (!props.length && !patProps.length)
              additionalPropertyCode(key);
            else
              gen.if(isAdditional(key), () => additionalPropertyCode(key));
          });
        }
        function isAdditional(key) {
          let definedProp;
          if (props.length > 8) {
            const propsSchema = (0, util_1.schemaRefOrVal)(it, parentSchema.properties, "properties");
            definedProp = (0, code_1.isOwnProperty)(gen, propsSchema, key);
          } else if (props.length) {
            definedProp = (0, codegen_1.or)(...props.map((p) => (0, codegen_1._)`${key} === ${p}`));
          } else {
            definedProp = codegen_1.nil;
          }
          if (patProps.length) {
            definedProp = (0, codegen_1.or)(definedProp, ...patProps.map((p) => (0, codegen_1._)`${(0, code_1.usePattern)(cxt, p)}.test(${key})`));
          }
          return (0, codegen_1.not)(definedProp);
        }
        function deleteAdditional(key) {
          gen.code((0, codegen_1._)`delete ${data}[${key}]`);
        }
        function additionalPropertyCode(key) {
          if (opts.removeAdditional === "all" || opts.removeAdditional && schema === false) {
            deleteAdditional(key);
            return;
          }
          if (schema === false) {
            cxt.setParams({ additionalProperty: key });
            cxt.error();
            if (!allErrors)
              gen.break();
            return;
          }
          if (typeof schema == "object" && !(0, util_1.alwaysValidSchema)(it, schema)) {
            const valid = gen.name("valid");
            if (opts.removeAdditional === "failing") {
              applyAdditionalSchema(key, valid, false);
              gen.if((0, codegen_1.not)(valid), () => {
                cxt.reset();
                deleteAdditional(key);
              });
            } else {
              applyAdditionalSchema(key, valid);
              if (!allErrors)
                gen.if((0, codegen_1.not)(valid), () => gen.break());
            }
          }
        }
        function applyAdditionalSchema(key, valid, errors) {
          const subschema = {
            keyword: "additionalProperties",
            dataProp: key,
            dataPropType: util_1.Type.Str
          };
          if (errors === false) {
            Object.assign(subschema, {
              compositeRule: true,
              createErrors: false,
              allErrors: false
            });
          }
          cxt.subschema(subschema, valid);
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/properties.js
var require_properties = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/properties.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var validate_1 = require_validate();
    var code_1 = require_code2();
    var util_1 = require_util();
    var additionalProperties_1 = require_additionalProperties();
    var def = {
      keyword: "properties",
      type: "object",
      schemaType: "object",
      code(cxt) {
        const { gen, schema, parentSchema, data, it } = cxt;
        if (it.opts.removeAdditional === "all" && parentSchema.additionalProperties === void 0) {
          additionalProperties_1.default.code(new validate_1.KeywordCxt(it, additionalProperties_1.default, "additionalProperties"));
        }
        const allProps = (0, code_1.allSchemaProperties)(schema);
        for (const prop of allProps) {
          it.definedProperties.add(prop);
        }
        if (it.opts.unevaluated && allProps.length && it.props !== true) {
          it.props = util_1.mergeEvaluated.props(gen, (0, util_1.toHash)(allProps), it.props);
        }
        const properties = allProps.filter((p) => !(0, util_1.alwaysValidSchema)(it, schema[p]));
        if (properties.length === 0)
          return;
        const valid = gen.name("valid");
        for (const prop of properties) {
          if (hasDefault(prop)) {
            applyPropertySchema(prop);
          } else {
            gen.if((0, code_1.propertyInData)(gen, data, prop, it.opts.ownProperties));
            applyPropertySchema(prop);
            if (!it.allErrors)
              gen.else().var(valid, true);
            gen.endIf();
          }
          cxt.it.definedProperties.add(prop);
          cxt.ok(valid);
        }
        function hasDefault(prop) {
          return it.opts.useDefaults && !it.compositeRule && schema[prop].default !== void 0;
        }
        function applyPropertySchema(prop) {
          cxt.subschema({
            keyword: "properties",
            schemaProp: prop,
            dataProp: prop
          }, valid);
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/patternProperties.js
var require_patternProperties = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/patternProperties.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var code_1 = require_code2();
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var util_2 = require_util();
    var def = {
      keyword: "patternProperties",
      type: "object",
      schemaType: "object",
      code(cxt) {
        const { gen, schema, data, parentSchema, it } = cxt;
        const { opts } = it;
        const patterns = (0, code_1.allSchemaProperties)(schema);
        const alwaysValidPatterns = patterns.filter((p) => (0, util_1.alwaysValidSchema)(it, schema[p]));
        if (patterns.length === 0 || alwaysValidPatterns.length === patterns.length && (!it.opts.unevaluated || it.props === true)) {
          return;
        }
        const checkProperties = opts.strictSchema && !opts.allowMatchingProperties && parentSchema.properties;
        const valid = gen.name("valid");
        if (it.opts.unevaluated && it.props !== true && !(it.props instanceof codegen_1.Name)) {
          it.props = (0, util_2.evaluatedPropsToName)(gen, it.props);
        }
        const { props } = it;
        validatePatternProperties();
        function validatePatternProperties() {
          for (const pat of patterns) {
            if (checkProperties)
              checkMatchingProperties(pat);
            if (it.allErrors) {
              validateProperties(pat);
            } else {
              gen.var(valid, true);
              validateProperties(pat);
              gen.if(valid);
            }
          }
        }
        function checkMatchingProperties(pat) {
          for (const prop in checkProperties) {
            if (new RegExp(pat).test(prop)) {
              (0, util_1.checkStrictMode)(it, `property ${prop} matches pattern ${pat} (use allowMatchingProperties)`);
            }
          }
        }
        function validateProperties(pat) {
          gen.forIn("key", data, (key) => {
            gen.if((0, codegen_1._)`${(0, code_1.usePattern)(cxt, pat)}.test(${key})`, () => {
              const alwaysValid = alwaysValidPatterns.includes(pat);
              if (!alwaysValid) {
                cxt.subschema({
                  keyword: "patternProperties",
                  schemaProp: pat,
                  dataProp: key,
                  dataPropType: util_2.Type.Str
                }, valid);
              }
              if (props instanceof codegen_1.Name) {
                gen.assign((0, codegen_1._)`${props}[${key}]`, true);
              } else if (!alwaysValid && !it.allErrors) {
                gen.if((0, codegen_1.not)(valid), () => gen.break());
              }
            });
          });
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/not.js
var require_not = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/not.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var util_1 = require_util();
    var def = {
      keyword: "not",
      schemaType: ["object", "boolean"],
      trackErrors: true,
      code(cxt) {
        const { gen, schema, it } = cxt;
        if ((0, util_1.alwaysValidSchema)(it, schema)) {
          cxt.fail();
          return;
        }
        const valid = gen.name("valid");
        cxt.subschema({
          keyword: "not",
          compositeRule: true,
          createErrors: false,
          allErrors: false
        }, valid);
        cxt.failResult(valid, () => cxt.reset(), () => cxt.error());
      },
      error: { message: "must NOT be valid" }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/anyOf.js
var require_anyOf = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/anyOf.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var code_1 = require_code2();
    var def = {
      keyword: "anyOf",
      schemaType: "array",
      trackErrors: true,
      code: code_1.validateUnion,
      error: { message: "must match a schema in anyOf" }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/oneOf.js
var require_oneOf = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/oneOf.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var error = {
      message: "must match exactly one schema in oneOf",
      params: ({ params }) => (0, codegen_1._)`{passingSchemas: ${params.passing}}`
    };
    var def = {
      keyword: "oneOf",
      schemaType: "array",
      trackErrors: true,
      error,
      code(cxt) {
        const { gen, schema, parentSchema, it } = cxt;
        if (!Array.isArray(schema))
          throw new Error("ajv implementation error");
        if (it.opts.discriminator && parentSchema.discriminator)
          return;
        const schArr = schema;
        const valid = gen.let("valid", false);
        const passing = gen.let("passing", null);
        const schValid = gen.name("_valid");
        cxt.setParams({ passing });
        gen.block(validateOneOf);
        cxt.result(valid, () => cxt.reset(), () => cxt.error(true));
        function validateOneOf() {
          schArr.forEach((sch, i) => {
            let schCxt;
            if ((0, util_1.alwaysValidSchema)(it, sch)) {
              gen.var(schValid, true);
            } else {
              schCxt = cxt.subschema({
                keyword: "oneOf",
                schemaProp: i,
                compositeRule: true
              }, schValid);
            }
            if (i > 0) {
              gen.if((0, codegen_1._)`${schValid} && ${valid}`).assign(valid, false).assign(passing, (0, codegen_1._)`[${passing}, ${i}]`).else();
            }
            gen.if(schValid, () => {
              gen.assign(valid, true);
              gen.assign(passing, i);
              if (schCxt)
                cxt.mergeEvaluated(schCxt, codegen_1.Name);
            });
          });
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/allOf.js
var require_allOf = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/allOf.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var util_1 = require_util();
    var def = {
      keyword: "allOf",
      schemaType: "array",
      code(cxt) {
        const { gen, schema, it } = cxt;
        if (!Array.isArray(schema))
          throw new Error("ajv implementation error");
        const valid = gen.name("valid");
        schema.forEach((sch, i) => {
          if ((0, util_1.alwaysValidSchema)(it, sch))
            return;
          const schCxt = cxt.subschema({ keyword: "allOf", schemaProp: i }, valid);
          cxt.ok(valid);
          cxt.mergeEvaluated(schCxt);
        });
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/if.js
var require_if = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/if.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var error = {
      message: ({ params }) => (0, codegen_1.str)`must match "${params.ifClause}" schema`,
      params: ({ params }) => (0, codegen_1._)`{failingKeyword: ${params.ifClause}}`
    };
    var def = {
      keyword: "if",
      schemaType: ["object", "boolean"],
      trackErrors: true,
      error,
      code(cxt) {
        const { gen, parentSchema, it } = cxt;
        if (parentSchema.then === void 0 && parentSchema.else === void 0) {
          (0, util_1.checkStrictMode)(it, '"if" without "then" and "else" is ignored');
        }
        const hasThen = hasSchema(it, "then");
        const hasElse = hasSchema(it, "else");
        if (!hasThen && !hasElse)
          return;
        const valid = gen.let("valid", true);
        const schValid = gen.name("_valid");
        validateIf();
        cxt.reset();
        if (hasThen && hasElse) {
          const ifClause = gen.let("ifClause");
          cxt.setParams({ ifClause });
          gen.if(schValid, validateClause("then", ifClause), validateClause("else", ifClause));
        } else if (hasThen) {
          gen.if(schValid, validateClause("then"));
        } else {
          gen.if((0, codegen_1.not)(schValid), validateClause("else"));
        }
        cxt.pass(valid, () => cxt.error(true));
        function validateIf() {
          const schCxt = cxt.subschema({
            keyword: "if",
            compositeRule: true,
            createErrors: false,
            allErrors: false
          }, schValid);
          cxt.mergeEvaluated(schCxt);
        }
        function validateClause(keyword, ifClause) {
          return () => {
            const schCxt = cxt.subschema({ keyword }, schValid);
            gen.assign(valid, schValid);
            cxt.mergeValidEvaluated(schCxt, valid);
            if (ifClause)
              gen.assign(ifClause, (0, codegen_1._)`${keyword}`);
            else
              cxt.setParams({ ifClause: keyword });
          };
        }
      }
    };
    function hasSchema(it, keyword) {
      const schema = it.schema[keyword];
      return schema !== void 0 && !(0, util_1.alwaysValidSchema)(it, schema);
    }
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/thenElse.js
var require_thenElse = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/thenElse.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var util_1 = require_util();
    var def = {
      keyword: ["then", "else"],
      schemaType: ["object", "boolean"],
      code({ keyword, parentSchema, it }) {
        if (parentSchema.if === void 0)
          (0, util_1.checkStrictMode)(it, `"${keyword}" without "if" is ignored`);
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/index.js
var require_applicator = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var additionalItems_1 = require_additionalItems();
    var prefixItems_1 = require_prefixItems();
    var items_1 = require_items();
    var items2020_1 = require_items2020();
    var contains_1 = require_contains();
    var dependencies_1 = require_dependencies();
    var propertyNames_1 = require_propertyNames();
    var additionalProperties_1 = require_additionalProperties();
    var properties_1 = require_properties();
    var patternProperties_1 = require_patternProperties();
    var not_1 = require_not();
    var anyOf_1 = require_anyOf();
    var oneOf_1 = require_oneOf();
    var allOf_1 = require_allOf();
    var if_1 = require_if();
    var thenElse_1 = require_thenElse();
    function getApplicator(draft2020 = false) {
      const applicator = [
        // any
        not_1.default,
        anyOf_1.default,
        oneOf_1.default,
        allOf_1.default,
        if_1.default,
        thenElse_1.default,
        // object
        propertyNames_1.default,
        additionalProperties_1.default,
        dependencies_1.default,
        properties_1.default,
        patternProperties_1.default
      ];
      if (draft2020)
        applicator.push(prefixItems_1.default, items2020_1.default);
      else
        applicator.push(additionalItems_1.default, items_1.default);
      applicator.push(contains_1.default);
      return applicator;
    }
    exports.default = getApplicator;
  }
});

// node_modules/ajv/dist/vocabularies/format/format.js
var require_format = __commonJS({
  "node_modules/ajv/dist/vocabularies/format/format.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var error = {
      message: ({ schemaCode }) => (0, codegen_1.str)`must match format "${schemaCode}"`,
      params: ({ schemaCode }) => (0, codegen_1._)`{format: ${schemaCode}}`
    };
    var def = {
      keyword: "format",
      type: ["number", "string"],
      schemaType: "string",
      $data: true,
      error,
      code(cxt, ruleType) {
        const { gen, data, $data, schema, schemaCode, it } = cxt;
        const { opts, errSchemaPath, schemaEnv, self } = it;
        if (!opts.validateFormats)
          return;
        if ($data)
          validate$DataFormat();
        else
          validateFormat();
        function validate$DataFormat() {
          const fmts = gen.scopeValue("formats", {
            ref: self.formats,
            code: opts.code.formats
          });
          const fDef = gen.const("fDef", (0, codegen_1._)`${fmts}[${schemaCode}]`);
          const fType = gen.let("fType");
          const format = gen.let("format");
          gen.if((0, codegen_1._)`typeof ${fDef} == "object" && !(${fDef} instanceof RegExp)`, () => gen.assign(fType, (0, codegen_1._)`${fDef}.type || "string"`).assign(format, (0, codegen_1._)`${fDef}.validate`), () => gen.assign(fType, (0, codegen_1._)`"string"`).assign(format, fDef));
          cxt.fail$data((0, codegen_1.or)(unknownFmt(), invalidFmt()));
          function unknownFmt() {
            if (opts.strictSchema === false)
              return codegen_1.nil;
            return (0, codegen_1._)`${schemaCode} && !${format}`;
          }
          function invalidFmt() {
            const callFormat = schemaEnv.$async ? (0, codegen_1._)`(${fDef}.async ? await ${format}(${data}) : ${format}(${data}))` : (0, codegen_1._)`${format}(${data})`;
            const validData = (0, codegen_1._)`(typeof ${format} == "function" ? ${callFormat} : ${format}.test(${data}))`;
            return (0, codegen_1._)`${format} && ${format} !== true && ${fType} === ${ruleType} && !${validData}`;
          }
        }
        function validateFormat() {
          const formatDef = self.formats[schema];
          if (!formatDef) {
            unknownFormat();
            return;
          }
          if (formatDef === true)
            return;
          const [fmtType, format, fmtRef] = getFormat(formatDef);
          if (fmtType === ruleType)
            cxt.pass(validCondition());
          function unknownFormat() {
            if (opts.strictSchema === false) {
              self.logger.warn(unknownMsg());
              return;
            }
            throw new Error(unknownMsg());
            function unknownMsg() {
              return `unknown format "${schema}" ignored in schema at path "${errSchemaPath}"`;
            }
          }
          function getFormat(fmtDef) {
            const code = fmtDef instanceof RegExp ? (0, codegen_1.regexpCode)(fmtDef) : opts.code.formats ? (0, codegen_1._)`${opts.code.formats}${(0, codegen_1.getProperty)(schema)}` : void 0;
            const fmt = gen.scopeValue("formats", { key: schema, ref: fmtDef, code });
            if (typeof fmtDef == "object" && !(fmtDef instanceof RegExp)) {
              return [fmtDef.type || "string", fmtDef.validate, (0, codegen_1._)`${fmt}.validate`];
            }
            return ["string", fmtDef, fmt];
          }
          function validCondition() {
            if (typeof formatDef == "object" && !(formatDef instanceof RegExp) && formatDef.async) {
              if (!schemaEnv.$async)
                throw new Error("async format in sync schema");
              return (0, codegen_1._)`await ${fmtRef}(${data})`;
            }
            return typeof format == "function" ? (0, codegen_1._)`${fmtRef}(${data})` : (0, codegen_1._)`${fmtRef}.test(${data})`;
          }
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/format/index.js
var require_format2 = __commonJS({
  "node_modules/ajv/dist/vocabularies/format/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var format_1 = require_format();
    var format = [format_1.default];
    exports.default = format;
  }
});

// node_modules/ajv/dist/vocabularies/metadata.js
var require_metadata = __commonJS({
  "node_modules/ajv/dist/vocabularies/metadata.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.contentVocabulary = exports.metadataVocabulary = void 0;
    exports.metadataVocabulary = [
      "title",
      "description",
      "default",
      "deprecated",
      "readOnly",
      "writeOnly",
      "examples"
    ];
    exports.contentVocabulary = [
      "contentMediaType",
      "contentEncoding",
      "contentSchema"
    ];
  }
});

// node_modules/ajv/dist/vocabularies/draft7.js
var require_draft7 = __commonJS({
  "node_modules/ajv/dist/vocabularies/draft7.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var core_1 = require_core2();
    var validation_1 = require_validation();
    var applicator_1 = require_applicator();
    var format_1 = require_format2();
    var metadata_1 = require_metadata();
    var draft7Vocabularies = [
      core_1.default,
      validation_1.default,
      (0, applicator_1.default)(),
      format_1.default,
      metadata_1.metadataVocabulary,
      metadata_1.contentVocabulary
    ];
    exports.default = draft7Vocabularies;
  }
});

// node_modules/ajv/dist/vocabularies/discriminator/types.js
var require_types = __commonJS({
  "node_modules/ajv/dist/vocabularies/discriminator/types.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.DiscrError = void 0;
    var DiscrError;
    (function(DiscrError2) {
      DiscrError2["Tag"] = "tag";
      DiscrError2["Mapping"] = "mapping";
    })(DiscrError || (exports.DiscrError = DiscrError = {}));
  }
});

// node_modules/ajv/dist/vocabularies/discriminator/index.js
var require_discriminator = __commonJS({
  "node_modules/ajv/dist/vocabularies/discriminator/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var types_1 = require_types();
    var compile_1 = require_compile();
    var ref_error_1 = require_ref_error();
    var util_1 = require_util();
    var error = {
      message: ({ params: { discrError, tagName } }) => discrError === types_1.DiscrError.Tag ? `tag "${tagName}" must be string` : `value of tag "${tagName}" must be in oneOf`,
      params: ({ params: { discrError, tag, tagName } }) => (0, codegen_1._)`{error: ${discrError}, tag: ${tagName}, tagValue: ${tag}}`
    };
    var def = {
      keyword: "discriminator",
      type: "object",
      schemaType: "object",
      error,
      code(cxt) {
        const { gen, data, schema, parentSchema, it } = cxt;
        const { oneOf } = parentSchema;
        if (!it.opts.discriminator) {
          throw new Error("discriminator: requires discriminator option");
        }
        const tagName = schema.propertyName;
        if (typeof tagName != "string")
          throw new Error("discriminator: requires propertyName");
        if (schema.mapping)
          throw new Error("discriminator: mapping is not supported");
        if (!oneOf)
          throw new Error("discriminator: requires oneOf keyword");
        const valid = gen.let("valid", false);
        const tag = gen.const("tag", (0, codegen_1._)`${data}${(0, codegen_1.getProperty)(tagName)}`);
        gen.if((0, codegen_1._)`typeof ${tag} == "string"`, () => validateMapping(), () => cxt.error(false, { discrError: types_1.DiscrError.Tag, tag, tagName }));
        cxt.ok(valid);
        function validateMapping() {
          const mapping = getMapping();
          gen.if(false);
          for (const tagValue in mapping) {
            gen.elseIf((0, codegen_1._)`${tag} === ${tagValue}`);
            gen.assign(valid, applyTagSchema(mapping[tagValue]));
          }
          gen.else();
          cxt.error(false, { discrError: types_1.DiscrError.Mapping, tag, tagName });
          gen.endIf();
        }
        function applyTagSchema(schemaProp) {
          const _valid = gen.name("valid");
          const schCxt = cxt.subschema({ keyword: "oneOf", schemaProp }, _valid);
          cxt.mergeEvaluated(schCxt, codegen_1.Name);
          return _valid;
        }
        function getMapping() {
          var _a;
          const oneOfMapping = {};
          const topRequired = hasRequired(parentSchema);
          let tagRequired = true;
          for (let i = 0; i < oneOf.length; i++) {
            let sch = oneOf[i];
            if ((sch === null || sch === void 0 ? void 0 : sch.$ref) && !(0, util_1.schemaHasRulesButRef)(sch, it.self.RULES)) {
              const ref = sch.$ref;
              sch = compile_1.resolveRef.call(it.self, it.schemaEnv.root, it.baseId, ref);
              if (sch instanceof compile_1.SchemaEnv)
                sch = sch.schema;
              if (sch === void 0)
                throw new ref_error_1.default(it.opts.uriResolver, it.baseId, ref);
            }
            const propSch = (_a = sch === null || sch === void 0 ? void 0 : sch.properties) === null || _a === void 0 ? void 0 : _a[tagName];
            if (typeof propSch != "object") {
              throw new Error(`discriminator: oneOf subschemas (or referenced schemas) must have "properties/${tagName}"`);
            }
            tagRequired = tagRequired && (topRequired || hasRequired(sch));
            addMappings(propSch, i);
          }
          if (!tagRequired)
            throw new Error(`discriminator: "${tagName}" must be required`);
          return oneOfMapping;
          function hasRequired({ required }) {
            return Array.isArray(required) && required.includes(tagName);
          }
          function addMappings(sch, i) {
            if (sch.const) {
              addMapping(sch.const, i);
            } else if (sch.enum) {
              for (const tagValue of sch.enum) {
                addMapping(tagValue, i);
              }
            } else {
              throw new Error(`discriminator: "properties/${tagName}" must have "const" or "enum"`);
            }
          }
          function addMapping(tagValue, i) {
            if (typeof tagValue != "string" || tagValue in oneOfMapping) {
              throw new Error(`discriminator: "${tagName}" values must be unique strings`);
            }
            oneOfMapping[tagValue] = i;
          }
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/refs/json-schema-draft-07.json
var require_json_schema_draft_07 = __commonJS({
  "node_modules/ajv/dist/refs/json-schema-draft-07.json"(exports, module) {
    module.exports = {
      $schema: "http://json-schema.org/draft-07/schema#",
      $id: "http://json-schema.org/draft-07/schema#",
      title: "Core schema meta-schema",
      definitions: {
        schemaArray: {
          type: "array",
          minItems: 1,
          items: { $ref: "#" }
        },
        nonNegativeInteger: {
          type: "integer",
          minimum: 0
        },
        nonNegativeIntegerDefault0: {
          allOf: [{ $ref: "#/definitions/nonNegativeInteger" }, { default: 0 }]
        },
        simpleTypes: {
          enum: ["array", "boolean", "integer", "null", "number", "object", "string"]
        },
        stringArray: {
          type: "array",
          items: { type: "string" },
          uniqueItems: true,
          default: []
        }
      },
      type: ["object", "boolean"],
      properties: {
        $id: {
          type: "string",
          format: "uri-reference"
        },
        $schema: {
          type: "string",
          format: "uri"
        },
        $ref: {
          type: "string",
          format: "uri-reference"
        },
        $comment: {
          type: "string"
        },
        title: {
          type: "string"
        },
        description: {
          type: "string"
        },
        default: true,
        readOnly: {
          type: "boolean",
          default: false
        },
        examples: {
          type: "array",
          items: true
        },
        multipleOf: {
          type: "number",
          exclusiveMinimum: 0
        },
        maximum: {
          type: "number"
        },
        exclusiveMaximum: {
          type: "number"
        },
        minimum: {
          type: "number"
        },
        exclusiveMinimum: {
          type: "number"
        },
        maxLength: { $ref: "#/definitions/nonNegativeInteger" },
        minLength: { $ref: "#/definitions/nonNegativeIntegerDefault0" },
        pattern: {
          type: "string",
          format: "regex"
        },
        additionalItems: { $ref: "#" },
        items: {
          anyOf: [{ $ref: "#" }, { $ref: "#/definitions/schemaArray" }],
          default: true
        },
        maxItems: { $ref: "#/definitions/nonNegativeInteger" },
        minItems: { $ref: "#/definitions/nonNegativeIntegerDefault0" },
        uniqueItems: {
          type: "boolean",
          default: false
        },
        contains: { $ref: "#" },
        maxProperties: { $ref: "#/definitions/nonNegativeInteger" },
        minProperties: { $ref: "#/definitions/nonNegativeIntegerDefault0" },
        required: { $ref: "#/definitions/stringArray" },
        additionalProperties: { $ref: "#" },
        definitions: {
          type: "object",
          additionalProperties: { $ref: "#" },
          default: {}
        },
        properties: {
          type: "object",
          additionalProperties: { $ref: "#" },
          default: {}
        },
        patternProperties: {
          type: "object",
          additionalProperties: { $ref: "#" },
          propertyNames: { format: "regex" },
          default: {}
        },
        dependencies: {
          type: "object",
          additionalProperties: {
            anyOf: [{ $ref: "#" }, { $ref: "#/definitions/stringArray" }]
          }
        },
        propertyNames: { $ref: "#" },
        const: true,
        enum: {
          type: "array",
          items: true,
          minItems: 1,
          uniqueItems: true
        },
        type: {
          anyOf: [
            { $ref: "#/definitions/simpleTypes" },
            {
              type: "array",
              items: { $ref: "#/definitions/simpleTypes" },
              minItems: 1,
              uniqueItems: true
            }
          ]
        },
        format: { type: "string" },
        contentMediaType: { type: "string" },
        contentEncoding: { type: "string" },
        if: { $ref: "#" },
        then: { $ref: "#" },
        else: { $ref: "#" },
        allOf: { $ref: "#/definitions/schemaArray" },
        anyOf: { $ref: "#/definitions/schemaArray" },
        oneOf: { $ref: "#/definitions/schemaArray" },
        not: { $ref: "#" }
      },
      default: true
    };
  }
});

// node_modules/ajv/dist/ajv.js
var require_ajv = __commonJS({
  "node_modules/ajv/dist/ajv.js"(exports, module) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.MissingRefError = exports.ValidationError = exports.not = exports.or = exports.and = exports.ValueScope = exports.CodeGen = exports.Name = exports.nil = exports.stringify = exports.str = exports._ = exports.KeywordCxt = exports.Ajv = void 0;
    var core_1 = require_core();
    var draft7_1 = require_draft7();
    var discriminator_1 = require_discriminator();
    var draft7MetaSchema = require_json_schema_draft_07();
    var META_SUPPORT_DATA = ["/properties"];
    var META_SCHEMA_ID = "http://json-schema.org/draft-07/schema";
    var Ajv = class extends core_1.default {
      _addVocabularies() {
        super._addVocabularies();
        draft7_1.default.forEach((v) => this.addVocabulary(v));
        if (this.opts.discriminator)
          this.addKeyword(discriminator_1.default);
      }
      _addDefaultMetaSchema() {
        super._addDefaultMetaSchema();
        if (!this.opts.meta)
          return;
        const metaSchema = this.opts.$data ? this.$dataMetaSchema(draft7MetaSchema, META_SUPPORT_DATA) : draft7MetaSchema;
        this.addMetaSchema(metaSchema, META_SCHEMA_ID, false);
        this.refs["http://json-schema.org/schema"] = META_SCHEMA_ID;
      }
      defaultMeta() {
        return this.opts.defaultMeta = super.defaultMeta() || (this.getSchema(META_SCHEMA_ID) ? META_SCHEMA_ID : void 0);
      }
    };
    exports.Ajv = Ajv;
    module.exports = exports = Ajv;
    module.exports.Ajv = Ajv;
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.default = Ajv;
    var validate_1 = require_validate();
    Object.defineProperty(exports, "KeywordCxt", { enumerable: true, get: function() {
      return validate_1.KeywordCxt;
    } });
    var codegen_1 = require_codegen();
    Object.defineProperty(exports, "_", { enumerable: true, get: function() {
      return codegen_1._;
    } });
    Object.defineProperty(exports, "str", { enumerable: true, get: function() {
      return codegen_1.str;
    } });
    Object.defineProperty(exports, "stringify", { enumerable: true, get: function() {
      return codegen_1.stringify;
    } });
    Object.defineProperty(exports, "nil", { enumerable: true, get: function() {
      return codegen_1.nil;
    } });
    Object.defineProperty(exports, "Name", { enumerable: true, get: function() {
      return codegen_1.Name;
    } });
    Object.defineProperty(exports, "CodeGen", { enumerable: true, get: function() {
      return codegen_1.CodeGen;
    } });
    var codegen_2 = require_codegen();
    Object.defineProperty(exports, "ValueScope", { enumerable: true, get: function() {
      return codegen_2.ValueScope;
    } });
    Object.defineProperty(exports, "and", { enumerable: true, get: function() {
      return codegen_2.and;
    } });
    Object.defineProperty(exports, "or", { enumerable: true, get: function() {
      return codegen_2.or;
    } });
    Object.defineProperty(exports, "not", { enumerable: true, get: function() {
      return codegen_2.not;
    } });
    var validation_error_1 = require_validation_error();
    Object.defineProperty(exports, "ValidationError", { enumerable: true, get: function() {
      return validation_error_1.default;
    } });
    var ref_error_1 = require_ref_error();
    Object.defineProperty(exports, "MissingRefError", { enumerable: true, get: function() {
      return ref_error_1.default;
    } });
  }
});

// node_modules/ajv/dist/vocabularies/dynamic/dynamicAnchor.js
var require_dynamicAnchor = __commonJS({
  "node_modules/ajv/dist/vocabularies/dynamic/dynamicAnchor.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.dynamicAnchor = void 0;
    var codegen_1 = require_codegen();
    var names_1 = require_names();
    var compile_1 = require_compile();
    var ref_1 = require_ref();
    var def = {
      keyword: "$dynamicAnchor",
      schemaType: "string",
      code: (cxt) => dynamicAnchor(cxt, cxt.schema)
    };
    function dynamicAnchor(cxt, anchor) {
      const { gen, it } = cxt;
      it.schemaEnv.root.dynamicAnchors[anchor] = true;
      const v = (0, codegen_1._)`${names_1.default.dynamicAnchors}${(0, codegen_1.getProperty)(anchor)}`;
      const validate2 = it.errSchemaPath === "#" ? it.validateName : _getValidate(cxt);
      gen.if((0, codegen_1._)`!${v}`, () => gen.assign(v, validate2));
    }
    exports.dynamicAnchor = dynamicAnchor;
    function _getValidate(cxt) {
      const { schemaEnv, schema, self } = cxt.it;
      const { root, baseId, localRefs, meta } = schemaEnv.root;
      const { schemaId } = self.opts;
      const sch = new compile_1.SchemaEnv({ schema, schemaId, root, baseId, localRefs, meta });
      compile_1.compileSchema.call(self, sch);
      return (0, ref_1.getValidate)(cxt, sch);
    }
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/dynamic/dynamicRef.js
var require_dynamicRef = __commonJS({
  "node_modules/ajv/dist/vocabularies/dynamic/dynamicRef.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.dynamicRef = void 0;
    var codegen_1 = require_codegen();
    var names_1 = require_names();
    var ref_1 = require_ref();
    var def = {
      keyword: "$dynamicRef",
      schemaType: "string",
      code: (cxt) => dynamicRef(cxt, cxt.schema)
    };
    function dynamicRef(cxt, ref) {
      const { gen, keyword, it } = cxt;
      if (ref[0] !== "#")
        throw new Error(`"${keyword}" only supports hash fragment reference`);
      const anchor = ref.slice(1);
      if (it.allErrors) {
        _dynamicRef();
      } else {
        const v = gen.let("valid", false);
        _dynamicRef(() => gen.assign(v, true));
        cxt.ok(v);
      }
      function _dynamicRef(valid) {
        if (it.schemaEnv.root.dynamicAnchors[anchor]) {
          const v = gen.let("_v", (0, codegen_1._)`${names_1.default.dynamicAnchors}${(0, codegen_1.getProperty)(anchor)}`);
          gen.if(v, _callRef(v, valid), _callRef(it.validateName, valid));
        } else {
          _callRef(it.validateName, valid)();
        }
      }
      function _callRef(validate2, valid) {
        return valid ? () => gen.block(() => {
          (0, ref_1.callRef)(cxt, validate2);
          valid();
        }) : () => (0, ref_1.callRef)(cxt, validate2);
      }
    }
    exports.dynamicRef = dynamicRef;
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/dynamic/recursiveAnchor.js
var require_recursiveAnchor = __commonJS({
  "node_modules/ajv/dist/vocabularies/dynamic/recursiveAnchor.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var dynamicAnchor_1 = require_dynamicAnchor();
    var util_1 = require_util();
    var def = {
      keyword: "$recursiveAnchor",
      schemaType: "boolean",
      code(cxt) {
        if (cxt.schema)
          (0, dynamicAnchor_1.dynamicAnchor)(cxt, "");
        else
          (0, util_1.checkStrictMode)(cxt.it, "$recursiveAnchor: false is ignored");
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/dynamic/recursiveRef.js
var require_recursiveRef = __commonJS({
  "node_modules/ajv/dist/vocabularies/dynamic/recursiveRef.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var dynamicRef_1 = require_dynamicRef();
    var def = {
      keyword: "$recursiveRef",
      schemaType: "string",
      code: (cxt) => (0, dynamicRef_1.dynamicRef)(cxt, cxt.schema)
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/dynamic/index.js
var require_dynamic = __commonJS({
  "node_modules/ajv/dist/vocabularies/dynamic/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var dynamicAnchor_1 = require_dynamicAnchor();
    var dynamicRef_1 = require_dynamicRef();
    var recursiveAnchor_1 = require_recursiveAnchor();
    var recursiveRef_1 = require_recursiveRef();
    var dynamic = [dynamicAnchor_1.default, dynamicRef_1.default, recursiveAnchor_1.default, recursiveRef_1.default];
    exports.default = dynamic;
  }
});

// node_modules/ajv/dist/vocabularies/validation/dependentRequired.js
var require_dependentRequired = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/dependentRequired.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var dependencies_1 = require_dependencies();
    var def = {
      keyword: "dependentRequired",
      type: "object",
      schemaType: "object",
      error: dependencies_1.error,
      code: (cxt) => (0, dependencies_1.validatePropertyDeps)(cxt)
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/applicator/dependentSchemas.js
var require_dependentSchemas = __commonJS({
  "node_modules/ajv/dist/vocabularies/applicator/dependentSchemas.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var dependencies_1 = require_dependencies();
    var def = {
      keyword: "dependentSchemas",
      type: "object",
      schemaType: "object",
      code: (cxt) => (0, dependencies_1.validateSchemaDeps)(cxt)
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/validation/limitContains.js
var require_limitContains = __commonJS({
  "node_modules/ajv/dist/vocabularies/validation/limitContains.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var util_1 = require_util();
    var def = {
      keyword: ["maxContains", "minContains"],
      type: "array",
      schemaType: "number",
      code({ keyword, parentSchema, it }) {
        if (parentSchema.contains === void 0) {
          (0, util_1.checkStrictMode)(it, `"${keyword}" without "contains" is ignored`);
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/next.js
var require_next = __commonJS({
  "node_modules/ajv/dist/vocabularies/next.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var dependentRequired_1 = require_dependentRequired();
    var dependentSchemas_1 = require_dependentSchemas();
    var limitContains_1 = require_limitContains();
    var next = [dependentRequired_1.default, dependentSchemas_1.default, limitContains_1.default];
    exports.default = next;
  }
});

// node_modules/ajv/dist/vocabularies/unevaluated/unevaluatedProperties.js
var require_unevaluatedProperties = __commonJS({
  "node_modules/ajv/dist/vocabularies/unevaluated/unevaluatedProperties.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var names_1 = require_names();
    var error = {
      message: "must NOT have unevaluated properties",
      params: ({ params }) => (0, codegen_1._)`{unevaluatedProperty: ${params.unevaluatedProperty}}`
    };
    var def = {
      keyword: "unevaluatedProperties",
      type: "object",
      schemaType: ["boolean", "object"],
      trackErrors: true,
      error,
      code(cxt) {
        const { gen, schema, data, errsCount, it } = cxt;
        if (!errsCount)
          throw new Error("ajv implementation error");
        const { allErrors, props } = it;
        if (props instanceof codegen_1.Name) {
          gen.if((0, codegen_1._)`${props} !== true`, () => gen.forIn("key", data, (key) => gen.if(unevaluatedDynamic(props, key), () => unevaluatedPropCode(key))));
        } else if (props !== true) {
          gen.forIn("key", data, (key) => props === void 0 ? unevaluatedPropCode(key) : gen.if(unevaluatedStatic(props, key), () => unevaluatedPropCode(key)));
        }
        it.props = true;
        cxt.ok((0, codegen_1._)`${errsCount} === ${names_1.default.errors}`);
        function unevaluatedPropCode(key) {
          if (schema === false) {
            cxt.setParams({ unevaluatedProperty: key });
            cxt.error();
            if (!allErrors)
              gen.break();
            return;
          }
          if (!(0, util_1.alwaysValidSchema)(it, schema)) {
            const valid = gen.name("valid");
            cxt.subschema({
              keyword: "unevaluatedProperties",
              dataProp: key,
              dataPropType: util_1.Type.Str
            }, valid);
            if (!allErrors)
              gen.if((0, codegen_1.not)(valid), () => gen.break());
          }
        }
        function unevaluatedDynamic(evaluatedProps, key) {
          return (0, codegen_1._)`!${evaluatedProps} || !${evaluatedProps}[${key}]`;
        }
        function unevaluatedStatic(evaluatedProps, key) {
          const ps = [];
          for (const p in evaluatedProps) {
            if (evaluatedProps[p] === true)
              ps.push((0, codegen_1._)`${key} !== ${p}`);
          }
          return (0, codegen_1.and)(...ps);
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/unevaluated/unevaluatedItems.js
var require_unevaluatedItems = __commonJS({
  "node_modules/ajv/dist/vocabularies/unevaluated/unevaluatedItems.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var codegen_1 = require_codegen();
    var util_1 = require_util();
    var error = {
      message: ({ params: { len } }) => (0, codegen_1.str)`must NOT have more than ${len} items`,
      params: ({ params: { len } }) => (0, codegen_1._)`{limit: ${len}}`
    };
    var def = {
      keyword: "unevaluatedItems",
      type: "array",
      schemaType: ["boolean", "object"],
      error,
      code(cxt) {
        const { gen, schema, data, it } = cxt;
        const items = it.items || 0;
        if (items === true)
          return;
        const len = gen.const("len", (0, codegen_1._)`${data}.length`);
        if (schema === false) {
          cxt.setParams({ len: items });
          cxt.fail((0, codegen_1._)`${len} > ${items}`);
        } else if (typeof schema == "object" && !(0, util_1.alwaysValidSchema)(it, schema)) {
          const valid = gen.var("valid", (0, codegen_1._)`${len} <= ${items}`);
          gen.if((0, codegen_1.not)(valid), () => validateItems(valid, items));
          cxt.ok(valid);
        }
        it.items = true;
        function validateItems(valid, from) {
          gen.forRange("i", from, len, (i) => {
            cxt.subschema({ keyword: "unevaluatedItems", dataProp: i, dataPropType: util_1.Type.Num }, valid);
            if (!it.allErrors)
              gen.if((0, codegen_1.not)(valid), () => gen.break());
          });
        }
      }
    };
    exports.default = def;
  }
});

// node_modules/ajv/dist/vocabularies/unevaluated/index.js
var require_unevaluated = __commonJS({
  "node_modules/ajv/dist/vocabularies/unevaluated/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var unevaluatedProperties_1 = require_unevaluatedProperties();
    var unevaluatedItems_1 = require_unevaluatedItems();
    var unevaluated = [unevaluatedProperties_1.default, unevaluatedItems_1.default];
    exports.default = unevaluated;
  }
});

// node_modules/ajv/dist/vocabularies/draft2020.js
var require_draft2020 = __commonJS({
  "node_modules/ajv/dist/vocabularies/draft2020.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var core_1 = require_core2();
    var validation_1 = require_validation();
    var applicator_1 = require_applicator();
    var dynamic_1 = require_dynamic();
    var next_1 = require_next();
    var unevaluated_1 = require_unevaluated();
    var format_1 = require_format2();
    var metadata_1 = require_metadata();
    var draft2020Vocabularies = [
      dynamic_1.default,
      core_1.default,
      validation_1.default,
      (0, applicator_1.default)(true),
      format_1.default,
      metadata_1.metadataVocabulary,
      metadata_1.contentVocabulary,
      next_1.default,
      unevaluated_1.default
    ];
    exports.default = draft2020Vocabularies;
  }
});

// node_modules/ajv/dist/refs/json-schema-2020-12/schema.json
var require_schema = __commonJS({
  "node_modules/ajv/dist/refs/json-schema-2020-12/schema.json"(exports, module) {
    module.exports = {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      $id: "https://json-schema.org/draft/2020-12/schema",
      $vocabulary: {
        "https://json-schema.org/draft/2020-12/vocab/core": true,
        "https://json-schema.org/draft/2020-12/vocab/applicator": true,
        "https://json-schema.org/draft/2020-12/vocab/unevaluated": true,
        "https://json-schema.org/draft/2020-12/vocab/validation": true,
        "https://json-schema.org/draft/2020-12/vocab/meta-data": true,
        "https://json-schema.org/draft/2020-12/vocab/format-annotation": true,
        "https://json-schema.org/draft/2020-12/vocab/content": true
      },
      $dynamicAnchor: "meta",
      title: "Core and Validation specifications meta-schema",
      allOf: [
        { $ref: "meta/core" },
        { $ref: "meta/applicator" },
        { $ref: "meta/unevaluated" },
        { $ref: "meta/validation" },
        { $ref: "meta/meta-data" },
        { $ref: "meta/format-annotation" },
        { $ref: "meta/content" }
      ],
      type: ["object", "boolean"],
      $comment: "This meta-schema also defines keywords that have appeared in previous drafts in order to prevent incompatible extensions as they remain in common use.",
      properties: {
        definitions: {
          $comment: '"definitions" has been replaced by "$defs".',
          type: "object",
          additionalProperties: { $dynamicRef: "#meta" },
          deprecated: true,
          default: {}
        },
        dependencies: {
          $comment: '"dependencies" has been split and replaced by "dependentSchemas" and "dependentRequired" in order to serve their differing semantics.',
          type: "object",
          additionalProperties: {
            anyOf: [{ $dynamicRef: "#meta" }, { $ref: "meta/validation#/$defs/stringArray" }]
          },
          deprecated: true,
          default: {}
        },
        $recursiveAnchor: {
          $comment: '"$recursiveAnchor" has been replaced by "$dynamicAnchor".',
          $ref: "meta/core#/$defs/anchorString",
          deprecated: true
        },
        $recursiveRef: {
          $comment: '"$recursiveRef" has been replaced by "$dynamicRef".',
          $ref: "meta/core#/$defs/uriReferenceString",
          deprecated: true
        }
      }
    };
  }
});

// node_modules/ajv/dist/refs/json-schema-2020-12/meta/applicator.json
var require_applicator2 = __commonJS({
  "node_modules/ajv/dist/refs/json-schema-2020-12/meta/applicator.json"(exports, module) {
    module.exports = {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      $id: "https://json-schema.org/draft/2020-12/meta/applicator",
      $vocabulary: {
        "https://json-schema.org/draft/2020-12/vocab/applicator": true
      },
      $dynamicAnchor: "meta",
      title: "Applicator vocabulary meta-schema",
      type: ["object", "boolean"],
      properties: {
        prefixItems: { $ref: "#/$defs/schemaArray" },
        items: { $dynamicRef: "#meta" },
        contains: { $dynamicRef: "#meta" },
        additionalProperties: { $dynamicRef: "#meta" },
        properties: {
          type: "object",
          additionalProperties: { $dynamicRef: "#meta" },
          default: {}
        },
        patternProperties: {
          type: "object",
          additionalProperties: { $dynamicRef: "#meta" },
          propertyNames: { format: "regex" },
          default: {}
        },
        dependentSchemas: {
          type: "object",
          additionalProperties: { $dynamicRef: "#meta" },
          default: {}
        },
        propertyNames: { $dynamicRef: "#meta" },
        if: { $dynamicRef: "#meta" },
        then: { $dynamicRef: "#meta" },
        else: { $dynamicRef: "#meta" },
        allOf: { $ref: "#/$defs/schemaArray" },
        anyOf: { $ref: "#/$defs/schemaArray" },
        oneOf: { $ref: "#/$defs/schemaArray" },
        not: { $dynamicRef: "#meta" }
      },
      $defs: {
        schemaArray: {
          type: "array",
          minItems: 1,
          items: { $dynamicRef: "#meta" }
        }
      }
    };
  }
});

// node_modules/ajv/dist/refs/json-schema-2020-12/meta/unevaluated.json
var require_unevaluated2 = __commonJS({
  "node_modules/ajv/dist/refs/json-schema-2020-12/meta/unevaluated.json"(exports, module) {
    module.exports = {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      $id: "https://json-schema.org/draft/2020-12/meta/unevaluated",
      $vocabulary: {
        "https://json-schema.org/draft/2020-12/vocab/unevaluated": true
      },
      $dynamicAnchor: "meta",
      title: "Unevaluated applicator vocabulary meta-schema",
      type: ["object", "boolean"],
      properties: {
        unevaluatedItems: { $dynamicRef: "#meta" },
        unevaluatedProperties: { $dynamicRef: "#meta" }
      }
    };
  }
});

// node_modules/ajv/dist/refs/json-schema-2020-12/meta/content.json
var require_content = __commonJS({
  "node_modules/ajv/dist/refs/json-schema-2020-12/meta/content.json"(exports, module) {
    module.exports = {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      $id: "https://json-schema.org/draft/2020-12/meta/content",
      $vocabulary: {
        "https://json-schema.org/draft/2020-12/vocab/content": true
      },
      $dynamicAnchor: "meta",
      title: "Content vocabulary meta-schema",
      type: ["object", "boolean"],
      properties: {
        contentEncoding: { type: "string" },
        contentMediaType: { type: "string" },
        contentSchema: { $dynamicRef: "#meta" }
      }
    };
  }
});

// node_modules/ajv/dist/refs/json-schema-2020-12/meta/core.json
var require_core3 = __commonJS({
  "node_modules/ajv/dist/refs/json-schema-2020-12/meta/core.json"(exports, module) {
    module.exports = {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      $id: "https://json-schema.org/draft/2020-12/meta/core",
      $vocabulary: {
        "https://json-schema.org/draft/2020-12/vocab/core": true
      },
      $dynamicAnchor: "meta",
      title: "Core vocabulary meta-schema",
      type: ["object", "boolean"],
      properties: {
        $id: {
          $ref: "#/$defs/uriReferenceString",
          $comment: "Non-empty fragments not allowed.",
          pattern: "^[^#]*#?$"
        },
        $schema: { $ref: "#/$defs/uriString" },
        $ref: { $ref: "#/$defs/uriReferenceString" },
        $anchor: { $ref: "#/$defs/anchorString" },
        $dynamicRef: { $ref: "#/$defs/uriReferenceString" },
        $dynamicAnchor: { $ref: "#/$defs/anchorString" },
        $vocabulary: {
          type: "object",
          propertyNames: { $ref: "#/$defs/uriString" },
          additionalProperties: {
            type: "boolean"
          }
        },
        $comment: {
          type: "string"
        },
        $defs: {
          type: "object",
          additionalProperties: { $dynamicRef: "#meta" }
        }
      },
      $defs: {
        anchorString: {
          type: "string",
          pattern: "^[A-Za-z_][-A-Za-z0-9._]*$"
        },
        uriString: {
          type: "string",
          format: "uri"
        },
        uriReferenceString: {
          type: "string",
          format: "uri-reference"
        }
      }
    };
  }
});

// node_modules/ajv/dist/refs/json-schema-2020-12/meta/format-annotation.json
var require_format_annotation = __commonJS({
  "node_modules/ajv/dist/refs/json-schema-2020-12/meta/format-annotation.json"(exports, module) {
    module.exports = {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      $id: "https://json-schema.org/draft/2020-12/meta/format-annotation",
      $vocabulary: {
        "https://json-schema.org/draft/2020-12/vocab/format-annotation": true
      },
      $dynamicAnchor: "meta",
      title: "Format vocabulary meta-schema for annotation results",
      type: ["object", "boolean"],
      properties: {
        format: { type: "string" }
      }
    };
  }
});

// node_modules/ajv/dist/refs/json-schema-2020-12/meta/meta-data.json
var require_meta_data = __commonJS({
  "node_modules/ajv/dist/refs/json-schema-2020-12/meta/meta-data.json"(exports, module) {
    module.exports = {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      $id: "https://json-schema.org/draft/2020-12/meta/meta-data",
      $vocabulary: {
        "https://json-schema.org/draft/2020-12/vocab/meta-data": true
      },
      $dynamicAnchor: "meta",
      title: "Meta-data vocabulary meta-schema",
      type: ["object", "boolean"],
      properties: {
        title: {
          type: "string"
        },
        description: {
          type: "string"
        },
        default: true,
        deprecated: {
          type: "boolean",
          default: false
        },
        readOnly: {
          type: "boolean",
          default: false
        },
        writeOnly: {
          type: "boolean",
          default: false
        },
        examples: {
          type: "array",
          items: true
        }
      }
    };
  }
});

// node_modules/ajv/dist/refs/json-schema-2020-12/meta/validation.json
var require_validation2 = __commonJS({
  "node_modules/ajv/dist/refs/json-schema-2020-12/meta/validation.json"(exports, module) {
    module.exports = {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      $id: "https://json-schema.org/draft/2020-12/meta/validation",
      $vocabulary: {
        "https://json-schema.org/draft/2020-12/vocab/validation": true
      },
      $dynamicAnchor: "meta",
      title: "Validation vocabulary meta-schema",
      type: ["object", "boolean"],
      properties: {
        type: {
          anyOf: [
            { $ref: "#/$defs/simpleTypes" },
            {
              type: "array",
              items: { $ref: "#/$defs/simpleTypes" },
              minItems: 1,
              uniqueItems: true
            }
          ]
        },
        const: true,
        enum: {
          type: "array",
          items: true
        },
        multipleOf: {
          type: "number",
          exclusiveMinimum: 0
        },
        maximum: {
          type: "number"
        },
        exclusiveMaximum: {
          type: "number"
        },
        minimum: {
          type: "number"
        },
        exclusiveMinimum: {
          type: "number"
        },
        maxLength: { $ref: "#/$defs/nonNegativeInteger" },
        minLength: { $ref: "#/$defs/nonNegativeIntegerDefault0" },
        pattern: {
          type: "string",
          format: "regex"
        },
        maxItems: { $ref: "#/$defs/nonNegativeInteger" },
        minItems: { $ref: "#/$defs/nonNegativeIntegerDefault0" },
        uniqueItems: {
          type: "boolean",
          default: false
        },
        maxContains: { $ref: "#/$defs/nonNegativeInteger" },
        minContains: {
          $ref: "#/$defs/nonNegativeInteger",
          default: 1
        },
        maxProperties: { $ref: "#/$defs/nonNegativeInteger" },
        minProperties: { $ref: "#/$defs/nonNegativeIntegerDefault0" },
        required: { $ref: "#/$defs/stringArray" },
        dependentRequired: {
          type: "object",
          additionalProperties: {
            $ref: "#/$defs/stringArray"
          }
        }
      },
      $defs: {
        nonNegativeInteger: {
          type: "integer",
          minimum: 0
        },
        nonNegativeIntegerDefault0: {
          $ref: "#/$defs/nonNegativeInteger",
          default: 0
        },
        simpleTypes: {
          enum: ["array", "boolean", "integer", "null", "number", "object", "string"]
        },
        stringArray: {
          type: "array",
          items: { type: "string" },
          uniqueItems: true,
          default: []
        }
      }
    };
  }
});

// node_modules/ajv/dist/refs/json-schema-2020-12/index.js
var require_json_schema_2020_12 = __commonJS({
  "node_modules/ajv/dist/refs/json-schema-2020-12/index.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var metaSchema = require_schema();
    var applicator = require_applicator2();
    var unevaluated = require_unevaluated2();
    var content = require_content();
    var core = require_core3();
    var format = require_format_annotation();
    var metadata = require_meta_data();
    var validation = require_validation2();
    var META_SUPPORT_DATA = ["/properties"];
    function addMetaSchema2020($data) {
      ;
      [
        metaSchema,
        applicator,
        unevaluated,
        content,
        core,
        with$data(this, format),
        metadata,
        with$data(this, validation)
      ].forEach((sch) => this.addMetaSchema(sch, void 0, false));
      return this;
      function with$data(ajv, sch) {
        return $data ? ajv.$dataMetaSchema(sch, META_SUPPORT_DATA) : sch;
      }
    }
    exports.default = addMetaSchema2020;
  }
});

// node_modules/ajv/dist/2020.js
var require__ = __commonJS({
  "node_modules/ajv/dist/2020.js"(exports, module) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.MissingRefError = exports.ValidationError = exports.not = exports.or = exports.and = exports.ValueScope = exports.CodeGen = exports.Name = exports.nil = exports.stringify = exports.str = exports._ = exports.KeywordCxt = exports.Ajv2020 = void 0;
    var core_1 = require_core();
    var draft2020_1 = require_draft2020();
    var discriminator_1 = require_discriminator();
    var json_schema_2020_12_1 = require_json_schema_2020_12();
    var META_SCHEMA_ID = "https://json-schema.org/draft/2020-12/schema";
    var Ajv2020 = class extends core_1.default {
      constructor(opts = {}) {
        super({
          ...opts,
          dynamicRef: true,
          next: true,
          unevaluated: true
        });
      }
      _addVocabularies() {
        super._addVocabularies();
        draft2020_1.default.forEach((v) => this.addVocabulary(v));
        if (this.opts.discriminator)
          this.addKeyword(discriminator_1.default);
      }
      _addDefaultMetaSchema() {
        super._addDefaultMetaSchema();
        const { $data, meta } = this.opts;
        if (!meta)
          return;
        json_schema_2020_12_1.default.call(this, $data);
        this.refs["http://json-schema.org/schema"] = META_SCHEMA_ID;
      }
      defaultMeta() {
        return this.opts.defaultMeta = super.defaultMeta() || (this.getSchema(META_SCHEMA_ID) ? META_SCHEMA_ID : void 0);
      }
    };
    exports.Ajv2020 = Ajv2020;
    module.exports = exports = Ajv2020;
    module.exports.Ajv2020 = Ajv2020;
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.default = Ajv2020;
    var validate_1 = require_validate();
    Object.defineProperty(exports, "KeywordCxt", { enumerable: true, get: function() {
      return validate_1.KeywordCxt;
    } });
    var codegen_1 = require_codegen();
    Object.defineProperty(exports, "_", { enumerable: true, get: function() {
      return codegen_1._;
    } });
    Object.defineProperty(exports, "str", { enumerable: true, get: function() {
      return codegen_1.str;
    } });
    Object.defineProperty(exports, "stringify", { enumerable: true, get: function() {
      return codegen_1.stringify;
    } });
    Object.defineProperty(exports, "nil", { enumerable: true, get: function() {
      return codegen_1.nil;
    } });
    Object.defineProperty(exports, "Name", { enumerable: true, get: function() {
      return codegen_1.Name;
    } });
    Object.defineProperty(exports, "CodeGen", { enumerable: true, get: function() {
      return codegen_1.CodeGen;
    } });
    var codegen_2 = require_codegen();
    Object.defineProperty(exports, "ValueScope", { enumerable: true, get: function() {
      return codegen_2.ValueScope;
    } });
    Object.defineProperty(exports, "and", { enumerable: true, get: function() {
      return codegen_2.and;
    } });
    Object.defineProperty(exports, "or", { enumerable: true, get: function() {
      return codegen_2.or;
    } });
    Object.defineProperty(exports, "not", { enumerable: true, get: function() {
      return codegen_2.not;
    } });
    var validation_error_1 = require_validation_error();
    Object.defineProperty(exports, "ValidationError", { enumerable: true, get: function() {
      return validation_error_1.default;
    } });
    var ref_error_1 = require_ref_error();
    Object.defineProperty(exports, "MissingRefError", { enumerable: true, get: function() {
      return ref_error_1.default;
    } });
  }
});

// node_modules/ajv-formats/dist/formats.js
var require_formats = __commonJS({
  "node_modules/ajv-formats/dist/formats.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.formatNames = exports.fastFormats = exports.fullFormats = void 0;
    function fmtDef(validate2, compare) {
      return { validate: validate2, compare };
    }
    exports.fullFormats = {
      // date: http://tools.ietf.org/html/rfc3339#section-5.6
      date: fmtDef(date, compareDate),
      // date-time: http://tools.ietf.org/html/rfc3339#section-5.6
      time: fmtDef(getTime(true), compareTime),
      "date-time": fmtDef(getDateTime(true), compareDateTime),
      "iso-time": fmtDef(getTime(), compareIsoTime),
      "iso-date-time": fmtDef(getDateTime(), compareIsoDateTime),
      // duration: https://tools.ietf.org/html/rfc3339#appendix-A
      duration: /^P(?!$)((\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+S)?)?|(\d+W)?)$/,
      uri,
      "uri-reference": /^(?:[a-z][a-z0-9+\-.]*:)?(?:\/?\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:]|%[0-9a-f]{2})*@)?(?:\[(?:(?:(?:(?:[0-9a-f]{1,4}:){6}|::(?:[0-9a-f]{1,4}:){5}|(?:[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){4}|(?:(?:[0-9a-f]{1,4}:){0,1}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){3}|(?:(?:[0-9a-f]{1,4}:){0,2}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){2}|(?:(?:[0-9a-f]{1,4}:){0,3}[0-9a-f]{1,4})?::[0-9a-f]{1,4}:|(?:(?:[0-9a-f]{1,4}:){0,4}[0-9a-f]{1,4})?::)(?:[0-9a-f]{1,4}:[0-9a-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?))|(?:(?:[0-9a-f]{1,4}:){0,5}[0-9a-f]{1,4})?::[0-9a-f]{1,4}|(?:(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4})?::)|[Vv][0-9a-f]+\.[a-z0-9\-._~!$&'()*+,;=:]+)\]|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)|(?:[a-z0-9\-._~!$&'"()*+,;=]|%[0-9a-f]{2})*)(?::\d*)?(?:\/(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})*)*|\/(?:(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})*)*)?|(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'"()*+,;=:@]|%[0-9a-f]{2})*)*)?(?:\?(?:[a-z0-9\-._~!$&'"()*+,;=:@/?]|%[0-9a-f]{2})*)?(?:#(?:[a-z0-9\-._~!$&'"()*+,;=:@/?]|%[0-9a-f]{2})*)?$/i,
      // uri-template: https://tools.ietf.org/html/rfc6570
      "uri-template": /^(?:(?:[^\x00-\x20"'<>%\\^`{|}]|%[0-9a-f]{2})|\{[+#./;?&=,!@|]?(?:[a-z0-9_]|%[0-9a-f]{2})+(?::[1-9][0-9]{0,3}|\*)?(?:,(?:[a-z0-9_]|%[0-9a-f]{2})+(?::[1-9][0-9]{0,3}|\*)?)*\})*$/i,
      // For the source: https://gist.github.com/dperini/729294
      // For test cases: https://mathiasbynens.be/demo/url-regex
      url: /^(?:https?|ftp):\/\/(?:\S+(?::\S*)?@)?(?:(?!(?:10|127)(?:\.\d{1,3}){3})(?!(?:169\.254|192\.168)(?:\.\d{1,3}){2})(?!172\.(?:1[6-9]|2\d|3[0-1])(?:\.\d{1,3}){2})(?:[1-9]\d?|1\d\d|2[01]\d|22[0-3])(?:\.(?:1?\d{1,2}|2[0-4]\d|25[0-5])){2}(?:\.(?:[1-9]\d?|1\d\d|2[0-4]\d|25[0-4]))|(?:(?:[a-z0-9\u{00a1}-\u{ffff}]+-)*[a-z0-9\u{00a1}-\u{ffff}]+)(?:\.(?:[a-z0-9\u{00a1}-\u{ffff}]+-)*[a-z0-9\u{00a1}-\u{ffff}]+)*(?:\.(?:[a-z\u{00a1}-\u{ffff}]{2,})))(?::\d{2,5})?(?:\/[^\s]*)?$/iu,
      email: /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i,
      hostname: /^(?=.{1,253}\.?$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[-0-9a-z]{0,61}[0-9a-z])?)*\.?$/i,
      // optimized https://www.safaribooksonline.com/library/view/regular-expressions-cookbook/9780596802837/ch07s16.html
      ipv4: /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/,
      ipv6: /^((([0-9a-f]{1,4}:){7}([0-9a-f]{1,4}|:))|(([0-9a-f]{1,4}:){6}(:[0-9a-f]{1,4}|((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3})|:))|(([0-9a-f]{1,4}:){5}(((:[0-9a-f]{1,4}){1,2})|:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3})|:))|(([0-9a-f]{1,4}:){4}(((:[0-9a-f]{1,4}){1,3})|((:[0-9a-f]{1,4})?:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(([0-9a-f]{1,4}:){3}(((:[0-9a-f]{1,4}){1,4})|((:[0-9a-f]{1,4}){0,2}:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(([0-9a-f]{1,4}:){2}(((:[0-9a-f]{1,4}){1,5})|((:[0-9a-f]{1,4}){0,3}:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(([0-9a-f]{1,4}:){1}(((:[0-9a-f]{1,4}){1,6})|((:[0-9a-f]{1,4}){0,4}:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:))|(:(((:[0-9a-f]{1,4}){1,7})|((:[0-9a-f]{1,4}){0,5}:((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}))|:)))$/i,
      regex,
      // uuid: http://tools.ietf.org/html/rfc4122
      uuid: /^(?:urn:uuid:)?[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i,
      // JSON-pointer: https://tools.ietf.org/html/rfc6901
      // uri fragment: https://tools.ietf.org/html/rfc3986#appendix-A
      "json-pointer": /^(?:\/(?:[^~/]|~0|~1)*)*$/,
      "json-pointer-uri-fragment": /^#(?:\/(?:[a-z0-9_\-.!$&'()*+,;:=@]|%[0-9a-f]{2}|~0|~1)*)*$/i,
      // relative JSON-pointer: http://tools.ietf.org/html/draft-luff-relative-json-pointer-00
      "relative-json-pointer": /^(?:0|[1-9][0-9]*)(?:#|(?:\/(?:[^~/]|~0|~1)*)*)$/,
      // the following formats are used by the openapi specification: https://spec.openapis.org/oas/v3.0.0#data-types
      // byte: https://github.com/miguelmota/is-base64
      byte,
      // signed 32 bit integer
      int32: { type: "number", validate: validateInt32 },
      // signed 64 bit integer
      int64: { type: "number", validate: validateInt64 },
      // C-type float
      float: { type: "number", validate: validateNumber },
      // C-type double
      double: { type: "number", validate: validateNumber },
      // hint to the UI to hide input strings
      password: true,
      // unchecked string payload
      binary: true
    };
    exports.fastFormats = {
      ...exports.fullFormats,
      date: fmtDef(/^\d\d\d\d-[0-1]\d-[0-3]\d$/, compareDate),
      time: fmtDef(/^(?:[0-2]\d:[0-5]\d:[0-5]\d|23:59:60)(?:\.\d+)?(?:z|[+-]\d\d(?::?\d\d)?)$/i, compareTime),
      "date-time": fmtDef(/^\d\d\d\d-[0-1]\d-[0-3]\dt(?:[0-2]\d:[0-5]\d:[0-5]\d|23:59:60)(?:\.\d+)?(?:z|[+-]\d\d(?::?\d\d)?)$/i, compareDateTime),
      "iso-time": fmtDef(/^(?:[0-2]\d:[0-5]\d:[0-5]\d|23:59:60)(?:\.\d+)?(?:z|[+-]\d\d(?::?\d\d)?)?$/i, compareIsoTime),
      "iso-date-time": fmtDef(/^\d\d\d\d-[0-1]\d-[0-3]\d[t\s](?:[0-2]\d:[0-5]\d:[0-5]\d|23:59:60)(?:\.\d+)?(?:z|[+-]\d\d(?::?\d\d)?)?$/i, compareIsoDateTime),
      // uri: https://github.com/mafintosh/is-my-json-valid/blob/master/formats.js
      uri: /^(?:[a-z][a-z0-9+\-.]*:)(?:\/?\/)?[^\s]*$/i,
      "uri-reference": /^(?:(?:[a-z][a-z0-9+\-.]*:)?\/?\/)?(?:[^\\\s#][^\s#]*)?(?:#[^\\\s]*)?$/i,
      // email (sources from jsen validator):
      // http://stackoverflow.com/questions/201323/using-a-regular-expression-to-validate-an-email-address#answer-8829363
      // http://www.w3.org/TR/html5/forms.html#valid-e-mail-address (search for 'wilful violation')
      email: /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i
    };
    exports.formatNames = Object.keys(exports.fullFormats);
    function isLeapYear(year) {
      return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    }
    var DATE = /^(\d\d\d\d)-(\d\d)-(\d\d)$/;
    var DAYS = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    function date(str) {
      const matches = DATE.exec(str);
      if (!matches)
        return false;
      const year = +matches[1];
      const month = +matches[2];
      const day = +matches[3];
      return month >= 1 && month <= 12 && day >= 1 && day <= (month === 2 && isLeapYear(year) ? 29 : DAYS[month]);
    }
    function compareDate(d1, d2) {
      if (!(d1 && d2))
        return void 0;
      if (d1 > d2)
        return 1;
      if (d1 < d2)
        return -1;
      return 0;
    }
    var TIME = /^(\d\d):(\d\d):(\d\d(?:\.\d+)?)(z|([+-])(\d\d)(?::?(\d\d))?)?$/i;
    function getTime(strictTimeZone) {
      return function time(str) {
        const matches = TIME.exec(str);
        if (!matches)
          return false;
        const hr = +matches[1];
        const min = +matches[2];
        const sec = +matches[3];
        const tz = matches[4];
        const tzSign = matches[5] === "-" ? -1 : 1;
        const tzH = +(matches[6] || 0);
        const tzM = +(matches[7] || 0);
        if (tzH > 23 || tzM > 59 || strictTimeZone && !tz)
          return false;
        if (hr <= 23 && min <= 59 && sec < 60)
          return true;
        const utcMin = min - tzM * tzSign;
        const utcHr = hr - tzH * tzSign - (utcMin < 0 ? 1 : 0);
        return (utcHr === 23 || utcHr === -1) && (utcMin === 59 || utcMin === -1) && sec < 61;
      };
    }
    function compareTime(s1, s2) {
      if (!(s1 && s2))
        return void 0;
      const t1 = (/* @__PURE__ */ new Date("2020-01-01T" + s1)).valueOf();
      const t2 = (/* @__PURE__ */ new Date("2020-01-01T" + s2)).valueOf();
      if (!(t1 && t2))
        return void 0;
      return t1 - t2;
    }
    function compareIsoTime(t1, t2) {
      if (!(t1 && t2))
        return void 0;
      const a1 = TIME.exec(t1);
      const a2 = TIME.exec(t2);
      if (!(a1 && a2))
        return void 0;
      t1 = a1[1] + a1[2] + a1[3];
      t2 = a2[1] + a2[2] + a2[3];
      if (t1 > t2)
        return 1;
      if (t1 < t2)
        return -1;
      return 0;
    }
    var DATE_TIME_SEPARATOR = /t|\s/i;
    function getDateTime(strictTimeZone) {
      const time = getTime(strictTimeZone);
      return function date_time(str) {
        const dateTime = str.split(DATE_TIME_SEPARATOR);
        return dateTime.length === 2 && date(dateTime[0]) && time(dateTime[1]);
      };
    }
    function compareDateTime(dt1, dt2) {
      if (!(dt1 && dt2))
        return void 0;
      const d1 = new Date(dt1).valueOf();
      const d2 = new Date(dt2).valueOf();
      if (!(d1 && d2))
        return void 0;
      return d1 - d2;
    }
    function compareIsoDateTime(dt1, dt2) {
      if (!(dt1 && dt2))
        return void 0;
      const [d1, t1] = dt1.split(DATE_TIME_SEPARATOR);
      const [d2, t2] = dt2.split(DATE_TIME_SEPARATOR);
      const res = compareDate(d1, d2);
      if (res === void 0)
        return void 0;
      return res || compareTime(t1, t2);
    }
    var NOT_URI_FRAGMENT = /\/|:/;
    var URI = /^(?:[a-z][a-z0-9+\-.]*:)(?:\/?\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:]|%[0-9a-f]{2})*@)?(?:\[(?:(?:(?:(?:[0-9a-f]{1,4}:){6}|::(?:[0-9a-f]{1,4}:){5}|(?:[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){4}|(?:(?:[0-9a-f]{1,4}:){0,1}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){3}|(?:(?:[0-9a-f]{1,4}:){0,2}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){2}|(?:(?:[0-9a-f]{1,4}:){0,3}[0-9a-f]{1,4})?::[0-9a-f]{1,4}:|(?:(?:[0-9a-f]{1,4}:){0,4}[0-9a-f]{1,4})?::)(?:[0-9a-f]{1,4}:[0-9a-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?))|(?:(?:[0-9a-f]{1,4}:){0,5}[0-9a-f]{1,4})?::[0-9a-f]{1,4}|(?:(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4})?::)|[Vv][0-9a-f]+\.[a-z0-9\-._~!$&'()*+,;=:]+)\]|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)|(?:[a-z0-9\-._~!$&'()*+,;=]|%[0-9a-f]{2})*)(?::\d*)?(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*|\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)?|(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)(?:\?(?:[a-z0-9\-._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?(?:#(?:[a-z0-9\-._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?$/i;
    function uri(str) {
      return NOT_URI_FRAGMENT.test(str) && URI.test(str);
    }
    var BYTE = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/gm;
    function byte(str) {
      BYTE.lastIndex = 0;
      return BYTE.test(str);
    }
    var MIN_INT32 = -(2 ** 31);
    var MAX_INT32 = 2 ** 31 - 1;
    function validateInt32(value) {
      return Number.isInteger(value) && value <= MAX_INT32 && value >= MIN_INT32;
    }
    function validateInt64(value) {
      return Number.isInteger(value);
    }
    function validateNumber() {
      return true;
    }
    var Z_ANCHOR = /[^\\]\\Z/;
    function regex(str) {
      if (Z_ANCHOR.test(str))
        return false;
      try {
        new RegExp(str);
        return true;
      } catch (e) {
        return false;
      }
    }
  }
});

// node_modules/ajv-formats/dist/limit.js
var require_limit = __commonJS({
  "node_modules/ajv-formats/dist/limit.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.formatLimitDefinition = void 0;
    var ajv_1 = require_ajv();
    var codegen_1 = require_codegen();
    var ops = codegen_1.operators;
    var KWDs = {
      formatMaximum: { okStr: "<=", ok: ops.LTE, fail: ops.GT },
      formatMinimum: { okStr: ">=", ok: ops.GTE, fail: ops.LT },
      formatExclusiveMaximum: { okStr: "<", ok: ops.LT, fail: ops.GTE },
      formatExclusiveMinimum: { okStr: ">", ok: ops.GT, fail: ops.LTE }
    };
    var error = {
      message: ({ keyword, schemaCode }) => (0, codegen_1.str)`should be ${KWDs[keyword].okStr} ${schemaCode}`,
      params: ({ keyword, schemaCode }) => (0, codegen_1._)`{comparison: ${KWDs[keyword].okStr}, limit: ${schemaCode}}`
    };
    exports.formatLimitDefinition = {
      keyword: Object.keys(KWDs),
      type: "string",
      schemaType: "string",
      $data: true,
      error,
      code(cxt) {
        const { gen, data, schemaCode, keyword, it } = cxt;
        const { opts, self } = it;
        if (!opts.validateFormats)
          return;
        const fCxt = new ajv_1.KeywordCxt(it, self.RULES.all.format.definition, "format");
        if (fCxt.$data)
          validate$DataFormat();
        else
          validateFormat();
        function validate$DataFormat() {
          const fmts = gen.scopeValue("formats", {
            ref: self.formats,
            code: opts.code.formats
          });
          const fmt = gen.const("fmt", (0, codegen_1._)`${fmts}[${fCxt.schemaCode}]`);
          cxt.fail$data((0, codegen_1.or)((0, codegen_1._)`typeof ${fmt} != "object"`, (0, codegen_1._)`${fmt} instanceof RegExp`, (0, codegen_1._)`typeof ${fmt}.compare != "function"`, compareCode(fmt)));
        }
        function validateFormat() {
          const format = fCxt.schema;
          const fmtDef = self.formats[format];
          if (!fmtDef || fmtDef === true)
            return;
          if (typeof fmtDef != "object" || fmtDef instanceof RegExp || typeof fmtDef.compare != "function") {
            throw new Error(`"${keyword}": format "${format}" does not define "compare" function`);
          }
          const fmt = gen.scopeValue("formats", {
            key: format,
            ref: fmtDef,
            code: opts.code.formats ? (0, codegen_1._)`${opts.code.formats}${(0, codegen_1.getProperty)(format)}` : void 0
          });
          cxt.fail$data(compareCode(fmt));
        }
        function compareCode(fmt) {
          return (0, codegen_1._)`${fmt}.compare(${data}, ${schemaCode}) ${KWDs[keyword].fail} 0`;
        }
      },
      dependencies: ["format"]
    };
    var formatLimitPlugin = (ajv) => {
      ajv.addKeyword(exports.formatLimitDefinition);
      return ajv;
    };
    exports.default = formatLimitPlugin;
  }
});

// node_modules/ajv-formats/dist/index.js
var require_dist = __commonJS({
  "node_modules/ajv-formats/dist/index.js"(exports, module) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var formats_1 = require_formats();
    var limit_1 = require_limit();
    var codegen_1 = require_codegen();
    var fullName = new codegen_1.Name("fullFormats");
    var fastName = new codegen_1.Name("fastFormats");
    var formatsPlugin = (ajv, opts = { keywords: true }) => {
      if (Array.isArray(opts)) {
        addFormats(ajv, opts, formats_1.fullFormats, fullName);
        return ajv;
      }
      const [formats, exportName] = opts.mode === "fast" ? [formats_1.fastFormats, fastName] : [formats_1.fullFormats, fullName];
      const list = opts.formats || formats_1.formatNames;
      addFormats(ajv, list, formats, exportName);
      if (opts.keywords)
        (0, limit_1.default)(ajv);
      return ajv;
    };
    formatsPlugin.get = (name, mode = "full") => {
      const formats = mode === "fast" ? formats_1.fastFormats : formats_1.fullFormats;
      const f = formats[name];
      if (!f)
        throw new Error(`Unknown format "${name}"`);
      return f;
    };
    function addFormats(ajv, list, fs, exportName) {
      var _a;
      var _b;
      (_a = (_b = ajv.opts.code).formats) !== null && _a !== void 0 ? _a : _b.formats = (0, codegen_1._)`require("ajv-formats/dist/formats").${exportName}`;
      for (const f of list)
        ajv.addFormat(f, fs[f]);
    }
    module.exports = exports = formatsPlugin;
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.default = formatsPlugin;
  }
});

// src/cli.ts
import {
  closeSync as closeSync2,
  constants as constants2,
  copyFileSync,
  existsSync as existsSync3,
  fstatSync as fstatSync2,
  ftruncateSync,
  lstatSync as lstatSync7,
  mkdtempSync,
  openSync as openSync2,
  readFileSync as readFileSync6,
  realpathSync,
  rmSync,
  writeFileSync as writeFileSync3
} from "node:fs";
import { validateHeaderValue } from "node:http";
import { tmpdir } from "node:os";
import { basename as basename2, dirname as dirname3, join as join3, relative, resolve as resolve4 } from "node:path";
import { fileURLToPath } from "node:url";

// src/canonical.ts
import { createHash } from "node:crypto";
function compareCodeUnits(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    const record2 = value;
    const sorted = /* @__PURE__ */ Object.create(null);
    for (const key of Object.keys(record2).sort(compareCodeUnits)) {
      Object.defineProperty(sorted, key, {
        value: sortKeys(record2[key]),
        enumerable: true,
        writable: true,
        configurable: true
      });
    }
    return sorted;
  }
  return value;
}
function stableStringify(value) {
  return `${JSON.stringify(sortKeys(value), null, 2)}
`;
}
function sha256Hex(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

// src/mcp/errors.ts
var CaptureError = class extends Error {
  stderrTail;
  constructor(message, stderrTail) {
    super(message);
    this.name = "CaptureError";
    this.stderrTail = stderrTail;
  }
};
var STDIO_STDOUT_LIMIT_BYTES = 1048576;
var HTTP_BODY_LIMIT_BYTES = 2097152;

// src/mcp/jsonrpc.ts
function isRecord(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function jsonRpcIdsEqual(left, right) {
  if (left === right) return true;
  if (!isJsonRpcId(left) || !isJsonRpcId(right)) return false;
  return String(left) === String(right);
}
function parseJsonRpc(value) {
  if (!isRecord(value) || value.jsonrpc !== "2.0") {
    throw new CaptureError("Server sent a message that is not JSON-RPC 2.0.");
  }
  const hasId = Object.prototype.hasOwnProperty.call(value, "id");
  const hasMethod = typeof value.method === "string" && value.method.length > 0;
  const hasResult = Object.prototype.hasOwnProperty.call(value, "result");
  const hasError = Object.prototype.hasOwnProperty.call(value, "error");
  if (hasResult && hasError) {
    throw new CaptureError("Server sent a JSON-RPC message with both result and error.");
  }
  if (hasId && !isJsonRpcIdOrNull(value.id)) {
    throw new CaptureError("Server sent a JSON-RPC id that is not a string, number, or null.");
  }
  if (hasMethod) {
    if (hasResult || hasError) {
      throw new CaptureError("Server sent a JSON-RPC message that mixes a method with a result or error.");
    }
    if (hasId && (value.id === null || !isJsonRpcId(value.id))) {
      throw new CaptureError("Server sent a JSON-RPC request id that is not a string or number.");
    }
    return value;
  }
  if (hasResult) {
    if (!hasId || !isJsonRpcId(value.id)) {
      throw new CaptureError("Server sent a JSON-RPC result without a string or number id.");
    }
    return value;
  }
  if (hasError) {
    if (!hasId || !isJsonRpcIdOrNull(value.id)) {
      throw new CaptureError("Server sent a JSON-RPC error without a valid id.");
    }
    if (!isRecord(value.error) || typeof value.error.code !== "number" || typeof value.error.message !== "string") {
      throw new CaptureError("Server returned a malformed JSON-RPC error.");
    }
    return value;
  }
  throw new CaptureError("Server sent a JSON-RPC message that is not a request, notification, result, or error.");
}
function isResponse(message) {
  return "id" in message && ("result" in message || "error" in message) && !("method" in message);
}
function isRequest(message) {
  return "method" in message && "id" in message && !("result" in message) && !("error" in message);
}
function isFailure(message) {
  return isResponse(message) && "error" in message;
}
function isSuccess(message) {
  return isResponse(message) && "result" in message;
}
function supportedVersionsFromError(error) {
  if (!isRecord(error.data) || !Array.isArray(error.data.supported)) return [];
  return error.data.supported.filter((item) => typeof item === "string");
}
function isJsonRpcId(value) {
  return typeof value === "string" || typeof value === "number";
}
function isJsonRpcIdOrNull(value) {
  return value === null || isJsonRpcId(value);
}

// src/load.ts
import { lstatSync as lstatSync2, readFileSync, statSync } from "node:fs";

// src/lock.ts
import { lstatSync, writeFileSync } from "node:fs";
var LOCKFILE_FORMAT = "mcp-catalog-compat.lock.v1";
function hashCatalogFields(catalog) {
  const payload = {
    protocolVersion: catalog.protocolVersion,
    era: catalog.era,
    tools: catalog.tools
  };
  if (catalog.serverInfo) payload.serverInfo = catalog.serverInfo;
  return sha256Hex(stableStringify(payload));
}
function verifyLockfileHash(loaded) {
  const actual = hashCatalogFields({
    protocolVersion: loaded.protocolVersion ?? "",
    era: loaded.era ?? "legacy",
    tools: loaded.tools,
    ...loaded.serverInfo ? { serverInfo: loaded.serverInfo } : {}
  });
  if (typeof loaded.hash !== "string" || loaded.hash.length === 0) {
    return { ok: false, actual };
  }
  return {
    ok: loaded.hash === actual,
    expected: loaded.hash,
    actual
  };
}
function toLockfile(catalog) {
  const tools = [...catalog.tools].sort((a, b) => compareCodeUnits(a.name, b.name));
  const lock = {
    format: LOCKFILE_FORMAT,
    protocolVersion: catalog.protocolVersion,
    era: catalog.era,
    pagination: catalog.pagination,
    tools,
    hash: hashCatalogFields({
      protocolVersion: catalog.protocolVersion,
      era: catalog.era,
      tools,
      ...catalog.serverInfo ? { serverInfo: catalog.serverInfo } : {}
    })
  };
  if (catalog.serverInfo) lock.serverInfo = catalog.serverInfo;
  if (catalog.capabilities) lock.capabilities = catalog.capabilities;
  if (catalog.instructions) lock.instructions = catalog.instructions;
  if (catalog.cache) lock.cache = catalog.cache;
  if (catalog.launch) lock.launch = catalog.launch;
  if (catalog.auth) lock.auth = catalog.auth;
  return lock;
}
function compareCaptureContext(baseline, candidate) {
  const findings = [];
  if (baseline.launch && stableStringify(baseline.launch) !== stableStringify(candidate.launch ?? {})) {
    findings.push({
      severity: "review",
      code: "LAUNCH_PROFILE_CHANGED",
      path: "/launch",
      message: "Launch profile changed. The two catalogs may not have been listed the same way.",
      fix: "Recapture the baseline with the same command, arguments, working directory, or URL."
    });
  }
  if (baseline.auth && stableStringify(baseline.auth) !== stableStringify(candidate.auth ?? {})) {
    findings.push({
      severity: "review",
      code: "AUTH_CONTEXT_CHANGED",
      path: "/auth",
      message: "Auth context changed. A scoped tools/list can differ when header or environment names change.",
      fix: "Check with the same --header or --env names used to capture the baseline. Values are not stored."
    });
  }
  if ((baseline.era !== void 0 || baseline.protocolVersion !== void 0) && (baseline.era !== candidate.era || baseline.protocolVersion !== candidate.protocolVersion)) {
    findings.push({
      severity: "review",
      code: "PROTOCOL_ERA_CHANGED",
      path: "/era",
      message: "Protocol era or version changed. The two catalogs may not have been listed under the same handshake.",
      fix: "Recapture both catalogs against servers that share a protocol era, or review the era change explicitly."
    });
  }
  if (baseline.capabilities !== void 0 && candidate.capabilities !== void 0 && stableStringify(baseline.capabilities) !== stableStringify(candidate.capabilities)) {
    findings.push({
      severity: "review",
      code: "CAPABILITIES_CHANGED",
      path: "/capabilities",
      message: "Server capabilities changed between the two catalogs.",
      fix: "Review whether the capability change affects which tools callers can use."
    });
  }
  if (baseline.instructions !== void 0 && candidate.instructions !== void 0 && baseline.instructions !== candidate.instructions) {
    findings.push({
      severity: "review",
      code: "INSTRUCTIONS_CHANGED",
      path: "/instructions",
      message: "Server instructions changed between the two catalogs.",
      fix: "Review the updated instructions before treating the catalogs as interchangeable."
    });
  }
  if (cacheContractChanged(baseline.cache, candidate.cache)) {
    findings.push({
      severity: "review",
      code: "CACHE_CONTRACT_CHANGED",
      path: "/cache",
      message: "Cache contract changed. ttlMs or cacheScope is not the same as the baseline.",
      fix: "Recapture with the same cache contract, or review whether callers rely on ttlMs or cacheScope."
    });
  }
  return findings;
}
function serializeLockfile(catalog) {
  return stableStringify(toLockfile(catalog));
}
function writeLockfile(path, catalog) {
  try {
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) {
      throw new Error(`Refusing to overwrite symlink ${path}.`);
    }
  } catch (error) {
    if (!isNotFound(error)) throw error;
  }
  writeFileSync(path, serializeLockfile(catalog), "utf8");
}
function cacheContractChanged(baseline, candidate) {
  if (baseline === void 0 && candidate === void 0) return false;
  return stableStringify(baseline ?? {}) !== stableStringify(candidate ?? {});
}
function isNotFound(error) {
  return !!error && typeof error === "object" && "code" in error && error.code === "ENOENT";
}

// src/load.ts
var DEFAULT_CATALOG_MAX_BYTES = 20 * 1024 * 1024;
var LoadError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "LoadError";
  }
};
function loadToolsFromUnknown(value, source) {
  const tools = extractTools(value);
  if (!tools) {
    throw new LoadError(
      `${source}: expected a lockfile, a tools/list result, { "tools": [...] }, or a bare tool array.`
    );
  }
  const seen = /* @__PURE__ */ new Set();
  for (const [index, tool] of tools.entries()) {
    if (!tool || typeof tool !== "object" || Array.isArray(tool)) {
      throw new LoadError(`${source}: tools[${index}] is not an object.`);
    }
    const name = tool.name;
    if (typeof name !== "string" || name.length === 0) {
      throw new LoadError(`${source}: tools[${index}] is missing a name.`);
    }
    if (seen.has(name)) {
      throw new LoadError(`${source}: duplicate tool name "${name}".`);
    }
    seen.add(name);
  }
  return tools;
}
function loadCatalogFile(path, options = {}) {
  const maxBytes = options.maxBytes ?? DEFAULT_CATALOG_MAX_BYTES;
  let linkStat;
  try {
    linkStat = lstatSync2(path);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new LoadError(`Cannot read ${path}: ${message}`);
  }
  if (options.rejectSymlinks && linkStat.isSymbolicLink()) {
    throw new LoadError(`${path}: refusing to load a symlink.`);
  }
  const sizeStat = linkStat.isSymbolicLink() ? statSync(path) : linkStat;
  if (sizeStat.size > maxBytes) {
    throw new LoadError(`${path}: file exceeds the ${maxBytes}-byte catalog size limit.`);
  }
  let raw;
  try {
    raw = readFileSync(path, "utf8");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new LoadError(`Cannot read ${path}: ${message}`);
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new LoadError(`${path}: file is not valid JSON.`);
  }
  const tools = loadToolsFromUnknown(parsed, path);
  return catalogFromUnknown(parsed, tools);
}
function catalogFromUnknown(value, tools) {
  const loaded = { tools };
  if (!value || typeof value !== "object" || Array.isArray(value)) return loaded;
  const record2 = value;
  if (typeof record2.format === "string") loaded.format = record2.format;
  if (typeof record2.protocolVersion === "string") loaded.protocolVersion = record2.protocolVersion;
  if (record2.era === "modern" || record2.era === "legacy") loaded.era = record2.era;
  if (typeof record2.hash === "string") loaded.hash = record2.hash;
  const serverInfo = readServerInfo(record2.serverInfo);
  if (serverInfo) loaded.serverInfo = serverInfo;
  const capabilities = readCapabilities(record2.capabilities);
  if (capabilities) loaded.capabilities = capabilities;
  if (typeof record2.instructions === "string") loaded.instructions = record2.instructions;
  const pagination = readPagination(record2.pagination);
  if (pagination) loaded.pagination = pagination;
  const cache = readCache(record2.cache);
  if (cache) loaded.cache = cache;
  const launch = readLaunch(record2.launch);
  if (launch) loaded.launch = launch;
  const auth = readAuth(record2.auth);
  if (auth) loaded.auth = auth;
  if (loaded.hash !== void 0) {
    loaded.hashValid = verifyLockfileHash(loaded).ok;
  }
  return loaded;
}
function readServerInfo(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return void 0;
  const record2 = value;
  if (typeof record2.name !== "string" || record2.name.length === 0) return void 0;
  const info = { name: record2.name };
  if (typeof record2.version === "string") info.version = record2.version;
  return info;
}
function readCapabilities(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return void 0;
  return value;
}
function readPagination(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return void 0;
  const record2 = value;
  if (typeof record2.pages !== "number" || !Number.isFinite(record2.pages)) return void 0;
  if (typeof record2.complete !== "boolean") return void 0;
  return { pages: record2.pages, complete: record2.complete };
}
function readLaunch(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return void 0;
  const record2 = value;
  if (record2.transport !== "stdio" && record2.transport !== "http") return void 0;
  const launch = { transport: record2.transport };
  if (typeof record2.command === "string") launch.command = record2.command;
  if (Array.isArray(record2.args) && record2.args.every((item) => typeof item === "string")) {
    launch.args = record2.args;
  }
  if (typeof record2.cwd === "string") launch.cwd = record2.cwd;
  if (typeof record2.url === "string") launch.url = record2.url;
  return launch;
}
function readAuth(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return void 0;
  const record2 = value;
  const auth = {};
  if (Array.isArray(record2.envNames) && record2.envNames.every((item) => typeof item === "string")) {
    auth.envNames = record2.envNames;
  }
  if (Array.isArray(record2.headerNames) && record2.headerNames.every((item) => typeof item === "string")) {
    auth.headerNames = record2.headerNames;
  }
  if (auth.envNames === void 0 && auth.headerNames === void 0) return void 0;
  return auth;
}
function readCache(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return void 0;
  const record2 = value;
  const cache = {};
  if (typeof record2.ttlMs === "number" && Number.isFinite(record2.ttlMs)) cache.ttlMs = record2.ttlMs;
  if (typeof record2.cacheScope === "string") cache.cacheScope = record2.cacheScope;
  if (cache.ttlMs === void 0 && cache.cacheScope === void 0) return void 0;
  return cache;
}
function extractTools(value) {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== "object") return null;
  const record2 = value;
  if (Array.isArray(record2.tools)) return record2.tools;
  const result = record2.result;
  if (result && typeof result === "object" && !Array.isArray(result)) {
    const nested = result.tools;
    if (Array.isArray(nested)) return nested;
  }
  return null;
}

// src/mcp/http.ts
import { lookup } from "node:dns/promises";
import * as http from "node:http";
import * as https from "node:https";
import { isIP } from "node:net";
import { brotliDecompressSync, gunzipSync, inflateSync } from "node:zlib";

// src/mcp/protocol.ts
var CLIENT_NAME = "mcp-catalog-compat";
var CLIENT_VERSION = "0.8.0";
var MODERN_PROTOCOL_VERSION = "2026-07-28";
var LEGACY_PROTOCOL_VERSION = "2025-11-25";
var SUPPORTED_PROTOCOL_VERSIONS = [
  "2026-07-28",
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
  "2024-11-05"
];
var MODERN_ERROR_CODES = /* @__PURE__ */ new Set([-32020, -32021, -32022]);
var UNSUPPORTED_PROTOCOL_VERSION = -32022;
function isModernProtocol(version) {
  return version >= MODERN_PROTOCOL_VERSION;
}
function pickSupportedVersion(versions) {
  for (const version of SUPPORTED_PROTOCOL_VERSIONS) {
    if (versions.includes(version)) return version;
  }
  return void 0;
}
function clientMeta(protocolVersion) {
  return {
    "io.modelcontextprotocol/protocolVersion": protocolVersion,
    "io.modelcontextprotocol/clientInfo": {
      name: CLIENT_NAME,
      version: CLIENT_VERSION
    },
    "io.modelcontextprotocol/clientCapabilities": {}
  };
}
function readServerInfo2(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return void 0;
  const record2 = value;
  const nested = record2["io.modelcontextprotocol/serverInfo"];
  const source = nested && typeof nested === "object" && !Array.isArray(nested) ? nested : record2;
  if (typeof source.name !== "string" || source.name.length === 0) return void 0;
  const info = { name: source.name };
  if (typeof source.version === "string") info.version = source.version;
  return info;
}

// src/mcp/http.ts
var DEFAULT_ACCEPT = "application/json, text/event-stream";
var LOCAL_HTTP_HOSTS = /* @__PURE__ */ new Set(["127.0.0.1", "localhost", "::1"]);
var BLOCKED_HTTP_HOSTNAMES = /* @__PURE__ */ new Set([
  "metadata.google.internal",
  "metadata",
  "instance-data"
]);
async function postHttp(target, body, headers, timeoutMs) {
  const url = assertHttpUrl(target.url);
  const pinned = await requirePinnedHost(url);
  return pinnedHttpPost({
    url,
    pinned,
    body,
    headers: mergeRequestHeaders(
      {
        Accept: DEFAULT_ACCEPT,
        "Content-Type": "application/json"
      },
      sanitizeHeaders(target.headers),
      headers
    ),
    timeoutMs,
    maxBytes: HTTP_BODY_LIMIT_BYTES,
    target
  });
}
function createPinnedLookup(pinned) {
  const { address, family } = pinned;
  return (_hostname, options, callback) => {
    if (options?.all) {
      callback(null, [{ address, family }]);
      return;
    }
    callback(null, address, family);
  };
}
async function pinnedHttpPost(options) {
  const { url, pinned, body, timeoutMs } = options;
  const target = options.target ?? { url: url.toString() };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await pinnedRequest({
      url,
      pinned,
      method: "POST",
      headers: options.headers ?? {
        Accept: DEFAULT_ACCEPT,
        "Content-Type": "application/json"
      },
      payload: JSON.stringify(body),
      maxBytes: options.maxBytes ?? HTTP_BODY_LIMIT_BYTES,
      signal: controller.signal,
      label: target.url
    });
    const sessionId = headerValue(response.headers, "mcp-session-id");
    const contentType = headerValue(response.headers, "content-type") ?? "";
    const bodyText = response.bodyText;
    const expectedId = "id" in body ? body.id : void 0;
    if (response.status === 202) {
      return { status: 202, message: void 0, sessionId, bodyText };
    }
    if (contentType.includes("text/event-stream")) {
      const message = readSseResponse(bodyText, expectedId);
      return { status: response.status, message, sessionId, bodyText };
    }
    if (bodyText.trim().length === 0) {
      return { status: response.status, message: void 0, sessionId, bodyText };
    }
    try {
      const parsed = JSON.parse(bodyText);
      const message = parseJsonRpc(parsed);
      assertMatchingResponseId(message, expectedId, target.url);
      return { status: response.status, message, sessionId, bodyText };
    } catch (error) {
      if (response.status >= 400) {
        return { status: response.status, message: void 0, sessionId, bodyText };
      }
      if (error instanceof CaptureError) throw error;
      throw new CaptureError(`HTTP ${response.status} from ${redactUrl(target.url)} was not JSON-RPC.`);
    }
  } catch (error) {
    if (error instanceof CaptureError) throw error;
    const message = redactErrorText(error instanceof Error ? error.message : String(error), target);
    if (controller.signal.aborted) {
      throw new CaptureError(`Timed out contacting ${redactUrl(target.url)}.`);
    }
    throw new CaptureError(`Cannot reach ${redactUrl(target.url)}: ${message}`);
  } finally {
    clearTimeout(timer);
  }
}
async function pinnedRequest(options) {
  const { url, pinned, method, maxBytes, signal, label } = options;
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new CaptureError(`MCP HTTP capture only allows http: and https: URLs, not ${url.protocol}`);
  }
  if (isIP(pinned.address) !== pinned.family || isBlockedHttpHost(pinned.address)) {
    throw new CaptureError(
      `Refusing to contact metadata or link-local address ${pinned.address} at ${redactUrl(label)}.`
    );
  }
  if (url.username || url.password) {
    throw new TypeError("Request cannot be constructed from a URL that includes credentials.");
  }
  if (signal.aborted) throw abortError();
  const hostname = stripHostBrackets(url.hostname);
  const payload = options.payload === void 0 ? void 0 : Buffer.from(options.payload, "utf8");
  const headers = {};
  for (const [name, value] of Object.entries(options.headers)) {
    const lower = name.toLowerCase();
    if (lower === "host" || lower === "content-length" || lower === "transfer-encoding") continue;
    const existing = Object.keys(headers).find((key) => key.toLowerCase() === lower);
    if (existing) delete headers[existing];
    headers[name] = value;
  }
  if (!Object.keys(headers).some((name) => name.toLowerCase() === "accept-encoding")) {
    headers["Accept-Encoding"] = "identity";
  }
  headers.Host = url.host;
  if (payload) headers["Content-Length"] = String(payload.byteLength);
  else if (method === "DELETE") headers["Content-Length"] = "0";
  const requestOptions = {
    protocol: url.protocol,
    hostname,
    port: url.port || (url.protocol === "https:" ? 443 : 80),
    path: `${url.pathname}${url.search}`,
    method,
    headers,
    lookup: createPinnedLookup(pinned),
    agent: false,
    signal
  };
  if (url.protocol === "https:") {
    requestOptions.rejectUnauthorized = true;
    if (isIP(hostname) === 0) requestOptions.servername = url.hostname;
  }
  const transport = url.protocol === "https:" ? https : http;
  const overflow = () => new CaptureError(`HTTP response from ${redactUrl(label)} exceeded the ${maxBytes}-byte limit.`);
  const raw = await new Promise(
    (resolve5, reject) => {
      let settled = false;
      const fail3 = (error) => {
        if (settled) return;
        settled = true;
        reject(error);
        req.destroy();
      };
      const req = transport.request(requestOptions, (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          fail3(new CaptureError(`HTTP redirect from ${redactUrl(label)} is not followed.`));
          return;
        }
        const declared = headerValue(res.headers, "content-length");
        if (declared) {
          const length = Number(declared);
          if (Number.isFinite(length) && length > maxBytes) {
            fail3(overflow());
            return;
          }
        }
        const chunks = [];
        let total = 0;
        res.on("data", (chunk) => {
          if (settled) return;
          total += chunk.byteLength;
          if (total > maxBytes) {
            fail3(overflow());
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", () => {
          if (settled) return;
          settled = true;
          resolve5({ status, headers: res.headers, body: Buffer.concat(chunks) });
        });
        res.on("error", fail3);
        res.on("close", () => {
          if (!settled) fail3(new Error("HTTP response closed before it completed."));
        });
      });
      req.on("upgrade", (_res, socket) => {
        socket.destroy();
        fail3(new Error("HTTP upgrade is not supported."));
      });
      req.on("error", fail3);
      req.end(payload);
    }
  );
  const decoded = decodeBody(raw.body, headerValue(raw.headers, "content-encoding"), maxBytes, overflow);
  return { status: raw.status, headers: raw.headers, bodyText: decoded.toString("utf8") };
}
function decodeBody(body, encoding, maxBytes, overflow) {
  const coding = encoding?.trim().toLowerCase();
  if (!coding || coding === "identity" || body.byteLength === 0) return body;
  const limits = { maxOutputLength: Math.max(1, maxBytes) };
  let decoded;
  try {
    if (coding === "gzip" || coding === "x-gzip") decoded = gunzipSync(body, limits);
    else if (coding === "deflate") decoded = inflateSync(body, limits);
    else if (coding === "br") decoded = brotliDecompressSync(body, limits);
    else return body;
  } catch (error) {
    if (error.code === "ERR_BUFFER_TOO_LARGE") throw overflow();
    throw error;
  }
  if (decoded.byteLength > maxBytes) throw overflow();
  return decoded;
}
function abortError() {
  const error = new Error("This operation was aborted");
  error.name = "AbortError";
  return error;
}
function headerValue(headers, name) {
  const value = headers[name];
  if (value === void 0) return void 0;
  return Array.isArray(value) ? value.join(", ") : value;
}
async function deleteSession(target, sessionId, protocolVersion, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = assertHttpUrl(target.url);
    const pinned = await requirePinnedHost(url);
    await pinnedRequest({
      url,
      pinned,
      method: "DELETE",
      headers: {
        ...sanitizeHeaders(target.headers),
        "MCP-Protocol-Version": protocolVersion,
        "MCP-Session-Id": sessionId
      },
      maxBytes: HTTP_BODY_LIMIT_BYTES,
      signal: controller.signal,
      label: target.url
    });
  } catch {
  } finally {
    clearTimeout(timer);
  }
}
function isModernHttpError(exchange) {
  return !!exchange.message && isFailure(exchange.message) && MODERN_ERROR_CODES.has(exchange.message.error.code);
}
function shouldFallbackToLegacy(exchange) {
  if (isModernHttpError(exchange)) return false;
  if (exchange.status === 401 || exchange.status === 403) return false;
  if (exchange.message && isFailure(exchange.message) && exchange.message.error.code === -32601) {
    return true;
  }
  if (exchange.status === 400 || exchange.status === 404 || exchange.status === 405) return true;
  if (exchange.status === 200 && exchange.message && isFailure(exchange.message)) return true;
  return false;
}
function assertHttpUrl(raw) {
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new CaptureError("MCP HTTP capture needs a valid http: or https: URL.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new CaptureError(`MCP HTTP capture only allows http: and https: URLs, not ${parsed.protocol}`);
  }
  if (isBlockedHttpHost(parsed.hostname)) {
    throw new CaptureError(
      `Refusing to contact metadata or link-local address ${stripHostBrackets(parsed.hostname)} at ${redactUrl(raw)}.`
    );
  }
  return parsed;
}
async function resolveAndValidateHttpHost(url) {
  const literal = stripHostBrackets(url.hostname);
  const hostname = literal.replace(/\.$/, "").toLowerCase();
  if (isBlockedHttpHost(hostname) || isBlockedHttpHost(url.hostname)) {
    throw new CaptureError(
      `Refusing to contact metadata or link-local address ${hostname} at ${redactUrl(url.toString())}.`
    );
  }
  const literalFamily = isIP(literal);
  if (literalFamily === 4 || literalFamily === 6) {
    return { address: literal, family: literalFamily };
  }
  if (LOCAL_HTTP_HOSTS.has(hostname)) {
    return { address: "127.0.0.1", family: 4 };
  }
  let resolved;
  try {
    resolved = await lookup(hostname, { all: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new CaptureError(`Cannot resolve ${hostname} for ${redactUrl(url.toString())}: ${message}`);
  }
  let first;
  for (const entry2 of resolved) {
    if (isBlockedHttpHost(entry2.address)) {
      throw new CaptureError(
        `Refusing to contact metadata or link-local address ${entry2.address} resolved from ${hostname} at ${redactUrl(url.toString())}.`
      );
    }
    const address = stripHostBrackets(entry2.address);
    const family = isIP(address);
    if (family !== 4 && family !== 6) {
      throw new CaptureError(
        `Cannot resolve ${hostname} for ${redactUrl(url.toString())}: resolver returned an invalid address.`
      );
    }
    first ??= { address, family };
  }
  return first;
}
async function requirePinnedHost(url) {
  const pinned = await resolveAndValidateHttpHost(url);
  if (!pinned) {
    throw new CaptureError(
      `Cannot resolve ${stripHostBrackets(url.hostname)} for ${redactUrl(url.toString())}: no addresses returned.`
    );
  }
  return pinned;
}
function isBlockedHttpHost(hostname) {
  const host = stripHostBrackets(hostname).replace(/\.$/, "").toLowerCase();
  if (BLOCKED_HTTP_HOSTNAMES.has(host)) return true;
  const ipv4 = parseIpv4(host);
  if (ipv4 && isBlockedIpv4(ipv4)) return true;
  const hextets = ipv6ToHextets(host);
  if (!hextets) return false;
  if (isIpv6LinkLocal(hextets)) return true;
  if (isAwsIpv6Imds(hextets)) return true;
  const mapped = mappedIpv4(hextets);
  return !!mapped && isBlockedIpv4(mapped);
}
function isBlockedIpv4(octets) {
  if (octets[0] === 0) return true;
  if (octets[0] === 169 && octets[1] === 254) return true;
  if (octets[0] === 100 && octets[1] === 100 && octets[2] === 100 && octets[3] === 200) return true;
  return false;
}
function isIpv6LinkLocal(hextets) {
  const first = hextets[0] ?? 0;
  return (first & 65472) === 65152;
}
function isAwsIpv6Imds(hextets) {
  return hextets[0] === 64768 && hextets[1] === 3778 && hextets[2] === 0 && hextets[3] === 0 && hextets[4] === 0 && hextets[5] === 0 && hextets[6] === 0 && hextets[7] === 596;
}
function mappedIpv4(hextets) {
  const hi = hextets[6] ?? 0;
  const lo = hextets[7] ?? 0;
  const embedded = [hi >> 8, hi & 255, lo >> 8, lo & 255];
  if (hextets.slice(0, 5).every((part) => part === 0) && hextets[5] === 65535) {
    return embedded;
  }
  if (hextets[0] === 0 && hextets[1] === 0 && hextets[2] === 0 && hextets[3] === 0 && hextets[4] === 65535 && hextets[5] === 0) {
    return embedded;
  }
  if (hextets[0] === 100 && hextets[1] === 65435 && hextets[2] === 0 && hextets[3] === 0 && hextets[4] === 0 && hextets[5] === 0) {
    return embedded;
  }
  if (hextets.slice(0, 6).every((part) => part === 0)) {
    if (hi === 0 && (lo === 0 || lo === 1)) return void 0;
    return embedded;
  }
  return void 0;
}
function parseIpv4(host) {
  const parts = host.split(".");
  if (parts.length !== 4) return void 0;
  const octets = parts.map((part) => Number(part));
  if (octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) return void 0;
  return octets;
}
function ipv6ToHextets(address) {
  let addr = stripHostBrackets(address).toLowerCase();
  const zone = addr.indexOf("%");
  if (zone !== -1) addr = addr.slice(0, zone);
  if (!addr.includes(":")) return void 0;
  const lastColon = addr.lastIndexOf(":");
  if (lastColon !== -1 && addr.slice(lastColon + 1).includes(".")) {
    const v4 = parseIpv4(addr.slice(lastColon + 1));
    if (!v4) return void 0;
    const hi = (v4[0] << 8 | v4[1]).toString(16);
    const lo = (v4[2] << 8 | v4[3]).toString(16);
    addr = `${addr.slice(0, lastColon)}:${hi}:${lo}`;
  }
  if ((addr.match(/::/g) ?? []).length > 1) return void 0;
  const compressed = addr.includes("::");
  const [leftRaw, rightRaw] = addr.split("::");
  const left = splitHextets(leftRaw ?? "");
  const right = compressed ? splitHextets(rightRaw ?? "") : [];
  if (!left || !right) return void 0;
  if (!compressed) {
    if (left.length !== 8) return void 0;
    return left;
  }
  const missing = 8 - left.length - right.length;
  if (missing < 0) return void 0;
  return [...left, ...Array(missing).fill(0), ...right];
}
function splitHextets(side) {
  if (side.length === 0) return [];
  const parts = side.split(":");
  const out = [];
  for (const part of parts) {
    if (!/^[0-9a-f]{1,4}$/.test(part)) return void 0;
    out.push(Number.parseInt(part, 16));
  }
  return out;
}
function stripHostBrackets(hostname) {
  if (hostname.startsWith("[") && hostname.endsWith("]") && hostname.length >= 2) {
    return hostname.slice(1, -1);
  }
  return hostname;
}
function readSseResponse(body, id) {
  const events = body.split(/\r?\n\r?\n/);
  let matched;
  for (const event of events) {
    const data = event.split(/\r?\n/).filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trimStart()).join("\n");
    if (data.trim().length === 0) continue;
    let parsed;
    try {
      parsed = JSON.parse(data);
    } catch {
      throw new CaptureError("SSE stream contained a non-JSON data field.");
    }
    const message = parseJsonRpc(parsed);
    if (isResponse(message) && (id === void 0 || jsonRpcIdsEqual(message.id, id))) {
      matched = message;
    }
  }
  return matched;
}
function assertMatchingResponseId(message, expectedId, url) {
  if (expectedId === void 0 || !isResponse(message)) return;
  if (!jsonRpcIdsEqual(message.id, expectedId)) {
    throw new CaptureError(`JSON-RPC response id from ${redactUrl(url)} did not match the request.`);
  }
}
function sanitizeHeaders(headers) {
  return headers ?? {};
}
function mergeRequestHeaders(...groups) {
  const merged = {};
  for (const group of groups) {
    for (const [name, value] of Object.entries(group)) {
      const existing = Object.keys(merged).find((key) => key.toLowerCase() === name.toLowerCase());
      if (existing) delete merged[existing];
      merged[name] = value;
    }
  }
  const acceptKey = Object.keys(merged).find((key) => key.toLowerCase() === "accept");
  const acceptValue = acceptKey ? merged[acceptKey] : DEFAULT_ACCEPT;
  if (acceptKey && acceptKey !== "Accept") delete merged[acceptKey];
  merged.Accept = ensureStreamableAccept(acceptValue ?? DEFAULT_ACCEPT);
  return merged;
}
function ensureStreamableAccept(value) {
  const parts = value.split(",").map((part) => part.trim()).filter((part) => part.length > 0);
  const lowered = parts.map((part) => part.toLowerCase());
  if (!lowered.some((part) => part === "application/json" || part.startsWith("application/json;"))) {
    parts.push("application/json");
  }
  if (!lowered.some((part) => part === "text/event-stream" || part.startsWith("text/event-stream;"))) {
    parts.push("text/event-stream");
  }
  return parts.join(", ");
}
function redactErrorText(message, target) {
  let out = message.split(target.url).join(redactUrl(target.url));
  for (const [name, value] of Object.entries(target.headers ?? {})) {
    if (!value) continue;
    const redacted = redactHeaderValue(name, value);
    if (redacted !== value) out = out.split(value).join(redacted);
  }
  return out;
}
function redactUrl(url) {
  try {
    const parsed = new URL(url);
    if (parsed.username) parsed.username = "***";
    if (parsed.password) parsed.password = "***";
    if (parsed.search) {
      const params = parsed.searchParams;
      for (const key of [...params.keys()]) {
        if (/^(token|access_token|api_key|api-key|apikey|key|password|secret|auth|bearer)$/i.test(key)) {
          params.set(key, "***");
        }
      }
      parsed.search = params.toString() ? `?${params.toString()}` : "";
    }
    const parts = parsed.pathname.split("/");
    parsed.pathname = parts.map((segment, index) => {
      const prev = (parts[index - 1] ?? "").toLowerCase();
      if (segment && (prev === "token" || prev === "tokens" || prev === "bearer" || prev === "access_token" || prev === "api_key" || prev === "api-key" || prev === "apikey" || prev === "key")) {
        return "***";
      }
      return segment;
    }).join("/");
    return parsed.toString();
  } catch {
    return "the MCP endpoint";
  }
}
function redactHeaderValue(name, value) {
  if (/authorization|cookie|token|secret|key|password/i.test(name)) return "[redacted]";
  return value.length > 0 ? "[set]" : value;
}

// src/mcp/spawn.ts
import { existsSync } from "node:fs";
import { delimiter, dirname, isAbsolute, join, resolve } from "node:path";
var WINDOWS_CMD_SHIMS = /* @__PURE__ */ new Set(["npx", "npm", "pnpm", "yarn", "bunx"]);
var WINDOWS_SHIM_SCRIPTS = {
  npx: ["node_modules/npm/bin/npx-cli.js"],
  npm: ["node_modules/npm/bin/npm-cli.js"],
  pnpm: ["node_modules/pnpm/bin/pnpm.cjs", "node_modules/corepack/dist/pnpm.js"],
  yarn: ["node_modules/yarn/bin/yarn.js", "node_modules/corepack/dist/yarn.js"]
};
var CHILD_ENV_ALLOWLIST = [
  "PATH",
  "PATHEXT",
  "SYSTEMROOT",
  "WINDIR",
  "COMSPEC",
  "HOME",
  "USERPROFILE",
  "APPDATA",
  "LOCALAPPDATA",
  "TEMP",
  "TMP",
  "LANG",
  "LC_ALL"
];
var CHILD_ENV_ALLOWLIST_SET = new Set(CHILD_ENV_ALLOWLIST);
var SECRET_ARGV_FLAGS = /* @__PURE__ */ new Set([
  "--api-key",
  "--token",
  "--secret",
  "--password",
  "--auth",
  "--bearer",
  "-k"
]);
var SECRET_ARGV_PREFIXES = [
  "--api-key=",
  "--token=",
  "--secret=",
  "--password=",
  "--auth=",
  "--bearer=",
  "-k="
];
var SECRET_ENV_KEY = /(^|_)(API_KEY|TOKEN|SECRET|PASSWORD|PASS|AUTH|BEARER|CREDENTIAL)(_|$)/i;
var SECRET_QUERY_KEY = /^(token|access_token|api_key|api-key|apikey|key|password|secret|auth|bearer)$/i;
var SECRET_PATH_PREV = /* @__PURE__ */ new Set([
  "token",
  "tokens",
  "bearer",
  "access_token",
  "api_key",
  "api-key",
  "apikey",
  "key"
]);
function resolveExecutable(command, platform = process.platform) {
  if (platform !== "win32") return command;
  const base = command.replaceAll("\\", "/").split("/").pop() ?? command;
  if (/\.(exe|cmd|bat|com)$/i.test(base)) return command;
  if (WINDOWS_CMD_SHIMS.has(base.toLowerCase())) return `${command}.cmd`;
  return command;
}
function resolveSpawn(command, args, platform = process.platform) {
  if (platform !== "win32") return { command, args };
  const name = shimName(command);
  if (!name) return { command: resolveExecutable(command, platform), args };
  if (name === "bunx") {
    const bunx = findCommandFile(command) ?? findCommandFile("bunx.exe") ?? findCommandFile("bun.exe");
    if (bunx && /\.exe$/i.test(bunx)) return { command: bunx, args };
  }
  const commandFile = findCommandFile(command) ?? findCommandFile(`${name}.cmd`);
  const script = (commandFile ? findShimScript(commandFile, name) : void 0) ?? findShimScript(join(dirname(process.execPath), `${name}.cmd`), name);
  if (script && /\.(cjs|mjs|js)$/i.test(script)) {
    return { command: process.execPath, args: [script, ...args] };
  }
  return { command: resolveExecutable(command, platform), args };
}
function buildChildEnv(extra, source = process.env) {
  const env = {};
  for (const [key, value] of Object.entries(source)) {
    if (typeof value !== "string") continue;
    if (CHILD_ENV_ALLOWLIST_SET.has(key.toUpperCase())) env[key] = value;
  }
  for (const [key, value] of Object.entries(extra)) {
    env[key] = value;
  }
  return env;
}
var SECRET_FLAG_NAME = /^--?[a-z0-9_-]*(token|key|secret|password|passwd|auth|bearer|cookie)[a-z0-9_-]*$/i;
var HEADER_FLAGS = /* @__PURE__ */ new Set(["--header", "-h"]);
function redactArgv(args) {
  const redacted = [];
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? "";
    const prefix = SECRET_ARGV_PREFIXES.find((item) => arg.toLowerCase().startsWith(item));
    if (prefix) {
      redacted.push(`${arg.slice(0, prefix.length)}[redacted]`);
      continue;
    }
    const eq = arg.indexOf("=");
    if (eq > 0 && SECRET_FLAG_NAME.test(arg.slice(0, eq))) {
      redacted.push(`${arg.slice(0, eq + 1)}${hidden(arg.slice(eq + 1))}`);
      continue;
    }
    if (HEADER_FLAGS.has(arg.toLowerCase()) && args[index + 1]?.includes(":")) {
      const header = args[index + 1];
      const colon = header.indexOf(":");
      redacted.push(arg, `${header.slice(0, colon + 1)} ${hidden(header.slice(colon + 1).trim())}`);
      index += 1;
      continue;
    }
    if (SECRET_ARGV_FLAGS.has(arg.toLowerCase()) || SECRET_FLAG_NAME.test(arg)) {
      redacted.push(arg);
      const next = args[index + 1];
      if (next !== void 0 && !next.startsWith("-")) {
        redacted.push(hidden(next));
        index += 1;
      }
      continue;
    }
    const envRedacted = redactEnvStyleArg(arg);
    if (envRedacted !== void 0) {
      redacted.push(envRedacted);
      continue;
    }
    redacted.push(redactArgValue(arg));
  }
  return redacted;
}
function hidden(value) {
  return /^(Bearer |Basic |Token )?\$\{[^}]*\}$/.test(value) ? value : "[redacted]";
}
function redactEnvStyleArg(arg) {
  if (arg.includes("://")) return void 0;
  const eq = arg.indexOf("=");
  if (eq <= 0) return void 0;
  const key = arg.slice(0, eq);
  if (!SECRET_ENV_KEY.test(key)) return void 0;
  return `${key}=[redacted]`;
}
function redactUrlPath(pathname) {
  const parts = pathname.split("/");
  return parts.map((segment, index) => {
    const prev = (parts[index - 1] ?? "").toLowerCase();
    if (segment && SECRET_PATH_PREV.has(prev)) return "[redacted]";
    return segment;
  }).join("/");
}
function redactArgValue(value) {
  if (!value.includes("://") && !value.includes("?")) return value;
  try {
    const parsed = new URL(value);
    for (const key of [...parsed.searchParams.keys()]) {
      if (SECRET_QUERY_KEY.test(key)) {
        parsed.searchParams.set(key, "[redacted]");
      }
    }
    parsed.pathname = redactUrlPath(parsed.pathname);
    let redacted = parsed.toString();
    if (parsed.username || parsed.password) {
      redacted = redacted.replace(/:\/\/[^/@]*@/, "://[redacted]@");
    }
    return redacted;
  } catch {
    return value.replace(/:\/\/([^/@\s]+):([^/@\s]+)@/g, "://[redacted]:[redacted]@").replace(
      /([?&](?:access_token|api_key|api-key|apikey|token|key|password|secret|auth|bearer)=)[^&]*/gi,
      "$1[redacted]"
    ).replace(
      /\/(tokens?|apikey|api-key|api_key|key|bearer|access_token)\/[^/?#\s]+/gi,
      "/$1/[redacted]"
    );
  }
}
function shimName(command) {
  const base = command.replaceAll("\\", "/").split("/").pop() ?? command;
  const name = base.replace(/\.(cmd|bat|exe)$/i, "").toLowerCase();
  return WINDOWS_CMD_SHIMS.has(name) ? name : void 0;
}
function pathDirs(source = process.env) {
  const raw = source.PATH ?? source.Path ?? "";
  return raw.split(delimiter).filter((dir) => dir.length > 0);
}
function findCommandFile(command) {
  if (isAbsolute(command) || command.includes("/") || command.includes("\\")) {
    const resolved = resolve(command);
    if (existsSync(resolved)) return resolved;
    if (!/\.(cmd|bat|exe|com)$/i.test(resolved) && existsSync(`${resolved}.cmd`)) {
      return `${resolved}.cmd`;
    }
    if (!/\.(cmd|bat|exe|com)$/i.test(resolved) && existsSync(`${resolved}.exe`)) {
      return `${resolved}.exe`;
    }
    return void 0;
  }
  const names = /\.(cmd|bat|exe|com)$/i.test(command) ? [command] : [`${command}.cmd`, `${command}.exe`, command, `${command}.bat`];
  for (const dir of pathDirs()) {
    for (const name of names) {
      const candidate = join(dir, name);
      if (existsSync(candidate)) return candidate;
    }
  }
  return void 0;
}
function findShimScript(commandFile, name) {
  const dir = dirname(commandFile);
  for (const relative2 of WINDOWS_SHIM_SCRIPTS[name] ?? []) {
    const candidate = join(dir, relative2);
    if (existsSync(candidate)) return candidate;
  }
  const besideNode = WINDOWS_SHIM_SCRIPTS[name]?.[0];
  if (!besideNode) return void 0;
  const fallback = join(dirname(process.execPath), besideNode);
  return existsSync(fallback) ? fallback : void 0;
}

// src/mcp/stdio.ts
import { spawn } from "node:child_process";
var STDERR_LIMIT = 8e3;
var STDIN_GRACE_MS = 500;
var TERM_GRACE_MS = 500;
var StdioTransport = class {
  child;
  pending = /* @__PURE__ */ new Map();
  buffer = "";
  stderr = "";
  closed = false;
  exitError;
  constructor(target) {
    const launched = resolveSpawn(target.command, target.args);
    this.child = spawn(launched.command, launched.args, {
      cwd: target.cwd,
      env: buildChildEnv(target.env ?? {}),
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
      shell: false,
      detached: process.platform !== "win32"
    });
    this.child.stdout.setEncoding("utf8");
    this.child.stderr.setEncoding("utf8");
    this.child.stdin.on("error", () => {
    });
    this.child.stdout.on("data", (chunk) => this.onStdout(chunk));
    this.child.stderr.on("data", (chunk) => this.onStderr(chunk));
    this.child.on("error", (error) => {
      const hint = process.platform === "win32" && /npx(\.cmd)?$/i.test(target.command) ? " On Windows the client launches npx through node and npx-cli.js." : "";
      this.failAll(new CaptureError(`Cannot start ${target.command}: ${error.message}.${hint}`));
    });
    this.child.on("exit", (code, signal) => {
      if (this.closed) return;
      const reason = signal ? `signal ${signal}` : `exit ${code ?? "unknown"}`;
      this.failAll(new CaptureError(`Server process ended before the catalog was captured (${reason}).`, this.stderrTail()));
    });
  }
  stderrTail() {
    const text = this.stderr.trim();
    return text.length > 0 ? text : void 0;
  }
  async request(message, timeoutMs) {
    if (this.exitError) throw this.exitError;
    this.write(message);
    const key = String(message.id);
    return await new Promise((resolve5, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(key);
        this.notify({
          jsonrpc: "2.0",
          method: "notifications/cancelled",
          params: { requestId: message.id, reason: "timeout" }
        });
        reject(new CaptureError(`Timed out waiting for ${message.method}.`, this.stderrTail()));
      }, timeoutMs);
      this.pending.set(key, { resolve: resolve5, reject, timer });
    });
  }
  notify(message) {
    if (this.closed || this.child.stdin.destroyed) return;
    this.write(message);
  }
  async close() {
    if (this.closed) return;
    this.closed = true;
    this.failAll(new CaptureError("Capture closed."));
    try {
      if (!this.child.stdin.destroyed) this.child.stdin.end();
    } catch {
    }
    if (await waitForExit(this.child, STDIN_GRACE_MS)) return;
    sendSignal(this.child, "SIGTERM");
    if (await waitForExit(this.child, TERM_GRACE_MS)) return;
    forceKill(this.child);
    await waitForExit(this.child, TERM_GRACE_MS);
  }
  write(message) {
    const line = `${JSON.stringify(message)}
`;
    try {
      this.child.stdin.write(line);
    } catch {
    }
  }
  onStdout(chunk) {
    if (this.closed || this.exitError) return;
    this.buffer += chunk;
    while (true) {
      const newline = this.buffer.indexOf("\n");
      if (newline === -1) {
        if (utf8Bytes(this.buffer) > STDIO_STDOUT_LIMIT_BYTES) {
          this.buffer = "";
          this.failAll(
            new CaptureError(
              `Server stdout exceeded the ${STDIO_STDOUT_LIMIT_BYTES}-byte unterminated buffer limit.`,
              this.stderrTail()
            )
          );
        }
        return;
      }
      const raw = this.buffer.slice(0, newline).replace(/\r$/, "");
      this.buffer = this.buffer.slice(newline + 1);
      if (utf8Bytes(raw) > STDIO_STDOUT_LIMIT_BYTES) {
        this.buffer = "";
        this.failAll(
          new CaptureError(
            `Server stdout line exceeded the ${STDIO_STDOUT_LIMIT_BYTES}-byte limit.`,
            this.stderrTail()
          )
        );
        return;
      }
      if (raw.trim().length === 0) continue;
      this.onLine(raw);
      if (this.exitError) return;
    }
  }
  onLine(raw) {
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      this.failAll(
        new CaptureError("Server wrote a non-JSON line to stdout. MCP stdout must contain only JSON-RPC messages.", this.stderrTail())
      );
      return;
    }
    let message;
    try {
      message = parseJsonRpc(parsed);
    } catch (error) {
      this.failAll(error instanceof CaptureError ? error : new CaptureError(String(error)));
      return;
    }
    if (isRequest(message)) {
      this.answerServerRequest(message);
      return;
    }
    if (!isResponse(message) || message.id === null) return;
    const pending = this.pending.get(String(message.id));
    if (!pending) return;
    clearTimeout(pending.timer);
    this.pending.delete(String(message.id));
    if (isFailure(message) && message.error.code === void 0) {
      pending.reject(new CaptureError("Server returned a malformed JSON-RPC error."));
      return;
    }
    pending.resolve(message);
  }
  answerServerRequest(message) {
    if (message.method === "ping") {
      this.write({ jsonrpc: "2.0", id: message.id, result: {} });
      return;
    }
    this.write({
      jsonrpc: "2.0",
      id: message.id,
      error: { code: -32601, message: `mcp-compat does not implement ${message.method}` }
    });
  }
  onStderr(chunk) {
    this.stderr += chunk;
    if (this.stderr.length > STDERR_LIMIT) {
      this.stderr = this.stderr.slice(this.stderr.length - STDERR_LIMIT);
    }
  }
  failAll(error) {
    this.exitError = error;
    for (const [key, pending] of this.pending) {
      clearTimeout(pending.timer);
      pending.reject(error);
      this.pending.delete(key);
    }
  }
};
function waitForExit(child2, timeoutMs) {
  if (alreadyExited(child2)) return Promise.resolve(true);
  return Promise.race([onceExit(child2).then(() => true), delay(timeoutMs).then(() => alreadyExited(child2))]);
}
function onceExit(child2) {
  if (alreadyExited(child2)) return Promise.resolve();
  return new Promise((resolve5) => child2.once("exit", () => resolve5()));
}
function alreadyExited(child2) {
  return child2.exitCode !== null || child2.signalCode !== null;
}
function sendSignal(child2, signal) {
  if (alreadyExited(child2) || child2.pid === void 0) return;
  try {
    if (process.platform !== "win32") {
      try {
        process.kill(-child2.pid, signal);
        return;
      } catch {
      }
    }
    child2.kill(signal);
  } catch {
  }
}
function forceKill(child2) {
  if (alreadyExited(child2) || child2.pid === void 0) return;
  try {
    if (process.platform === "win32") {
      const killer = spawn("taskkill", ["/PID", String(child2.pid), "/T", "/F"], {
        shell: false,
        stdio: "ignore",
        windowsHide: true
      });
      killer.on("error", () => {
        try {
          child2.kill();
        } catch {
        }
      });
      return;
    }
    sendSignal(child2, "SIGKILL");
  } catch {
    try {
      child2.kill("SIGKILL");
    } catch {
    }
  }
}
function delay(ms) {
  return new Promise((resolve5) => setTimeout(resolve5, ms));
}
function utf8Bytes(text) {
  return Buffer.byteLength(text, "utf8");
}

// src/mcp/client.ts
var MAX_PAGES = 256;
async function captureStdio(target, options = {}) {
  const timeoutMs = options.timeoutMs ?? 15e3;
  const transport = new StdioTransport(target);
  const ids = { n: 0 };
  try {
    const session = await openStdioSession(transport, ids, timeoutMs);
    const listed = await listStableTools((request) => stdioCall(transport, request, timeoutMs), session, ids);
    return attachCaptureContext(toCapturedCatalog(session, listed), {
      transport: "stdio",
      stdio: target
    });
  } catch (error) {
    throw withStderr(error, transport.stderrTail());
  } finally {
    await transport.close();
  }
}
async function captureHttp(target, options = {}) {
  const timeoutMs = options.timeoutMs ?? 15e3;
  const ids = { n: 0 };
  assertHttpUrl(target.url);
  const http2 = await openHttpSession(target, ids, timeoutMs);
  try {
    const listed = await listStableTools(
      (request) => httpCall(target, request, http2, timeoutMs),
      http2.session,
      ids
    );
    return attachCaptureContext(toCapturedCatalog(http2.session, listed), {
      transport: "http",
      http: target
    });
  } finally {
    if (http2.sessionId) {
      await deleteSession(target, http2.sessionId, http2.session.protocolVersion, timeoutMs);
    }
  }
}
async function openStdioSession(transport, ids, timeoutMs) {
  const started = Date.now();
  const discoverTimeoutMs = Math.max(1, Math.floor(timeoutMs / 2));
  let discover;
  try {
    discover = await transport.request(
      modernRequest(ids, "server/discover", {}, MODERN_PROTOCOL_VERSION),
      discoverTimeoutMs
    );
  } catch (error) {
    if (isTimeoutError(error)) {
      return initializeStdio(transport, ids, remainingTimeout(started, timeoutMs), LEGACY_PROTOCOL_VERSION);
    }
    throw error;
  }
  if (isValidDiscoverResult(discover)) {
    return modernSessionFromDiscover(discover);
  }
  if (isFailure(discover) && MODERN_ERROR_CODES.has(discover.error.code)) {
    const version = retryVersion(discover);
    if (version === MODERN_PROTOCOL_VERSION) {
      throw new CaptureError(`Server rejected protocol ${MODERN_PROTOCOL_VERSION}.`);
    }
    if (isModernProtocol(version)) {
      const retry = await transport.request(
        modernRequest(ids, "server/discover", {}, version),
        remainingTimeout(started, timeoutMs)
      );
      if (isFailure(retry) || !isValidDiscoverResult(retry)) {
        throw rpcError("server/discover", retry);
      }
      return modernSessionFromDiscover(retry, version);
    }
    return initializeStdio(transport, ids, remainingTimeout(started, timeoutMs), version);
  }
  return initializeStdio(transport, ids, remainingTimeout(started, timeoutMs), LEGACY_PROTOCOL_VERSION);
}
async function initializeStdio(transport, ids, timeoutMs, requested) {
  const response = await transport.request(legacyInitialize(ids, requested), Math.max(1, timeoutMs));
  if (isFailure(response)) throw rpcError("initialize", response);
  const session = legacySessionFromInitialize(response, requested);
  transport.notify({ jsonrpc: "2.0", method: "notifications/initialized" });
  return session;
}
async function openHttpSession(target, ids, timeoutMs) {
  const probe = modernRequest(ids, "server/discover", {}, MODERN_PROTOCOL_VERSION);
  const exchange = await postHttp(target, probe, modernHeaders(MODERN_PROTOCOL_VERSION, probe.method), timeoutMs);
  if (exchange.message && isValidDiscoverResult(exchange.message) && exchange.status >= 200 && exchange.status < 300) {
    return { session: modernSessionFromDiscover(exchange.message) };
  }
  if (exchange.message && isFailure(exchange.message) && isModernHttpError(exchange)) {
    const version = retryVersion(exchange.message);
    if (isModernProtocol(version)) {
      const retry = modernRequest(ids, "server/discover", {}, version);
      const retried = await postHttp(target, retry, modernHeaders(version, retry.method), timeoutMs);
      if (!retried.message || isFailure(retried.message) || !isValidDiscoverResult(retried.message)) {
        throw new CaptureError(`Modern MCP server at ${redactUrl(target.url)} rejected discovery.`);
      }
      return { session: modernSessionFromDiscover(retried.message, version) };
    }
    return initializeHttp(target, ids, timeoutMs, version);
  }
  if (shouldFallbackToLegacy(exchange) || exchange.message && !isFailure(exchange.message) && !isValidDiscoverResult(exchange.message)) {
    return initializeHttp(target, ids, timeoutMs, LEGACY_PROTOCOL_VERSION);
  }
  throw new CaptureError(`HTTP ${exchange.status} from ${redactUrl(target.url)}.`);
}
async function initializeHttp(target, ids, timeoutMs, requested) {
  const request = legacyInitialize(ids, requested);
  const exchange = await postHttp(target, request, {}, timeoutMs);
  if (!exchange.message || isFailure(exchange.message)) {
    throw new CaptureError(`Legacy initialize failed at ${redactUrl(target.url)} (HTTP ${exchange.status}).`);
  }
  const session = legacySessionFromInitialize(exchange.message, requested);
  const headers = {
    "MCP-Protocol-Version": session.protocolVersion
  };
  if (exchange.sessionId) headers["MCP-Session-Id"] = exchange.sessionId;
  await postHttp(target, { jsonrpc: "2.0", method: "notifications/initialized" }, headers, timeoutMs);
  const opened = { session };
  if (exchange.sessionId) opened.sessionId = exchange.sessionId;
  return opened;
}
async function listStableTools(call, session, ids) {
  const first = await listAllTools(call, session, ids);
  const second = await listAllTools(call, session, ids);
  if (stableStringify(first.tools) !== stableStringify(second.tools)) {
    throw new CaptureError(
      "tools/list is not stable: two listings of the same server disagreed on names, schemas, descriptions, or _meta."
    );
  }
  return first;
}
async function listAllTools(call, session, ids) {
  const tools = [];
  const seenCursors = /* @__PURE__ */ new Set();
  let cursor;
  let pages = 0;
  let cache;
  while (true) {
    pages += 1;
    if (pages > MAX_PAGES) {
      throw new CaptureError(`tools/list exceeded ${MAX_PAGES} pages.`);
    }
    const params = {};
    if (cursor !== void 0) params.cursor = cursor;
    const request = session.era === "modern" ? modernRequest(ids, "tools/list", params, session.protocolVersion) : legacyRequest(ids, "tools/list", params);
    const response = await call(request);
    if (isFailure(response)) throw rpcError("tools/list", response);
    if (!isSuccess(response) || !isRecord(response.result) || !Array.isArray(response.result.tools)) {
      throw new CaptureError("tools/list did not return a tools array.");
    }
    if (session.era === "modern" && response.result.resultType === "input_required") {
      throw new CaptureError("tools/list returned resultType input_required and cannot be captured unattended.");
    }
    try {
      tools.push(...loadToolsFromUnknown({ tools: response.result.tools }, "tools/list"));
    } catch (error) {
      const message = error instanceof LoadError || error instanceof Error ? error.message : String(error);
      throw new CaptureError(message);
    }
    const pageCache = readCache2(response.result);
    if (pageCache) cache = pageCache;
    const next = response.result.nextCursor;
    if (next === void 0 || next === null) break;
    if (typeof next !== "string") {
      throw new CaptureError("tools/list nextCursor must be a string.");
    }
    if (seenCursors.has(next)) {
      throw new CaptureError("tools/list repeated a pagination cursor.");
    }
    seenCursors.add(next);
    cursor = next;
  }
  const names = /* @__PURE__ */ new Set();
  for (const tool of tools) {
    if (names.has(tool.name)) {
      throw new CaptureError(`Server listed duplicate tool name "${tool.name}".`);
    }
    names.add(tool.name);
  }
  const listed = {
    tools: tools.sort((a, b) => compareCodeUnits(a.name, b.name)),
    pagination: { pages, complete: true }
  };
  if (cache) listed.cache = cache;
  return listed;
}
function toCapturedCatalog(session, listed) {
  const catalog = {
    protocolVersion: session.protocolVersion,
    era: session.era,
    pagination: listed.pagination,
    tools: listed.tools
  };
  if (session.serverInfo) catalog.serverInfo = session.serverInfo;
  if (session.capabilities) catalog.capabilities = session.capabilities;
  if (session.instructions) catalog.instructions = session.instructions;
  if (listed.cache) catalog.cache = listed.cache;
  return catalog;
}
function attachCaptureContext(catalog, target) {
  if (target.transport === "stdio") {
    const launch = {
      transport: "stdio",
      command: target.stdio.command,
      args: redactArgv([...target.stdio.args])
    };
    if (target.stdio.cwd) launch.cwd = target.stdio.cwd;
    catalog.launch = launch;
    const envNames = Object.keys(target.stdio.env ?? {}).sort(compareCodeUnits);
    if (envNames.length > 0) catalog.auth = { envNames };
    return catalog;
  }
  catalog.launch = {
    transport: "http",
    url: redactUrl(target.http.url)
  };
  const headerNames = Object.keys(target.http.headers ?? {}).map((name) => name.toLowerCase()).sort(compareCodeUnits);
  if (headerNames.length > 0) catalog.auth = { headerNames };
  return catalog;
}
function readCache2(result) {
  const cache = {};
  if (typeof result.ttlMs === "number" && Number.isFinite(result.ttlMs)) cache.ttlMs = result.ttlMs;
  if (typeof result.cacheScope === "string") cache.cacheScope = result.cacheScope;
  if (cache.ttlMs === void 0 && cache.cacheScope === void 0) return void 0;
  return cache;
}
async function stdioCall(transport, request, timeoutMs) {
  return transport.request(request, timeoutMs);
}
async function httpCall(target, request, http2, timeoutMs) {
  const headers = http2.session.era === "modern" ? modernHeaders(http2.session.protocolVersion, request.method) : legacyHeaders(http2.session.protocolVersion, http2.sessionId);
  const exchange = await postHttp(target, request, headers, timeoutMs);
  if (!exchange.message) {
    throw new CaptureError(`HTTP ${exchange.status} from ${redactUrl(target.url)} had no JSON-RPC response.`);
  }
  return exchange.message;
}
function isValidDiscoverResult(message) {
  if (!isSuccess(message) || !isRecord(message.result)) return false;
  const versions = message.result.supportedVersions;
  if (!Array.isArray(versions) || versions.length === 0) return false;
  return versions.every((item) => typeof item === "string" && item.length > 0);
}
function modernSessionFromDiscover(message, requested = MODERN_PROTOCOL_VERSION) {
  if (!isSuccess(message) || !isRecord(message.result)) {
    throw new CaptureError("server/discover did not return a result.");
  }
  const versions = Array.isArray(message.result.supportedVersions) ? message.result.supportedVersions.filter((item) => typeof item === "string") : [requested];
  const protocolVersion = pickSupportedVersion(versions) ?? requested;
  if (!isModernProtocol(protocolVersion) && versions.length > 0 && !versions.includes(protocolVersion)) {
    throw new CaptureError("Server does not share a protocol version with mcp-compat.");
  }
  const session = {
    protocolVersion: isModernProtocol(protocolVersion) ? protocolVersion : requested,
    era: "modern"
  };
  const serverInfo = readServerInfo2(message.result._meta) ?? readServerInfo2(message.result.serverInfo);
  if (serverInfo) session.serverInfo = serverInfo;
  const capabilities = readCapabilities2(message.result.capabilities);
  if (capabilities) session.capabilities = capabilities;
  const instructions = readInstructions(message.result.instructions);
  if (instructions) session.instructions = instructions;
  return session;
}
function legacySessionFromInitialize(message, requested) {
  if (!isSuccess(message) || !isRecord(message.result)) {
    throw new CaptureError("initialize did not return a result.");
  }
  const protocolVersion = typeof message.result.protocolVersion === "string" ? message.result.protocolVersion : requested;
  if (isModernProtocol(protocolVersion)) {
    throw new CaptureError("Server negotiated a modern protocol version through the legacy handshake.");
  }
  const session = { protocolVersion, era: "legacy" };
  const serverInfo = readServerInfo2(message.result.serverInfo);
  if (serverInfo) session.serverInfo = serverInfo;
  const capabilities = readCapabilities2(message.result.capabilities);
  if (capabilities) session.capabilities = capabilities;
  const instructions = readInstructions(message.result.instructions);
  if (instructions) session.instructions = instructions;
  return session;
}
function readCapabilities2(value) {
  if (!isRecord(value)) return void 0;
  return value;
}
function readInstructions(value) {
  return typeof value === "string" ? value : void 0;
}
function modernRequest(ids, method, params, protocolVersion) {
  ids.n += 1;
  return {
    jsonrpc: "2.0",
    id: ids.n,
    method,
    params: { ...params, _meta: clientMeta(protocolVersion) }
  };
}
function legacyRequest(ids, method, params) {
  ids.n += 1;
  const request = { jsonrpc: "2.0", id: ids.n, method };
  if (Object.keys(params).length > 0) request.params = params;
  return request;
}
function legacyInitialize(ids, protocolVersion) {
  ids.n += 1;
  return {
    jsonrpc: "2.0",
    id: ids.n,
    method: "initialize",
    params: {
      protocolVersion,
      capabilities: {},
      clientInfo: { name: CLIENT_NAME, version: CLIENT_VERSION }
    }
  };
}
function modernHeaders(protocolVersion, method) {
  return {
    "MCP-Protocol-Version": protocolVersion,
    "Mcp-Method": method
  };
}
function legacyHeaders(protocolVersion, sessionId) {
  const headers = { "MCP-Protocol-Version": protocolVersion };
  if (sessionId) headers["MCP-Session-Id"] = sessionId;
  return headers;
}
function retryVersion(message) {
  if (!isFailure(message)) return LEGACY_PROTOCOL_VERSION;
  if (message.error.code !== UNSUPPORTED_PROTOCOL_VERSION) {
    throw rpcError("protocol", message);
  }
  const picked = pickSupportedVersion(supportedVersionsFromError(message.error));
  if (!picked) {
    throw new CaptureError("Server does not share a protocol version with mcp-compat.");
  }
  return picked;
}
function rpcError(method, message) {
  if (!isFailure(message)) return new CaptureError(`${method} failed.`);
  return new CaptureError(`${method} failed: ${message.error.message}`);
}
function withStderr(error, stderrTail) {
  if (error instanceof CaptureError) {
    if (!error.stderrTail && stderrTail) return new CaptureError(error.message, stderrTail);
    return error;
  }
  const message = error instanceof Error ? error.message : String(error);
  return new CaptureError(message, stderrTail);
}
function isTimeoutError(error) {
  return error instanceof CaptureError && /Timed out waiting for /.test(error.message);
}
function remainingTimeout(started, timeoutMs) {
  return Math.max(1, timeoutMs - (Date.now() - started));
}

// src/snapshot.ts
async function captureCatalog(target, options = {}) {
  if (target.transport === "stdio") return captureStdio(target.stdio, options);
  return captureHttp(target.http, options);
}
function serializeCatalog(catalog) {
  return serializeLockfile(catalog);
}
function writeCatalog(path, catalog) {
  writeLockfile(path, catalog);
}

// src/behavior/args.ts
var COMPOSITION = ["anyOf", "oneOf", "allOf", "not", "$ref", "if", "then", "else"];
var OBJECT_KEYS = /* @__PURE__ */ new Set([
  "type",
  "properties",
  "required",
  "additionalProperties",
  "title",
  "description",
  "$comment",
  "$schema",
  "$id"
]);
var PROPERTY_KEYS = /* @__PURE__ */ new Set([
  "type",
  "enum",
  "const",
  "title",
  "description",
  "default",
  "examples",
  "$comment",
  "minLength",
  "minimum",
  "exclusiveMinimum",
  "format"
]);
var FORMAT_LITERALS = {
  email: "user@example.com",
  uri: "https://example.com/",
  date: "2020-01-01",
  "date-time": "2020-01-01T00:00:00Z",
  uuid: "00000000-0000-4000-8000-000000000000"
};
function generateMinimalArgs(schema) {
  if (schema === void 0) {
    return fail("Tool has no inputSchema, so a valid argument object cannot be proven.");
  }
  if (schema === true || schema === false) {
    return fail("Boolean schemas are not proven argument generators.");
  }
  if (hasComposition(schema)) {
    return fail("inputSchema uses anyOf, $ref, or other composition, so arguments are not generated.");
  }
  if (!isGeneratableObject(schema)) {
    return fail("Minimal arguments are generated only for an object inputSchema.");
  }
  const required = requiredNames(schema);
  if (!required.ok) return required;
  const properties = asRecord(schema.properties);
  const value = {};
  for (const name of required.names) {
    const property = properties[name];
    if (property === void 0) {
      return fail(`Required property "${name}" has no schema, so a value cannot be proven.`);
    }
    const generated = generateProperty(property, name);
    if (!generated.ok) return generated;
    value[name] = generated.value;
  }
  return { ok: true, value };
}
function requiredPropertyNames(schema) {
  if (schema === void 0 || schema === true || schema === false) return [];
  if (!isRecord2(schema)) return [];
  const required = schema.required;
  if (!Array.isArray(required)) return [];
  return required.filter((item) => typeof item === "string" && item.length > 0);
}
function isGeneratableObject(schema) {
  if (!isObjectType(schema.type)) return false;
  if (schema.additionalProperties !== void 0 && schema.additionalProperties !== true && schema.additionalProperties !== false) {
    return false;
  }
  for (const key of Object.keys(schema)) {
    if (!OBJECT_KEYS.has(key)) return false;
  }
  if (schema.properties !== void 0 && !isRecord2(schema.properties)) return false;
  return true;
}
function requiredNames(schema) {
  if (schema.required === void 0) return { ok: true, names: [] };
  if (!Array.isArray(schema.required)) {
    return fail("inputSchema.required must be an array of property names.");
  }
  const names = [];
  for (const item of schema.required) {
    if (typeof item !== "string" || item.length === 0) {
      return fail("inputSchema.required must contain non-empty strings.");
    }
    names.push(item);
  }
  return { ok: true, names };
}
function generateProperty(schema, name) {
  if (schema === true || schema === false || !isRecord2(schema)) {
    return fail(`Required property "${name}" does not have a proven primitive schema.`);
  }
  if (hasComposition(schema)) {
    return fail(`Required property "${name}" uses anyOf, $ref, or other composition.`);
  }
  for (const key of Object.keys(schema)) {
    if (!PROPERTY_KEYS.has(key)) {
      return fail(`Required property "${name}" has keyword "${key}", which is outside the proven subset.`);
    }
  }
  if ("const" in schema) {
    if (!isJsonPrimitive(schema.const)) {
      return fail(`Required property "${name}" has a non-primitive const.`);
    }
    if (!valueMatchesType(schema.const, schema.type) || !valueSatisfiesConstraints(schema.const, schema)) {
      return fail(`Required property "${name}" const does not match its declared type or constraints.`);
    }
    return { ok: true, value: schema.const };
  }
  if ("enum" in schema) {
    if (!Array.isArray(schema.enum) || schema.enum.length === 0) {
      return fail(`Required property "${name}" enum is empty or invalid.`);
    }
    const match = schema.enum.find(
      (item) => isJsonPrimitive(item) && valueMatchesType(item, schema.type) && valueSatisfiesConstraints(item, schema)
    );
    if (match === void 0) {
      return fail(`Required property "${name}" enum has no proven primitive value.`);
    }
    return { ok: true, value: match };
  }
  const type = schema.type;
  if (type === "string" || type === void 0 && typeof schema.format === "string") {
    const generated = generateString(schema);
    if (generated === void 0) {
      return fail(`Required property "${name}" string constraints cannot be satisfied with a proven value.`);
    }
    return { ok: true, value: generated };
  }
  if (type === "number" || type === "integer") {
    const generated = generateNumber(schema, type === "integer");
    if (generated === void 0) {
      return fail(`Required property "${name}" numeric constraints cannot be satisfied with a proven value.`);
    }
    return { ok: true, value: generated };
  }
  if (type === "boolean") return { ok: true, value: true };
  return fail(
    `Required property "${name}" must be string, number, integer, boolean, enum, or const.`
  );
}
function generateString(schema) {
  let value = "mcp-compat";
  if (schema.format !== void 0) {
    if (typeof schema.format !== "string" || FORMAT_LITERALS[schema.format] === void 0) return void 0;
    value = FORMAT_LITERALS[schema.format];
  }
  if (schema.minLength !== void 0) {
    if (typeof schema.minLength !== "number" || !Number.isInteger(schema.minLength) || schema.minLength < 0) {
      return void 0;
    }
    if (value.length < schema.minLength) {
      if (schema.format !== void 0) return void 0;
      value = value.padEnd(schema.minLength, "x");
    }
  }
  if (!valueSatisfiesConstraints(value, schema)) return void 0;
  return value;
}
function generateNumber(schema, integer) {
  let value = 1;
  if (typeof schema.minimum === "number" && Number.isFinite(schema.minimum)) {
    value = Math.max(value, integer ? Math.ceil(schema.minimum) : schema.minimum);
  }
  if (typeof schema.exclusiveMinimum === "number" && Number.isFinite(schema.exclusiveMinimum)) {
    const next = integer ? Math.floor(schema.exclusiveMinimum) + 1 : exclusiveNext(schema.exclusiveMinimum);
    value = Math.max(value, next);
  }
  if (integer && !Number.isInteger(value)) value = Math.ceil(value);
  if (!Number.isFinite(value) || !valueSatisfiesConstraints(value, schema)) return void 0;
  return value;
}
function exclusiveNext(bound2) {
  const candidate = bound2 + 1;
  return candidate > bound2 ? candidate : bound2 + Number.EPSILON;
}
function valueSatisfiesConstraints(value, schema) {
  if (typeof value === "string") {
    if (typeof schema.minLength === "number" && value.length < schema.minLength) return false;
    if (typeof schema.format === "string" && !formatMatches(schema.format, value)) return false;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    if (typeof schema.minimum === "number" && value < schema.minimum) return false;
    if (typeof schema.exclusiveMinimum === "number" && value <= schema.exclusiveMinimum) return false;
  }
  return true;
}
function formatMatches(format, value) {
  if (format === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  if (format === "uri") {
    try {
      const url = new URL(value);
      return url.protocol.length > 1;
    } catch {
      return false;
    }
  }
  if (format === "date") return /^\d{4}-\d{2}-\d{2}$/.test(value);
  if (format === "date-time") return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value);
  if (format === "uuid") {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  }
  return false;
}
function hasComposition(schema) {
  return COMPOSITION.some((key) => key in schema);
}
function isObjectType(type) {
  if (type === "object") return true;
  return Array.isArray(type) && type.length === 1 && type[0] === "object";
}
function valueMatchesType(value, type) {
  if (type === void 0) return true;
  if (type === "string") return typeof value === "string";
  if (type === "boolean") return typeof value === "boolean";
  if (type === "number") return typeof value === "number";
  if (type === "integer") return typeof value === "number" && Number.isInteger(value);
  return false;
}
function isJsonPrimitive(value) {
  return value === null || typeof value === "string" || typeof value === "boolean" || typeof value === "number" && Number.isFinite(value);
}
function asRecord(value) {
  return isRecord2(value) ? value : {};
}
function isRecord2(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function fail(reason) {
  return { ok: false, reason };
}

// src/behavior/session.ts
async function openCallSession(target, timeoutMs) {
  if (target.transport === "stdio") return openStdioCallSession(target.stdio, timeoutMs);
  return openHttpCallSession(target.http, timeoutMs);
}
async function openStdioCallSession(target, timeoutMs) {
  const transport = new StdioTransport(target);
  const ids = { n: 0 };
  try {
    const session = await openStdioSession2(transport, ids, timeoutMs);
    return {
      era: session.era,
      protocolVersion: session.protocolVersion,
      async callTool(name, args, callTimeoutMs) {
        return transport.request(toolCallRequest(ids, session, name, args), callTimeoutMs);
      },
      async ping(pingTimeoutMs) {
        const request = listRequest(ids, session);
        const response = await transport.request(request, pingTimeoutMs);
        if (isFailure(response)) {
          throw new CaptureError(`tools/list failed after a tool call: ${response.error.message}`);
        }
      },
      async close() {
        await transport.close();
      }
    };
  } catch (error) {
    await transport.close();
    throw withStderr2(error, transport.stderrTail());
  }
}
async function openHttpCallSession(target, timeoutMs) {
  const ids = { n: 0 };
  const http2 = await openHttpSession2(target, ids, timeoutMs);
  return {
    era: http2.session.era,
    protocolVersion: http2.session.protocolVersion,
    async callTool(name, args, callTimeoutMs) {
      return httpCall2(target, toolCallRequest(ids, http2.session, name, args), http2, callTimeoutMs);
    },
    async ping(pingTimeoutMs) {
      const response = await httpCall2(target, listRequest(ids, http2.session), http2, pingTimeoutMs);
      if (isFailure(response)) {
        throw new CaptureError(`tools/list failed after a tool call: ${response.error.message}`);
      }
    },
    async close() {
      if (http2.sessionId) {
        await deleteSession(target, http2.sessionId, http2.session.protocolVersion, timeoutMs);
      }
    }
  };
}
async function openStdioSession2(transport, ids, timeoutMs) {
  const discover = await transport.request(
    modernRequest2(ids, "server/discover", {}, MODERN_PROTOCOL_VERSION),
    timeoutMs
  );
  if (!isFailure(discover)) {
    return modernSessionFromDiscover2(discover);
  }
  if (MODERN_ERROR_CODES.has(discover.error.code)) {
    const version = retryVersion2(discover);
    if (version === MODERN_PROTOCOL_VERSION) {
      throw new CaptureError(`Server rejected protocol ${MODERN_PROTOCOL_VERSION}.`);
    }
    if (isModernProtocol(version)) {
      const retry = await transport.request(modernRequest2(ids, "server/discover", {}, version), timeoutMs);
      if (isFailure(retry)) throw rpcError2("server/discover", retry);
      return modernSessionFromDiscover2(retry, version);
    }
    return initializeStdio2(transport, ids, timeoutMs, version);
  }
  return initializeStdio2(transport, ids, timeoutMs, LEGACY_PROTOCOL_VERSION);
}
async function initializeStdio2(transport, ids, timeoutMs, requested) {
  const response = await transport.request(legacyInitialize2(ids, requested), timeoutMs);
  if (isFailure(response)) throw rpcError2("initialize", response);
  const session = legacySessionFromInitialize2(response, requested);
  transport.notify({ jsonrpc: "2.0", method: "notifications/initialized" });
  return session;
}
async function openHttpSession2(target, ids, timeoutMs) {
  const probe = modernRequest2(ids, "server/discover", {}, MODERN_PROTOCOL_VERSION);
  const exchange = await postHttp(target, probe, modernHeaders2(MODERN_PROTOCOL_VERSION, probe.method), timeoutMs);
  if (exchange.message && !isFailure(exchange.message) && exchange.status >= 200 && exchange.status < 300) {
    return { session: modernSessionFromDiscover2(exchange.message) };
  }
  if (exchange.message && isFailure(exchange.message) && isModernHttpError(exchange)) {
    const version = retryVersion2(exchange.message);
    if (isModernProtocol(version)) {
      const retry = modernRequest2(ids, "server/discover", {}, version);
      const retried = await postHttp(target, retry, modernHeaders2(version, retry.method), timeoutMs);
      if (!retried.message || isFailure(retried.message)) {
        throw new CaptureError(`Modern MCP server at ${redactUrl(target.url)} rejected discovery.`);
      }
      return { session: modernSessionFromDiscover2(retried.message, version) };
    }
    return initializeHttp2(target, ids, timeoutMs, version);
  }
  if (shouldFallbackToLegacy(exchange)) {
    return initializeHttp2(target, ids, timeoutMs, LEGACY_PROTOCOL_VERSION);
  }
  throw new CaptureError(`HTTP ${exchange.status} from ${redactUrl(target.url)}.`);
}
async function initializeHttp2(target, ids, timeoutMs, requested) {
  const request = legacyInitialize2(ids, requested);
  const exchange = await postHttp(target, request, {}, timeoutMs);
  if (!exchange.message || isFailure(exchange.message)) {
    throw new CaptureError(`Legacy initialize failed at ${redactUrl(target.url)} (HTTP ${exchange.status}).`);
  }
  const session = legacySessionFromInitialize2(exchange.message, requested);
  const headers = {
    "MCP-Protocol-Version": session.protocolVersion
  };
  if (exchange.sessionId) headers["MCP-Session-Id"] = exchange.sessionId;
  await postHttp(target, { jsonrpc: "2.0", method: "notifications/initialized" }, headers, timeoutMs);
  const opened = { session };
  if (exchange.sessionId) opened.sessionId = exchange.sessionId;
  return opened;
}
async function httpCall2(target, request, http2, timeoutMs) {
  const headers = http2.session.era === "modern" ? modernHeaders2(http2.session.protocolVersion, request.method) : legacyHeaders2(http2.session.protocolVersion, http2.sessionId);
  const exchange = await postHttp(target, request, headers, timeoutMs);
  if (!exchange.message) {
    throw new CaptureError(`HTTP ${exchange.status} from ${redactUrl(target.url)} had no JSON-RPC response.`);
  }
  return exchange.message;
}
function toolCallRequest(ids, session, name, args) {
  const params = { name, arguments: args };
  return session.era === "modern" ? modernRequest2(ids, "tools/call", params, session.protocolVersion) : legacyRequest2(ids, "tools/call", params);
}
function listRequest(ids, session) {
  return session.era === "modern" ? modernRequest2(ids, "tools/list", {}, session.protocolVersion) : legacyRequest2(ids, "tools/list", {});
}
function modernSessionFromDiscover2(message, requested = MODERN_PROTOCOL_VERSION) {
  if (!isSuccess(message) || !isRecord(message.result)) {
    throw new CaptureError("server/discover did not return a result.");
  }
  const versions = Array.isArray(message.result.supportedVersions) ? message.result.supportedVersions.filter((item) => typeof item === "string") : [requested];
  const protocolVersion = pickSupportedVersion(versions) ?? requested;
  if (!isModernProtocol(protocolVersion) && versions.length > 0 && !versions.includes(protocolVersion)) {
    throw new CaptureError("Server does not share a protocol version with mcp-compat.");
  }
  return {
    protocolVersion: isModernProtocol(protocolVersion) ? protocolVersion : requested,
    era: "modern"
  };
}
function legacySessionFromInitialize2(message, requested) {
  if (!isSuccess(message) || !isRecord(message.result)) {
    throw new CaptureError("initialize did not return a result.");
  }
  const protocolVersion = typeof message.result.protocolVersion === "string" ? message.result.protocolVersion : requested;
  if (isModernProtocol(protocolVersion)) {
    throw new CaptureError("Server negotiated a modern protocol version through the legacy handshake.");
  }
  return { protocolVersion, era: "legacy" };
}
function modernRequest2(ids, method, params, protocolVersion) {
  ids.n += 1;
  return {
    jsonrpc: "2.0",
    id: ids.n,
    method,
    params: { ...params, _meta: clientMeta(protocolVersion) }
  };
}
function legacyRequest2(ids, method, params) {
  ids.n += 1;
  const request = { jsonrpc: "2.0", id: ids.n, method };
  if (Object.keys(params).length > 0) request.params = params;
  return request;
}
function legacyInitialize2(ids, protocolVersion) {
  ids.n += 1;
  return {
    jsonrpc: "2.0",
    id: ids.n,
    method: "initialize",
    params: {
      protocolVersion,
      capabilities: {},
      clientInfo: { name: CLIENT_NAME, version: CLIENT_VERSION }
    }
  };
}
function modernHeaders2(protocolVersion, method) {
  return {
    "MCP-Protocol-Version": protocolVersion,
    "Mcp-Method": method
  };
}
function legacyHeaders2(protocolVersion, sessionId) {
  const headers = { "MCP-Protocol-Version": protocolVersion };
  if (sessionId) headers["MCP-Session-Id"] = sessionId;
  return headers;
}
function retryVersion2(message) {
  if (!isFailure(message)) return LEGACY_PROTOCOL_VERSION;
  if (message.error.code !== UNSUPPORTED_PROTOCOL_VERSION) {
    throw rpcError2("protocol", message);
  }
  const picked = pickSupportedVersion(supportedVersionsFromError(message.error));
  if (!picked) {
    throw new CaptureError("Server does not share a protocol version with mcp-compat.");
  }
  return picked;
}
function rpcError2(method, message) {
  if (!isFailure(message)) return new CaptureError(`${method} failed.`);
  return new CaptureError(`${method} failed: ${message.error.message}`);
}
function withStderr2(error, stderrTail) {
  if (error instanceof CaptureError) {
    if (!error.stderrTail && stderrTail) return new CaptureError(error.message, stderrTail);
    return error;
  }
  const message = error instanceof Error ? error.message : String(error);
  return new CaptureError(message, stderrTail);
}

// src/behavior/validate.ts
function validateStructuredContent(schema, value, path = "/structuredContent") {
  return validate(schema, value, path);
}
function validate(schema, value, path) {
  if (schema === true) return [];
  if (schema === false) {
    return [{ path, message: "outputSchema rejects every value." }];
  }
  if (!isRecord3(schema)) {
    return [{ path, message: "outputSchema is not a usable schema object." }];
  }
  if ("const" in schema && !sameJson(schema.const, value)) {
    return [{ path, message: `Value does not equal const ${shortJson(schema.const)}.` }];
  }
  if (Array.isArray(schema.enum) && !schema.enum.some((item) => sameJson(item, value))) {
    return [{ path, message: "Value is not in the declared enum." }];
  }
  const typeIssue = checkType(schema.type, value, path);
  if (typeIssue) return [typeIssue];
  const issues = [];
  if (typeof value === "number" && Number.isFinite(value)) {
    issues.push(...checkNumericBounds(schema, value, path));
  }
  if (isRecord3(value) && (schema.type === "object" || schema.type === void 0 || hasObjectKeywords(schema))) {
    issues.push(...validateObject(schema, value, path));
    return issues;
  }
  if (Array.isArray(value)) {
    issues.push(...validateArray(schema, value, path));
  }
  return issues;
}
function validateObject(schema, value, path) {
  const issues = [];
  const required = Array.isArray(schema.required) ? schema.required.filter((item) => typeof item === "string") : [];
  const properties = isRecord3(schema.properties) ? schema.properties : {};
  for (const name of required) {
    if (!(name in value)) {
      issues.push({
        path: `${path}/${escapePointer(name)}`,
        message: `Required output field "${name}" is missing from structuredContent.`
      });
    }
  }
  for (const [name, child2] of Object.entries(value)) {
    const childSchema2 = properties[name];
    if (childSchema2 === void 0) continue;
    if (isSchema(childSchema2)) {
      issues.push(...validate(childSchema2, child2, `${path}/${escapePointer(name)}`));
    }
  }
  return issues;
}
function validateArray(schema, value, path) {
  if (Array.isArray(schema.prefixItems)) {
    return validateTuple(schema.prefixItems, schema.items, value, path);
  }
  if (Array.isArray(schema.items)) {
    return validateTuple(schema.items, schema.additionalItems, value, path);
  }
  if (isSchema(schema.items)) {
    return value.flatMap((item, index) => validate(schema.items, item, `${path}/${index}`));
  }
  return [];
}
function validateTuple(tuple, rest, value, path) {
  const issues = [];
  const prefix = Math.min(tuple.length, value.length);
  for (let index = 0; index < prefix; index += 1) {
    const slot = tuple[index];
    if (isSchema(slot)) {
      issues.push(...validate(slot, value[index], `${path}/${index}`));
    }
  }
  if (isSchema(rest)) {
    for (let index = tuple.length; index < value.length; index += 1) {
      issues.push(...validate(rest, value[index], `${path}/${index}`));
    }
  }
  return issues;
}
function checkNumericBounds(schema, value, path) {
  const issues = [];
  if (typeof schema.minimum === "number" && value < schema.minimum) {
    issues.push({
      path,
      message: `structuredContent ${value} is less than minimum ${schema.minimum}.`
    });
  }
  if (typeof schema.exclusiveMinimum === "number" && value <= schema.exclusiveMinimum) {
    issues.push({
      path,
      message: `structuredContent ${value} is not greater than exclusiveMinimum ${schema.exclusiveMinimum}.`
    });
  }
  if (typeof schema.maximum === "number" && value > schema.maximum) {
    issues.push({
      path,
      message: `structuredContent ${value} is greater than maximum ${schema.maximum}.`
    });
  }
  if (typeof schema.exclusiveMaximum === "number" && value >= schema.exclusiveMaximum) {
    issues.push({
      path,
      message: `structuredContent ${value} is not less than exclusiveMaximum ${schema.exclusiveMaximum}.`
    });
  }
  return issues;
}
function checkType(type, value, path) {
  const types = typeSet(type);
  if (!types) return void 0;
  if ([...types].some((item) => jsonTypeMatches(item, value))) return void 0;
  return {
    path,
    message: `structuredContent has JSON type ${jsonTypeName(value)}, expected ${[...types].sort().join(" | ")}.`
  };
}
function jsonTypeMatches(type, value) {
  if (type === "string") return typeof value === "string";
  if (type === "boolean") return typeof value === "boolean";
  if (type === "number") return typeof value === "number" && Number.isFinite(value);
  if (type === "integer") return typeof value === "number" && Number.isInteger(value);
  if (type === "object") return isRecord3(value);
  if (type === "array") return Array.isArray(value);
  if (type === "null") return value === null;
  return false;
}
function jsonTypeName(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number" && Number.isInteger(value)) return "integer";
  return typeof value;
}
function typeSet(value) {
  if (typeof value === "string") return /* @__PURE__ */ new Set([value]);
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) return new Set(value);
  return null;
}
function hasObjectKeywords(schema) {
  return "properties" in schema || "required" in schema;
}
function isSchema(value) {
  return value === true || value === false || isRecord3(value);
}
function isRecord3(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function sameJson(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b) return false;
  if (a === null || b === null) return a === b;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((item, index) => sameJson(item, b[index]));
  }
  if (isRecord3(a) && isRecord3(b)) {
    const leftKeys = Object.keys(a);
    const rightKeys = Object.keys(b);
    if (leftKeys.length !== rightKeys.length) return false;
    for (const key of leftKeys) {
      if (!Object.hasOwn(b, key)) return false;
      if (!sameJson(a[key], b[key])) return false;
    }
    return true;
  }
  return false;
}
function shortJson(value) {
  const text = JSON.stringify(value);
  return text.length > 80 ? `${text.slice(0, 77)}...` : text;
}
function escapePointer(value) {
  return value.replaceAll("~", "~0").replaceAll("/", "~1");
}

// src/behavior.ts
var BehaviorError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "BehaviorError";
  }
};
async function runBehaviorCheck(options) {
  const allowlist = normalizeAllowlist(options.allowlist);
  if (allowlist.length === 0) {
    throw new BehaviorError("behavior requires a non-empty allowlist of tool names.");
  }
  const dryRun = options.dryRun ?? true;
  const timeoutMs = options.timeoutMs ?? 15e3;
  const catalog = await captureCatalog(options.target, { timeoutMs });
  const byName2 = new Map(catalog.tools.map((tool) => [tool.name, tool]));
  const findings = [];
  const tools = [];
  if (dryRun) {
    for (const name of allowlist) {
      tools.push(dryRunTool(name, byName2.get(name), findings));
    }
    return {
      dryRun: true,
      protocolVersion: catalog.protocolVersion,
      era: catalog.era,
      findings,
      tools
    };
  }
  const session = await openCallSession(options.target, timeoutMs);
  try {
    for (const name of allowlist) {
      const report = await liveTool(name, byName2.get(name), session, timeoutMs, findings);
      tools.push(report);
      if (report.skipped === "process-crashed") break;
    }
  } finally {
    await session.close();
  }
  return {
    dryRun: false,
    protocolVersion: catalog.protocolVersion,
    era: catalog.era,
    findings,
    tools
  };
}
function normalizeAllowlist(allowlist) {
  if (!Array.isArray(allowlist)) {
    throw new BehaviorError("behavior requires a non-empty allowlist of tool names.");
  }
  const seen = /* @__PURE__ */ new Set();
  const names = [];
  for (const item of allowlist) {
    if (typeof item !== "string" || item.trim().length === 0) {
      throw new BehaviorError("Allowlist entries must be non-empty tool names.");
    }
    const name = item.trim();
    if (seen.has(name)) continue;
    seen.add(name);
    names.push(name);
  }
  return names;
}
function dryRunTool(name, tool, findings) {
  if (!tool) {
    findings.push(missingTool(name));
    return { name, argsGenerated: false, called: false, skipped: "missing" };
  }
  const generated = generateMinimalArgs(tool.inputSchema);
  if (!generated.ok) {
    findings.push(unproven(name, generated.reason));
    return { name, argsGenerated: false, called: false, skipped: "args-unproven" };
  }
  return {
    name,
    argsGenerated: true,
    arguments: generated.value,
    called: false,
    skipped: "dry-run"
  };
}
async function liveTool(name, tool, session, timeoutMs, findings) {
  if (!tool) {
    findings.push(missingTool(name));
    return { name, argsGenerated: false, called: false, skipped: "missing" };
  }
  const generated = generateMinimalArgs(tool.inputSchema);
  const report = {
    name,
    argsGenerated: generated.ok,
    called: false
  };
  if (generated.ok) report.arguments = generated.value;
  else findings.push(unproven(name, generated.reason));
  if (generated.ok) {
    const outcome = await invoke(session, name, generated.value, timeoutMs);
    report.called = true;
    if (outcome.kind === "crashed") {
      findings.push(crashed(name, "The server process ended during tools/call.", "/tools/" + name));
      report.skipped = "process-crashed";
      return report;
    }
    if (outcome.kind === "timeout") throw outcome.error;
    const channel = outcome.kind === "error" ? "jsonrpc-error" : resultChannel(outcome.message);
    if (channel === "jsonrpc-error" || channel === "isError") {
      findings.push({
        severity: "breaking",
        code: "BEHAVIOR_CALL_FAILED",
        tool: name,
        path: `/tools/${name}`,
        message: callFailureMessage(name, outcome, channel),
        fix: "Return a successful tools/call result for arguments that satisfy inputSchema."
      });
    } else {
      checkOutput(tool, outcome.message, findings);
    }
  } else {
    report.skipped = "args-unproven";
  }
  const required = requiredPropertyNames(tool.inputSchema);
  if (required.length === 0) return report;
  const invalid = await invoke(session, name, {}, timeoutMs);
  report.called = true;
  if (invalid.kind === "crashed") {
    findings.push(
      crashed(name, "The server process ended after an invalid tools/call.", `/tools/${name}/arguments`)
    );
    report.skipped = "process-crashed";
    return report;
  }
  if (invalid.kind === "timeout") throw invalid.error;
  if (invalid.kind === "success" && !resultIsError(invalid.message)) {
    findings.push({
      severity: "breaking",
      code: "BEHAVIOR_INVALID_ARGS_ACCEPTED",
      tool: name,
      path: `/tools/${name}/arguments`,
      message: `Tool "${name}" succeeded when a required argument was omitted.`,
      fix: "Reject missing required arguments with a JSON-RPC error or isError: true."
    });
  }
  try {
    await session.ping(timeoutMs);
  } catch (error) {
    if (isProcessCrash(error)) {
      findings.push(
        crashed(name, "The server process did not stay alive after an invalid tools/call.", `/tools/${name}`)
      );
      report.skipped = "process-crashed";
      return report;
    }
    throw error;
  }
  return report;
}
async function invoke(session, name, args, timeoutMs) {
  try {
    const message = await session.callTool(name, args, timeoutMs);
    if (isFailure(message)) return { kind: "error", message };
    return { kind: "success", message };
  } catch (error) {
    if (isProcessCrash(error)) {
      return { kind: "crashed", error: error instanceof CaptureError ? error : new CaptureError(String(error)) };
    }
    if (error instanceof CaptureError && /Timed out/.test(error.message)) {
      return { kind: "timeout", error };
    }
    throw error;
  }
}
function checkOutput(tool, message, findings) {
  if (tool.outputSchema === void 0) return;
  if (resultChannel(message) !== "success") return;
  if (!isSuccess(message) || !isRecord(message.result)) {
    findings.push(contentMissing(tool.name));
    findings.push(structuredContentMissing(tool.name));
    return;
  }
  const result = message.result;
  const content = result.content;
  if (!Array.isArray(content)) {
    findings.push(contentMissing(tool.name));
  }
  const structured = result.structuredContent;
  if (!("structuredContent" in result) || structured === void 0) {
    findings.push(structuredContentMissing(tool.name));
    return;
  }
  const issues = validateStructuredContent(tool.outputSchema, structured);
  for (const issue of issues) {
    findings.push({
      severity: "breaking",
      code: "BEHAVIOR_OUTPUT_MISMATCH",
      tool: tool.name,
      path: `/tools/${tool.name}${issue.path}`,
      message: issue.message,
      fix: "Return structuredContent that satisfies the declared outputSchema."
    });
  }
  if (!Array.isArray(content)) return;
  const parsed = singleJsonTextEntry(content);
  if (parsed === void 0) return;
  if (stableStringify(parsed) !== stableStringify(structured)) {
    findings.push({
      severity: "review",
      code: "BEHAVIOR_CONTENT_MISMATCH",
      tool: tool.name,
      path: `/tools/${tool.name}/content`,
      message: `Tool "${tool.name}" structuredContent ${shortJson2(structured)} disagrees with content JSON ${shortJson2(parsed)}.`,
      fix: "Return the same JSON value in structuredContent and in the text content entry."
    });
  }
}
function resultChannel(message) {
  try {
    if (isFailure(message)) return "jsonrpc-error";
    if (resultIsError(message)) return "isError";
    if (isSuccess(message)) return "success";
    return "jsonrpc-error";
  } catch {
    return "jsonrpc-error";
  }
}
function resultIsError(message) {
  return isSuccess(message) && isRecord(message.result) && message.result.isError === true;
}
function singleJsonTextEntry(content) {
  const parsed = [];
  for (const entry2 of content) {
    if (!isRecord(entry2) || entry2.type !== "text" || typeof entry2.text !== "string") continue;
    try {
      parsed.push(JSON.parse(entry2.text));
    } catch {
    }
  }
  return parsed.length === 1 ? parsed[0] : void 0;
}
function contentMissing(name) {
  return {
    severity: "breaking",
    code: "BEHAVIOR_CONTENT_MISSING",
    tool: name,
    path: `/tools/${name}/content`,
    message: `Tool "${name}" succeeded without a content array. The MCP tools/call result requires content.`,
    fix: "Return a content array on every successful tools/call result."
  };
}
function structuredContentMissing(name) {
  return {
    severity: "breaking",
    code: "BEHAVIOR_STRUCTURED_CONTENT_MISSING",
    tool: name,
    path: `/tools/${name}/structuredContent`,
    message: `Tool "${name}" declares outputSchema but returned no structuredContent on a non-error call.`,
    fix: "Return structuredContent that satisfies outputSchema on every successful tools/call."
  };
}
function shortJson2(value) {
  const text = JSON.stringify(value);
  return text.length > 80 ? `${text.slice(0, 77)}...` : text;
}
function callFailureMessage(name, outcome, channel) {
  if (outcome.kind === "error") {
    const detail = isFailure(outcome.message) ? outcome.message.error.message : "JSON-RPC error";
    return `Tool "${name}" failed with a proven argument object: ${detail}`;
  }
  if (channel === "isError") {
    return `Tool "${name}" returned isError: true for a proven argument object.`;
  }
  return `Tool "${name}" failed with a proven argument object.`;
}
function isProcessCrash(error) {
  if (!(error instanceof CaptureError)) return false;
  return /ended before|process ended|Cannot start/i.test(error.message);
}
function missingTool(name) {
  return {
    severity: "breaking",
    code: "BEHAVIOR_TOOL_MISSING",
    tool: name,
    path: `/tools/${name}`,
    message: `Allowlisted tool "${name}" is not in the captured catalog.`,
    fix: "Remove the name from the allowlist, or restore the tool."
  };
}
function unproven(name, reason) {
  return {
    severity: "review",
    code: "BEHAVIOR_ARGS_UNPROVEN",
    tool: name,
    path: `/tools/${name}/inputSchema`,
    message: reason,
    fix: "Use a closed object schema whose required properties are string, number, integer, boolean, enum, or const."
  };
}
function crashed(name, message, path) {
  return {
    severity: "breaking",
    code: "BEHAVIOR_PROCESS_CRASHED",
    tool: name,
    path,
    message,
    fix: "Keep the server process alive after tools/call, including invalid arguments."
  };
}

// src/compat/ledger.ts
var SCHEMA_KEYWORDS = [
  entry("json-schema", "$schema", "annotation", "Dialect declaration. Detection only; changing the URI does not by itself change the accepted language."),
  entry("json-schema", "$id", "annotation", "Identifier annotation. Compatibility does not depend on retrieval URI."),
  entry("json-schema", "$anchor", "proven", "Plain-name anchors (`#Name`) are resolved by walking the same document for `$anchor` / `$dynamicAnchor` and inlining the target."),
  entry("json-schema", "$dynamicAnchor", "review", "Dynamic anchors are resolved as a static fallback when unique; otherwise COMPOSITION_CHANGED review. Never a silent pass."),
  entry("json-schema", "$ref", "proven", "Same-document refs, including nested JSON Pointers with ~0/~1 and plain-name $anchor fragments, are inlined. Remote or unresolvable refs stay review. Recursive refs stay review for static compare, but a distinguishing witness can still certify a break."),
  entry("json-schema", "$dynamicRef", "review", "Dynamic refs are never inlined as static $ref. Certification uses the original schemas in their own dialects; if Ajv cannot confirm a witness, the change stays review."),
  entry("json-schema", "$defs", "proven", "Definition container. Contents are walked through $ref / $dynamicRef inlining; a defs-only edit is not UNKNOWN_KEYWORD_CHANGED."),
  entry("json-schema", "definitions", "proven", "Draft-07 definition container. Same inlining rules as $defs."),
  entry("json-schema", "$comment", "annotation", "Comment annotation. Ignored for compatibility."),
  entry("json-schema", "$vocabulary", "excluded", "Meta-schema vocabulary declaration. Not used by MCP tool argument or result schemas."),
  entry("json-schema", "title", "annotation", "Schema title annotation."),
  entry("json-schema", "description", "annotation", "Schema description annotation. Tool-level description is a separate catalog rule."),
  entry("json-schema", "default", "annotation", "Default annotation. Callers are not required to send it."),
  entry("json-schema", "deprecated", "annotation", "Deprecation annotation."),
  entry("json-schema", "readOnly", "annotation", "Read-only annotation."),
  entry("json-schema", "writeOnly", "annotation", "Write-only annotation."),
  entry("json-schema", "examples", "annotation", "Examples annotation."),
  entry("json-schema", "type", "witnessed", "Type narrowing is breaking on input. Output uses covariance: number \u2192 integer is a stronger guarantee, string \u2192 integer is breaking."),
  entry("json-schema", "enum", "witnessed", "Dropped enum values are breaking on input and certified with the removed member. Singleton enum is equivalent to const."),
  entry("json-schema", "const", "witnessed", "Const changes are breaking. const \u2194 singleton enum is equivalent in both directions."),
  entry("json-schema", "multipleOf", "witnessed", "A new or stricter multipleOf is breaking on input and certified with a non-multiple."),
  entry("json-schema", "maximum", "witnessed", "Compared together with exclusiveMaximum as one effective upper bound."),
  entry("json-schema", "exclusiveMaximum", "witnessed", "Numeric Draft-07/2020 exclusiveMaximum and Draft-04 boolean exclusiveMaximum both tighten the effective upper bound. For integer schemas, exclusiveMaximum: k is equivalent to maximum: ceil(k)-1."),
  entry("json-schema", "minimum", "witnessed", "Compared together with exclusiveMinimum as one effective lower bound. {exclusiveMinimum:0} \u2192 {exclusiveMinimum:0, minimum:10} is breaking."),
  entry("json-schema", "exclusiveMinimum", "witnessed", "Numeric exclusiveMinimum and Draft-04 boolean exclusiveMinimum both participate in the effective lower bound. For integer schemas, exclusiveMinimum: k is equivalent to minimum: floor(k)+1."),
  entry("json-schema", "maxLength", "witnessed", "A lowered maxLength is breaking on input and certified with a string of the failing length."),
  entry("json-schema", "minLength", "witnessed", "A raised minLength is breaking on input. Output minLength increases are a stronger guarantee."),
  entry("json-schema", "pattern", "witnessed", "An added pattern is breaking. A changed pattern in the regular ECMA-262 fragment is decided by a minterm product-automaton inclusion prover: containment is proven, equivalent rewrites are silent, and a loss of coverage is breaking with a shortest Ajv-certified witness. Unsupported constructs (lookaround, backreferences, \\p{}), oversized repetitions, and state-budget overflows remain review."),
  entry("json-schema", "format", "witnessed", "A known input format addition is breaking. Unknown or changed formats stay review. Output format changes stay review."),
  entry("json-schema", "maxItems", "witnessed", "A lowered maxItems is breaking on input."),
  entry("json-schema", "minItems", "witnessed", "A raised minItems is breaking on input."),
  entry("json-schema", "uniqueItems", "witnessed", "uniqueItems: true added on input is breaking and certified with a duplicate-bearing array."),
  entry("json-schema", "contains", "witnessed", "contains / minContains / maxContains changes are compared and certified when a distinguishing array exists."),
  entry("json-schema", "minContains", "witnessed", "When contains is present, omitted minContains defaults to 1. Adding minContains: 1 is equivalent; adding 0 is a widening; only raising the effective minimum is breaking."),
  entry("json-schema", "maxContains", "witnessed", "Lowering maxContains is breaking on input."),
  entry("json-schema", "items", "witnessed", "Schema items, Draft-07 tuple arrays, and 2020-12 rest items are compared. items on a non-array type is ignored."),
  entry("json-schema", "prefixItems", "witnessed", "Draft 2020-12 tuple prefix compared slot by slot against the other side's prefix or rest items."),
  entry("json-schema", "additionalItems", "witnessed", "Draft-07 additionalItems is the tuple rest schema and is compared as such."),
  entry("json-schema", "maxProperties", "witnessed", "A lowered maxProperties is breaking on input."),
  entry("json-schema", "minProperties", "witnessed", "A raised minProperties is breaking on input."),
  entry("json-schema", "required", "witnessed", "Newly required input properties are breaking. Output required fields that disappear or become optional stay breaking."),
  entry("json-schema", "dependentRequired", "witnessed", "Added dependent required pairs are breaking on input; dropped output guarantees are breaking."),
  entry("json-schema", "dependentSchemas", "witnessed", "dependentSchemas are walked when the trigger property is present; unpairable changes stay review or breaking with a witness."),
  entry("json-schema", "properties", "proven", "Property schemas are walked directionally. Newly added optional input properties are compatible unless the property schema is false."),
  entry("json-schema", "patternProperties", "witnessed", "Pattern property schemas are compared. Removing a pattern on a closed object (additionalProperties false/schema or unevaluatedProperties false) is breaking and certified with a synthesized matching key."),
  entry("json-schema", "additionalProperties", "witnessed", "Open \u2192 false or open \u2192 schema is breaking on input with a certified extra-key witness. false \u2192 open on output is not compatible."),
  entry("json-schema", "propertyNames", "witnessed", "propertyNames schemas are walked directionally. Pattern narrowing is certified with the shortest key found by the pattern inclusion prover."),
  entry("json-schema", "unevaluatedProperties", "witnessed", "Open \u2192 schema / false is breaking. additionalProperties: false \u2194 unevaluatedProperties: false is equivalent on a flat object."),
  entry("json-schema", "unevaluatedItems", "witnessed", "unevaluatedItems is compared like a rest-items constraint after prefix evaluation."),
  entry("json-schema", "allOf", "witnessed", "allOf flattening intersects sibling keywords conservatively (properties/patternProperties via allOf, required/dependentRequired unions, tighter numeric and length bounds). Equivalent rewrites stay compatible."),
  entry("json-schema", "anyOf", "witnessed", "anyOf uses pairwise comparison plus containment. Branch redistribution that accepts the same language is not breaking."),
  entry("json-schema", "oneOf", "witnessed", "oneOf uses exact-one semantics. Overlap after a widened branch is breaking and certified, never treated as anyOf."),
  entry("json-schema", "not", "witnessed", "not inverts the inner comparison. Output strengthening of not is not breaking."),
  entry("json-schema", "if", "witnessed", "if / then / else are walked when if is identical and otherwise witnessed when a trigger value changes branch."),
  entry("json-schema", "then", "witnessed", "then is compared when if is stable, and included in conditional witness synthesis."),
  entry("json-schema", "else", "witnessed", "else is compared when if is stable, and included in conditional witness synthesis."),
  entry("json-schema", "contentEncoding", "review", "Content vocabulary. A change stays review because decoded payload compatibility is not proven."),
  entry("json-schema", "contentMediaType", "review", "Content vocabulary. A change stays review."),
  entry("json-schema", "contentSchema", "review", "Content vocabulary. A change stays review."),
  entry("json-schema", "dependencies", "review", "Draft-04 dependencies are treated as dependentRequired / dependentSchemas when shaped that way; otherwise review."),
  entry("json-schema", "x-mcp-header", "review", "MCP Streamable HTTP header mapping. Flagged only on input as MCP_HEADER_CHANGED review."),
  entry(
    "json-schema",
    "x-fastmcp-wrap-result",
    "review",
    "FastMCP outputSchema extension; changes are reported as review via UNKNOWN_KEYWORD_CHANGED."
  )
];
var TOOL_FIELDS = [
  entry("mcp-tool", "name", "proven", "Tool identity. A missing baseline name is TOOL_REMOVED. Duplicate names in one catalog throw."),
  entry("mcp-tool", "description", "review", "Tool description changes are DESCRIPTION_CHANGED review when reportDescriptions is true."),
  entry("mcp-tool", "title", "review", "Tool title changes are TITLE_CHANGED review."),
  entry("mcp-tool", "inputSchema", "proven", "Compared in the caller / input direction by compareSchema."),
  entry("mcp-tool", "outputSchema", "proven", "Compared in the reader / output direction by compareSchema. Removal is OUTPUT_SCHEMA_REMOVED."),
  entry("mcp-tool", "annotations", "review", "Annotation object changes are ANNOTATIONS_CHANGED review."),
  entry("mcp-tool", "icons", "review", "Icon list changes are ICONS_CHANGED review."),
  entry("mcp-tool", "execution", "proven", "execution.taskSupport is compared. A move to required is TASK_SUPPORT_REQUIRED breaking."),
  entry("mcp-tool", "execution.taskSupport", "proven", "absent / forbidden / optional \u2192 required is breaking. forbidden \u2194 optional is TASK_SUPPORT_CHANGED review."),
  entry("mcp-tool", "_meta", "review", "Tool _meta changes are TOOL_META_CHANGED review after canonical JSON comparison."),
  entry("mcp-tool", "x-mcp-header", "review", "May also appear on the tool object; schema-level x-mcp-header is the compared form.")
];
var CATALOG_FIELDS = [
  entry("mcp-catalog", "tools", "proven", "Catalog tool list. compareTools indexes by name and rejects duplicates."),
  entry("mcp-catalog", "ttlMs", "excluded", "Cache metadata on tools/list. Not a caller-argument compatibility field; lockfile records it separately."),
  entry("mcp-catalog", "cacheScope", "excluded", "Cache metadata on tools/list. Outside schema / tool compare."),
  entry("mcp-catalog", "resultType", "excluded", "MCP result discriminator. Capture / protocol concern, not catalog schema compare."),
  entry("mcp-catalog", "capabilities", "excluded", "Server capabilities from initialize / discover. Outside tools/list schema compare."),
  entry("mcp-catalog", "instructions", "review", "Server instructions can change model tool choice. Not yet compared by compareTools; ledgered so the field cannot silently vanish."),
  entry("mcp-catalog", "serverInfo", "excluded", "Server identity recorded on the snapshot / lockfile, not compared as a tool schema."),
  entry("mcp-catalog", "protocolVersion", "excluded", "Protocol era is a capture concern. Dual-era live capture already fails a mixed handshake."),
  entry("mcp-catalog", "nextCursor", "excluded", "Pagination cursor. Capture drains pages; compare operates on the assembled tools array."),
  entry("mcp-catalog", "_meta", "review", "Catalog-level _meta is not a tool schema. Tool-level _meta is TOOL_META_CHANGED."),
  entry("mcp-catalog", "format", "excluded", "Lockfile format marker, not an MCP catalog compatibility field."),
  entry("mcp-catalog", "hash", "excluded", "Lockfile content hash used for integrity verification via verifyLockfileHash / --strict-hash. Hash changes are not schema compatibility findings; the verdict still comes from compareTools."),
  entry("mcp-catalog", "launch", "review", "Launch profile is compared by lockfile compareCaptureContext, not by compareTools."),
  entry("mcp-catalog", "auth", "review", "Auth context names are compared by lockfile compareCaptureContext."),
  entry("mcp-catalog", "era", "excluded", "Capture era recorded on the snapshot."),
  entry("mcp-catalog", "pagination", "excluded", "Capture pagination completeness recorded on the snapshot.")
];
var COMPLETENESS_LEDGER = [...SCHEMA_KEYWORDS, ...TOOL_FIELDS, ...CATALOG_FIELDS];
var BY_DOMAIN = /* @__PURE__ */ new Map();
for (const item of COMPLETENESS_LEDGER) {
  BY_DOMAIN.set(`${item.domain}\0${item.name}`, item);
  if (!BY_DOMAIN.has(item.name)) BY_DOMAIN.set(item.name, item);
}
function getLedgerEntry(name, domain) {
  if (domain) return BY_DOMAIN.get(`${domain}\0${name}`);
  return BY_DOMAIN.get(name);
}
function getLedgerSummary() {
  const summary = {
    proven: 0,
    witnessed: 0,
    review: 0,
    annotation: 0,
    excluded: 0
  };
  for (const item of COMPLETENESS_LEDGER) summary[item.status] += 1;
  return summary;
}
var LEDGERED_SCHEMA_KEYWORDS = new Set(SCHEMA_KEYWORDS.map((item) => item.name));
function entry(domain, name, status, note) {
  return { name, domain, status, note };
}

// src/compat/certify.ts
var import_ajv = __toESM(require_ajv(), 1);
var import__ = __toESM(require__(), 1);
var import_ajv_formats = __toESM(require_dist(), 1);

// src/compat/dialect.ts
var DRAFT_2020 = /2020-12/;
var DRAFT_2019 = /2019-09/;
var DRAFT_07 = /draft-0?7/;
var DRAFT_04 = /draft-0?4/;
function detectDialect(schema) {
  if (schema === void 0 || typeof schema === "boolean") return "draft-2020-12";
  if (!isRecord4(schema)) return "unknown";
  const raw = schema.$schema;
  if (raw === void 0) return "draft-2020-12";
  if (typeof raw !== "string" || raw.length === 0) return "unknown";
  const lowered = raw.toLowerCase();
  if (DRAFT_2020.test(lowered) || DRAFT_2019.test(lowered)) return "draft-2020-12";
  if (DRAFT_07.test(lowered)) return "draft-07";
  if (DRAFT_04.test(lowered)) return "draft-04";
  return "unknown";
}
function dialectForAjv(dialect) {
  if (dialect === "draft-07" || dialect === "draft-04") return dialect;
  return "draft-2020-12";
}
function effectiveMinimum(schema, dialect) {
  return effectiveBound(schema, dialect, "min");
}
function effectiveMaximum(schema, dialect) {
  return effectiveBound(schema, dialect, "max");
}
function tupleView(schema, dialect) {
  if (dialect !== "draft-2020-12" && Array.isArray(schema.items)) {
    const prefix2 = schema.items.map((entry2) => asSchema(entry2));
    const rest2 = "additionalItems" in schema ? asSchema(schema.additionalItems) : true;
    return { prefix: prefix2, rest: rest2, tuple: true };
  }
  const prefix = Array.isArray(schema.prefixItems) ? schema.prefixItems.map((entry2) => asSchema(entry2)) : [];
  if (prefix.length > 0) {
    const rest2 = "items" in schema ? asSchema(schema.items) : true;
    return { prefix, rest: rest2, tuple: true };
  }
  const rest = "items" in schema ? asSchema(schema.items) : true;
  return { prefix: [], rest, tuple: false };
}
function schemaAcceptsArrays(schema) {
  if (schema === true) return true;
  if (schema === false) return false;
  if (!isRecord4(schema)) return false;
  if (schema.type === void 0) return true;
  if (schema.type === "array") return true;
  if (Array.isArray(schema.type) && schema.type.includes("array")) return true;
  return false;
}
function schemaAcceptsObjects(schema) {
  if (schema === true) return true;
  if (schema === false) return false;
  if (!isRecord4(schema)) return false;
  if (schema.type === void 0) return true;
  if (schema.type === "object") return true;
  if (Array.isArray(schema.type) && schema.type.includes("object")) return true;
  return false;
}
function effectiveBound(schema, dialect, kind) {
  const inclusiveKey = kind === "min" ? "minimum" : "maximum";
  const exclusiveKey = kind === "min" ? "exclusiveMinimum" : "exclusiveMaximum";
  const candidates = [];
  const inclusive = schema[inclusiveKey];
  const exclusive = schema[exclusiveKey];
  if (dialect === "draft-04") {
    if (typeof inclusive === "number" && Number.isFinite(inclusive)) {
      const exclusiveFlag = exclusive === true;
      candidates.push(bound(inclusive, !exclusiveFlag, kind));
    }
    if (typeof exclusive === "number" && Number.isFinite(exclusive)) {
      candidates.push(bound(exclusive, false, kind));
    }
  } else {
    if (typeof inclusive === "number" && Number.isFinite(inclusive)) {
      candidates.push(bound(inclusive, true, kind));
    }
    if (typeof exclusive === "number" && Number.isFinite(exclusive)) {
      candidates.push(bound(exclusive, false, kind));
    }
  }
  if (candidates.length === 0) return void 0;
  const tightest = candidates.reduce((best, next) => stricter(next, best, kind) ? next : best);
  return integerValued(schema) ? normalizeIntegerBound(tightest, kind) : tightest;
}
function integerValued(schema) {
  if (schema.type === "integer") return true;
  return Array.isArray(schema.type) && schema.type.includes("integer") && !schema.type.includes("number");
}
function normalizeIntegerBound(boundValue, kind) {
  if (kind === "min") {
    const value2 = boundValue.inclusive ? Math.ceil(boundValue.value) : Math.floor(boundValue.value) + 1;
    return bound(value2, true, kind);
  }
  const value = boundValue.inclusive ? Math.floor(boundValue.value) : Math.ceil(boundValue.value) - 1;
  return bound(value, true, kind);
}
function bound(value, inclusive, kind) {
  const symbol = kind === "min" ? inclusive ? ">=" : ">" : inclusive ? "<=" : "<";
  return { value, inclusive, label: `${symbol} ${value}` };
}
function stricter(candidate, current, kind) {
  if (kind === "min") {
    if (candidate.value > current.value) return true;
    if (candidate.value < current.value) return false;
    return !candidate.inclusive && current.inclusive;
  }
  if (candidate.value < current.value) return true;
  if (candidate.value > current.value) return false;
  return !candidate.inclusive && current.inclusive;
}
function asSchema(value) {
  if (typeof value === "boolean") return value;
  if (isRecord4(value)) return value;
  return true;
}
function isRecord4(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

// src/compat/certify.ts
var compiled = /* @__PURE__ */ new Map();
function createValidator(schema, dialect) {
  const resolved = dialect ?? detectDialect(schema);
  const cacheKey = `${resolved}\0${safeKey(schema)}`;
  const cached = compiled.get(cacheKey);
  if (cached) return cached;
  const built = compileValidator(schema, resolved);
  compiled.set(cacheKey, built);
  return built;
}
function isValidAgainst(schema, value, dialect) {
  const validator = createValidator(schema, dialect ?? detectDialect(schema));
  if (!validator.ok) return void 0;
  try {
    return validator.validate(value);
  } catch {
    return void 0;
  }
}
function certifyWitness(baseline, candidate, witness, direction, baselineDialect, candidateDialect, mode) {
  const left = baselineDialect ?? detectDialect(baseline) ?? detectDialect(candidate);
  const right = candidateDialect ?? (isRecord5(candidate) && candidate.$schema !== void 0 ? detectDialect(candidate) : left);
  const oldValid = isValidAgainst(baseline, witness, left);
  const newValid = isValidAgainst(candidate, witness, right);
  if (oldValid === void 0 || newValid === void 0) return false;
  if (direction === "input") {
    return oldValid === true && newValid === false;
  }
  if (mode === "output-rejected") {
    return oldValid === true && newValid === false;
  }
  return newValid === true && oldValid === false;
}
function validatorsAvailable(baseline, candidate, dialect, candidateDialect) {
  const left = dialect ?? detectDialect(baseline);
  const right = candidateDialect ?? (isRecord5(candidate) && candidate.$schema !== void 0 ? detectDialect(candidate) : left);
  return createValidator(baseline, left).ok && createValidator(candidate, right).ok;
}
function compileValidator(schema, dialect) {
  if (schema === true) return { ok: true, validate: () => true };
  if (schema === false) return { ok: true, validate: () => false };
  if (!isRecord5(schema)) {
    return { ok: false, reason: "unavailable" };
  }
  try {
    const ajv = createAjv(dialect);
    if (!ajv) return { ok: false, reason: "unavailable" };
    const prepared = prepareForAjv(schema, dialect);
    const validate2 = ajv.compile(prepared);
    return {
      ok: true,
      validate: (value) => {
        try {
          return validate2(value) === true;
        } catch {
          return false;
        }
      }
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/no schema with key or ref|can't resolve reference|missing ref/i.test(message)) {
      return { ok: false, reason: "unavailable" };
    }
    return { ok: false, reason: "unavailable" };
  }
}
function createAjv(dialect) {
  const AjvCtor = resolveCtor(dialectForAjv(dialect) === "draft-2020-12" ? import__.default : import_ajv.default);
  const addFormats = resolveFormats(import_ajv_formats.default);
  if (!AjvCtor) return void 0;
  try {
    const ajv = new AjvCtor({
      strict: false,
      allErrors: false,
      validateFormats: true,
      allowUnionTypes: true,
      validateSchema: false
    });
    if (addFormats) {
      try {
        addFormats(ajv);
      } catch {
      }
    }
    return ajv;
  } catch {
    return void 0;
  }
}
function prepareForAjv(schema, dialect) {
  const cloned = cloneJson(schema);
  if (!isRecord5(cloned)) return schema;
  if (dialect === "draft-04") rewriteDraft04(cloned);
  return cloned;
}
function rewriteDraft04(node) {
  if (node.exclusiveMinimum === true && typeof node.minimum === "number") {
    node.exclusiveMinimum = node.minimum;
    delete node.minimum;
  } else if (typeof node.exclusiveMinimum === "boolean") {
    delete node.exclusiveMinimum;
  }
  if (node.exclusiveMaximum === true && typeof node.maximum === "number") {
    node.exclusiveMaximum = node.maximum;
    delete node.maximum;
  } else if (typeof node.exclusiveMaximum === "boolean") {
    delete node.exclusiveMaximum;
  }
  visitChildSchemas(node, rewriteDraft04);
}
function visitChildSchemas(schema, visit) {
  for (const key of ["properties", "patternProperties", "$defs", "definitions", "dependentSchemas"]) {
    const group = schema[key];
    if (!isRecord5(group)) continue;
    for (const child2 of Object.values(group)) {
      if (isRecord5(child2)) visit(child2);
    }
  }
  for (const key of [
    "additionalProperties",
    "unevaluatedProperties",
    "unevaluatedItems",
    "propertyNames",
    "contains",
    "not",
    "if",
    "then",
    "else",
    "additionalItems"
  ]) {
    const child2 = schema[key];
    if (isRecord5(child2)) visit(child2);
  }
  if (isRecord5(schema.items)) visit(schema.items);
  if (Array.isArray(schema.items)) {
    for (const child2 of schema.items) {
      if (isRecord5(child2)) visit(child2);
    }
  }
  if (Array.isArray(schema.prefixItems)) {
    for (const child2 of schema.prefixItems) {
      if (isRecord5(child2)) visit(child2);
    }
  }
  for (const key of ["anyOf", "oneOf", "allOf"]) {
    const branches = schema[key];
    if (!Array.isArray(branches)) continue;
    for (const child2 of branches) {
      if (isRecord5(child2)) visit(child2);
    }
  }
}
function resolveCtor(mod) {
  if (typeof mod === "function") return mod;
  if (isRecord5(mod) && typeof mod.default === "function") return mod.default;
  if (isRecord5(mod) && typeof mod.Ajv === "function") return mod.Ajv;
  return void 0;
}
function resolveFormats(mod) {
  if (typeof mod === "function") return mod;
  if (isRecord5(mod) && typeof mod.default === "function") return mod.default;
  return void 0;
}
function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}
function safeKey(schema) {
  try {
    return JSON.stringify(schema);
  } catch {
    return String(schema);
  }
}
function isRecord5(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

// src/compat/witness.ts
var DEFAULT_SAMPLES = 48;
var EXTRA_KEY = "__mcp_compat_extra__";
var PATH_KEYWORDS = [
  "properties",
  "items",
  "prefixItems",
  "additionalProperties",
  "unevaluatedProperties",
  "anyOf",
  "oneOf",
  "allOf",
  "not",
  "then",
  "else",
  "if",
  "contains",
  "patternProperties",
  "dependentSchemas",
  "dependentRequired"
];
function generateCounterexample(baseline, candidate, options = {}) {
  const direction = options.direction ?? "input";
  const dialect = options.dialect ?? detectDialect(baseline);
  const maxSamples = options.maxSamples ?? DEFAULT_SAMPLES;
  if (options.path) {
    const tokens = pointerTokens(options.path);
    if (tokens.length > 0) {
      const nested = nestedCounterexample(baseline, candidate, tokens, direction, dialect, options.findingCode);
      if (nested !== void 0) {
        const lifted = liftWitness(baseline, candidate, options.path, nested, dialect, options.findingCode, direction);
        if (distinguishes(baseline, candidate, lifted, direction, dialect, options.findingCode)) {
          return lifted;
        }
        if (distinguishes(baseline, candidate, nested, direction, dialect, options.findingCode)) {
          return nested;
        }
      }
    }
  }
  const targeted = targetedCounterexample(baseline, candidate, direction, dialect, options.findingCode);
  if (targeted !== void 0 && distinguishes(baseline, candidate, targeted, direction, dialect, options.findingCode)) {
    return targeted;
  }
  const pool = direction === "input" ? generateCandidatesFromSchema(baseline, { maxSamples, rootSchema: baseline, dialect }) : generateCandidatesFromSchema(candidate, { maxSamples, rootSchema: candidate, dialect });
  for (const sample of [...pool, ...UNIVERSAL_SAMPLES]) {
    if (distinguishes(baseline, candidate, sample, direction, dialect, options.findingCode)) return sample;
  }
  if (direction === "output" && outputRejectedFinding(options.findingCode)) {
    const oldPool = generateCandidatesFromSchema(baseline, { maxSamples, rootSchema: baseline, dialect });
    for (const sample of oldPool) {
      if (distinguishes(baseline, candidate, sample, direction, dialect, options.findingCode)) return sample;
    }
  }
  const synthesized = direction === "input" ? generateMinimalValid(baseline, { dialect, rootSchema: baseline }) : generateMinimalValid(candidate, { dialect, rootSchema: candidate });
  if (synthesized !== void 0 && distinguishes(baseline, candidate, synthesized, direction, dialect, options.findingCode)) {
    return synthesized;
  }
  if (direction === "output" && !outputRejectedFinding(options.findingCode)) {
    return findOutputViolatedWitness(baseline, candidate, dialect, maxSamples);
  }
  return targeted;
}
function generateCandidatesFromSchema(schema, options = {}) {
  const maxSamples = options.maxSamples ?? DEFAULT_SAMPLES;
  const root = options.rootSchema ?? schema;
  const dialect = options.dialect ?? detectDialect(root);
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  const push2 = (value) => {
    if (out.length >= maxSamples) return;
    const key = stableKey(value);
    if (seen.has(key)) return;
    seen.add(key);
    out.push(value);
  };
  const synthesized = synthesizeValid(schema, root, dialect, 0, /* @__PURE__ */ new Set());
  if (synthesized !== void 0) push2(synthesized);
  collectSamples(schema, root, dialect, 0, /* @__PURE__ */ new Set(), push2, maxSamples);
  return out;
}
function generateMinimalValid(schema, options = {}) {
  const dialect = options.dialect ?? detectDialect(options.rootSchema ?? schema);
  const root = options.rootSchema ?? schema;
  const synthesized = synthesizeValid(schema, root, dialect, 0, /* @__PURE__ */ new Set());
  if (synthesized !== void 0 && isValidAgainstDoc(schema, synthesized, dialect, root) === true) return synthesized;
  const samples = generateCandidatesFromSchema(schema, { ...options, dialect, maxSamples: options.maxSamples ?? 24 });
  for (const sample of samples) {
    if (isValidAgainstDoc(schema, sample, dialect, root) === true) return sample;
  }
  if (synthesized !== void 0 && isValidAgainstDoc(schema, synthesized, dialect, root) !== false) return synthesized;
  return samples.find((sample) => isValidAgainstDoc(schema, sample, dialect, root) !== false);
}
function liftWitness(baseline, candidate, path, localWitness, dialect, findingCode, direction) {
  const resolved = dialect ?? detectDialect(baseline);
  const tokens = pointerTokens(path);
  if (tokens.length === 0) return localWitness;
  const output = direction === "output" || outputFindingCode(findingCode);
  if (findingCode === "REQUIRED_ADDED" || findingCode === "OUTPUT_REQUIRED_REMOVED" || findingCode === "OUTPUT_REQUIRED_WEAKENED") {
    const source = findingCode === "REQUIRED_ADDED" ? baseline : candidate;
    const skeleton2 = generateMinimalValid(source, { dialect: resolved, rootSchema: source }) ?? {};
    return omitAtPath(clone(skeleton2), tokens, source, resolved);
  }
  if (isRecord6(localWitness) && EXTRA_KEY in localWitness) return localWitness;
  if (isRootInstance(baseline, candidate, localWitness, resolved, output)) return localWitness;
  const primary = output ? candidate : baseline;
  const skeleton = generateMinimalValid(primary, { dialect: resolved, rootSchema: primary }) ?? {};
  const lifted = setAtPath(clone(skeleton), tokens, localWitness, primary, resolved, findingCode);
  const cleaned = stripClosedExtras(lifted, primary);
  if (output) {
    if (isValidAgainst(candidate, cleaned, resolved) === true && isValidAgainst(baseline, cleaned, resolved) === false) {
      return cleaned;
    }
    if (isValidAgainst(candidate, lifted, resolved) === true) return lifted;
  } else {
    if (isValidAgainst(baseline, cleaned, resolved) !== false) return cleaned;
    if (isValidAgainst(baseline, lifted, resolved) !== false) return lifted;
  }
  const fallback = output ? baseline : candidate;
  const fallbackSkeleton = generateMinimalValid(fallback, { dialect: resolved, rootSchema: fallback }) ?? skeleton;
  const fromFallback = stripClosedExtras(
    setAtPath(clone(fallbackSkeleton), tokens, localWitness, fallback, resolved, findingCode),
    fallback
  );
  return fromFallback;
}
function extraPropertyWitness(baseline, candidate, dialect) {
  const resolved = dialect ?? detectDialect(baseline);
  const base = generateMinimalValid(baseline, { dialect: resolved, rootSchema: baseline });
  const object = isRecord6(base) ? { ...base } : {};
  const violating = extraValueDistinguishing(baseline, candidate, resolved);
  object[EXTRA_KEY] = violating;
  if (!("a" in object) && schemaHasProperty(baseline, "a")) object.a = "ok";
  if (!("a" in object) && looksLikeNamedObject(baseline)) object.a = "ok";
  return object;
}
function nestedCounterexample(baseline, candidate, tokens, direction, dialect, findingCode) {
  const oldNested = schemaAtTokens(baseline, tokens, dialect);
  const newNested = schemaAtTokens(candidate, tokens, dialect);
  if (oldNested === void 0 && newNested === void 0) return void 0;
  const left = oldNested ?? true;
  const right = newNested ?? true;
  const targeted = targetedCounterexample(
    isRecord6(left) || typeof left === "boolean" ? left : true,
    isRecord6(right) || typeof right === "boolean" ? right : true,
    direction,
    dialect,
    findingCode
  );
  if (targeted !== void 0) return targeted;
  const nestedOptions = { direction, dialect };
  if (findingCode !== void 0) nestedOptions.findingCode = findingCode;
  return generateCounterexample(left, right, nestedOptions);
}
function targetedCounterexample(baseline, candidate, direction, dialect, findingCode) {
  if (baseline === true && candidate !== true) {
    return canonicalForRejected(candidate, dialect);
  }
  if (!isRecord6(baseline) || !isRecord6(candidate)) {
    if (candidate === false) return generateMinimalValid(baseline, { dialect, rootSchema: baseline });
    return void 0;
  }
  if (findingCode === "REQUIRED_ADDED" || newlyRequired(baseline, candidate).length > 0) {
    const missing = newlyRequired(baseline, candidate)[0];
    const minimal = generateMinimalValid(baseline, { dialect, rootSchema: baseline });
    if (isRecord6(minimal) && missing) {
      const next = { ...minimal };
      delete next[missing];
      return next;
    }
  }
  if (findingCode === "OUTPUT_REQUIRED_REMOVED" || findingCode === "OUTPUT_REQUIRED_WEAKENED") {
    const dropped = droppedRequired(baseline, candidate)[0];
    const produced = generateMinimalValid(candidate, { dialect, rootSchema: candidate });
    if (isRecord6(produced) && dropped) {
      const next = { ...produced };
      delete next[dropped];
      if (distinguishes(baseline, candidate, next, "output", dialect, findingCode)) return next;
      const repaired = repairOutputOmitted(candidate, next, dropped, dialect);
      if (repaired !== void 0) return repaired;
      return next;
    }
  }
  if (direction === "output" && !outputRejectedFinding(findingCode)) {
    const outputTargeted = outputTargetedCounterexample(baseline, candidate, dialect, findingCode);
    if (outputTargeted !== void 0) return outputTargeted;
  }
  const droppedEnum = droppedEnumValue(baseline, candidate);
  if (droppedEnum !== void 0) return droppedEnum;
  const typeWitness = removedTypeValue(baseline, candidate);
  if (typeWitness !== void 0) return typeWitness;
  const boundWitness = numericBoundaryWitness(baseline, candidate, dialect);
  if (boundWitness !== void 0) return boundWitness;
  const lengthWitness = stringLengthWitness(baseline, candidate);
  if (lengthWitness !== void 0) return lengthWitness;
  const extra = additionalPropertiesWitness(baseline, candidate, dialect);
  if (extra !== void 0 && direction === "input") return extra;
  if (extra !== void 0 && direction === "output") return extra;
  const patterned = patternPropertiesWitness(baseline, candidate, dialect);
  if (patterned !== void 0) return patterned;
  const names = propertyNamesWitness(baseline, candidate, dialect);
  if (names !== void 0) return names;
  const oneOfWitness = oneOfOverlapWitness(baseline, candidate, dialect);
  if (oneOfWitness !== void 0) return oneOfWitness;
  const unique = uniqueItemsWitness(baseline, candidate, dialect);
  if (unique !== void 0) return unique;
  const multiple = multipleOfWitness(baseline, candidate, dialect);
  if (multiple !== void 0) return multiple;
  const props = propertyCountWitness(baseline, candidate, dialect);
  if (props !== void 0) return props;
  const contains2 = containsWitness(baseline, candidate, dialect);
  if (contains2 !== void 0) return contains2;
  const conditional = conditionalWitness(baseline, candidate, dialect);
  if (conditional !== void 0) return conditional;
  const tuple = tupleWitness(baseline, candidate, dialect);
  if (tuple !== void 0) return tuple;
  return void 0;
}
function collectSamples(schema, root, dialect, depth, seenRefs, push2, maxSamples) {
  if (depth > 12) return;
  if (schema === true) {
    for (const value of UNIVERSAL_SAMPLES) push2(value);
    return;
  }
  if (schema === false) return;
  if (!isRecord6(schema)) return;
  if (typeof schema.$ref === "string") {
    const resolved = resolveLocal(schema.$ref, root, seenRefs);
    if (resolved !== void 0) {
      const siblings = { ...schema };
      delete siblings.$ref;
      collectSamples(resolved, root, dialect, depth + 1, seenRefs, push2, maxSamples);
      if (Object.keys(siblings).some((key) => !ANNOTATION_KEYS.has(key))) {
        collectSamples({ allOf: [resolved, siblings] }, root, dialect, depth + 1, seenRefs, push2, maxSamples);
      }
      return;
    }
  }
  if (typeof schema.$dynamicRef === "string") {
  }
  if ("const" in schema) {
    push2(clone(schema.const));
    return;
  }
  if (Array.isArray(schema.enum)) {
    for (const value of schema.enum) push2(clone(value));
    return;
  }
  if (Array.isArray(schema.allOf) && schema.allOf.length > 0) {
    const merged = mergeAllOf(schema);
    if (merged) collectSamples(merged, root, dialect, depth + 1, seenRefs, push2, maxSamples);
    for (const branch of schema.allOf) {
      if (isSchema2(branch)) collectSamples(branch, root, dialect, depth + 1, seenRefs, push2, maxSamples);
    }
  }
  if (Array.isArray(schema.anyOf)) {
    for (const branch of schema.anyOf) {
      if (isSchema2(branch)) collectSamples(branch, root, dialect, depth + 1, seenRefs, push2, maxSamples);
    }
  }
  if (Array.isArray(schema.oneOf)) {
    for (const branch of schema.oneOf) {
      if (isSchema2(branch)) collectSamples(branch, root, dialect, depth + 1, seenRefs, push2, maxSamples);
    }
  }
  if (isSchema2(schema.if) || isSchema2(schema.then) || isSchema2(schema.else)) {
    if (isSchema2(schema.then)) collectSamples(intersect(schema, schema.then), root, dialect, depth + 1, seenRefs, push2, maxSamples);
    if (isSchema2(schema.else)) collectSamples(intersect(schema, schema.else), root, dialect, depth + 1, seenRefs, push2, maxSamples);
    if (isSchema2(schema.if)) collectSamples(schema.if, root, dialect, depth + 1, seenRefs, push2, maxSamples);
  }
  const types = typeList(schema);
  const wanted = types.length > 0 ? types : inferTypes(schema);
  if (wanted.includes("object") || wanted.length === 0 || "not" in schema) {
    for (const object of objectSamples(schema, root, dialect, depth, seenRefs, maxSamples)) push2(object);
  }
  if ((wanted.includes("array") || schemaAcceptsArrays(schema)) && (wanted.includes("array") || wanted.length === 0 || "items" in schema || "prefixItems" in schema)) {
    for (const array of arraySamples(schema, root, dialect, depth, seenRefs)) push2(array);
  }
  if (wanted.includes("string") || wanted.length === 0) {
    for (const value of stringSamples(schema)) push2(value);
  }
  if (wanted.includes("integer") || wanted.includes("number") || wanted.length === 0) {
    for (const value of numberSamples(schema, dialect, wanted.includes("integer") && !wanted.includes("number"))) {
      push2(value);
    }
  }
  if (wanted.includes("boolean") || wanted.length === 0) {
    push2(true);
    push2(false);
  }
  if (wanted.includes("null")) push2(null);
  if ("not" in schema && isSchema2(schema.not)) {
    for (const value of [...UNIVERSAL_SAMPLES, "ok", 2, { id: "a" }, ["a"]]) {
      if (isValidAgainst(schema.not, value, dialect) === false) push2(value);
    }
  }
}
function objectSamples(schema, root, dialect, depth, seenRefs, maxSamples) {
  const properties = isRecord6(schema.properties) ? schema.properties : {};
  const required = Array.isArray(schema.required) ? schema.required.filter((item) => typeof item === "string") : [];
  const names = [.../* @__PURE__ */ new Set([...required, ...Object.keys(properties)])];
  const synthesized = synthesizeObject(schema, root, dialect, depth, seenRefs);
  const base = synthesized ? { ...synthesized } : {};
  if (!synthesized) {
    for (const name of required) {
      const child2 = isSchema2(properties[name]) ? properties[name] : true;
      base[name] = validChildValue(child2, root, dialect, depth + 1, seenRefs);
    }
    applyObjectDependencies(base, schema, root, dialect, depth, seenRefs);
  }
  const objects = [{ ...base }];
  const optional = names.filter((name) => !required.includes(name));
  for (const name of optional) {
    const child2 = isSchema2(properties[name]) ? properties[name] : true;
    for (const variant of childVariants(child2, root, dialect, depth + 1, seenRefs)) {
      const next = { ...base, [name]: variant };
      applyObjectDependencies(next, schema, root, dialect, depth, seenRefs);
      objects.push(next);
    }
  }
  if (optional.length > 1) {
    const allOptional = { ...base };
    for (const name of optional) {
      const child2 = isSchema2(properties[name]) ? properties[name] : true;
      allOptional[name] = validChildValue(child2, root, dialect, depth + 1, seenRefs);
    }
    applyObjectDependencies(allOptional, schema, root, dialect, depth, seenRefs);
    objects.push(allOptional);
  }
  for (const name of names) {
    const isolated = {};
    for (const requiredName of required) {
      if (requiredName === name) continue;
      isolated[requiredName] = validChildValue(isSchema2(properties[requiredName]) ? properties[requiredName] : true, root, dialect, depth + 1, seenRefs);
    }
    isolated[name] = validChildValue(isSchema2(properties[name]) ? properties[name] : true, root, dialect, depth + 1, seenRefs);
    applyObjectDependencies(isolated, schema, root, dialect, depth, seenRefs);
    objects.push(isolated);
  }
  for (const name of required) {
    const child2 = isSchema2(properties[name]) ? properties[name] : true;
    for (const variant of childVariants(child2, root, dialect, depth + 1, seenRefs)) {
      const next = { ...base, [name]: variant };
      applyObjectDependencies(next, schema, root, dialect, depth, seenRefs);
      objects.push(next);
    }
  }
  for (const branch of [...Array.isArray(schema.oneOf) ? schema.oneOf : [], ...Array.isArray(schema.anyOf) ? schema.anyOf : []]) {
    if (!isRecord6(branch)) continue;
    const branchRequired = Array.isArray(branch.required) ? branch.required.filter((item) => typeof item === "string") : [];
    if (branchRequired.length === 0) continue;
    const next = { ...base };
    for (const name of branchRequired) {
      const child2 = isSchema2(properties[name]) ? properties[name] : true;
      next[name] = validChildValue(child2, root, dialect, depth + 1, seenRefs);
    }
    applyObjectDependencies(next, schema, root, dialect, depth, seenRefs);
    objects.push(next);
  }
  if (schema.additionalProperties !== false && schema.unevaluatedProperties !== false) {
    objects.push({ ...base, [EXTRA_KEY]: extraValueRejectedBy(schema) === 1 ? "x" : 1 });
    objects.push({ ...base, [EXTRA_KEY]: 1 });
  }
  for (const object of patternPropertySamples(schema, root, dialect, depth, seenRefs, base)) {
    objects.push(object);
  }
  for (const object of propertyNameSamples(schema, root, dialect, depth, seenRefs, base)) {
    objects.push(object);
  }
  if (typeof schema.minProperties === "number" && schema.minProperties > Object.keys(base).length) {
    const filled = { ...base };
    for (let i = Object.keys(filled).length; i < schema.minProperties; i += 1) {
      filled[`p${i}`] = 1;
    }
    objects.push(filled);
  }
  return objects.slice(0, maxSamples);
}
function arraySamples(schema, root, dialect, depth, seenRefs) {
  const view = tupleView(schema, dialect);
  const arrays = [];
  const minItems = typeof schema.minItems === "number" ? schema.minItems : 0;
  const maxItems = typeof schema.maxItems === "number" ? schema.maxItems : Math.max(minItems, view.prefix.length, 2);
  const unique = schema.uniqueItems === true;
  const item = validChildValue(view.rest, root, dialect, depth + 1, seenRefs);
  const alt = alternateChildValue(view.rest, root, dialect, depth + 1, seenRefs, item);
  const synthesized = synthesizeArray(schema, root, dialect, depth, seenRefs);
  if (synthesized) arrays.push(synthesized);
  if (minItems === 0) arrays.push([]);
  if (view.tuple) {
    const tuple = [];
    for (const slot of view.prefix) {
      tuple.push(validChildValue(slot, root, dialect, depth + 1, seenRefs));
    }
    arrays.push(tuple);
    arrays.push([...tuple, item]);
  } else {
    arrays.push([item]);
    arrays.push(unique ? [item, alt] : [item, item]);
    if (stableKey(alt) !== stableKey(item)) arrays.push([item, alt]);
  }
  if (minItems > 0) {
    arrays.push(fillArray(minItems, view, root, dialect, depth, seenRefs, unique));
  }
  if (maxItems >= 0) {
    arrays.push(fillArray(maxItems + 1, view, root, dialect, depth, seenRefs, false));
  }
  if (unique) {
    arrays.push([item, item]);
  }
  if (isSchema2(schema.contains)) {
    const containsValue = validChildValue(schema.contains, root, dialect, depth + 1, seenRefs);
    arrays.push(minItems > 1 ? [...fillArray(minItems - 1, view, root, dialect, depth, seenRefs, unique), containsValue] : [containsValue]);
    arrays.push([item]);
  }
  return arrays;
}
function fillArray(length, view, root, dialect, depth, seenRefs, unique) {
  const filled = [];
  for (let index = 0; index < length; index += 1) {
    const slot = index < view.prefix.length ? view.prefix[index] ?? view.rest : view.rest;
    let value = validChildValue(slot, root, dialect, depth + 1, seenRefs);
    if (value === "" && isValidAgainst(slot, "a", dialect) === true) value = "a";
    if (unique) {
      let bump = 0;
      while (filled.some((item) => stableKey(item) === stableKey(value)) && bump < 8) {
        value = alternateChildValue(slot, root, dialect, depth + 1, seenRefs, value, bump + 1);
        bump += 1;
      }
    }
    filled.push(value);
  }
  return filled;
}
function stringSamples(schema) {
  const min = typeof schema.minLength === "number" ? schema.minLength : 0;
  const max = typeof schema.maxLength === "number" ? schema.maxLength : Math.max(min, 3);
  const values = /* @__PURE__ */ new Set();
  const preferred = synthesizeString(schema);
  if (preferred !== void 0) values.add(preferred);
  values.add("a".repeat(Math.max(min, 0)));
  values.add("a".repeat(Math.max(min + 1, 1)));
  values.add("a".repeat(Math.max(max, 0)));
  values.add("a".repeat(Math.max(max + 1, 0)));
  for (const extra of ["", "a", "ab", "abc", "ok", "markdown", "plain", "aaa"]) values.add(extra);
  if (typeof schema.format === "string") {
    values.add(formatExample(schema.format));
    values.add("not-a-format");
  }
  if (typeof schema.pattern === "string") {
    values.add("x");
    values.add("abc");
    const patterned = stringMatchingPattern(schema.pattern, min, max);
    if (patterned !== void 0) values.add(patterned);
  }
  return [...values];
}
function numberSamples(schema, dialect, integersOnly) {
  const values = new Set(integersOnly ? [0, 1, -1, 2, 5, 10, 50] : [0, 1, -1, 0.5, 1.5, 5, 10, 50]);
  const synthesized = synthesizeNumber(schema, dialect, integersOnly);
  if (synthesized !== void 0) values.add(synthesized);
  const min = effectiveMinimum(schema, dialect);
  const max = effectiveMaximum(schema, dialect);
  if (min) {
    values.add(min.value);
    values.add(min.inclusive ? min.value : min.value + (integersOnly ? 1 : 0.5));
    values.add(min.value - (integersOnly ? 1 : 0.5));
    if (!min.inclusive) values.add(min.value + 1);
  }
  if (max) {
    values.add(max.value);
    values.add(max.inclusive ? max.value : max.value - (integersOnly ? 1 : 0.5));
    values.add(max.value + (integersOnly ? 1 : 0.5));
  }
  if (min && max) {
    values.add((min.value + max.value) / 2);
  }
  if (typeof schema.multipleOf === "number" && schema.multipleOf !== 0) {
    values.add(schema.multipleOf);
    values.add(schema.multipleOf * 2);
    values.add(schema.multipleOf + 1);
    values.add(0);
  }
  return [...values];
}
function synthesizeValid(schema, root, dialect, depth, seenRefs) {
  if (depth > 12) return void 0;
  if (schema === true) return "a";
  if (schema === false) return void 0;
  if (!isRecord6(schema)) return void 0;
  if (typeof schema.$ref === "string") {
    const resolved = resolveLocal(schema.$ref, root, seenRefs);
    if (resolved !== void 0) return synthesizeValid(resolved, root, dialect, depth + 1, seenRefs);
  }
  if (typeof schema.$dynamicRef === "string") {
  }
  if ("const" in schema) return clone(schema.const);
  if (Array.isArray(schema.enum) && schema.enum.length > 0) return clone(schema.enum[0]);
  if (Array.isArray(schema.allOf) && schema.allOf.length > 0) {
    const merged = mergeAllOf(schema);
    if (merged) {
      const value = synthesizeValid(merged, root, dialect, depth + 1, seenRefs);
      if (value !== void 0 && isValidAgainstDoc(schema, value, dialect, root) === true) return value;
    }
  }
  for (const key of ["oneOf", "anyOf"]) {
    const branches = schema[key];
    if (!Array.isArray(branches)) continue;
    for (const branch of branches) {
      if (!isSchema2(branch)) continue;
      const value = synthesizeValid(intersect(schemaWithout(schema, key), branch), root, dialect, depth + 1, seenRefs);
      if (value !== void 0 && isValidAgainstDoc(schema, value, dialect, root) === true) return value;
    }
  }
  const types = typeList(schema);
  const wanted = types.length > 0 ? types : inferTypes(schema);
  if (wanted.includes("object") || wanted.length === 0 && looksLikeObjectSchema(schema)) {
    const object = synthesizeObject(schema, root, dialect, depth, seenRefs);
    if (object && isValidAgainstDoc(schema, object, dialect, root) !== false) return object;
  }
  if (wanted.includes("array") || schema.items !== void 0 || schema.prefixItems !== void 0 || schema.minItems !== void 0) {
    const array = synthesizeArray(schema, root, dialect, depth, seenRefs);
    if (array && isValidAgainstDoc(schema, array, dialect, root) !== false) return array;
  }
  if (wanted.includes("string") || schema.minLength !== void 0 || schema.pattern !== void 0 || schema.format !== void 0) {
    const text = synthesizeString(schema);
    if (text !== void 0 && isValidAgainstDoc(schema, text, dialect, root) !== false) return text;
  }
  if (wanted.includes("integer") || wanted.includes("number") || schema.minimum !== void 0 || schema.multipleOf !== void 0) {
    const numeric = synthesizeNumber(schema, dialect, wanted.includes("integer") && !wanted.includes("number"));
    if (numeric !== void 0 && isValidAgainstDoc(schema, numeric, dialect, root) !== false) return numeric;
  }
  if (wanted.includes("boolean")) return true;
  if (wanted.includes("null")) return null;
  if (isSchema2(schema.if) || isSchema2(schema.then) || isSchema2(schema.else)) {
    const probe = looksLikeObjectSchema(schema) ? synthesizeObject(schema, root, dialect, depth, seenRefs) ?? {} : true;
    const ifSchema = isSchema2(schema.if) ? schema.if : true;
    const branch = isValidAgainstDoc(ifSchema, probe, dialect, root) === true ? schema.then : schema.else;
    if (isSchema2(branch)) {
      const value = synthesizeValid(intersect(schemaWithout(schema, "if"), branch), root, dialect, depth + 1, seenRefs);
      if (value !== void 0) return value;
    }
  }
  if ("not" in schema) {
    for (const value of ["a", "ok", 1, 0, true, false, {}, { id: "a" }, [], ["a"], ...UNIVERSAL_SAMPLES]) {
      if (isValidAgainstDoc(schema, value, dialect, root) === true) return value;
    }
  }
  return void 0;
}
function synthesizeObject(schema, root, dialect, depth, seenRefs) {
  const properties = isRecord6(schema.properties) ? schema.properties : {};
  const required = stringList(schema.required);
  const object = {};
  for (const name of required) {
    const child2 = isSchema2(properties[name]) ? properties[name] : true;
    object[name] = validChildValue(child2, root, dialect, depth + 1, seenRefs);
  }
  applyObjectDependencies(object, schema, root, dialect, depth, seenRefs);
  if (typeof schema.minProperties === "number") {
    const optional = Object.keys(properties).filter((name) => !(name in object));
    for (const name of optional) {
      if (Object.keys(object).length >= schema.minProperties) break;
      object[name] = validChildValue(isSchema2(properties[name]) ? properties[name] : true, root, dialect, depth + 1, seenRefs);
    }
    for (let i = Object.keys(object).length; i < schema.minProperties; i += 1) {
      if (schema.additionalProperties === false || schema.unevaluatedProperties === false) break;
      object[`p${i}`] = schema.additionalProperties && isRecord6(schema.additionalProperties) ? validChildValue(schema.additionalProperties, root, dialect, depth + 1, seenRefs) : 1;
    }
  }
  applyConditionals(object, schema, root, dialect, depth, seenRefs);
  return object;
}
function synthesizeArray(schema, root, dialect, depth, seenRefs) {
  const view = tupleView(schema, dialect);
  const minItems = typeof schema.minItems === "number" ? schema.minItems : 0;
  const length = Math.max(minItems, view.tuple ? view.prefix.length : 0);
  const unique = schema.uniqueItems === true;
  const array = fillArray(length, view, root, dialect, depth, seenRefs, unique);
  if (isSchema2(schema.contains)) {
    const containsValue = validChildValue(schema.contains, root, dialect, depth + 1, seenRefs);
    const minContains = typeof schema.minContains === "number" ? schema.minContains : 1;
    let matched = array.filter((item) => isValidAgainstDoc(schema.contains, item, dialect, root) === true).length;
    while (matched < minContains) {
      array.push(containsValue);
      matched += 1;
    }
  }
  return array;
}
function synthesizeString(schema) {
  const min = typeof schema.minLength === "number" ? schema.minLength : 0;
  const max = typeof schema.maxLength === "number" ? schema.maxLength : void 0;
  if (typeof schema.format === "string") {
    const formatted = formatExample(schema.format);
    if (formatted.length >= min && (max === void 0 || formatted.length <= max) && matchesPattern(schema, formatted)) {
      return formatted;
    }
  }
  if (typeof schema.pattern === "string") {
    const patterned = stringMatchingPattern(schema.pattern, min, max ?? Math.max(min, 8));
    if (patterned !== void 0) return patterned;
  }
  let value = "a".repeat(Math.max(min, 0));
  if (max !== void 0 && value.length > max) value = value.slice(0, max);
  if (value.length < min) value = "a".repeat(min);
  return value;
}
function synthesizeNumber(schema, dialect, integersOnly) {
  const min = effectiveMinimum(schema, dialect);
  const max = effectiveMaximum(schema, dialect);
  let value = 0;
  if (min) value = min.inclusive ? min.value : min.value + (integersOnly ? 1 : 0.5);
  if (max && (min ? value > max.value || !max.inclusive && value >= max.value : false)) {
    value = max.inclusive ? max.value : max.value - (integersOnly ? 1 : 0.5);
  }
  if (!min && max && value > max.value) value = max.inclusive ? max.value : max.value - (integersOnly ? 1 : 0.5);
  if (typeof schema.multipleOf === "number" && schema.multipleOf !== 0) {
    const step = schema.multipleOf;
    value = Math.ceil(value / step) * step;
    if (integersOnly) value = Math.round(value);
    if (min && (min.inclusive ? value < min.value : value <= min.value)) value += step;
    if (max && (max.inclusive ? value > max.value : value >= max.value)) value -= step;
  } else if (integersOnly) {
    value = Math.ceil(value);
    if (min && !min.inclusive && value <= min.value) value = Math.floor(min.value) + 1;
  }
  return value;
}
function applyObjectDependencies(object, schema, root, dialect, depth, seenRefs) {
  const properties = isRecord6(schema.properties) ? schema.properties : {};
  for (let pass = 0; pass < 6; pass += 1) {
    let changed = false;
    const dependentRequired = isRecord6(schema.dependentRequired) ? schema.dependentRequired : draft04DependentRequired(schema);
    if (dependentRequired) {
      for (const [trigger, names] of Object.entries(dependentRequired)) {
        if (!(trigger in object)) continue;
        for (const name of stringList(names)) {
          if (name in object) continue;
          object[name] = validChildValue(isSchema2(properties[name]) ? properties[name] : true, root, dialect, depth + 1, seenRefs);
          changed = true;
        }
      }
    }
    if (isRecord6(schema.dependentSchemas)) {
      for (const [trigger, dep] of Object.entries(schema.dependentSchemas)) {
        if (!(trigger in object) || !isSchema2(dep)) continue;
        const resolved = isRecord6(dep) && typeof dep.$ref === "string" ? resolveLocal(dep.$ref, root, new Set(seenRefs)) ?? dep : dep;
        if (!isRecord6(resolved)) continue;
        for (const name of stringList(resolved.required)) {
          if (name in object) continue;
          const child2 = isRecord6(resolved.properties) && isSchema2(resolved.properties[name]) ? resolved.properties[name] : isSchema2(properties[name]) ? properties[name] : true;
          object[name] = validChildValue(child2, root, dialect, depth + 1, seenRefs);
          changed = true;
        }
        if (isRecord6(resolved.properties)) {
          for (const [name, child2] of Object.entries(resolved.properties)) {
            if (!(name in object) || !isSchema2(child2)) continue;
            if (isValidAgainstDoc(child2, object[name], dialect, root) === true) continue;
            object[name] = validChildValue(child2, root, dialect, depth + 1, seenRefs);
            changed = true;
          }
        }
        if (isValidAgainstDoc(resolved, object, dialect, root) === false) {
          const filled = synthesizeValid(resolved, root, dialect, depth + 1, new Set(seenRefs));
          if (isRecord6(filled)) {
            for (const [name, value] of Object.entries(filled)) {
              if (!(name in object)) {
                object[name] = value;
                changed = true;
              }
            }
          }
        }
      }
    }
    if (!changed) break;
  }
}
function applyConditionals(object, schema, root, dialect, depth, seenRefs) {
  if (!isSchema2(schema.if)) return;
  const matched = isValidAgainstDoc(schema.if, object, dialect, root) === true;
  const branch = matched ? schema.then : schema.else;
  if (!isRecord6(branch)) return;
  for (const name of stringList(branch.required)) {
    if (name in object) continue;
    const properties = isRecord6(schema.properties) ? schema.properties : {};
    const child2 = isRecord6(branch.properties) && isSchema2(branch.properties[name]) ? branch.properties[name] : isSchema2(properties[name]) ? properties[name] : true;
    object[name] = validChildValue(child2, root, dialect, depth + 1, seenRefs);
  }
}
function validChildValue(schema, root, dialect, depth, seenRefs) {
  const synthesized = synthesizeValid(schema, root, dialect, depth, new Set(seenRefs));
  if (synthesized !== void 0 && isValidAgainstDoc(schema, synthesized, dialect, root) === true) return synthesized;
  const samples = [];
  collectSamples(schema, root, dialect, depth, new Set(seenRefs), (value) => samples.push(value), 8);
  for (const sample of samples) {
    if (isValidAgainstDoc(schema, sample, dialect, root) === true) return sample;
  }
  return synthesized ?? fallbackValue(schema);
}
function childVariants(schema, root, dialect, depth, seenRefs) {
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  const push2 = (value) => {
    const key = stableKey(value);
    if (seen.has(key)) return;
    if (isValidAgainstDoc(schema, value, dialect, root) !== true) return;
    seen.add(key);
    out.push(value);
  };
  const synthesized = synthesizeValid(schema, root, dialect, depth, new Set(seenRefs));
  if (synthesized !== void 0) push2(synthesized);
  if (isRecord6(schema) && typeof schema.$ref === "string") {
    const resolved = resolveLocal(schema.$ref, root, new Set(seenRefs));
    if (resolved !== void 0) {
      for (const value of childVariants(resolved, root, dialect, depth + 1, seenRefs)) push2(value);
    }
  }
  if (isRecord6(schema) && Array.isArray(schema.enum)) {
    for (const value of schema.enum) push2(clone(value));
  }
  if (isRecord6(schema) && "const" in schema) push2(clone(schema.const));
  if (isRecord6(schema) && Array.isArray(schema.oneOf)) {
    for (const branch of schema.oneOf) {
      if (!isSchema2(branch)) continue;
      const value = synthesizeValid(branch, root, dialect, depth + 1, new Set(seenRefs));
      if (value !== void 0) push2(value);
      for (const variant of childVariants(branch, root, dialect, depth + 1, seenRefs)) push2(variant);
    }
  }
  if (isRecord6(schema) && Array.isArray(schema.anyOf)) {
    for (const branch of schema.anyOf) {
      if (!isSchema2(branch)) continue;
      const value = synthesizeValid(branch, root, dialect, depth + 1, new Set(seenRefs));
      if (value !== void 0) push2(value);
      for (const variant of childVariants(branch, root, dialect, depth + 1, seenRefs)) push2(variant);
    }
  }
  if (isRecord6(schema) && isRecord6(schema.properties)) {
    const base = isRecord6(synthesized) ? synthesized : {};
    for (const [name, child2] of Object.entries(schema.properties)) {
      if (!isRecord6(child2) || !Array.isArray(child2.enum)) continue;
      for (const value of child2.enum) push2({ ...base, [name]: clone(value) });
    }
  }
  for (const value of ["a", "ok", 1, true, false, { id: "a" }, { id: "a", name: "b" }, ["a"]]) push2(value);
  return out.slice(0, 16);
}
function alternateChildValue(schema, root, dialect, depth, seenRefs, current, salt = 1) {
  const samples = [];
  collectSamples(schema, root, dialect, depth, new Set(seenRefs), (value) => samples.push(value), 12);
  for (const sample of samples) {
    if (stableKey(sample) !== stableKey(current) && isValidAgainstDoc(schema, sample, dialect, root) === true) return sample;
  }
  if (typeof current === "string") return `${current}${"x".repeat(salt)}`;
  if (typeof current === "number") return current + salt;
  if (typeof current === "boolean") return !current;
  if (Array.isArray(current)) return [...current, salt];
  if (isRecord6(current)) return { ...current, [`alt${salt}`]: salt };
  return salt;
}
function distinguishes(baseline, candidate, witness, direction, dialect, findingCode) {
  const oldValid = isValidAgainst(baseline, witness, schemaDialect(baseline, dialect));
  const newValid = isValidAgainst(candidate, witness, schemaDialect(candidate, dialect));
  if (oldValid === void 0 || newValid === void 0) return false;
  if (direction === "input") return oldValid && !newValid;
  if (outputRejectedFinding(findingCode)) return oldValid && !newValid;
  return newValid && !oldValid;
}
function schemaDialect(schema, fallback) {
  if (isRecord6(schema) && schema.$schema !== void 0) return detectDialect(schema);
  return fallback;
}
function outputRejectedFinding(findingCode) {
  return findingCode === "OUTPUT_SCHEMA_REMOVED" || findingCode === "SCHEMA_NOW_ACCEPTS_VALUES";
}
function outputFindingCode(findingCode) {
  return typeof findingCode === "string" && (findingCode.startsWith("OUTPUT_") || findingCode === "UNEVALUATED_PROPERTIES_OPENED");
}
function findOutputViolatedWitness(baseline, candidate, dialect, maxSamples = DEFAULT_SAMPLES) {
  const resolved = dialect ?? detectDialect(candidate);
  const pool = [
    ...generateCandidatesFromSchema(candidate, { maxSamples, rootSchema: candidate, dialect: schemaDialect(candidate, resolved) }),
    ...UNIVERSAL_SAMPLES,
    null,
    true,
    false,
    0,
    1,
    "",
    "a",
    {},
    []
  ];
  const minimal = generateMinimalValid(candidate, { dialect: schemaDialect(candidate, resolved), rootSchema: candidate });
  if (minimal !== void 0) pool.unshift(minimal);
  for (const sample of pool) {
    if (distinguishes(baseline, candidate, sample, "output", resolved)) return sample;
  }
  return void 0;
}
function outputTargetedCounterexample(baseline, candidate, dialect, findingCode) {
  if (!isRecord6(baseline) || !isRecord6(candidate)) {
    return findOutputViolatedWitness(baseline, candidate, dialect);
  }
  const addedEnum = addedEnumValue(baseline, candidate);
  if (addedEnum !== void 0 && distinguishes(baseline, candidate, addedEnum, "output", dialect, findingCode)) {
    return addedEnum;
  }
  const addedType = addedTypeValue(baseline, candidate);
  if (addedType !== void 0 && distinguishes(baseline, candidate, addedType, "output", dialect, findingCode)) {
    return addedType;
  }
  const boundWitness = numericBoundaryWitness(candidate, baseline, dialect);
  if (boundWitness !== void 0 && distinguishes(baseline, candidate, boundWitness, "output", dialect, findingCode)) {
    return boundWitness;
  }
  const lengthWitness = stringLengthWitness(candidate, baseline);
  if (lengthWitness !== void 0 && distinguishes(baseline, candidate, lengthWitness, "output", dialect, findingCode)) {
    return lengthWitness;
  }
  const extra = outputExtraPropertyWitness(baseline, candidate, dialect);
  if (extra !== void 0) return extra;
  const unique = uniqueItemsRemovedWitness(baseline, candidate, dialect);
  if (unique !== void 0) return unique;
  const multiple = multipleOfWitness(candidate, baseline, dialect);
  if (multiple !== void 0 && distinguishes(baseline, candidate, multiple, "output", dialect, findingCode)) {
    return multiple;
  }
  const oneOfWitness = outputOneOfWitness(baseline, candidate, dialect);
  if (oneOfWitness !== void 0) return oneOfWitness;
  if ("not" in baseline || "not" in candidate) {
    const notWitness = findOutputViolatedWitness(baseline, candidate, dialect);
    if (notWitness !== void 0) return notWitness;
  }
  return findOutputViolatedWitness(baseline, candidate, dialect);
}
function addedEnumValue(baseline, candidate) {
  const oldValues = enumOrConst(baseline);
  const newValues = enumOrConst(candidate);
  if (!newValues) return void 0;
  if (!oldValues) return newValues[0];
  return newValues.find((value) => !oldValues.some((item) => stableKey(item) === stableKey(value)));
}
function addedTypeValue(baseline, candidate) {
  const oldTypes = typeList(baseline);
  const newTypes = typeList(candidate);
  if (newTypes.length === 0) return void 0;
  if (oldTypes.length === 0) return canonicalOfType(newTypes[0] ?? "string");
  const added = newTypes.filter((type) => !typeCovered(oldTypes, type));
  if (added.length === 0) return void 0;
  return canonicalOfType(added[0] ?? "string");
}
function outputExtraPropertyWitness(baseline, candidate, dialect) {
  if (!isRecord6(baseline) || !isRecord6(candidate)) return void 0;
  const oldOpen = extraPropertySchema(baseline);
  const newOpen = extraPropertySchema(candidate);
  if (oldOpen !== false || newOpen === false) return void 0;
  const witness = extraPropertyWitness(candidate, baseline, dialect);
  if (distinguishes(baseline, candidate, witness, "output", dialect)) return witness;
  return void 0;
}
function uniqueItemsRemovedWitness(baseline, candidate, dialect) {
  if (baseline.uniqueItems !== true || candidate.uniqueItems === true) return void 0;
  const swapped = uniqueItemsWitness({ ...candidate, uniqueItems: false }, { ...baseline, uniqueItems: true }, dialect);
  if (swapped !== void 0 && distinguishes(baseline, candidate, swapped, "output", dialect)) return swapped;
  const relaxed = { ...candidate };
  delete relaxed.uniqueItems;
  const view = tupleView(candidate, dialect);
  const item = validChildValue(view.rest, candidate, dialect, 0, /* @__PURE__ */ new Set());
  const duplicate = [item, item];
  if (distinguishes(baseline, candidate, duplicate, "output", dialect)) return duplicate;
  return void 0;
}
function outputOneOfWitness(baseline, candidate, dialect) {
  const samples = [
    ...generateCandidatesFromSchema(candidate, { dialect, rootSchema: candidate, maxSamples: 32 }),
    ...UNIVERSAL_SAMPLES,
    true,
    false,
    null,
    0,
    "a"
  ];
  for (const sample of samples) {
    if (distinguishes(baseline, candidate, sample, "output", dialect)) return sample;
  }
  return void 0;
}
function repairOutputOmitted(schema, value, omittedName, dialect) {
  if (!isRecord6(schema)) return void 0;
  if (isValidAgainst(schema, value, dialect) === true) return value;
  const next = { ...value };
  const properties = isRecord6(schema.properties) ? schema.properties : {};
  const minProperties = typeof schema.minProperties === "number" ? schema.minProperties : 0;
  for (const [name, child2] of Object.entries(properties)) {
    if (name === omittedName || name in next) continue;
    next[name] = validChildValue(isSchema2(child2) ? child2 : true, schema, dialect, 0, /* @__PURE__ */ new Set());
    if (Object.keys(next).length >= Math.max(minProperties, 1) && isValidAgainst(schema, next, dialect) === true) {
      return next;
    }
  }
  return isValidAgainst(schema, next, dialect) === true ? next : void 0;
}
function newlyRequired(baseline, candidate) {
  const oldRequired = new Set(stringList(baseline.required));
  return stringList(candidate.required).filter((name) => !oldRequired.has(name));
}
function droppedRequired(baseline, candidate) {
  const newRequired = new Set(stringList(candidate.required));
  return stringList(baseline.required).filter((name) => !newRequired.has(name));
}
function droppedEnumValue(baseline, candidate) {
  const oldValues = enumOrConst(baseline);
  const newValues = enumOrConst(candidate);
  if (!oldValues || !newValues) return void 0;
  return oldValues.find((value) => !newValues.some((item) => stableKey(item) === stableKey(value)));
}
function removedTypeValue(baseline, candidate) {
  const oldTypes = typeList(baseline);
  const newTypes = typeList(candidate);
  if (oldTypes.length === 0 || newTypes.length === 0) return void 0;
  const missing = oldTypes.filter((type) => !typeCovered(newTypes, type));
  if (missing.length === 0) return void 0;
  return canonicalOfType(missing[0] ?? "string");
}
function numericBoundaryWitness(baseline, candidate, dialect) {
  const samples = numberSamples(
    { ...baseline, ...candidate, minimum: void 0, maximum: void 0, exclusiveMinimum: void 0, exclusiveMaximum: void 0 },
    dialect,
    typeList(baseline).includes("integer") || typeList(candidate).includes("integer")
  );
  const oldMin = effectiveMinimum(baseline, dialect);
  const newMin = effectiveMinimum(candidate, dialect);
  const oldMax = effectiveMaximum(baseline, dialect);
  const newMax = effectiveMaximum(candidate, dialect);
  if (oldMin && newMin) {
    const mid = midpointLower(oldMin, newMin);
    if (mid !== void 0) samples.unshift(mid);
  } else if (!oldMin && newMin) {
    samples.unshift(newMin.inclusive ? newMin.value - 1 : newMin.value);
  }
  if (oldMax && newMax) {
    const mid = midpointUpper(oldMax, newMax);
    if (mid !== void 0) samples.unshift(mid);
    const lo = Math.floor(Math.min(oldMax.value, newMax.value));
    const hi = Math.ceil(Math.max(oldMax.value, newMax.value));
    for (let value = lo; value <= hi; value += 1) samples.unshift(value);
  }
  for (const sample of samples) {
    if (satisfiesNumber(sample, baseline, dialect) && !satisfiesNumber(sample, candidate, dialect)) return sample;
  }
  return void 0;
}
function stringLengthWitness(baseline, candidate) {
  const oldMax = typeof baseline.maxLength === "number" ? baseline.maxLength : void 0;
  const newMax = typeof candidate.maxLength === "number" ? candidate.maxLength : void 0;
  const oldMin = typeof baseline.minLength === "number" ? baseline.minLength : 0;
  if (newMax !== void 0 && (oldMax === void 0 || newMax < oldMax)) {
    const length = newMax + 1;
    if (length >= oldMin && (oldMax === void 0 || length <= oldMax)) return "a".repeat(Math.max(length, 1));
  }
  const newMin = typeof candidate.minLength === "number" ? candidate.minLength : void 0;
  if (newMin !== void 0 && newMin > oldMin) {
    const length = Math.max(newMin - 1, 1);
    if (length >= 0 && (oldMax === void 0 || length <= oldMax) && length < newMin) return "a".repeat(length);
    if (newMin - 1 >= 0 && (oldMax === void 0 || newMin - 1 <= oldMax)) return "a".repeat(newMin - 1);
  }
  return void 0;
}
function matchesRegex(pattern, value) {
  try {
    return new RegExp(pattern).test(value);
  } catch {
    return false;
  }
}
function synthesizePatternKey(pattern, forbiddenPatterns = [], forbiddenNames = []) {
  const forbidden = new Set(forbiddenNames);
  const candidates = [
    "a",
    "ab",
    "abc",
    "abcd",
    "a1",
    "x",
    "x-a",
    "id",
    "aa",
    "b",
    "key",
    "n1",
    "foo",
    ...Array.from({ length: 8 }, (_, index) => "a".repeat(index + 1)),
    ...Array.from({ length: 6 }, (_, index) => `x${index}`)
  ];
  for (const candidate of candidates) {
    if (forbidden.has(candidate)) continue;
    if (!matchesRegex(pattern, candidate)) continue;
    if (forbiddenPatterns.some((other) => matchesRegex(other, candidate))) continue;
    return candidate;
  }
  for (let length = 1; length <= 8; length += 1) {
    const candidate = "a".repeat(length);
    if (forbidden.has(candidate)) continue;
    if (!matchesRegex(pattern, candidate)) continue;
    if (forbiddenPatterns.some((other) => matchesRegex(other, candidate))) continue;
    return candidate;
  }
  return void 0;
}
function patternKeysFor(schema) {
  const patterns = isRecord6(schema.patternProperties) ? Object.keys(schema.patternProperties) : [];
  const names = [
    ...Object.keys(isRecord6(schema.properties) ? schema.properties : {}),
    ...stringList(schema.required)
  ];
  const keys = [];
  if (isRecord6(schema.propertyNames) && typeof schema.propertyNames.pattern === "string") {
    for (const key of propertyNameCandidates(schema.propertyNames.pattern)) keys.push(key);
  }
  for (const pattern of patterns) {
    const key = synthesizePatternKey(pattern, [], names);
    if (key) keys.push(key);
  }
  return [...new Set(keys)];
}
function propertyNameCandidates(pattern) {
  const seeds = ["a", "ab", "abc", "abcd", "a1", "x", "x-a", "b", "aa", "id"];
  return seeds.filter((key) => matchesRegex(pattern, key));
}
function patternPropertySamples(schema, root, dialect, depth, seenRefs, base) {
  if (!isRecord6(schema.patternProperties)) return [];
  const objects = [];
  const names = Object.keys(isRecord6(schema.properties) ? schema.properties : {});
  for (const [pattern, child2] of Object.entries(schema.patternProperties)) {
    const key = synthesizePatternKey(pattern, [], names);
    if (!key) continue;
    const value = validChildValue(isSchema2(child2) ? child2 : true, root, dialect, depth + 1, seenRefs);
    objects.push({ ...base, [key]: value });
  }
  return objects;
}
function propertyNameSamples(schema, root, dialect, depth, seenRefs, base) {
  const pattern = isRecord6(schema.propertyNames) && typeof schema.propertyNames.pattern === "string" ? schema.propertyNames.pattern : void 0;
  const keys = pattern ? propertyNameCandidates(pattern) : patternKeysFor(schema);
  const objects = [];
  for (const key of keys) {
    if (key in base) continue;
    const value = schema.additionalProperties && isRecord6(schema.additionalProperties) ? validChildValue(schema.additionalProperties, root, dialect, depth + 1, seenRefs) : "a";
    objects.push({ ...base, [key]: value });
  }
  return objects;
}
function patternPropertiesWitness(baseline, candidate, dialect) {
  const oldPatterns = isRecord6(baseline.patternProperties) ? baseline.patternProperties : {};
  const newPatterns = isRecord6(candidate.patternProperties) ? candidate.patternProperties : {};
  const removed = Object.keys(oldPatterns).filter((pattern) => !(pattern in newPatterns));
  if (removed.length === 0) return void 0;
  const remaining = Object.keys(newPatterns);
  const names = [
    ...Object.keys(isRecord6(candidate.properties) ? candidate.properties : {}),
    ...Object.keys(isRecord6(baseline.properties) ? baseline.properties : {})
  ];
  const minimal = generateMinimalValid(baseline, { dialect, rootSchema: baseline });
  const base = isRecord6(minimal) ? { ...minimal } : {};
  for (const pattern of removed) {
    const key = synthesizePatternKey(pattern, remaining, names);
    if (!key) continue;
    const child2 = isSchema2(oldPatterns[pattern]) ? oldPatterns[pattern] : true;
    const witness = { ...base, [key]: validChildValue(child2, baseline, dialect, 0, /* @__PURE__ */ new Set()) };
    if (isValidAgainst(baseline, witness, dialect) === true && isValidAgainst(candidate, witness, dialect) === false) {
      return witness;
    }
  }
  return void 0;
}
function propertyNamesWitness(baseline, candidate, dialect) {
  const oldPattern = isRecord6(baseline.propertyNames) && typeof baseline.propertyNames.pattern === "string" ? baseline.propertyNames.pattern : void 0;
  if (!oldPattern) return void 0;
  const minimal = generateMinimalValid(baseline, { dialect, rootSchema: baseline });
  const base = isRecord6(minimal) ? { ...minimal } : {};
  for (const key of propertyNameCandidates(oldPattern)) {
    const witness = { ...base, [key]: "a" };
    if (isValidAgainst(baseline, witness, dialect) === true && isValidAgainst(candidate, witness, dialect) === false) {
      return witness;
    }
    const again = { ...base, [key]: 1 };
    if (isValidAgainst(baseline, again, dialect) === true && isValidAgainst(candidate, again, dialect) === false) {
      return again;
    }
  }
  return void 0;
}
function additionalPropertiesWitness(baseline, candidate, dialect) {
  const oldOpen = extraPropertySchema(baseline);
  const newOpen = extraPropertySchema(candidate);
  if (oldOpen === false) return void 0;
  if (newOpen === true) return void 0;
  return extraPropertyWitness(baseline, candidate, dialect);
}
function extraPropertySchema(schema) {
  if (schema.additionalProperties === false || schema.unevaluatedProperties === false) return false;
  if (isSchema2(schema.additionalProperties) && schema.additionalProperties !== true) return schema.additionalProperties;
  if (isSchema2(schema.unevaluatedProperties) && schema.unevaluatedProperties !== true) return schema.unevaluatedProperties;
  return true;
}
function oneOfOverlapWitness(baseline, candidate, dialect) {
  if (!Array.isArray(baseline.oneOf) || !Array.isArray(candidate.oneOf)) return void 0;
  const samples = [
    ...generateCandidatesFromSchema(baseline, { dialect, rootSchema: baseline, maxSamples: 32 }),
    "abc",
    "ab",
    "a",
    "abcd"
  ];
  for (const sample of samples) {
    const oldMatches = matchCount(baseline.oneOf, sample, dialect, baseline);
    const newMatches = matchCount(candidate.oneOf, sample, dialect, candidate);
    if (oldMatches === 1 && newMatches !== 1 && isValidAgainst(baseline, sample, dialect) === true) {
      return sample;
    }
  }
  return void 0;
}
function uniqueItemsWitness(baseline, candidate, dialect) {
  if (candidate.uniqueItems !== true || baseline.uniqueItems === true) return void 0;
  const relaxed = { ...baseline };
  delete relaxed.uniqueItems;
  const view = tupleView(baseline, dialect);
  const maxItems = typeof baseline.maxItems === "number" ? baseline.maxItems : 4;
  const minItems = typeof baseline.minItems === "number" ? baseline.minItems : 0;
  const seeds = [];
  const minimal = generateMinimalValid(relaxed, { dialect, rootSchema: relaxed });
  if (Array.isArray(minimal)) seeds.push([...minimal]);
  const prefix = view.prefix.map((slot) => validChildValue(slot, baseline, dialect, 0, /* @__PURE__ */ new Set()));
  if (prefix.length > 0) seeds.push(prefix);
  const restValue = validChildValue(view.rest, baseline, dialect, 0, /* @__PURE__ */ new Set());
  const duplicate = [restValue, restValue];
  while (duplicate.length < minItems && duplicate.length < maxItems) {
    duplicate.push(restValue);
  }
  if (duplicate.length >= 2 && duplicate.length <= maxItems) seeds.unshift(duplicate);
  seeds.push([restValue, restValue]);
  const slotSchema = (index) => index < view.prefix.length ? view.prefix[index] ?? view.rest : view.rest;
  for (const seed of seeds) {
    const grown = [...seed];
    while (grown.length < Math.max(2, typeof baseline.minItems === "number" ? baseline.minItems : 0) && grown.length < maxItems) {
      grown.push(validChildValue(slotSchema(grown.length), baseline, dialect, 0, /* @__PURE__ */ new Set()));
    }
    const candidates = [grown];
    const pool = [restValue, ...grown, true, 1, 0, "a", 3];
    for (const value of pool) {
      for (let target = 0; target < Math.max(grown.length, 1); target += 1) {
        if (isValidAgainst(slotSchema(target), value, dialect) !== true) continue;
        const replaced = grown.length === 0 ? [value] : [...grown];
        if (grown.length > 0) replaced[Math.min(target, replaced.length - 1)] = value;
        candidates.push(replaced);
        if (replaced.length < maxItems && isValidAgainst(slotSchema(replaced.length), value, dialect) === true) {
          candidates.push([...replaced, value]);
        }
      }
      if (grown.length < maxItems && isValidAgainst(slotSchema(grown.length), value, dialect) === true) {
        const appended = [...grown, value];
        candidates.push(appended);
        if (appended.length < maxItems && isValidAgainst(slotSchema(appended.length), value, dialect) === true) {
          candidates.push([...appended, value]);
        }
      }
    }
    for (let source = 0; source < grown.length; source += 1) {
      if (grown.length < maxItems) candidates.push([...grown, grown[source]]);
      for (let target = 0; target < grown.length; target += 1) {
        if (source === target) continue;
        if (isValidAgainst(slotSchema(target), grown[source], dialect) !== true) continue;
        const replaced = [...grown];
        replaced[target] = grown[source];
        candidates.push(replaced);
        if (replaced.length < maxItems) candidates.push([...replaced, grown[source]]);
      }
    }
    for (const witness of candidates) {
      if (isValidAgainst(baseline, witness, dialect) === true && isValidAgainst(candidate, witness, dialect) === false) {
        return witness;
      }
    }
  }
  return void 0;
}
function multipleOfWitness(baseline, candidate, dialect) {
  if (typeof candidate.multipleOf !== "number") return void 0;
  if (baseline.multipleOf === candidate.multipleOf) return void 0;
  const samples = numberSamples(baseline, dialect, typeList(baseline).includes("integer") || typeList(candidate).includes("integer"));
  for (const sample of samples) {
    if (satisfiesNumber(sample, baseline, dialect) && !satisfiesNumber(sample, candidate, dialect)) return sample;
  }
  const fallback = candidate.multipleOf + 1;
  if (satisfiesNumber(fallback, baseline, dialect) && !satisfiesNumber(fallback, candidate, dialect)) return fallback;
  return void 0;
}
function propertyCountWitness(baseline, candidate, dialect) {
  if (typeof candidate.minProperties === "number") {
    const oldMin = typeof baseline.minProperties === "number" ? baseline.minProperties : 0;
    if (candidate.minProperties > oldMin) {
      const minimal = generateMinimalValid(baseline, { dialect, rootSchema: baseline });
      if (isRecord6(minimal) && Object.keys(minimal).length < candidate.minProperties) return minimal;
      return {};
    }
  }
  if (typeof candidate.maxProperties === "number") {
    const oldMax = typeof baseline.maxProperties === "number" ? baseline.maxProperties : void 0;
    if (oldMax === void 0 || candidate.maxProperties < oldMax) {
      const witness = {};
      for (let i = 0; i <= candidate.maxProperties; i += 1) witness[`k${i}`] = 1;
      return witness;
    }
  }
  return void 0;
}
function containsWitness(baseline, candidate, dialect) {
  if (!isSchema2(candidate.contains)) return void 0;
  if (stableKey(baseline.contains) === stableKey(candidate.contains) && baseline.minContains === candidate.minContains) {
    return void 0;
  }
  const samples = generateCandidatesFromSchema(baseline, { dialect, rootSchema: baseline, maxSamples: 8 });
  const arrays = samples.filter((sample) => Array.isArray(sample));
  if (arrays[0]) return arrays[0];
  return [validChildValue(isSchema2(baseline.items) ? baseline.items : true, baseline, dialect, 0, /* @__PURE__ */ new Set())];
}
function conditionalWitness(baseline, candidate, dialect) {
  if (!("if" in baseline) && !("if" in candidate) && !("then" in candidate) && !("else" in candidate)) return void 0;
  const samples = generateCandidatesFromSchema(baseline, { dialect, rootSchema: baseline, maxSamples: 24 });
  for (const sample of samples) {
    if (isValidAgainst(baseline, sample, dialect) === true && isValidAgainst(candidate, sample, dialect) === false) {
      return sample;
    }
  }
  return void 0;
}
function tupleWitness(baseline, candidate, dialect) {
  const oldView = tupleView(baseline, dialect);
  const newView = tupleView(candidate, dialect);
  if (!oldView.tuple && !newView.tuple) return void 0;
  const slot = oldView.prefix[0] ?? oldView.rest;
  return [validChildValue(slot, baseline, dialect, 0, /* @__PURE__ */ new Set())];
}
function extraValueRejectedBy(schema) {
  if (!isRecord6(schema)) return 1;
  const extra = extraPropertySchema(schema);
  if (extra === false) return 1;
  if (isRecord6(extra) && extra.type === "string") return 1;
  if (isRecord6(extra) && extra.type === "number") return "nope";
  if (isRecord6(extra) && extra.type === "integer") return "nope";
  return 1;
}
function extraValueDistinguishing(baseline, candidate, dialect) {
  const oldExtra = isRecord6(baseline) ? extraPropertySchema(baseline) : true;
  const newExtra = isRecord6(candidate) ? extraPropertySchema(candidate) : true;
  const candidates = [];
  if (oldExtra === true || oldExtra === void 0) {
    candidates.push("x", 1, true, { a: "ok" });
  } else if (oldExtra !== false) {
    const synthesized = generateMinimalValid(oldExtra, { dialect, rootSchema: isRecord6(baseline) ? baseline : oldExtra });
    if (synthesized !== void 0) candidates.push(synthesized);
    candidates.push("x", "", 1, true);
  } else {
    candidates.push("x", 1);
  }
  for (const value of candidates) {
    const oldOk = oldExtra === true || oldExtra === void 0 || isValidAgainst(oldExtra, value, dialect) === true;
    const newOk = newExtra === true || newExtra === void 0 ? true : newExtra === false ? false : isValidAgainst(newExtra, value, dialect) === true;
    if (oldOk && !newOk) return value;
  }
  return extraValueRejectedBy(candidate);
}
function canonicalForRejected(schema, dialect) {
  if (schema === false) return {};
  const samples = generateCandidatesFromSchema(true, { dialect, maxSamples: 8 });
  for (const sample of samples) {
    if (isValidAgainst(schema, sample, dialect) === false) return sample;
  }
  return 1;
}
function matchCount(branches, value, dialect, root) {
  let count2 = 0;
  for (const branch of branches) {
    if (!isSchema2(branch)) continue;
    const resolved = typeof branch.$ref === "string" && isRecord6(branch) ? resolveLocal(String(branch.$ref), root, /* @__PURE__ */ new Set()) ?? branch : branch;
    if (isValidAgainst(resolved, value, dialect) === true) count2 += 1;
  }
  return count2;
}
function mergeAllOf(schema) {
  if (!Array.isArray(schema.allOf)) return void 0;
  const merged = { ...schema };
  delete merged.allOf;
  for (const branch of schema.allOf) {
    if (branch === true) continue;
    if (branch === false) return false;
    if (!isRecord6(branch)) return void 0;
    for (const [key, value] of Object.entries(branch)) {
      if (ANNOTATION_KEYS.has(key)) {
        merged[key] = value;
        continue;
      }
      if (!(key in merged)) {
        merged[key] = value;
        continue;
      }
      if (stableKey(merged[key]) !== stableKey(value)) return void 0;
    }
  }
  return merged;
}
function intersect(left, right) {
  if (left === true) return right;
  if (right === true) return left;
  if (left === false || right === false) return false;
  if (!isRecord6(left) || !isRecord6(right)) return { allOf: [left, right] };
  return { allOf: [left, right] };
}
function schemaWithout(schema, key) {
  const next = { ...schema };
  delete next[key];
  return next;
}
var MAX_REF_DEPTH = 3;
function resolveLocal(ref, root, seen) {
  if (!ref.startsWith("#")) return void 0;
  let depth = 0;
  while (seen.has(`${ref}\0${depth}`)) depth += 1;
  if (depth >= MAX_REF_DEPTH) return void 0;
  seen.add(`${ref}\0${depth}`);
  if (ref === "#" || ref === "#/") return root;
  if (ref.startsWith("#/")) {
    const tokens = ref.slice(2).split("/").map((token) => token.replaceAll("~1", "/").replaceAll("~0", "~"));
    let current = root;
    for (const token of tokens) {
      if (Array.isArray(current)) {
        const index = Number(token);
        if (!Number.isInteger(index) || index < 0 || index >= current.length) return void 0;
        current = current[index];
        continue;
      }
      if (!isRecord6(current) || !(token in current)) return void 0;
      current = current[token];
    }
    return isSchema2(current) ? current : void 0;
  }
  return findAnchor(root, ref.slice(1));
}
function findAnchor(schema, anchor, seen = /* @__PURE__ */ new WeakSet()) {
  if (!isRecord6(schema) || seen.has(schema)) return void 0;
  seen.add(schema);
  if (schema.$anchor === anchor || schema.$dynamicAnchor === anchor) return schema;
  for (const key of ["$defs", "definitions", "properties", "patternProperties", "dependentSchemas"]) {
    const group = schema[key];
    if (!isRecord6(group)) continue;
    for (const child2 of Object.values(group)) {
      const found = isSchema2(child2) ? findAnchor(child2, anchor, seen) : void 0;
      if (found) return found;
    }
  }
  if (isSchema2(schema.items)) {
    const found = findAnchor(schema.items, anchor, seen);
    if (found) return found;
  }
  if (Array.isArray(schema.items)) {
    for (const item of schema.items) {
      const found = isSchema2(item) ? findAnchor(item, anchor, seen) : void 0;
      if (found) return found;
    }
  }
  if (Array.isArray(schema.prefixItems)) {
    for (const item of schema.prefixItems) {
      const found = isSchema2(item) ? findAnchor(item, anchor, seen) : void 0;
      if (found) return found;
    }
  }
  for (const key of ["additionalProperties", "unevaluatedProperties", "contains", "propertyNames", "not", "if", "then", "else"]) {
    if (!isSchema2(schema[key])) continue;
    const found = findAnchor(schema[key], anchor, seen);
    if (found) return found;
  }
  for (const key of ["anyOf", "oneOf", "allOf"]) {
    if (!Array.isArray(schema[key])) continue;
    for (const branch of schema[key]) {
      const found = isSchema2(branch) ? findAnchor(branch, anchor, seen) : void 0;
      if (found) return found;
    }
  }
  return void 0;
}
function pointerTokens(path) {
  const parts = path.split("/").filter((part) => part.length > 0).map((part) => part.replaceAll("~1", "/").replaceAll("~0", "~"));
  const start = parts.findIndex((part) => PATH_KEYWORDS.includes(part));
  if (start < 0) return [];
  return parts.slice(start);
}
function schemaAtTokens(schema, tokens, dialect) {
  let current = schema;
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token === void 0) return void 0;
    if (current === true) return true;
    if (!isRecord6(current) && !Array.isArray(current)) return void 0;
    if (token === "properties" || token === "patternProperties" || token === "dependentSchemas" || token === "$defs" || token === "definitions") {
      const name = tokens[index + 1];
      if (name === void 0 || !isRecord6(current) || !isRecord6(current[token])) return void 0;
      current = current[token][name];
      index += 1;
      continue;
    }
    if (token === "items") {
      if (!isRecord6(current)) return void 0;
      if (Array.isArray(current.items)) {
        const maybeIndex = tokens[index + 1];
        if (maybeIndex !== void 0 && /^\d+$/.test(maybeIndex)) {
          current = current.items[Number(maybeIndex)];
          index += 1;
          continue;
        }
      }
      current = isRecord6(current) ? current.items ?? true : true;
      continue;
    }
    if (token === "prefixItems") {
      const maybeIndex = tokens[index + 1];
      if (!isRecord6(current) || !Array.isArray(current.prefixItems) || maybeIndex === void 0) return void 0;
      current = current.prefixItems[Number(maybeIndex)];
      index += 1;
      continue;
    }
    if (token === "anyOf" || token === "oneOf" || token === "allOf") {
      const maybeIndex = tokens[index + 1];
      if (!isRecord6(current) || !Array.isArray(current[token]) || maybeIndex === void 0) return void 0;
      current = current[token][Number(maybeIndex)];
      index += 1;
      continue;
    }
    if (!isRecord6(current) || !(token in current)) {
      if (token === "additionalProperties" || token === "unevaluatedProperties" || token === "contains") return true;
      return void 0;
    }
    current = current[token];
  }
  return isSchema2(current) ? current : void 0;
}
function setAtPath(rootValue, tokens, localWitness, schema, dialect, findingCode) {
  if (tokens.length === 0) return localWitness;
  const [head, ...rest] = tokens;
  if (head === void 0) return localWitness;
  if (head === "properties" && rest[0]) {
    const object = isRecord6(rootValue) ? { ...rootValue } : {};
    const childTokens = rest.slice(1);
    if (findingCode === "REQUIRED_ADDED" && childTokens.length === 0) {
      delete object[rest[0]];
      return object;
    }
    const child2 = object[rest[0]] ?? generateMinimalValid(childSchema(schema, "properties", rest[0]), { dialect, rootSchema: schema });
    object[rest[0]] = setAtPath(child2, childTokens, localWitness, childSchema(schema, "properties", rest[0]), dialect, findingCode);
    return object;
  }
  if (head === "items" || head === "prefixItems") {
    const view = isRecord6(schema) ? tupleView(schema, dialect) : { prefix: [], rest: true, tuple: false };
    const array = Array.isArray(rootValue) ? [...rootValue] : [];
    const indexed = rest[0] !== void 0 && /^\d+$/.test(rest[0]);
    const index = indexed ? Number(rest[0]) : head === "items" ? view.prefix.length : 0;
    while (array.length <= index) {
      const slot = array.length < view.prefix.length ? view.prefix[array.length] ?? view.rest : view.rest;
      array.push(generateMinimalValid(slot, { dialect, rootSchema: schema }) ?? validChildValue(slot, schema, dialect, 0, /* @__PURE__ */ new Set()));
    }
    array[index] = setAtPath(array[index], indexed ? rest.slice(1) : rest, localWitness, childSchema(schema, head, indexed ? rest[0] : void 0), dialect, findingCode);
    return array;
  }
  if (head === "additionalProperties" || head === "unevaluatedProperties") {
    const object = isRecord6(rootValue) ? { ...rootValue } : {};
    object[EXTRA_KEY] = localWitness;
    return object;
  }
  if (head === "anyOf" || head === "oneOf" || head === "allOf" || head === "not" || head === "then" || head === "else" || head === "if") {
    const nextSchema = rest[0] !== void 0 && /^\d+$/.test(rest[0]) ? schemaAtTokens(schema, [head, rest[0]], dialect) ?? schema : schema;
    return setAtPath(rootValue, rest[0] !== void 0 && /^\d+$/.test(rest[0]) ? rest.slice(1) : rest, localWitness, nextSchema, dialect, findingCode);
  }
  if (head === "dependentSchemas" && rest[0]) {
    return setAtPath(rootValue, rest.slice(1), localWitness, schema, dialect, findingCode);
  }
  if (head === "contains") {
    const array = Array.isArray(rootValue) ? [...rootValue] : [];
    if (array.length === 0) array.push(localWitness);
    else array[0] = setAtPath(array[0], rest, localWitness, childSchema(schema, "contains", void 0), dialect, findingCode);
    return array;
  }
  return localWitness;
}
function omitAtPath(rootValue, tokens, schema, dialect) {
  if (tokens.length === 0) return rootValue;
  const [head, ...rest] = tokens;
  if (head === "properties" && rest[0]) {
    const object = isRecord6(rootValue) ? { ...rootValue } : {};
    if (rest.length === 1) {
      delete object[rest[0]];
      return object;
    }
    object[rest[0]] = omitAtPath(object[rest[0]], rest.slice(1), childSchema(schema, "properties", rest[0]), dialect);
    return object;
  }
  if (head === "items" || head === "prefixItems") {
    const array = Array.isArray(rootValue) ? [...rootValue] : [];
    const indexed = rest[0] !== void 0 && /^\d+$/.test(rest[0]);
    const index = indexed ? Number(rest[0]) : 0;
    if (array[index] !== void 0) {
      array[index] = omitAtPath(array[index], indexed ? rest.slice(1) : rest, childSchema(schema, head, indexed ? rest[0] : void 0), dialect);
    }
    return array;
  }
  if (head === "anyOf" || head === "oneOf" || head === "allOf" || head === "not" || head === "then" || head === "else") {
    return omitAtPath(rootValue, rest[0] !== void 0 && /^\d+$/.test(rest[0]) ? rest.slice(1) : rest, schema, dialect);
  }
  if (head === "required" && rest[0] && isRecord6(rootValue)) {
    const object = { ...rootValue };
    delete object[rest[0]];
    return object;
  }
  return rootValue;
}
function childSchema(schema, key, name) {
  if (!isRecord6(schema)) return true;
  if (key === "properties" && name && isRecord6(schema.properties) && isSchema2(schema.properties[name])) {
    return schema.properties[name];
  }
  if ((key === "items" || key === "prefixItems") && Array.isArray(schema[key]) && name && /^\d+$/.test(name)) {
    const slot = schema[key][Number(name)];
    return isSchema2(slot) ? slot : true;
  }
  if (key === "items" && isSchema2(schema.items)) return schema.items;
  if (key === "contains" && isSchema2(schema.contains)) return schema.contains;
  return true;
}
function isRootInstance(baseline, candidate, value, dialect, output = false) {
  const oldValid = isValidAgainst(baseline, value, schemaDialect(baseline, dialect));
  const newValid = isValidAgainst(candidate, value, schemaDialect(candidate, dialect));
  if (output) return newValid === true && oldValid === false;
  if (oldValid === true || newValid === true) return true;
  return false;
}
function stripClosedExtras(value, schema) {
  if (!isRecord6(schema) || !isRecord6(value)) return value;
  if (schema.additionalProperties !== false && schema.unevaluatedProperties !== false) return value;
  const allowed = /* @__PURE__ */ new Set([
    ...Object.keys(isRecord6(schema.properties) ? schema.properties : {}),
    ...stringList(schema.required)
  ]);
  const patterns = isRecord6(schema.patternProperties) ? Object.keys(schema.patternProperties) : [];
  const next = {};
  for (const [key, child2] of Object.entries(value)) {
    if (allowed.has(key) || key === EXTRA_KEY || patterns.some((pattern) => matchesRegex(pattern, key))) {
      next[key] = child2;
    }
  }
  return next;
}
function satisfiesNumber(value, schema, dialect) {
  const types = typeList(schema);
  if (types.includes("integer") && !types.includes("number") && !Number.isInteger(value)) return false;
  const min = effectiveMinimum(schema, dialect);
  const max = effectiveMaximum(schema, dialect);
  if (min) {
    if (min.inclusive ? value < min.value : value <= min.value) return false;
  }
  if (max) {
    if (max.inclusive ? value > max.value : value >= max.value) return false;
  }
  if (typeof schema.multipleOf === "number" && schema.multipleOf !== 0) {
    const ratio = value / schema.multipleOf;
    if (Math.abs(ratio - Math.round(ratio)) > 1e-10) return false;
  }
  return true;
}
function midpointLower(oldBound, newBound) {
  if (newBound.value > oldBound.value) return (oldBound.value + newBound.value) / 2;
  if (newBound.value === oldBound.value && !newBound.inclusive && oldBound.inclusive) return oldBound.value;
  return void 0;
}
function midpointUpper(oldBound, newBound) {
  if (newBound.value < oldBound.value) return (oldBound.value + newBound.value) / 2;
  if (newBound.value === oldBound.value && !newBound.inclusive && oldBound.inclusive) return oldBound.value;
  return void 0;
}
function enumOrConst(schema) {
  if ("const" in schema) return [schema.const];
  if (Array.isArray(schema.enum)) return schema.enum;
  return void 0;
}
function typeList(schema) {
  if (typeof schema.type === "string") return [schema.type];
  if (Array.isArray(schema.type)) return schema.type.filter((item) => typeof item === "string");
  return [];
}
function inferTypes(schema) {
  const types = [];
  if (schema.properties || schema.required || schema.additionalProperties !== void 0 || schema.minProperties !== void 0 || schema.dependentRequired || schema.dependentSchemas) {
    types.push("object");
  }
  if (schema.items || schema.prefixItems || schema.minItems !== void 0 || schema.contains) types.push("array");
  if (schema.minLength !== void 0 || schema.maxLength !== void 0 || schema.pattern || schema.format) types.push("string");
  if (schema.minimum !== void 0 || schema.maximum !== void 0 || schema.exclusiveMinimum !== void 0 || schema.multipleOf !== void 0) {
    types.push("number");
  }
  return types;
}
function typeCovered(types, type) {
  if (types.includes(type)) return true;
  return type === "integer" && types.includes("number");
}
function canonicalOfType(type) {
  switch (type) {
    case "string":
      return "x";
    case "number":
      return 0.5;
    case "integer":
      return 1;
    case "boolean":
      return true;
    case "null":
      return null;
    case "array":
      return [];
    case "object":
      return {};
    default:
      return "x";
  }
}
function fallbackValue(schema) {
  if (schema === true || schema === false) return null;
  if (!isRecord6(schema)) return null;
  if ("const" in schema) return clone(schema.const);
  if (Array.isArray(schema.enum) && schema.enum[0] !== void 0) return clone(schema.enum[0]);
  const types = typeList(schema);
  const inferred = types[0] ?? inferTypes(schema)[0] ?? "string";
  if (inferred === "string") return synthesizeString(schema) ?? "a";
  if (inferred === "array") return [];
  if (inferred === "object") return {};
  if (inferred === "integer") return 1;
  if (inferred === "number") return 0;
  return canonicalOfType(inferred);
}
function formatExample(format) {
  switch (format) {
    case "email":
    case "idn-email":
      return "user@example.com";
    case "uri":
    case "uri-reference":
      return "https://example.com";
    case "uuid":
      return "123e4567-e89b-12d3-a456-426614174000";
    case "date-time":
      return "2020-01-01T00:00:00Z";
    case "date":
      return "2020-01-01";
    case "ipv4":
      return "127.0.0.1";
    case "hostname":
      return "example.com";
    default:
      return "formatted";
  }
}
function matchesPattern(schema, value) {
  if (typeof schema.pattern !== "string") return true;
  try {
    return new RegExp(schema.pattern).test(value);
  } catch {
    return true;
  }
}
function stringMatchingPattern(pattern, min, max) {
  const candidates = ["", "a", "aa", "aaa", "abc", "id", "red", "ok", "0", "A", "markdown", "plain", "a".repeat(Math.max(min, 1))];
  try {
    const regex = new RegExp(pattern);
    for (const candidate of candidates) {
      if (candidate.length >= min && candidate.length <= Math.max(max, min) && regex.test(candidate)) return candidate;
    }
    for (let length = min; length <= Math.max(max, min); length += 1) {
      const value = "a".repeat(length);
      if (regex.test(value)) return value;
    }
  } catch {
    return void 0;
  }
  return void 0;
}
function schemaHasProperty(schema, name) {
  return isRecord6(schema) && isRecord6(schema.properties) && name in schema.properties;
}
function looksLikeNamedObject(schema) {
  return isRecord6(schema) && (schema.type === "object" || isRecord6(schema.properties));
}
function looksLikeObjectSchema(schema) {
  return schema.type === "object" || isRecord6(schema.properties) || Array.isArray(schema.required) || schema.additionalProperties !== void 0 || schema.dependentSchemas !== void 0 || schema.dependentRequired !== void 0;
}
function draft04DependentRequired(schema) {
  if (!isRecord6(schema.dependencies)) return void 0;
  const mapped = {};
  for (const [key, value] of Object.entries(schema.dependencies)) {
    if (Array.isArray(value)) mapped[key] = value;
  }
  return Object.keys(mapped).length > 0 ? mapped : void 0;
}
function stringList(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];
}
function clone(value) {
  return JSON.parse(JSON.stringify(value));
}
function stableKey(value) {
  return JSON.stringify(sortKeys(value));
}
function withDocumentContext(schema, root) {
  if (schema === root || !isRecord6(root)) return schema;
  const wrapped = isRecord6(schema) ? { ...schema } : { allOf: [schema] };
  if (root.$defs !== void 0 && wrapped.$defs === void 0) wrapped.$defs = root.$defs;
  if (root.definitions !== void 0 && wrapped.definitions === void 0) wrapped.definitions = root.definitions;
  if (root.$schema !== void 0 && wrapped.$schema === void 0) wrapped.$schema = root.$schema;
  if (root.$id !== void 0 && wrapped.$id === void 0) wrapped.$id = root.$id;
  return wrapped;
}
function isValidAgainstDoc(schema, value, dialect, root) {
  if (root !== void 0 && root !== schema) {
    const wrapped = isValidAgainst(withDocumentContext(schema, root), value, dialect);
    if (wrapped !== void 0) return wrapped;
  }
  return isValidAgainst(schema, value, dialect);
}
function isRecord6(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function isSchema2(value) {
  return typeof value === "boolean" || isRecord6(value);
}
var ANNOTATION_KEYS = /* @__PURE__ */ new Set([
  "title",
  "description",
  "examples",
  "default",
  "$comment",
  "$schema",
  "$id",
  "deprecated",
  "readOnly",
  "writeOnly"
]);
var UNIVERSAL_SAMPLES = [null, true, false, 0, 1, 0.5, "", "a", "abc", [], [1], {}, { a: "ok" }];

// src/compat/locate.ts
function nodesAlong(baseline, candidate, path) {
  const tokens = path.split("/").filter(Boolean).map((token) => token.replaceAll("~1", "/").replaceAll("~0", "~"));
  const nodes = [];
  let current = { baseline, candidate, steps: [] };
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    const next = tokens[index + 1];
    let step;
    if (token === "properties" && next !== void 0) {
      step = { kind: "property", name: next };
      index += 1;
    } else if ((token === "prefixItems" || token === "items") && next !== void 0 && /^\d+$/.test(next)) {
      step = { kind: "item", index: Number(next) };
      index += 1;
    } else if (token === "items") {
      step = { kind: "item" };
    } else {
      break;
    }
    const before = child(current.baseline, step);
    const after = child(current.candidate, step);
    if (before === void 0 || after === void 0) break;
    current = { baseline: before, candidate: after, steps: [...current.steps, step] };
    nodes.unshift(current);
  }
  return nodes;
}
function child(schema, step) {
  if (!isRecord7(schema)) return void 0;
  let found;
  if (step.kind === "property") {
    found = isRecord7(schema.properties) ? schema.properties[step.name] : void 0;
  } else if (step.index === void 0) {
    found = schema.items;
  } else {
    const tuple = Array.isArray(schema.prefixItems) ? schema.prefixItems : schema.items;
    found = Array.isArray(tuple) ? tuple[step.index] : void 0;
  }
  return typeof found === "boolean" || isRecord7(found) ? found : void 0;
}
function placeAt(root, steps, value, dialect) {
  const [step, ...rest] = steps;
  if (!step) return value;
  const minimal = (schema) => generateMinimalValid(schema, { dialect, rootSchema: root }) ?? "a";
  const node = isRecord7(root) ? root : {};
  const nested = placeAt(child(root, step) ?? true, rest, value, dialect);
  if (step.kind === "property") {
    const properties = isRecord7(node.properties) ? node.properties : {};
    const object = {};
    for (const name of Array.isArray(node.required) ? node.required : []) {
      object[name] = minimal(properties[name] ?? true);
    }
    object[step.name] = nested;
    return object;
  }
  const minItems = typeof node.minItems === "number" ? Math.min(node.minItems, 64) : 0;
  if (step.index === void 0) return Array.from({ length: Math.max(1, minItems) }, () => nested);
  const length = Math.max(step.index + 1, minItems);
  return Array.from({ length }, (_, index) => {
    if (index === step.index) return nested;
    const item = child(root, { kind: "item", index }) ?? child(root, { kind: "item" });
    return minimal(item ?? true);
  });
}
function isRecord7(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

// src/compat/search.ts
var ATOMS = [
  null,
  true,
  false,
  0,
  1,
  2,
  3,
  5,
  10,
  -1,
  0.5,
  11,
  "",
  "a",
  "aa",
  "ab",
  "11",
  "A",
  "a-b",
  "aaaaaaaa",
  [],
  ["a"],
  [1],
  {},
  { id: "a" },
  { id: 2 }
];
var EXTRA_KEYS = ["x", "zz"];
var MAX_EDIT_DEPTH = 3;
var MAX_WORDS = 64;
var MAX_LENGTH = 4096;
function searchVocabulary(schemas) {
  const keys = new Set(EXTRA_KEYS);
  const atoms = new Map(ATOMS.map((atom) => [JSON.stringify(atom), atom]));
  const limit = atoms.size + MAX_WORDS;
  const addAtom = (atom) => {
    if (atoms.size < limit) atoms.set(JSON.stringify(atom), atom);
  };
  const addKey = (key) => {
    if (typeof key === "string" && keys.size < MAX_WORDS) keys.add(key);
  };
  const visit = (node, depth) => {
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
function searchWitness(seeds, isWitness, isPromising, options = {}) {
  const budget = options.budget ?? 6e3;
  const vocabulary = options.vocabulary ?? searchVocabulary([]);
  const seen = /* @__PURE__ */ new Set();
  const queue = [];
  let tried = 0;
  const visit = (value, expand) => {
    if (value === void 0) return false;
    const key = JSON.stringify(value);
    if (seen.has(key)) return false;
    seen.add(key);
    tried += 1;
    if (isWitness(value)) return true;
    if (expand || isPromising(value)) queue.push(value);
    return false;
  };
  for (const value of [...seeds, ...vocabulary.atoms]) {
    if (tried >= budget) return void 0;
    if (visit(value, seeds.includes(value))) return value;
  }
  for (let index = 0; index < queue.length; index += 1) {
    for (const value of edits(queue[index], vocabulary, 0)) {
      if (tried >= budget) return void 0;
      if (visit(value, false)) return value;
    }
  }
  return void 0;
}
function* edits(value, words, depth) {
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      yield value.filter((_, other) => other !== index);
      yield [...value, value[index]];
      for (const next of replacements(value[index], words, depth)) {
        yield value.map((item, other) => other === index ? next : item);
      }
    }
    for (const atom of words.atoms) yield [...value, atom];
    return;
  }
  if (value !== null && typeof value === "object") {
    const record2 = value;
    for (const name of Object.keys(record2)) {
      const without = { ...record2 };
      delete without[name];
      yield without;
      for (const next of replacements(record2[name], words, depth)) yield { ...record2, [name]: next };
    }
    for (const name of words.keys) {
      if (Object.hasOwn(record2, name)) continue;
      for (const atom of words.atoms) yield { ...record2, [name]: atom };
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
function* replacements(value, words, depth) {
  yield* words.atoms;
  if (depth < MAX_EDIT_DEPTH) yield* edits(value, words, depth + 1);
}

// src/compat/regex.ts
var DEFAULT_MAX_STATES = 15e3;
var MAX_EXPANDED_BOUNDS = 64;
var MAX_PATTERN_LENGTH = 2048;
var MAX_GROUP_DEPTH = 64;
var MAX_NFA_STATES = 8192;
var MAX_CODE = 65535;
var Unsupported = class extends Error {
};
function fail2(reason) {
  throw new Unsupported(reason);
}
function normalizeRanges(ranges) {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [lo, hi] of sorted) {
    const last = out[out.length - 1];
    if (last && lo <= last[1] + 1) last[1] = Math.max(last[1], hi);
    else out.push([lo, hi]);
  }
  return out;
}
function negate(set) {
  const out = [];
  let next = 0;
  for (const [lo, hi] of set) {
    if (lo > next) out.push([next, lo - 1]);
    next = hi + 1;
  }
  if (next <= MAX_CODE) out.push([next, MAX_CODE]);
  return out;
}
function contains(set, code) {
  let lo = 0;
  let hi = set.length - 1;
  while (lo <= hi) {
    const mid = lo + hi >> 1;
    const range = set[mid];
    if (code < range[0]) hi = mid - 1;
    else if (code > range[1]) lo = mid + 1;
    else return true;
  }
  return false;
}
function single(code) {
  return [[code, code]];
}
function isSurrogate(code) {
  return code >= 55296 && code <= 57343;
}
var ANY = [[0, MAX_CODE]];
var DIGIT = [[48, 57]];
var WORD = [
  [48, 57],
  [65, 90],
  [95, 95],
  [97, 122]
];
var SPACE = [
  [9, 13],
  [32, 32],
  [160, 160],
  [5760, 5760],
  [8192, 8202],
  [8232, 8233],
  [8239, 8239],
  [8287, 8287],
  [12288, 12288],
  [65279, 65279]
];
var DOT = negate([
  [10, 10],
  [13, 13],
  [8232, 8233]
]);
var CLASS_ESCAPES = {
  d: DIGIT,
  D: negate(DIGIT),
  w: WORD,
  W: negate(WORD),
  s: SPACE,
  S: negate(SPACE)
};
var CONTROL_ESCAPES = {
  n: 10,
  r: 13,
  t: 9,
  f: 12,
  v: 11
};
var Parser = class {
  constructor(src) {
    this.src = src;
  }
  src;
  pos = 0;
  depth = 0;
  parse() {
    const node = this.alternation();
    if (this.pos < this.src.length) fail2(`Unexpected "${this.src[this.pos]}" at offset ${this.pos}`);
    return node;
  }
  peek(offset = 0) {
    return this.src[this.pos + offset];
  }
  alternation() {
    const items = [this.sequence()];
    while (this.peek() === "|") {
      this.pos += 1;
      items.push(this.sequence());
    }
    return items.length === 1 ? items[0] : { kind: "alt", items };
  }
  sequence() {
    const items = [];
    while (this.pos < this.src.length) {
      const ch = this.peek();
      if (ch === "|" || ch === ")") break;
      items.push(this.term());
    }
    if (items.length === 0) return { kind: "empty" };
    return items.length === 1 ? items[0] : { kind: "seq", items };
  }
  term() {
    const atom = this.atom();
    const bounds = this.quantifier();
    if (!bounds) return atom;
    if (atom.kind === "start" || atom.kind === "end") fail2("Anchors cannot be quantified");
    if (this.peek() === "?") this.pos += 1;
    return { kind: "repeat", body: atom, min: bounds[0], max: bounds[1] };
  }
  quantifier() {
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
    if (ch !== "{") return void 0;
    const match = /^\{(\d+)(,(\d*))?\}/.exec(this.src.slice(this.pos));
    if (!match) fail2(`Invalid quantifier at offset ${this.pos}`);
    const min = Number(match[1]);
    const max = match[2] === void 0 ? min : match[3] === "" ? Infinity : Number(match[3]);
    if (max < min) fail2("Quantifier range is out of order");
    const bound2 = max === Infinity ? min : max;
    if (bound2 > MAX_EXPANDED_BOUNDS) fail2(`Repetition bound exceeds ${MAX_EXPANDED_BOUNDS}`);
    this.pos += match[0].length;
    return [min, max];
  }
  atom() {
    const ch = this.peek();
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
        const escape2 = this.escape();
        return { kind: "chars", set: "set" in escape2 ? escape2.set : single(escape2.code) };
      }
      case "*":
      case "+":
      case "?":
      case "{":
      case "}":
      case "]":
        fail2(`Unexpected "${ch}" at offset ${this.pos}`);
    }
    this.pos += 1;
    return { kind: "chars", set: single(ch.charCodeAt(0)) };
  }
  group() {
    this.pos += 1;
    if (this.peek() === "?") {
      const next = this.peek(1);
      if (next !== ":") {
        if (next === "=" || next === "!") fail2("Lookahead is not supported");
        if (next === "<") {
          const after = this.peek(2);
          fail2(after === "=" || after === "!" ? "Lookbehind is not supported" : "Named groups are not supported");
        }
        fail2("Inline flags and other group modifiers are not supported");
      }
      this.pos += 2;
    }
    this.depth += 1;
    if (this.depth > MAX_GROUP_DEPTH) fail2("Group nesting is too deep");
    const body = this.alternation();
    this.depth -= 1;
    if (this.peek() !== ")") fail2("Unterminated group");
    this.pos += 1;
    return body;
  }
  charClass() {
    this.pos += 1;
    let negated = false;
    if (this.peek() === "^") {
      negated = true;
      this.pos += 1;
    }
    const ranges = [];
    while (this.peek() !== "]") {
      if (this.pos >= this.src.length) fail2("Unterminated character class");
      const first = this.classAtom();
      if (this.peek() === "-" && this.peek(1) !== "]" && this.peek(1) !== void 0) {
        this.pos += 1;
        const second = this.classAtom();
        if (!("code" in first) || !("code" in second)) fail2("Character class escape used as a range bound");
        if (second.code < first.code) fail2("Character class range is out of order");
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
  classAtom() {
    const ch = this.peek();
    if (ch === "\\") return this.escape();
    this.pos += 1;
    return { code: ch.charCodeAt(0) };
  }
  escape() {
    this.pos += 1;
    const ch = this.peek();
    if (ch === void 0) fail2("Trailing backslash");
    this.pos += 1;
    if (Object.hasOwn(CLASS_ESCAPES, ch)) return { set: CLASS_ESCAPES[ch] };
    if (Object.hasOwn(CONTROL_ESCAPES, ch)) return { code: CONTROL_ESCAPES[ch] };
    if (ch === "x") return { code: this.hex(2) };
    if (ch === "u") {
      if (this.peek() === "{") fail2("Unicode code point escapes are not supported");
      return { code: this.hex(4) };
    }
    if (ch === "0") {
      const next = this.peek();
      if (next !== void 0 && next >= "0" && next <= "9") fail2("Octal escapes are not supported");
      return { code: 0 };
    }
    if (ch >= "1" && ch <= "9") fail2("Backreferences are not supported");
    if (ch === "k") fail2("Named backreferences are not supported");
    if (ch === "b" || ch === "B") fail2("Word boundaries are not supported");
    if (ch === "p" || ch === "P") fail2("Unicode property escapes are not supported");
    if (ch === "c") fail2("Control escapes are not supported");
    const code = ch.charCodeAt(0);
    if (code >= 33 && code <= 126 && !/[A-Za-z0-9_]/.test(ch)) return { code };
    fail2(`Unsupported escape "\\${ch}"`);
  }
  hex(length) {
    const digits = this.src.slice(this.pos, this.pos + length);
    if (digits.length !== length || !/^[0-9A-Fa-f]+$/.test(digits)) fail2("Invalid hexadecimal escape");
    this.pos += length;
    const code = parseInt(digits, 16);
    if (isSurrogate(code)) fail2("Surrogate code units are not supported");
    return code;
  }
};
function parsePattern(pattern) {
  if (pattern.length > MAX_PATTERN_LENGTH) fail2("Pattern is too long");
  for (let index = 0; index < pattern.length; index += 1) {
    if (isSurrogate(pattern.charCodeAt(index))) fail2("Surrogate code units are not supported");
  }
  const node = new Parser(pattern).parse();
  if (expandedBounds(node, 1) > MAX_EXPANDED_BOUNDS) {
    fail2(`Expanded repetition bounds exceed ${MAX_EXPANDED_BOUNDS}`);
  }
  return node;
}
function expandedBounds(node, multiplier) {
  switch (node.kind) {
    case "seq":
    case "alt":
      return node.items.reduce((sum, item) => sum + expandedBounds(item, multiplier), 0);
    case "repeat": {
      const bound2 = node.max === Infinity ? node.min : node.max;
      const counted = bound2 > 1 ? bound2 : 0;
      const inner = expandedBounds(node.body, multiplier * Math.max(bound2, 1));
      return counted * multiplier + inner;
    }
    default:
      return 0;
  }
}
var Alphabet = class {
  sets = [];
  index = /* @__PURE__ */ new Map();
  intern(set) {
    const key = set.map(([lo, hi]) => `${lo}-${hi}`).join(",");
    const known = this.index.get(key);
    if (known !== void 0) return known;
    const id = this.sets.length;
    this.sets.push(set);
    this.index.set(key, id);
    return id;
  }
};
function buildNfa(node, alphabet) {
  const states = [];
  const any = alphabet.intern(ANY);
  const create = () => {
    if (states.length >= MAX_NFA_STATES) fail2("Automaton is too large");
    states.push({ epsilon: [], start: [], end: [], edges: [] });
    return states.length - 1;
  };
  const at = (id) => states[id];
  const emit = (current, from) => {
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
        for (let count2 = 0; count2 < current.min; count2 += 1) cursor = emit(current.body, cursor);
        if (current.max === Infinity) {
          const loop = create();
          const body = create();
          const to2 = create();
          at(cursor).epsilon.push(loop);
          at(loop).epsilon.push(body, to2);
          at(emit(current.body, body)).epsilon.push(loop);
          return to2;
        }
        const optional = current.max - current.min;
        if (optional === 0) return cursor;
        const to = create();
        for (let count2 = 0; count2 < optional; count2 += 1) {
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
  const initial = create();
  at(initial).edges.push({ set: any, to: initial });
  const entry2 = create();
  at(initial).epsilon.push(entry2);
  const exit = emit(node, entry2);
  const accept = create();
  at(exit).epsilon.push(accept);
  at(accept).edges.push({ set: any, to: accept });
  return { states, initial, accept };
}
var PREFERRED = (() => {
  const order = [];
  const add = (lo, hi) => {
    for (let code = lo; code <= hi; code += 1) if (!order.includes(code)) order.push(code);
  };
  add(97, 122);
  add(48, 57);
  add(65, 90);
  add(32, 32);
  for (const ch of "_-./:@") add(ch.charCodeAt(0), ch.charCodeAt(0));
  add(33, 126);
  return order;
})();
function computeMinterms(alphabet) {
  const boundaries = /* @__PURE__ */ new Set([0, MAX_CODE + 1]);
  for (const set of alphabet.sets) {
    for (const [lo, hi] of set) {
      boundaries.add(lo);
      boundaries.add(hi + 1);
    }
  }
  const points = [...boundaries].sort((a, b) => a - b);
  const bySignature = /* @__PURE__ */ new Map();
  for (let index = 0; index + 1 < points.length; index += 1) {
    const lo = points[index];
    const hi = points[index + 1] - 1;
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
      minterm.representative = PREFERRED[preferred];
      minterm.rank = preferred;
      continue;
    }
    let chosen;
    for (const [lo, hi] of minterm.ranges) {
      for (let code = lo; code <= hi; code += 1) {
        if (!isSurrogate(code)) {
          chosen = code;
          break;
        }
      }
      if (chosen !== void 0) break;
    }
    if (chosen === void 0) fail2("Pattern distinguishes surrogate code units");
    minterm.representative = chosen;
    minterm.rank = PREFERRED.length + chosen;
  }
  return minterms.sort((a, b) => a.rank - b.rank);
}
var Machine = class {
  constructor(nfa, minterms) {
    this.nfa = nfa;
    this.minterms = minterms;
    this.seen = new Uint32Array(nfa.states.length);
  }
  nfa;
  minterms;
  sets = [];
  index = /* @__PURE__ */ new Map();
  seen;
  stamp = 0;
  initial() {
    return this.intern([this.nfa.initial], true);
  }
  step(id, minterm) {
    const set = this.sets[id];
    const cached = set.next[minterm];
    if (cached >= 0) return cached;
    const members = this.minterms[minterm].members;
    const targets = [];
    for (const state of set.states) {
      for (const edge of this.nfa.states[state].edges) {
        if (members[edge.set] === 1) targets.push(edge.to);
      }
    }
    const result = this.intern(targets, false);
    set.next[minterm] = result;
    return result;
  }
  closure(seeds, atStart, atEnd) {
    this.stamp += 1;
    const stack = [];
    const out = [];
    const visit = (state) => {
      if (this.seen[state] === this.stamp) return;
      this.seen[state] = this.stamp;
      stack.push(state);
      out.push(state);
    };
    for (const seed of seeds) visit(seed);
    while (stack.length > 0) {
      const state = this.nfa.states[stack.pop()];
      for (const to of state.epsilon) visit(to);
      if (atStart) for (const to of state.start) visit(to);
      if (atEnd) for (const to of state.end) visit(to);
    }
    return out;
  }
  intern(seeds, atStart) {
    const closed = this.closure(seeds, atStart, false);
    const absorbing = this.seen[this.nfa.accept] === this.stamp;
    const states = closed.filter((state) => {
      const node = this.nfa.states[state];
      return state === this.nfa.accept || node.edges.length > 0 || node.end.length > 0;
    }).sort((a, b) => a - b);
    const key = `${atStart ? "^" : ""}${states.join(",")}`;
    const known = this.index.get(key);
    if (known !== void 0) return known;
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
};
function findCommonPatternMatch(left, right) {
  const result = search(left, right, { intersect: true });
  if (result.status === "not-subset") return result.witness;
  return result.status === "subset" ? null : void 0;
}
function checkPatternContainment(oldPattern, newPattern, options) {
  return search(oldPattern, newPattern, options ?? {});
}
function checkBoundedPatternContainment(oldPattern, newPattern, minLength, maxLength) {
  return search(oldPattern, newPattern, { minLength, maxLength });
}
function compile(pattern) {
  try {
    return new RegExp(pattern);
  } catch {
    return fail2("Invalid regular expression");
  }
}
function compileUnicode(pattern) {
  try {
    return new RegExp(pattern, "u");
  } catch {
    return void 0;
  }
}
function search(oldPattern, newPattern, options) {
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
    const lefts = [];
    const rights = [];
    const parents = [];
    const chars = [];
    const depths = [];
    const visited = /* @__PURE__ */ new Set();
    const enqueue = (l, r, parent, char, depth) => {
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
    const witnessAt = (index) => {
      const codes = [];
      for (let cursor = index; parents[cursor] >= 0; cursor = parents[cursor]) codes.push(chars[cursor]);
      return codes.reverse().map((code) => String.fromCharCode(code)).join("");
    };
    if (maxLength < minLength) return { status: "subset" };
    if (!enqueue(left.initial(), right.initial(), -1, 0, 0)) {
      return { status: "unknown", reason: "Automaton state budget exceeded" };
    }
    for (let head = 0; head < lefts.length; head += 1) {
      const l = lefts[head];
      const r = rights[head];
      const depth = depths[head];
      const leftSet = left.sets[l];
      const rightSet = right.sets[r];
      if (options.intersect) {
        if (leftSet.accepts && rightSet.accepts) {
          const witness = witnessAt(head);
          return oldRegex.test(witness) && newRegex.test(witness) ? { status: "not-subset", witness } : { status: "unknown", reason: "Witness was not confirmed by the JavaScript RegExp engine" };
        }
        if (leftSet.states.length === 0 || rightSet.states.length === 0) continue;
        for (let minterm = 0; minterm < minterms.length; minterm += 1) {
          const nextLeft = left.step(l, minterm);
          const nextRight = right.step(r, minterm);
          if (!enqueue(nextLeft, nextRight, head, minterms[minterm].representative, depth + 1)) {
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
        const nextLeftSet = left.sets[nextLeft];
        if (nextLeftSet.states.length === 0 && !nextLeftSet.accepts) continue;
        const nextRight = right.step(r, minterm);
        if (right.sets[nextRight].absorbing) continue;
        if (!enqueue(nextLeft, nextRight, head, minterms[minterm].representative, depth + 1)) {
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

// src/compat/schema.ts
var MAX_DEPTH = 64;
var ANNOTATIONS = /* @__PURE__ */ new Set([
  "title",
  "description",
  "examples",
  "default",
  "$comment",
  "$schema",
  "$id",
  "$anchor",
  "$dynamicAnchor",
  "deprecated",
  "readOnly",
  "writeOnly"
]);
var KNOWN_STRING_FORMATS = /* @__PURE__ */ new Set([
  "date-time",
  "date",
  "time",
  "duration",
  "email",
  "idn-email",
  "hostname",
  "idn-hostname",
  "ipv4",
  "ipv6",
  "uri",
  "uri-reference",
  "iri",
  "iri-reference",
  "uuid",
  "uri-template",
  "json-pointer",
  "relative-json-pointer",
  "regex"
]);
function compareSchema(baseline, candidate, direction, tool, path, findings) {
  const start = findings.length;
  const rawBaseline = normalize(baseline);
  const rawCandidate = normalize(candidate);
  const baselineDialect = detectDialect(rawBaseline);
  const candidateDialect = detectDialect(rawCandidate);
  const dialect = pickDialect(rawBaseline, rawCandidate);
  const ctx = {
    direction,
    tool,
    findings,
    dialect,
    baselineDialect,
    candidateDialect,
    rawBaseline,
    rawCandidate,
    baselineRoot: rawBaseline,
    candidateRoot: rawCandidate,
    rootPath: path,
    depth: 0
  };
  if (!isUsableSchema(ctx.baselineRoot) || !isUsableSchema(ctx.candidateRoot)) {
    push(ctx, "review", "INVALID_SCHEMA", path, "A schema is not a boolean or object, so compatibility is not proven.");
    annotateFindings(findings, start, ctx);
    return;
  }
  const oldPrepared = prepareSchema(ctx.baselineRoot, path);
  const newPrepared = prepareSchema(ctx.candidateRoot, path);
  ctx.baselineRoot = flattenSchema(oldPrepared.schema);
  ctx.candidateRoot = flattenSchema(newPrepared.schema);
  reportUnprovenRefs(normalize(baseline), normalize(candidate), oldPrepared, newPrepared, path, ctx);
  walk(ctx.baselineRoot, ctx.candidateRoot, path, ctx);
  annotateFindings(findings, start, ctx);
  const proven = findings.length;
  proveContainment(ctx);
  annotateFindings(findings, proven, ctx);
}
function normalize(schema) {
  if (schema === void 0) return {};
  return schema;
}
function pickDialect(baseline, candidate) {
  const left = detectDialect(baseline);
  const right = detectDialect(candidate);
  if (left === right) return left;
  if (left === "unknown") return right;
  if (right === "unknown") return left;
  return left;
}
function walk(baseline, candidate, path, ctx) {
  if (ctx.depth > MAX_DEPTH) {
    push(ctx, "review", "SCHEMA_DEPTH_LIMIT", path, "Schema nesting exceeded the depth limit, so compatibility is not proven.");
    return;
  }
  ctx.depth += 1;
  try {
    walkInner(baseline, candidate, path, ctx);
  } finally {
    ctx.depth -= 1;
  }
}
function walkInner(baseline, candidate, path, ctx) {
  if (!isUsableSchema(baseline) || !isUsableSchema(candidate)) {
    push(ctx, "review", "INVALID_SCHEMA", path, "A nested schema is not a boolean or object, so compatibility is not proven.");
    return;
  }
  if (baseline === true && candidate === true) return;
  if (baseline === false && candidate === false) return;
  if (candidate === false && baseline !== false) {
    const effect = ctx.direction === "input" ? "breaking" : outputNothingEffect(ctx, path);
    push(ctx, effect, "SCHEMA_NOW_REJECTS_ALL", path, "The candidate schema rejects every value.");
    return;
  }
  if (baseline === false && candidate !== false) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "breaking",
      "SCHEMA_NOW_ACCEPTS_VALUES",
      path,
      "The baseline rejected every value and the candidate does not."
    );
    return;
  }
  if (baseline === true || candidate === true) {
    if (baseline === true && candidate !== true) {
      push(
        ctx,
        narrowingSeverity(ctx),
        "SCHEMA_NARROWED_FROM_TRUE",
        path,
        "The baseline accepted every value; the candidate adds constraints."
      );
    } else if (candidate === true && baseline !== true) {
      push(
        ctx,
        ctx.direction === "input" ? "compatible" : "review",
        "SCHEMA_WIDENED_TO_TRUE",
        path,
        "The candidate accepts every value."
      );
    }
    return;
  }
  const oldSchema = flattenSchema(baseline);
  const newSchema = flattenSchema(candidate);
  if (sameJson2(normalizeConstEnum(oldSchema), normalizeConstEnum(newSchema))) return;
  compareType(oldSchema, newSchema, path, ctx);
  compareEnumAndConst(oldSchema, newSchema, path, ctx);
  compareNumberBounds(oldSchema, newSchema, path, ctx);
  compareMultipleOf(oldSchema, newSchema, path, ctx);
  compareStringBounds(oldSchema, newSchema, path, ctx);
  compareFormat(oldSchema, newSchema, path, ctx);
  compareArray(oldSchema, newSchema, path, ctx);
  compareObject(oldSchema, newSchema, path, ctx);
  compareComposition(oldSchema, newSchema, path, ctx);
  compareConditionals(oldSchema, newSchema, path, ctx);
  compareMcpHeader(oldSchema, newSchema, path, ctx);
  compareUnknownKeywords(oldSchema, newSchema, path, ctx);
}
function compareType(baseline, candidate, path, ctx) {
  const oldTypes = typeSet2(baseline.type);
  const newTypes = typeSet2(candidate.type);
  if (!oldTypes && !newTypes) return;
  if (!oldTypes && newTypes) {
    if (valuesAlreadyMatchTypes(baseline, newTypes)) return;
    push(ctx, narrowingSeverity(ctx), "TYPE_ADDED", path, `Candidate now requires type ${formatTypes(newTypes)}.`);
    return;
  }
  if (oldTypes && !newTypes) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "TYPE_REMOVED",
      path,
      "Candidate no longer declares a type."
    );
    return;
  }
  if (!oldTypes || !newTypes) return;
  const missing = [...oldTypes].filter((type) => !covers(newTypes, type));
  const added = [...newTypes].filter((type) => !covers(oldTypes, type));
  if (ctx.direction === "output") {
    if (added.length > 0 && missing.length > 0) {
      push(
        ctx,
        "breaking",
        "TYPE_NARROWED",
        path,
        `Candidate output type ${formatTypes(newTypes)} is not consumable as ${formatTypes(oldTypes)}.`
      );
      return;
    }
    if (added.length > 0) {
      push(ctx, "review", "TYPE_WIDENED", path, `Candidate also produces ${formatTypes(new Set(added))}.`);
      return;
    }
    if (missing.length > 0) {
      push(
        ctx,
        "compatible",
        "TYPE_NARROWED",
        path,
        `Candidate output type is a stronger guarantee: ${formatTypes(newTypes)}.`
      );
    }
    return;
  }
  if (missing.length > 0) {
    push(ctx, "breaking", "TYPE_NARROWED", path, `Candidate no longer accepts ${formatTypes(new Set(missing))}.`);
  }
  if (added.length > 0 && missing.length === 0) {
    push(ctx, "compatible", "TYPE_WIDENED", path, `Candidate also accepts ${formatTypes(new Set(added))}.`);
  }
}
function compareEnumAndConst(baseline, candidate, path, ctx) {
  const oldValues = valueSet(baseline);
  const newValues = valueSet(candidate);
  if (!oldValues && !newValues) return;
  if (!oldValues && newValues) {
    const code = "const" in candidate && !("enum" in candidate) ? "CONST_ADDED" : "ENUM_ADDED";
    push(ctx, narrowingSeverity(ctx), code, path, "Candidate now restricts values to a finite set.");
    return;
  }
  if (oldValues && !newValues) {
    const code = "const" in baseline && !("enum" in baseline) ? "CONST_REMOVED" : "ENUM_REMOVED";
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      code,
      path,
      "Candidate no longer restricts values to the previous finite set."
    );
    return;
  }
  if (!oldValues || !newValues) return;
  const removed = oldValues.filter((value) => !newValues.some((item) => sameJson2(item, value)));
  const added = newValues.filter((value) => !oldValues.some((item) => sameJson2(item, value)));
  if (removed.length > 0 && added.length > 0) {
    push(
      ctx,
      "breaking",
      "const" in baseline || "const" in candidate ? "CONST_CHANGED" : "ENUM_NARROWED",
      path,
      `Finite value set changed; rejected previously accepted values: ${removed.map(shortJson3).join(", ")}.`
    );
    return;
  }
  if (removed.length > 0) {
    push(
      ctx,
      narrowingSeverity(ctx),
      "ENUM_NARROWED",
      path,
      `Candidate rejects previously accepted values: ${removed.map(shortJson3).join(", ")}.`
    );
  }
  if (added.length > 0 && removed.length === 0) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "ENUM_WIDENED",
      path,
      `Candidate accepts additional values: ${added.map(shortJson3).join(", ")}.`
    );
  }
}
function compareNumberBounds(baseline, candidate, path, ctx) {
  compareBoundSide(baseline, candidate, path, ctx, "min");
  compareBoundSide(baseline, candidate, path, ctx, "max");
}
function compareBoundSide(baseline, candidate, path, ctx, kind) {
  const oldBound = integerAwareBound(baseline, ctx.baselineDialect, kind);
  const newBound = integerAwareBound(candidate, ctx.candidateDialect, kind);
  if (oldBound === void 0 && newBound === void 0) return;
  if (oldBound === void 0 && newBound !== void 0) {
    push(
      ctx,
      narrowingSeverity(ctx),
      kind === "min" ? "MINIMUM_ADDED" : "MAXIMUM_ADDED",
      path,
      `Candidate adds a ${kind === "min" ? "lower" : "upper"} bound of ${newBound.label}.`
    );
    return;
  }
  if (oldBound !== void 0 && newBound === void 0) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      kind === "min" ? "MINIMUM_REMOVED" : "MAXIMUM_REMOVED",
      path,
      `Candidate removes the previous ${kind === "min" ? "lower" : "upper"} bound.`
    );
    return;
  }
  if (!oldBound || !newBound) return;
  const raisedMin = kind === "min" && (newBound.value > oldBound.value || newBound.value === oldBound.value && !newBound.inclusive && oldBound.inclusive);
  const loweredMin = kind === "min" && (newBound.value < oldBound.value || newBound.value === oldBound.value && newBound.inclusive && !oldBound.inclusive);
  const loweredMax = kind === "max" && (newBound.value < oldBound.value || newBound.value === oldBound.value && !newBound.inclusive && oldBound.inclusive);
  const raisedMax = kind === "max" && (newBound.value > oldBound.value || newBound.value === oldBound.value && newBound.inclusive && !oldBound.inclusive);
  if (raisedMin) {
    push(ctx, narrowingSeverity(ctx), "MINIMUM_RAISED", path, `Lower bound moved from ${oldBound.label} to ${newBound.label}.`);
  } else if (loweredMin) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "MINIMUM_LOWERED",
      path,
      `Lower bound moved from ${oldBound.label} to ${newBound.label}.`
    );
  } else if (loweredMax) {
    push(ctx, narrowingSeverity(ctx), "MAXIMUM_LOWERED", path, `Upper bound moved from ${oldBound.label} to ${newBound.label}.`);
  } else if (raisedMax) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "MAXIMUM_RAISED",
      path,
      `Upper bound moved from ${oldBound.label} to ${newBound.label}.`
    );
  }
}
function compareMultipleOf(baseline, candidate, path, ctx) {
  const oldValue = typeof baseline.multipleOf === "number" ? baseline.multipleOf : void 0;
  const newValue = typeof candidate.multipleOf === "number" ? candidate.multipleOf : void 0;
  if (oldValue === void 0 && newValue === void 0) return;
  if (oldValue === void 0 && newValue !== void 0) {
    push(ctx, narrowingSeverity(ctx), "MULTIPLE_OF_ADDED", path, `Candidate adds multipleOf: ${newValue}.`);
    return;
  }
  if (oldValue !== void 0 && newValue === void 0) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "MULTIPLE_OF_REMOVED",
      path,
      "Candidate removes multipleOf."
    );
    return;
  }
  if (oldValue === void 0 || newValue === void 0 || oldValue === newValue) return;
  if (oldValue % newValue === 0) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "MULTIPLE_OF_WIDENED",
      path,
      `multipleOf moved from ${oldValue} to ${newValue}.`
    );
    return;
  }
  push(ctx, narrowingSeverity(ctx), "MULTIPLE_OF_NARROWED", path, `multipleOf moved from ${oldValue} to ${newValue}.`);
}
function compareStringBounds(baseline, candidate, path, ctx) {
  compareLen(baseline, candidate, path, ctx, "minLength", "min");
  compareLen(baseline, candidate, path, ctx, "maxLength", "max");
  compareLen(baseline, candidate, path, ctx, "minItems", "min");
  compareLen(baseline, candidate, path, ctx, "maxItems", "max");
  compareLen(baseline, candidate, path, ctx, "minProperties", "min");
  compareLen(baseline, candidate, path, ctx, "maxProperties", "max");
  compareMinContains(baseline, candidate, path, ctx);
  compareLen(baseline, candidate, path, ctx, "maxContains", "max");
  const oldPattern = typeof baseline.pattern === "string" ? baseline.pattern : void 0;
  const newPattern = typeof candidate.pattern === "string" ? candidate.pattern : void 0;
  if (oldPattern === void 0 && newPattern !== void 0) {
    push(ctx, narrowingSeverity(ctx), "PATTERN_ADDED", path, `Candidate adds pattern ${newPattern}.`);
  } else if (oldPattern !== void 0 && newPattern === void 0) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "PATTERN_REMOVED",
      path,
      "Candidate removes the previous pattern."
    );
  } else if (oldPattern !== void 0 && newPattern !== void 0 && oldPattern !== newPattern) {
    comparePattern(baseline, candidate, oldPattern, newPattern, path, ctx);
  }
  compareUniqueItems(baseline, candidate, path, ctx);
}
var patternCache = /* @__PURE__ */ new Map();
var patternWitnesses = /* @__PURE__ */ new WeakMap();
function patternContainment(from, to) {
  const key = JSON.stringify([from, to]);
  const cached = patternCache.get(key);
  if (cached) return cached;
  let result;
  try {
    new RegExp(from, "u");
    new RegExp(to, "u");
    result = checkPatternContainment(from, to);
  } catch {
    result = { status: "unknown", reason: "Pattern is not a valid Unicode regular expression" };
  }
  if (patternCache.size >= 512) patternCache.clear();
  patternCache.set(key, result);
  return result;
}
var intersectionCache = /* @__PURE__ */ new Map();
function patternIntersection(left, right) {
  const key = JSON.stringify([left, right]);
  if (intersectionCache.has(key)) return intersectionCache.get(key);
  const result = findCommonPatternMatch(left, right);
  if (intersectionCache.size >= 512) intersectionCache.clear();
  intersectionCache.set(key, result);
  return result;
}
function comparePattern(baseline, candidate, oldPattern, newPattern, path, ctx) {
  const input = ctx.direction === "input";
  const [from, to] = input ? [oldPattern, newPattern] : [newPattern, oldPattern];
  const accepting = input ? baseline : candidate;
  const review = (reason) => push(ctx, "review", "PATTERN_CHANGED", path, `Pattern changed and containment is not proven: ${reason}.`);
  const result = patternContainment(from, to);
  if (result.status === "unknown") {
    review(result.reason);
    return;
  }
  if (result.status === "subset") {
    const reverse = patternContainment(to, from);
    if (reverse.status === "subset") return;
    if (input) {
      push(ctx, "compatible", "PATTERN_WIDENED", path, `Pattern ${newPattern} accepts every string accepted by ${oldPattern}.`);
    } else {
      push(ctx, "compatible", "PATTERN_NARROWED", path, `Output pattern ${newPattern} only produces strings accepted by ${oldPattern}.`);
    }
    return;
  }
  const types = typeSet2(accepting.type);
  const tokens = pathTokens(relativePath(path, ctx.rootPath));
  if (types && !types.has("string") && !endsInPropertyNames(tokens)) return;
  const candidates = [result.witness];
  const minLength = typeof accepting.minLength === "number" ? accepting.minLength : 0;
  const maxLength = typeof accepting.maxLength === "number" ? accepting.maxLength : Infinity;
  if (result.witness.length < minLength || result.witness.length > maxLength) {
    const bounded = checkBoundedPatternContainment(from, to, minLength, maxLength);
    if (bounded.status === "subset") return;
    if (bounded.status === "not-subset") candidates.unshift(bounded.witness);
  }
  for (const value of valueSet(accepting) ?? []) {
    if (typeof value === "string") candidates.push(value);
  }
  for (const local of candidates) {
    const witness = liftPatternWitness(ctx, path, tokens, local);
    if (witness === void 0) continue;
    if (input) {
      push(ctx, "breaking", "PATTERN_NARROWED", path, `Pattern ${newPattern} rejects ${shortJson3(local)}, which ${oldPattern} accepted.`);
    } else {
      push(ctx, "breaking", "PATTERN_WIDENED", path, `Output pattern ${newPattern} can produce ${shortJson3(local)}, which ${oldPattern} rejected.`);
    }
    patternWitnesses.set(ctx.findings[ctx.findings.length - 1], witness);
    return;
  }
  review("no distinguishing witness could be certified against the original schemas");
}
function pathTokens(path) {
  return path === "" ? [] : path.replace(/^\//, "").split("/").map(decodePointer);
}
var COMPOSITION_TOKENS = /* @__PURE__ */ new Set(["anyOf", "oneOf", "allOf", "not", "then", "else"]);
function endsInPropertyNames(tokens) {
  let propertyName = false;
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token === "propertyNames") {
      propertyName = true;
      continue;
    }
    if (COMPOSITION_TOKENS.has(token)) {
      if (token === "anyOf" || token === "oneOf" || token === "allOf") index += 1;
      continue;
    }
    propertyName = false;
    if (token === "properties" || token === "patternProperties" || token === "dependentSchemas" || token === "prefixItems") {
      index += 1;
    }
  }
  return propertyName;
}
function liftPatternWitness(ctx, path, tokens, local) {
  const input = ctx.direction === "input";
  const root = input ? ctx.baselineRoot : ctx.candidateRoot;
  const dialect = input ? ctx.baselineDialect : ctx.candidateDialect;
  const certify = (value) => certifyRoot(ctx, value, ctx.direction);
  if (tokens.length === 0) return certify(local) ? local : void 0;
  const lifter = new PatternLifter(root, dialect);
  for (const value of lifter.lift(root, tokens, local)) {
    if (certify(value)) return value;
  }
  const lifted = liftWitness(
    ctx.rawBaseline,
    ctx.rawCandidate,
    relativePath(path, ctx.rootPath),
    local,
    ctx.baselineDialect,
    input ? "PATTERN_NARROWED" : "PATTERN_WIDENED",
    ctx.direction
  );
  return lifted !== void 0 && certify(lifted) ? lifted : void 0;
}
var PatternLifter = class {
  constructor(root, dialect) {
    this.root = root;
    this.dialect = dialect;
  }
  root;
  dialect;
  minimal(schema) {
    return generateMinimalValid(schema, { dialect: this.dialect, rootSchema: this.root });
  }
  object(schema) {
    const value = this.minimal(schema);
    return isRecord8(value) ? value : {};
  }
  array(schema) {
    const value = this.minimal(schema);
    return Array.isArray(value) ? value : [];
  }
  lift(schema, tokens, local) {
    if (tokens.length === 0) return [local];
    const node = isRecord8(schema) ? flattenSchema(schema) : {};
    const [head, ...rest] = tokens;
    const child2 = (value) => isSchema3(value) ? value : true;
    const wrap = (values, make) => values.slice(0, 8).flatMap(make).slice(0, 24);
    switch (head) {
      case "properties": {
        const [name, ...tail] = rest;
        if (name === void 0) return [];
        const base = this.object(node);
        return wrap(this.lift(child2(asRecord2(node.properties)[name]), tail, local), (value) => [
          { ...base, [name]: value },
          { [name]: value }
        ]);
      }
      case "patternProperties": {
        const [pattern, ...tail] = rest;
        if (pattern === void 0) return [];
        const key = this.keyFor(pattern, Object.keys(asRecord2(node.properties)));
        if (key === void 0) return [];
        const base = this.object(node);
        return wrap(this.lift(child2(asRecord2(node.patternProperties)[pattern]), tail, local), (value) => [
          { ...base, [key]: value },
          { [key]: value }
        ]);
      }
      case "additionalProperties":
      case "unevaluatedProperties": {
        const names = asRecord2(node.properties);
        const patterns = Object.keys(asRecord2(node.patternProperties));
        const key = ["x", "extra", "k0", "_extra"].find(
          (name) => !Object.hasOwn(names, name) && !patterns.some((pattern) => safeTest(pattern, name))
        );
        if (key === void 0) return [];
        const base = this.object(node);
        return wrap(this.lift(child2(node[head]), rest, local), (value) => [{ ...base, [key]: value }, { [key]: value }]);
      }
      case "propertyNames": {
        const base = this.object(node);
        const values = this.propertyValues(node, local);
        return wrap(this.lift(child2(node.propertyNames), rest, local), (name) => {
          if (typeof name !== "string") return [];
          return values.flatMap((value) => [{ [name]: value }, { ...base, [name]: value }]);
        });
      }
      case "items":
      case "prefixItems":
      case "unevaluatedItems": {
        const view = tupleView(node, this.dialect);
        const indexed = head === "prefixItems";
        const index = indexed ? Number(rest[0]) : view.prefix.length;
        const slot = head === "unevaluatedItems" ? child2(node.unevaluatedItems) : indexed ? view.prefix[index] ?? view.rest : view.rest;
        const base = this.array(node);
        return wrap(this.lift(slot, indexed ? rest.slice(1) : rest, local), (value) => {
          const filled = [...base];
          while (filled.length <= index) filled.push(this.minimal(view.prefix[filled.length] ?? view.rest) ?? null);
          filled[index] = value;
          return [filled, filled.slice(0, index + 1)];
        });
      }
      case "contains": {
        const base = this.array(node);
        const count2 = Math.min(Math.max(effectiveMinContains(node) ?? 1, 1), 16);
        return wrap(this.lift(child2(node.contains), rest, local), (value) => {
          const items = Array.from({ length: count2 }, () => value);
          return [items, [...items, ...base.slice(count2)]];
        });
      }
      case "anyOf":
      case "oneOf":
      case "allOf": {
        const branches = (asArray(node[head]) ?? [true]).map(child2);
        const tail = rest.slice(1);
        if (tail.length === 0) return [local];
        return branches.flatMap((branch) => this.lift(branch, tail, local)).slice(0, 24);
      }
      case "not":
      case "then":
      case "else":
        return this.lift(child2(node[head]), rest, local);
      case "dependentSchemas": {
        const [trigger, ...tail] = rest;
        if (trigger === void 0) return [];
        const triggerValue = this.minimal(child2(asRecord2(node.properties)[trigger])) ?? "";
        return wrap(
          this.lift(child2(asRecord2(node.dependentSchemas)[trigger]), tail, local),
          (value) => isRecord8(value) ? [{ ...this.object(node), [trigger]: triggerValue, ...value }] : [value]
        );
      }
      default:
        return [];
    }
  }
  keyFor(pattern, forbidden) {
    const known = synthesizePatternKey(pattern, [], forbidden);
    if (known !== void 0) return known;
    const generated = checkPatternContainment(pattern, "[]");
    return generated.status === "not-subset" && !forbidden.includes(generated.witness) ? generated.witness : void 0;
  }
  propertyValues(node, key) {
    const schemas = [];
    const properties = asRecord2(node.properties);
    if (Object.hasOwn(properties, key) && isSchema3(properties[key])) schemas.push(properties[key]);
    for (const [pattern, value] of Object.entries(asRecord2(node.patternProperties))) {
      if (isSchema3(value) && safeTest(pattern, key)) schemas.push(value);
    }
    if (schemas.length === 0) schemas.push(extraSchema(node));
    const values = [];
    for (const schema of schemas) {
      if (schema === true) values.push("");
      else if (schema !== false) {
        const value = this.minimal(schema);
        if (value !== void 0) values.push(value);
      }
    }
    values.push("", 0, null, true, [], {});
    return values;
  }
};
function safeTest(pattern, value) {
  try {
    return new RegExp(pattern, "u").test(value);
  } catch {
    return false;
  }
}
function effectiveMinContains(schema) {
  if (!("contains" in schema) && typeof schema.minContains !== "number") return void 0;
  if (typeof schema.minContains === "number") return schema.minContains;
  return "contains" in schema ? 1 : void 0;
}
function compareMinContains(baseline, candidate, path, ctx) {
  const oldValue = effectiveMinContains(baseline);
  const newValue = effectiveMinContains(candidate);
  if (oldValue === void 0 && newValue === void 0) return;
  if (oldValue === void 0 && newValue !== void 0) {
    push(ctx, narrowingSeverity(ctx), "MIN_CONTAINS_ADDED", path, `Candidate adds minContains: ${newValue}.`);
    return;
  }
  if (oldValue !== void 0 && newValue === void 0) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "MIN_CONTAINS_REMOVED",
      path,
      "Candidate removes minContains."
    );
    return;
  }
  if (oldValue === void 0 || newValue === void 0 || oldValue === newValue) return;
  if (newValue > oldValue) {
    push(ctx, narrowingSeverity(ctx), "MIN_CONTAINS_NARROWED", path, `minContains moved from ${oldValue} to ${newValue}.`);
    return;
  }
  push(
    ctx,
    ctx.direction === "input" ? "compatible" : "review",
    "MIN_CONTAINS_WIDENED",
    path,
    `minContains moved from ${oldValue} to ${newValue}.`
  );
}
function compareUniqueItems(baseline, candidate, path, ctx) {
  const oldUnique = baseline.uniqueItems === true;
  const newUnique = candidate.uniqueItems === true;
  if (oldUnique === newUnique) return;
  if (!oldUnique && newUnique) {
    if (arrayContainsDisjointFromItems(baseline) || arrayContainsDisjointFromItems(candidate)) return;
    push(ctx, narrowingSeverity(ctx), "UNIQUE_ITEMS_ADDED", path, "Candidate now requires uniqueItems.");
    return;
  }
  push(
    ctx,
    ctx.direction === "input" ? "compatible" : "review",
    "UNIQUE_ITEMS_REMOVED",
    path,
    "Candidate no longer requires uniqueItems."
  );
}
function compareFormat(baseline, candidate, path, ctx) {
  const oldFormat = typeof baseline.format === "string" ? baseline.format : void 0;
  const newFormat = typeof candidate.format === "string" ? candidate.format : void 0;
  if (oldFormat === void 0 && newFormat === void 0) return;
  if (oldFormat === newFormat) return;
  if (ctx.direction === "output") {
    push(
      ctx,
      "review",
      oldFormat === void 0 ? "FORMAT_ADDED" : newFormat === void 0 ? "FORMAT_REMOVED" : "FORMAT_CHANGED",
      path,
      "Output format changed. Readers may validate the previous format guarantee, so this needs review."
    );
    return;
  }
  if (oldFormat === void 0 && newFormat !== void 0) {
    if (KNOWN_STRING_FORMATS.has(newFormat)) {
      push(ctx, "breaking", "FORMAT_ADDED", path, `Candidate adds format "${newFormat}", which is stricter than an unconstrained value.`);
    } else {
      push(
        ctx,
        "review",
        "FORMAT_ADDED",
        path,
        `Candidate adds format "${newFormat}". The checker cannot name this format as a known stricter constraint.`
      );
    }
    return;
  }
  if (oldFormat !== void 0 && newFormat === void 0) {
    push(ctx, "compatible", "FORMAT_REMOVED", path, `Candidate removes format "${oldFormat}".`);
    return;
  }
  push(
    ctx,
    "review",
    "FORMAT_CHANGED",
    path,
    `Format changed from "${oldFormat}" to "${newFormat}". The checker cannot prove the new format still accepts every previous value.`
  );
}
function compareLen(baseline, candidate, path, ctx, key, kind) {
  const oldValue = typeof baseline[key] === "number" ? baseline[key] : void 0;
  const newValue = typeof candidate[key] === "number" ? candidate[key] : void 0;
  if (oldValue === void 0 && newValue === void 0) return;
  const code = key.replace(/[A-Z]/g, (ch) => `_${ch}`).toUpperCase();
  if (oldValue === void 0 && newValue !== void 0) {
    push(ctx, narrowingSeverity(ctx), `${code}_ADDED`, path, `Candidate adds ${key}: ${newValue}.`);
    return;
  }
  if (oldValue !== void 0 && newValue === void 0) {
    push(ctx, ctx.direction === "input" ? "compatible" : "review", `${code}_REMOVED`, path, `Candidate removes ${key}.`);
    return;
  }
  if (oldValue === void 0 || newValue === void 0) return;
  const narrowed = kind === "min" ? newValue > oldValue : newValue < oldValue;
  const widened = kind === "min" ? newValue < oldValue : newValue > oldValue;
  if (narrowed) {
    push(ctx, narrowingSeverity(ctx), `${code}_NARROWED`, path, `${key} moved from ${oldValue} to ${newValue}.`);
  } else if (widened) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      `${code}_WIDENED`,
      path,
      `${key} moved from ${oldValue} to ${newValue}.`
    );
  }
}
function compareArray(baseline, candidate, path, ctx) {
  if (!schemaAcceptsArrays(baseline) && !schemaAcceptsArrays(candidate)) return;
  const oldView = tupleView(baseline, ctx.baselineDialect);
  const newView = tupleView(candidate, ctx.candidateDialect);
  const oldHas = "items" in baseline || "prefixItems" in baseline || "additionalItems" in baseline || "unevaluatedItems" in baseline;
  const newHas = "items" in candidate || "prefixItems" in candidate || "additionalItems" in candidate || "unevaluatedItems" in candidate;
  if (!oldHas && !newHas && !oldView.tuple && !newView.tuple) return;
  const shared = Math.min(oldView.prefix.length, newView.prefix.length);
  for (let index = 0; index < shared; index += 1) {
    walk(oldView.prefix[index] ?? true, newView.prefix[index] ?? true, `${path}/prefixItems/${index}`, ctx);
  }
  for (let index = shared; index < newView.prefix.length; index += 1) {
    walk(oldView.rest, newView.prefix[index] ?? true, `${path}/prefixItems/${index}`, ctx);
  }
  for (let index = shared; index < oldView.prefix.length; index += 1) {
    walk(oldView.prefix[index] ?? true, newView.rest, `${path}/prefixItems/${index}`, ctx);
  }
  if (!oldView.tuple && !newView.tuple) {
    walk(oldView.rest, newView.rest, `${path}/items`, ctx);
  } else {
    walk(oldView.rest, newView.rest, `${path}/items`, ctx);
  }
  compareContains(baseline, candidate, path, ctx);
  compareUnevaluatedItems(baseline, candidate, path, ctx);
}
function compareContains(baseline, candidate, path, ctx) {
  if (!("contains" in baseline) && !("contains" in candidate)) return;
  const oldContains = ("contains" in baseline ? baseline.contains : true) ?? true;
  const newContains = ("contains" in candidate ? candidate.contains : true) ?? true;
  if (!("contains" in baseline) && "contains" in candidate) {
    push(ctx, narrowingSeverity(ctx), "CONTAINS_ADDED", `${path}/contains`, "Candidate adds a contains constraint.");
  } else if ("contains" in baseline && !("contains" in candidate)) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "CONTAINS_REMOVED",
      `${path}/contains`,
      "Candidate removes contains."
    );
  }
  if (isSchema3(oldContains) && isSchema3(newContains)) {
    walk(oldContains, newContains, `${path}/contains`, ctx);
  }
}
function compareUnevaluatedItems(baseline, candidate, path, ctx) {
  if (!("unevaluatedItems" in baseline) && !("unevaluatedItems" in candidate)) return;
  const oldValue = ("unevaluatedItems" in baseline ? baseline.unevaluatedItems : true) ?? true;
  const newValue = ("unevaluatedItems" in candidate ? candidate.unevaluatedItems : true) ?? true;
  if (oldValue !== false && newValue === false) {
    push(
      ctx,
      narrowingSeverity(ctx),
      "UNEVALUATED_ITEMS_CLOSED",
      `${path}/unevaluatedItems`,
      "Candidate now rejects unevaluated items."
    );
    return;
  }
  if (isSchema3(oldValue) && isSchema3(newValue)) walk(oldValue, newValue, `${path}/unevaluatedItems`, ctx);
}
function compareObject(baseline, candidate, path, ctx) {
  if (!schemaAcceptsObjects(baseline) && !schemaAcceptsObjects(candidate) && !hasObjectKeywords2(baseline) && !hasObjectKeywords2(candidate)) {
    return;
  }
  const oldProps = asRecord2(baseline.properties);
  const newProps = asRecord2(candidate.properties);
  const oldRequired = new Set(asStringArray(baseline.required));
  const newRequired = new Set(asStringArray(candidate.required));
  const names = /* @__PURE__ */ new Set([...Object.keys(oldProps), ...Object.keys(newProps), ...oldRequired, ...newRequired]);
  for (const name of names) {
    const child2 = `${path}/properties/${escapePointer2(name)}`;
    const inOld = name in oldProps || oldRequired.has(name);
    const inNew = name in newProps || newRequired.has(name);
    if (inOld && !inNew) {
      if (ctx.direction === "input") {
        const closed = extraClosed(candidate);
        push(
          ctx,
          closed || oldRequired.has(name) ? "breaking" : "review",
          "PROPERTY_REMOVED",
          child2,
          closed ? `Property "${name}" was removed and additionalProperties is false, so callers that still send it are rejected.` : `Property "${name}" was removed. Callers may still send it.`
        );
      } else if (oldRequired.has(name)) {
        push(ctx, "breaking", "OUTPUT_REQUIRED_REMOVED", child2, `Output no longer guarantees required field "${name}".`);
      } else {
        push(ctx, "review", "OUTPUT_PROPERTY_REMOVED", child2, `Optional output field "${name}" was removed.`);
      }
      continue;
    }
    if (!inOld && inNew) {
      if (ctx.direction === "input" && newRequired.has(name)) {
        if (baselineAllowsOmitting(ctx, child2, name)) {
          push(
            ctx,
            "breaking",
            "REQUIRED_ADDED",
            child2,
            `Property "${name}" is now required. Callers that omit it will fail.`,
            `Keep "${name}" optional, or ship a new tool name.`
          );
        }
      } else if (ctx.direction === "input" && newProps[name] === false && !extraClosed(baseline)) {
        push(
          ctx,
          "breaking",
          "PROPERTY_NOW_REJECTED",
          child2,
          `Optional property "${name}" is now rejected. Callers that still send it will fail.`
        );
      } else {
        push(
          ctx,
          "compatible",
          ctx.direction === "input" ? "OPTIONAL_PROPERTY_ADDED" : "OUTPUT_PROPERTY_ADDED",
          child2,
          `Property "${name}" was added.`
        );
      }
      continue;
    }
    if (ctx.direction === "input" && !oldRequired.has(name) && newRequired.has(name)) {
      if (baselineAllowsOmitting(ctx, child2, name)) {
        push(
          ctx,
          "breaking",
          "REQUIRED_ADDED",
          child2,
          `Property "${name}" changed from optional to required.`,
          `Keep "${name}" optional, or ship a new tool name.`
        );
      }
    }
    if (ctx.direction === "input" && oldRequired.has(name) && !newRequired.has(name)) {
      push(ctx, "compatible", "REQUIRED_REMOVED", child2, `Property "${name}" is now optional.`);
    }
    if (ctx.direction === "output" && oldRequired.has(name) && !newRequired.has(name)) {
      push(ctx, "breaking", "OUTPUT_REQUIRED_WEAKENED", `${path}/required`, `Output field "${name}" is no longer required.`);
    }
    if (ctx.direction === "output" && !oldRequired.has(name) && newRequired.has(name)) {
      push(ctx, "compatible", "OUTPUT_REQUIRED_ADDED", `${path}/required`, `Output field "${name}" is now required.`);
    }
    if (oldProps[name] !== void 0 || newProps[name] !== void 0) {
      walk(oldProps[name] ?? true, newProps[name] ?? true, child2, ctx);
    }
  }
  compareAdditionalProperties(baseline, candidate, path, ctx);
  compareUnevaluatedProperties(baseline, candidate, path, ctx);
  comparePropertyNames(baseline, candidate, path, ctx);
  compareDependentRequired(baseline, candidate, path, ctx);
  compareDependentSchemas(baseline, candidate, path, ctx);
  comparePatternProperties(baseline, candidate, path, ctx);
}
function compareAdditionalProperties(baseline, candidate, path, ctx) {
  if (flatClosedEquivalent(baseline, candidate)) return;
  const oldExtra = extraSchema(baseline);
  const newExtra = extraSchema(candidate);
  if (sameJson2(oldExtra, newExtra) && baseline.additionalProperties === candidate.additionalProperties) return;
  if (oldExtra !== false && newExtra === false) {
    push(
      ctx,
      ctx.direction === "input" ? "breaking" : "review",
      "ADDITIONAL_PROPERTIES_CLOSED",
      `${path}/additionalProperties`,
      "Candidate now rejects undeclared properties."
    );
    return;
  }
  if (oldExtra === false && newExtra !== false) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "breaking",
      ctx.direction === "input" ? "ADDITIONAL_PROPERTIES_OPENED" : "OUTPUT_ADDITIONAL_PROPERTIES_OPENED",
      `${path}/additionalProperties`,
      ctx.direction === "input" ? "Candidate now accepts undeclared properties." : "Output additionalProperties opened, so the server may emit keys the baseline reader schema rejected."
    );
    return;
  }
  if (oldExtra === true && newExtra !== true && newExtra !== false) {
    push(
      ctx,
      narrowingSeverity(ctx),
      "ADDITIONAL_PROPERTIES_NARROWED",
      `${path}/additionalProperties`,
      "Candidate now constrains undeclared properties with a schema."
    );
    walk(true, newExtra, `${path}/additionalProperties`, ctx);
    return;
  }
  if (oldExtra !== true && oldExtra !== false && newExtra === true) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "ADDITIONAL_PROPERTIES_WIDENED",
      `${path}/additionalProperties`,
      "Candidate no longer constrains undeclared properties."
    );
    return;
  }
  if (isSchema3(oldExtra) && isSchema3(newExtra) && oldExtra !== true && newExtra !== true) {
    walk(oldExtra, newExtra, `${path}/additionalProperties`, ctx);
  }
}
function compareUnevaluatedProperties(baseline, candidate, path, ctx) {
  if (flatClosedEquivalent(baseline, candidate)) return;
  const oldValue = baseline.unevaluatedProperties;
  const newValue = candidate.unevaluatedProperties;
  if (oldValue === void 0 && newValue === void 0) return;
  const oldExtra = oldValue === void 0 ? true : oldValue;
  const newExtra = newValue === void 0 ? true : newValue;
  if (oldExtra !== false && newExtra === false) {
    if (extraClosed(baseline) && extraClosed(candidate)) return;
    push(
      ctx,
      ctx.direction === "input" ? "breaking" : "review",
      "UNEVALUATED_PROPERTIES_CLOSED",
      `${path}/unevaluatedProperties`,
      "Candidate now rejects unevaluated properties."
    );
    return;
  }
  if (oldExtra === false && newExtra !== false) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "breaking",
      "UNEVALUATED_PROPERTIES_OPENED",
      `${path}/unevaluatedProperties`,
      "Candidate now accepts unevaluated properties."
    );
    return;
  }
  if ((oldExtra === true || oldExtra === void 0) && isSchema3(newExtra) && newExtra !== true && newExtra !== false) {
    push(
      ctx,
      narrowingSeverity(ctx),
      "UNEVALUATED_PROPERTIES_NARROWED",
      `${path}/unevaluatedProperties`,
      "Candidate now constrains unevaluated properties with a schema."
    );
    return;
  }
  if (isSchema3(oldValue) && isSchema3(newValue) && oldValue !== true && newValue !== true) {
    walk(oldValue, newValue, `${path}/unevaluatedProperties`, ctx);
  }
}
function comparePropertyNames(baseline, candidate, path, ctx) {
  if (!("propertyNames" in baseline) && !("propertyNames" in candidate)) return;
  const oldNames = ("propertyNames" in baseline ? baseline.propertyNames : true) ?? true;
  const newNames = ("propertyNames" in candidate ? candidate.propertyNames : true) ?? true;
  walk(oldNames, newNames, `${path}/propertyNames`, ctx);
}
function compareDependentRequired(baseline, candidate, path, ctx) {
  const oldDeps = asStringListMap(baseline.dependentRequired) ?? draft04DependentRequired2(baseline);
  const newDeps = asStringListMap(candidate.dependentRequired) ?? draft04DependentRequired2(candidate);
  if (!oldDeps && !newDeps) return;
  const keys = /* @__PURE__ */ new Set([...Object.keys(oldDeps ?? {}), ...Object.keys(newDeps ?? {})]);
  for (const key of keys) {
    const oldRequired = new Set(oldDeps?.[key] ?? []);
    const newRequired = new Set(newDeps?.[key] ?? []);
    for (const name of newRequired) {
      if (oldRequired.has(name)) continue;
      if (ctx.direction === "input") {
        push(
          ctx,
          "breaking",
          "DEPENDENT_REQUIRED_ADDED",
          `${path}/dependentRequired/${escapePointer2(key)}`,
          `Property "${key}" now also requires "${name}". Callers that omit it will fail.`,
          `Keep "${name}" optional when "${key}" is present, or ship a new tool name.`
        );
      } else {
        push(
          ctx,
          "compatible",
          "OUTPUT_DEPENDENT_REQUIRED_ADDED",
          `${path}/dependentRequired/${escapePointer2(key)}`,
          `Output field "${key}" now also guarantees "${name}".`
        );
      }
    }
    for (const name of oldRequired) {
      if (newRequired.has(name)) continue;
      if (ctx.direction === "input") {
        push(
          ctx,
          "compatible",
          "DEPENDENT_REQUIRED_REMOVED",
          `${path}/dependentRequired/${escapePointer2(key)}`,
          `Property "${key}" no longer requires "${name}".`
        );
      } else {
        push(
          ctx,
          "breaking",
          "OUTPUT_DEPENDENT_REQUIRED_REMOVED",
          `${path}/dependentRequired/${escapePointer2(key)}`,
          `Output field "${key}" no longer guarantees "${name}".`
        );
      }
    }
  }
}
function compareDependentSchemas(baseline, candidate, path, ctx) {
  const oldDeps = asRecord2(baseline.dependentSchemas);
  const newDeps = asRecord2(candidate.dependentSchemas);
  if (Object.keys(oldDeps).length === 0 && Object.keys(newDeps).length === 0) return;
  const keys = /* @__PURE__ */ new Set([...Object.keys(oldDeps), ...Object.keys(newDeps)]);
  for (const key of keys) {
    const child2 = `${path}/dependentSchemas/${escapePointer2(key)}`;
    if (!(key in oldDeps) && key in newDeps) {
      push(ctx, narrowingSeverity(ctx), "DEPENDENT_SCHEMA_ADDED", child2, `Candidate adds dependentSchemas for "${key}".`);
      continue;
    }
    if (key in oldDeps && !(key in newDeps)) {
      push(
        ctx,
        ctx.direction === "input" ? "compatible" : "review",
        "DEPENDENT_SCHEMA_REMOVED",
        child2,
        `Candidate removes dependentSchemas for "${key}".`
      );
      continue;
    }
    walk(oldDeps[key] ?? true, newDeps[key] ?? true, child2, ctx);
  }
}
function comparePatternProperties(baseline, candidate, path, ctx) {
  const oldProps = asRecord2(baseline.patternProperties);
  const newProps = asRecord2(candidate.patternProperties);
  if (Object.keys(oldProps).length === 0 && Object.keys(newProps).length === 0) return;
  const keys = /* @__PURE__ */ new Set([...Object.keys(oldProps), ...Object.keys(newProps)]);
  for (const pattern of keys) {
    const child2 = `${path}/patternProperties/${escapePointer2(pattern)}`;
    if (!(pattern in oldProps) && pattern in newProps) {
      push(ctx, narrowingSeverity(ctx), "PATTERN_PROPERTIES_ADDED", child2, `Candidate adds patternProperties "${pattern}".`);
      continue;
    }
    if (pattern in oldProps && !(pattern in newProps)) {
      const closed = candidate.additionalProperties === false || isSchema3(candidate.additionalProperties) && candidate.additionalProperties !== true || candidate.unevaluatedProperties === false;
      if (ctx.direction === "input" && closed) {
        push(
          ctx,
          "breaking",
          "PATTERN_PROPERTIES_REMOVED",
          child2,
          `patternProperties "${pattern}" was removed and extra keys are closed, so previously accepted matching keys are rejected.`
        );
      } else {
        push(
          ctx,
          ctx.direction === "input" ? "compatible" : "review",
          "PATTERN_PROPERTIES_REMOVED",
          child2,
          `Candidate removes patternProperties "${pattern}".`
        );
      }
      continue;
    }
    walk(oldProps[pattern] ?? true, newProps[pattern] ?? true, child2, ctx);
  }
}
function compareComposition(baseline, candidate, path, ctx) {
  compareBranchList(baseline, candidate, path, ctx, "anyOf");
  compareBranchList(baseline, candidate, path, ctx, "allOf");
  compareOneOf(baseline, candidate, path, ctx);
  compareNot(baseline, candidate, path, ctx);
}
function compareNot(baseline, candidate, path, ctx) {
  const oldHas = "not" in baseline;
  const newHas = "not" in candidate;
  if (!oldHas && !newHas) return;
  if (oldHas && newHas) {
    if (!isSchema3(baseline.not) || !isSchema3(candidate.not)) {
      if (!sameJson2(baseline.not, candidate.not)) {
        push(ctx, "review", "COMPOSITION_CHANGED", `${path}/not`, "not changed and cannot be compared as schemas.");
      }
      return;
    }
    walk(candidate.not, baseline.not, `${path}/not`, ctx);
    return;
  }
  if (!oldHas && newHas) {
    push(ctx, narrowingSeverity(ctx), "NOT_ADDED", `${path}/not`, "Candidate adds a not constraint that can reject previously accepted values.");
    return;
  }
  push(ctx, ctx.direction === "input" ? "compatible" : "review", "NOT_REMOVED", `${path}/not`, "Candidate removes the previous not constraint.");
}
function compareConditionals(baseline, candidate, path, ctx) {
  const keys = ["if", "then", "else"];
  const changed = keys.some((key) => !sameJson2(baseline[key], candidate[key]));
  if (!changed) return;
  if (sameJson2(baseline.if, candidate.if) && "if" in baseline && "if" in candidate) {
    for (const key of ["then", "else"]) {
      if (!(key in baseline) && !(key in candidate)) continue;
      if (isSchema3(baseline[key] ?? true) && isSchema3(candidate[key] ?? true)) {
        walk(baseline[key] ?? true, candidate[key] ?? true, `${path}/${key}`, ctx);
        continue;
      }
      if (!sameJson2(baseline[key], candidate[key])) {
        push(ctx, "review", "COMPOSITION_CHANGED", `${path}/${key}`, `${key} changed and cannot be compared as schemas.`);
      }
    }
    return;
  }
  const witness = generateCounterexample(ctx.rawBaseline, ctx.rawCandidate, {
    direction: ctx.direction,
    dialect: ctx.baselineDialect
  });
  if (witness !== void 0 && validatorsAvailable(ctx.rawBaseline, ctx.rawCandidate, ctx.baselineDialect, ctx.candidateDialect)) {
    const certified = ctx.direction === "input" ? certifyRoot(ctx, witness, "input") : certifyRoot(ctx, witness, "output") || certifyRoot(ctx, witness, "output", "output-rejected");
    if (certified) {
      push(ctx, "breaking", "CONDITIONAL_NARROWED", `${path}/if`, "if / then / else changed and a certified witness distinguishes the schemas.");
      return;
    }
  }
  push(
    ctx,
    "review",
    "COMPOSITION_CHANGED",
    `${path}/if`,
    "if / then / else changed and the condition itself is not identical, so compatibility is not proven automatically."
  );
}
function compareBranchList(baseline, candidate, path, ctx, key) {
  const oldHas = key in baseline;
  const newHas = key in candidate;
  if (!oldHas && !newHas) return;
  if (sameJson2(baseline[key], candidate[key])) return;
  const oldBranches = asArray(baseline[key]);
  const newBranches = asArray(candidate[key]);
  const branchCountChanged = !!oldBranches && !!newBranches && oldHas && newHas && oldBranches.length !== newBranches.length;
  if (!branchCountChanged && compositionEquivalent(baseline, candidate, ctx)) return;
  if (!oldHas || !newHas || !oldBranches || !newBranches) {
    push(ctx, "review", "COMPOSITION_CHANGED", `${path}/${key}`, `${key} changed and cannot be paired because one side is missing a comparable ${key} list.`);
    return;
  }
  if (oldBranches.length !== newBranches.length) {
    const witness = generateCounterexample(ctx.rawBaseline, ctx.rawCandidate, {
      direction: ctx.direction,
      dialect: ctx.baselineDialect
    });
    if (witness !== void 0 && ctx.direction === "input" && certifyRoot(ctx, witness, "input")) {
      push(ctx, "breaking", "SCHEMA_CONTRAVENTION", `${path}/${key}`, `${key} no longer accepts a value the baseline accepted.`);
      return;
    }
    if (ctx.direction === "output") {
      const violated = outputViolatedWitness(ctx, witness);
      if (violated !== void 0) {
        push(ctx, "breaking", "OUTPUT_GUARANTEE_WEAKENED", `${path}/${key}`, `${key} no longer preserves a baseline output guarantee.`);
        return;
      }
    }
    push(
      ctx,
      "review",
      "COMPOSITION_CHANGED",
      `${path}/${key}`,
      `${key} branch counts differ (${oldBranches.length} vs ${newBranches.length}). Pairwise comparison requires the same number of branches.`
    );
    return;
  }
  const mark = ctx.findings.length;
  const oldSorted = sortBranches(oldBranches);
  const newSorted = sortBranches(newBranches);
  for (let index = 0; index < oldSorted.length; index += 1) {
    const oldBranch = oldSorted[index];
    const newBranch = newSorted[index];
    if (!isSchema3(oldBranch) || !isSchema3(newBranch)) {
      push(ctx, "review", "COMPOSITION_CHANGED", `${path}/${key}/${index}`, `${key} branches are not comparable schemas after a stable sort.`);
      return;
    }
    walk(oldBranch, newBranch, `${path}/${key}/${index}`, ctx);
  }
  suppressUncertifiedCompositionBreaks(ctx, mark, baseline, candidate);
}
function compareOneOf(baseline, candidate, path, ctx) {
  const oldHas = "oneOf" in baseline;
  const newHas = "oneOf" in candidate;
  if (!oldHas && !newHas) return;
  if (sameJson2(baseline.oneOf, candidate.oneOf)) return;
  const overlap = oneOfOverlapWitness2(baseline, candidate, ctx);
  if (overlap !== void 0 && ctx.direction === "input") {
    push(
      ctx,
      "breaking",
      "ONE_OF_OVERLAP",
      `${path}/oneOf`,
      "Candidate oneOf accepts a baseline value in zero or several branches, so exact-one semantics fail."
    );
    if (typeof overlap === "string" && oneOfPatternIntersections(baseline, candidate).includes(overlap)) {
      const witness = liftPatternWitness(ctx, path, pathTokens(relativePath(path, ctx.rootPath)), overlap);
      if (witness !== void 0) patternWitnesses.set(ctx.findings[ctx.findings.length - 1], witness);
    }
  }
  if (ctx.direction === "output") {
    const violated = outputViolatedWitness(ctx, overlap);
    if (violated !== void 0) {
      push(
        ctx,
        "breaking",
        "ONE_OF_OVERLAP",
        `${path}/oneOf`,
        "Candidate oneOf produces a value the baseline reader schema rejects."
      );
    }
  }
  const oldOneOfBranches = asArray(baseline.oneOf);
  const newOneOfBranches = asArray(candidate.oneOf);
  const oneOfCountChanged = !!oldOneOfBranches && !!newOneOfBranches && oldHas && newHas && oldOneOfBranches.length !== newOneOfBranches.length;
  if (!oneOfCountChanged && overlap === void 0 && !(ctx.direction === "input" && oneOfPatternsMayOverlap(baseline, candidate)) && compositionEquivalent(baseline, candidate, ctx)) {
    return;
  }
  const oldBranches = asArray(baseline.oneOf);
  const newBranches = asArray(candidate.oneOf);
  if (!oldHas || !newHas || !oldBranches || !newBranches) {
    if (overlap === void 0) {
      push(ctx, "review", "COMPOSITION_CHANGED", `${path}/oneOf`, "oneOf changed and cannot be paired because one side is missing a comparable oneOf list.");
    }
    return;
  }
  if (oldBranches.length !== newBranches.length) {
    if (overlap === void 0) {
      const witness = generateCounterexample(ctx.rawBaseline, ctx.rawCandidate, {
        direction: ctx.direction,
        dialect: ctx.baselineDialect
      });
      if (witness !== void 0 && ctx.direction === "input" && certifyRoot(ctx, witness, "input")) {
        push(ctx, "breaking", "SCHEMA_CONTRAVENTION", `${path}/oneOf`, "oneOf no longer accepts a value the baseline accepted.");
        return;
      }
      if (ctx.direction === "output") {
        const violated = outputViolatedWitness(ctx, witness);
        if (violated !== void 0) {
          push(ctx, "breaking", "OUTPUT_GUARANTEE_WEAKENED", `${path}/oneOf`, "oneOf no longer preserves a baseline output guarantee.");
          return;
        }
      }
      push(
        ctx,
        "review",
        "COMPOSITION_CHANGED",
        `${path}/oneOf`,
        `oneOf branch counts differ (${oldBranches.length} vs ${newBranches.length}). Pairwise comparison requires the same number of branches.`
      );
    }
    return;
  }
  const mark = ctx.findings.length;
  const oldSorted = sortBranches(oldBranches);
  const newSorted = sortBranches(newBranches);
  for (let index = 0; index < oldSorted.length; index += 1) {
    const oldBranch = oldSorted[index];
    const newBranch = newSorted[index];
    if (!isSchema3(oldBranch) || !isSchema3(newBranch)) {
      push(ctx, "review", "COMPOSITION_CHANGED", `${path}/oneOf/${index}`, "oneOf branches are not comparable schemas after a stable sort.");
      return;
    }
    walk(oldBranch, newBranch, `${path}/oneOf/${index}`, ctx);
  }
  if (overlap === void 0) {
    suppressUncertifiedCompositionBreaks(ctx, mark, baseline, candidate);
    if (ctx.direction === "input") guardOneOfPatternWidening(ctx, mark, newSorted, `${path}/oneOf`);
  }
}
function oneOfPatternsMayOverlap(baseline, candidate) {
  const before = new Set((asArray(baseline.oneOf) ?? []).map((branch) => isRecord8(branch) ? branch.pattern : void 0));
  const branches = (asArray(candidate.oneOf) ?? []).filter(isSchema3);
  return branches.some(
    (branch, index) => isRecord8(branch) && typeof branch.pattern === "string" && !before.has(branch.pattern) && !patternDisjointFromSiblings(branch.pattern, branches, index)
  );
}
function patternDisjointFromSiblings(pattern, branches, index) {
  return branches.every((sibling, other) => {
    if (other === index || sibling === false) return true;
    if (!isRecord8(sibling)) return false;
    const types = typeSet2(sibling.type);
    if (types && !types.has("string")) return true;
    const values = valueSet(sibling);
    if (values) return !values.some((value) => typeof value === "string" && safeTest(pattern, value));
    return typeof sibling.pattern === "string" && patternIntersection(pattern, sibling.pattern) === null;
  });
}
function guardOneOfPatternWidening(ctx, mark, branches, path) {
  branches.forEach((branch, index) => {
    const widened = ctx.findings.slice(mark).find((finding) => finding.path === `${path}/${index}` && finding.code === "PATTERN_WIDENED" && finding.severity === "compatible");
    if (!widened || !isRecord8(branch) || typeof branch.pattern !== "string") return;
    const pattern = branch.pattern;
    if (patternDisjointFromSiblings(pattern, branches, index)) return;
    widened.severity = "review";
    widened.code = "PATTERN_CHANGED";
    widened.message = `Pattern ${pattern} widens a oneOf branch that may now overlap another branch.`;
  });
}
function compareMcpHeader(baseline, candidate, path, ctx) {
  if (ctx.direction !== "input") return;
  if (sameJson2(baseline["x-mcp-header"], candidate["x-mcp-header"])) return;
  push(
    ctx,
    "review",
    "MCP_HEADER_CHANGED",
    `${path}/x-mcp-header`,
    "The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not."
  );
}
function compareUnknownKeywords(baseline, candidate, path, ctx) {
  const keys = /* @__PURE__ */ new Set([...Object.keys(baseline), ...Object.keys(candidate)]);
  for (const key of keys) {
    if (LEDGERED_SCHEMA_KEYWORDS.has(key) || ANNOTATIONS.has(key)) continue;
    if (key === "$ref" || key === "$dynamicRef" || key === "$defs" || key === "definitions") continue;
    if (!sameJson2(baseline[key], candidate[key])) {
      push(ctx, "review", "UNKNOWN_KEYWORD_CHANGED", `${path}/${key}`, `Keyword "${key}" changed and is not part of the compatibility subset.`);
    }
  }
}
function proveContainment(ctx) {
  if (!validatorsAvailable(ctx.rawBaseline, ctx.rawCandidate, ctx.baselineDialect, ctx.candidateDialect)) return;
  const alreadyBreaking = ctx.findings.some((finding) => finding.severity === "breaking" && finding.tool === ctx.tool);
  const witness = generateCounterexample(ctx.rawBaseline, ctx.rawCandidate, {
    direction: ctx.direction,
    dialect: ctx.baselineDialect
  }) ?? generateCounterexample(ctx.baselineRoot, ctx.candidateRoot, {
    direction: ctx.direction,
    dialect: ctx.baselineDialect
  });
  if (witness === void 0) {
    if (!alreadyBreaking) reportNestedBreak(ctx);
    return;
  }
  const certified = ctx.direction === "input" ? certifyRoot(ctx, witness, "input") : certifyRoot(ctx, witness, "output") || certifyRoot(ctx, witness, "output", "output-rejected");
  if (!certified) return;
  if (alreadyBreaking) return;
  if (ctx.direction === "input") {
    push(ctx, "breaking", "SCHEMA_CONTRAVENTION", ctx.rootPath, "A certified witness is accepted by the baseline input schema and rejected by the candidate.");
    return;
  }
  const oldValid = isValidAgainst(ctx.rawBaseline, witness, ctx.baselineDialect);
  const newValid = isValidAgainst(ctx.rawCandidate, witness, ctx.candidateDialect);
  if (newValid === true && oldValid === false) {
    push(ctx, "breaking", "OUTPUT_GUARANTEE_WEAKENED", ctx.rootPath, "A certified witness is produced under the candidate output schema and rejected by the baseline reader schema.");
  }
}
function reportNestedBreak(ctx) {
  for (const finding of ctx.findings) {
    if (finding.severity !== "review" || finding.tool !== ctx.tool) continue;
    if (nestedCertifiedWitness(ctx, finding) === void 0) continue;
    const input = ctx.direction === "input";
    push(
      ctx,
      "breaking",
      input ? "SCHEMA_CONTRAVENTION" : "OUTPUT_GUARANTEE_WEAKENED",
      finding.path,
      input ? "A certified witness is accepted by the baseline input schema and rejected by the candidate." : "A certified witness is produced under the candidate output schema and rejected by the baseline reader schema."
    );
    return;
  }
}
function annotateFindings(findings, start, ctx) {
  for (let index = start; index < findings.length; index += 1) {
    const finding = findings[index];
    if (!finding) continue;
    finding.dialect = ctx.dialect;
    if (finding.severity === "review") {
      finding.proof = "unproven";
      continue;
    }
    if (finding.severity === "compatible") {
      finding.proof = "proven";
      continue;
    }
    if (patternWitnesses.has(finding)) {
      finding.witness = patternWitnesses.get(finding);
      finding.witnessDirection = witnessDirection(ctx, finding);
      finding.witnessCertified = true;
      finding.proof = "witness";
      continue;
    }
    const local = targetedWitnessFor(finding, ctx) ?? generateCounterexample(ctx.rawBaseline, ctx.rawCandidate, {
      direction: ctx.direction,
      dialect: ctx.baselineDialect,
      findingCode: finding.code,
      path: finding.path
    }) ?? generateCounterexample(ctx.baselineRoot, ctx.candidateRoot, {
      direction: ctx.direction,
      dialect: ctx.baselineDialect,
      findingCode: finding.code,
      path: finding.path
    });
    const lifted = local === void 0 ? void 0 : liftWitness(
      ctx.rawBaseline,
      ctx.rawCandidate,
      relativePath(finding.path, ctx.rootPath),
      local,
      ctx.baselineDialect,
      finding.code,
      ctx.direction
    );
    let witness = pickCertifiedWitness(ctx, local, lifted);
    if (ctx.direction === "output" && (witness === void 0 || !certifyRoot(ctx, witness, "output"))) {
      const violated = outputViolatedWitness(ctx, witness);
      if (violated !== void 0) witness = violated;
    }
    if (witness !== void 0) finding.witness = witness;
    const direction = witnessDirection(ctx, finding);
    finding.witnessDirection = direction;
    let certified = witness !== void 0 && (direction === "input-rejected" ? certifyRoot(ctx, witness, "input") : direction === "output-rejected" ? certifyRoot(ctx, witness, "output", "output-rejected") : certifyRoot(ctx, witness, "output"));
    if (!certified && finding.severity === "breaking" && direction !== "output-rejected") {
      const found = searchCertifiedWitness(ctx) ?? nestedCertifiedWitness(ctx, finding);
      if (found !== void 0) {
        finding.witness = found;
        certified = true;
      }
    }
    finding.witnessCertified = certified;
    finding.proof = certified ? "witness" : validatorsAvailable(ctx.rawBaseline, ctx.rawCandidate, ctx.baselineDialect, ctx.candidateDialect) ? "heuristic" : "unproven";
    if (finding.severity === "breaking" && !certified && claimsRejectedValue(finding, ctx)) {
      downgradeUnproven(finding, ctx);
    }
  }
}
function outputNothingEffect(ctx, path) {
  const tokens = relativePath(path, ctx.rootPath).split("/").filter(Boolean);
  let node = ctx.rawCandidate;
  let forced = true;
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (!isRecord8(node)) return "review";
    if (token === "properties") {
      const name = (tokens[++index] ?? "").replaceAll("~1", "/").replaceAll("~0", "~");
      forced &&= Array.isArray(node.required) && node.required.includes(name);
      node = isRecord8(node.properties) ? node.properties[name] : void 0;
    } else if (token === "items" || token === "prefixItems") {
      const position = /^\d+$/.test(tokens[index + 1] ?? "") ? Number(tokens[++index]) : void 0;
      forced &&= typeof node.minItems === "number" && node.minItems > (position ?? 0);
      node = position === void 0 ? node.items : node[token]?.[position];
    } else {
      return "review";
    }
  }
  return forced ? "breaking" : "compatible";
}
function claimsRejectedValue(finding, ctx) {
  if (finding.code === "MCP_HEADER_CHANGED") return false;
  if (finding.code === "SCHEMA_NOW_REJECTS_ALL" && ctx.direction === "output") return false;
  if (schemaHasDynamicRef(ctx.rawBaseline) || schemaHasDynamicRef(ctx.rawCandidate)) return true;
  return validatorsAvailable(ctx.rawBaseline, ctx.rawCandidate, ctx.baselineDialect, ctx.candidateDialect);
}
function downgradeUnproven(finding, ctx) {
  finding.severity = "review";
  finding.proof = "unproven";
  delete finding.witness;
  delete finding.witnessDirection;
  delete finding.witnessCertified;
  finding.message += ctx.direction === "input" ? " No value the old schema accepts and the new one rejects was found, so this is not reported as breaking." : " No value the new schema allows and the old one rejects was found, so this is not reported as breaking.";
}
function searchCertifiedWitness(ctx) {
  if (ctx.searched) return ctx.searched.witness;
  const found = searchPair(ctx, ctx.rawBaseline, ctx.rawCandidate);
  const witness = found !== void 0 && certifyRoot(ctx, found, ctx.direction) ? found : void 0;
  ctx.searched = { witness };
  return witness;
}
function searchPair(ctx, baseline, candidate) {
  const input = ctx.direction === "input";
  const source = createValidator(input ? baseline : candidate, input ? ctx.baselineDialect : ctx.candidateDialect);
  const other = createValidator(input ? candidate : baseline, input ? ctx.candidateDialect : ctx.baselineDialect);
  if (!source.ok || !other.ok) return void 0;
  const seeds = [
    ...generateCandidatesFromSchema(baseline, { dialect: ctx.baselineDialect, rootSchema: baseline }),
    ...generateCandidatesFromSchema(candidate, { dialect: ctx.candidateDialect, rootSchema: candidate })
  ];
  return searchWitness(
    seeds,
    (value) => source.validate(value) && !other.validate(value),
    (value) => source.validate(value),
    { vocabulary: searchVocabulary([baseline, candidate]) }
  );
}
function nestedCertifiedWitness(ctx, finding) {
  const input = ctx.direction === "input";
  const path = relativePath(finding.path, ctx.rootPath);
  for (const node of nodesAlong(ctx.rawBaseline, ctx.rawCandidate, path)) {
    const local = searchPair(ctx, node.baseline, node.candidate);
    if (local === void 0) continue;
    const witness = placeAt(
      input ? ctx.rawBaseline : ctx.rawCandidate,
      node.steps,
      local,
      input ? ctx.baselineDialect : ctx.candidateDialect
    );
    if (certifyRoot(ctx, witness, ctx.direction)) return witness;
  }
  return void 0;
}
function certifyRoot(ctx, witness, direction, mode) {
  return certifyWitness(
    ctx.rawBaseline,
    ctx.rawCandidate,
    witness,
    direction,
    ctx.baselineDialect,
    ctx.candidateDialect,
    mode
  );
}
function schemaHasDynamicRef(schema) {
  let found = false;
  visitSchema(schema, (node) => {
    if (typeof node.$dynamicRef === "string") found = true;
  });
  return found;
}
function baselineAllowsOmitting(ctx, path, name) {
  if (!validatorsAvailable(ctx.rawBaseline, ctx.rawCandidate, ctx.baselineDialect, ctx.candidateDialect)) {
    return true;
  }
  const omitted = omitFindingProperty(ctx.rawBaseline, path, ctx);
  if (omitted !== void 0 && isValidAgainst(ctx.rawBaseline, omitted, ctx.baselineDialect) === true) {
    return true;
  }
  const samples = generateCandidatesFromSchema(ctx.rawBaseline, {
    dialect: ctx.baselineDialect,
    rootSchema: ctx.rawBaseline,
    maxSamples: 32
  });
  for (const sample of samples) {
    if (!isRecord8(sample)) continue;
    const next = { ...sample };
    delete next[name];
    if (isValidAgainst(ctx.rawBaseline, next, ctx.baselineDialect) === true) return true;
  }
  const minimal = generateMinimalValid(ctx.rawBaseline, { dialect: ctx.baselineDialect, rootSchema: ctx.rawBaseline });
  if (isRecord8(minimal)) {
    const next = { ...minimal };
    delete next[name];
    if (isValidAgainst(ctx.rawBaseline, next, ctx.baselineDialect) === true) return true;
  }
  return false;
}
function patternRemovedWitness(ctx, path) {
  const pattern = path.split("/").slice(-1)[0]?.replaceAll("~1", "/").replaceAll("~0", "~");
  if (!pattern || !isRecord8(ctx.rawBaseline)) return void 0;
  const oldPatterns = isRecord8(ctx.rawBaseline.patternProperties) ? ctx.rawBaseline.patternProperties : {};
  const newPatterns = isRecord8(ctx.rawCandidate) && isRecord8(ctx.rawCandidate.patternProperties) ? ctx.rawCandidate.patternProperties : {};
  const remaining = Object.keys(newPatterns);
  const names = [
    ...Object.keys(isRecord8(ctx.rawBaseline.properties) ? ctx.rawBaseline.properties : {}),
    ...isRecord8(ctx.rawCandidate) && isRecord8(ctx.rawCandidate.properties) ? Object.keys(ctx.rawCandidate.properties) : []
  ];
  const key = synthesizePatternKey(pattern, remaining, names);
  if (!key) return void 0;
  const child2 = isSchema3(oldPatterns[pattern]) ? oldPatterns[pattern] : true;
  const value = generateMinimalValid(child2, { dialect: ctx.baselineDialect, rootSchema: ctx.rawBaseline }) ?? "x";
  const minimal = generateMinimalValid(ctx.rawBaseline, { dialect: ctx.baselineDialect, rootSchema: ctx.rawBaseline });
  const witness = { ...isRecord8(minimal) ? minimal : {}, [key]: value };
  return witness;
}
function pickCertifiedWitness(ctx, local, lifted) {
  const candidates = [lifted, local].filter((value) => value !== void 0);
  for (const witness of candidates) {
    if (ctx.direction === "input" && certifyRoot(ctx, witness, "input")) {
      return witness;
    }
    if (ctx.direction === "output") {
      if (certifyRoot(ctx, witness, "output")) return witness;
      if (certifyRoot(ctx, witness, "output", "output-rejected")) return witness;
    }
  }
  return candidates[0];
}
function targetedWitnessFor(finding, ctx) {
  if (finding.code === "ADDITIONAL_PROPERTIES_NARROWED" || finding.code === "UNEVALUATED_PROPERTIES_NARROWED" || finding.code === "ADDITIONAL_PROPERTIES_CLOSED" || finding.code === "UNEVALUATED_PROPERTIES_CLOSED") {
    return extraPropertyWitness(ctx.rawBaseline, ctx.rawCandidate, ctx.baselineDialect);
  }
  if (finding.code === "OUTPUT_ADDITIONAL_PROPERTIES_OPENED" || finding.code === "UNEVALUATED_PROPERTIES_OPENED") {
    return extraPropertyWitness(ctx.rawCandidate, ctx.rawBaseline, ctx.candidateDialect);
  }
  if (finding.code === "REQUIRED_ADDED") {
    const omitted = omitFindingProperty(ctx.rawBaseline, finding.path, ctx);
    if (omitted !== void 0) return omitted;
    const samples = generateCandidatesFromSchema(ctx.rawBaseline, {
      dialect: ctx.baselineDialect,
      rootSchema: ctx.rawBaseline,
      maxSamples: 32
    });
    for (const sample of samples) {
      if (certifyRoot(ctx, sample, "input")) return sample;
    }
  }
  if (finding.code === "OUTPUT_REQUIRED_REMOVED" || finding.code === "OUTPUT_REQUIRED_WEAKENED") {
    const omittedName = outputRequiredFieldName(finding);
    const omitted = omitFindingProperty(ctx.rawCandidate, finding.path, ctx, omittedName);
    if (omitted !== void 0 && certifyRoot(ctx, omitted, "output")) return omitted;
    const samples = generateCandidatesFromSchema(ctx.rawCandidate, {
      dialect: ctx.candidateDialect,
      rootSchema: ctx.rawCandidate,
      maxSamples: 32
    });
    for (const sample of samples) {
      if (!isRecord8(sample) || !omittedName) continue;
      const next = { ...sample };
      delete next[omittedName];
      if (certifyRoot(ctx, next, "output")) return next;
    }
    if (omitted !== void 0) return omitted;
  }
  if (finding.code === "PROPERTY_REMOVED") {
    const included = includeRemovedProperty(ctx.rawBaseline, finding.path, ctx);
    if (included !== void 0) return included;
  }
  if (finding.code === "PATTERN_PROPERTIES_REMOVED" || finding.code === "PROPERTY_NOW_REJECTED") {
    const patterned = patternRemovedWitness(ctx, finding.path);
    if (patterned !== void 0) return patterned;
  }
  if (finding.code === "TYPE_NARROWED" || finding.code === "NOT_ADDED" || finding.code === "ONE_OF_OVERLAP" || finding.code === "SCHEMA_CONTRAVENTION") {
    const generated = generateCounterexample(ctx.rawBaseline, ctx.rawCandidate, {
      direction: ctx.direction,
      dialect: ctx.baselineDialect,
      findingCode: finding.code
    });
    if (generated !== void 0) return generated;
  }
  return void 0;
}
function outputRequiredFieldName(finding) {
  const match = /field "([^"]+)"/.exec(finding.message);
  if (match?.[1]) return match[1];
  const last = finding.path.split("/").pop()?.replaceAll("~1", "/").replaceAll("~0", "~");
  return last && last !== "required" ? last : void 0;
}
function outputViolatedWitness(ctx, hint) {
  if (hint !== void 0 && certifyRoot(ctx, hint, "output")) return hint;
  const generated = generateCounterexample(ctx.rawBaseline, ctx.rawCandidate, {
    direction: "output",
    dialect: ctx.baselineDialect
  }) ?? findOutputViolatedWitness(ctx.rawBaseline, ctx.rawCandidate, ctx.candidateDialect, 64);
  if (generated !== void 0 && certifyRoot(ctx, generated, "output")) return generated;
  return void 0;
}
function omitFindingProperty(schema, path, ctx, omittedOverride) {
  const relative2 = relativePath(path, ctx.rootPath);
  const omittedName = omittedOverride ?? path.split("/").pop()?.replaceAll("~1", "/").replaceAll("~0", "~");
  const dialect = ctx.direction === "output" ? ctx.candidateDialect : ctx.baselineDialect;
  const lifted = liftWitness(schema, schema, relative2, void 0, dialect, ctx.direction === "output" ? "OUTPUT_REQUIRED_WEAKENED" : "REQUIRED_ADDED", ctx.direction);
  const repaired = repairOmittedObject(schema, lifted, ctx, omittedName);
  if (repaired !== void 0) return repaired;
  const minimal = generateMinimalValid(schema, { dialect, rootSchema: schema });
  if (!isRecord8(minimal) && !isRecord8(lifted)) return void 0;
  if (!omittedName || !isRecord8(minimal)) return isRecord8(lifted) || Array.isArray(lifted) ? lifted : void 0;
  const next = { ...minimal };
  delete next[omittedName];
  return repairOmittedObject(schema, next, ctx, omittedName) ?? next;
}
function repairOmittedObject(schema, value, ctx, omittedName) {
  if (!isRecord8(schema) || !isRecord8(value)) return isRecord8(value) || Array.isArray(value) ? value : void 0;
  const dialect = ctx.direction === "output" ? ctx.candidateDialect : ctx.baselineDialect;
  if (isValidAgainst(schema, value, dialect) === true) return value;
  const next = { ...value };
  const properties = isRecord8(schema.properties) ? schema.properties : {};
  const minProperties = typeof schema.minProperties === "number" ? schema.minProperties : 0;
  for (const [name, child2] of Object.entries(properties)) {
    if (name === omittedName || name in next) continue;
    if (Object.keys(next).length >= Math.max(minProperties, 1) && isValidAgainst(schema, next, dialect) === true) break;
    const filled = generateMinimalValid(isSchema3(child2) ? child2 : true, { dialect, rootSchema: schema });
    next[name] = filled ?? "a";
    if (isValidAgainst(schema, next, dialect) === true) return next;
  }
  return isValidAgainst(schema, next, dialect) === true ? next : value;
}
function includeRemovedProperty(schema, path, ctx) {
  const minimal = generateMinimalValid(schema, { dialect: ctx.baselineDialect, rootSchema: schema });
  const relative2 = relativePath(path, ctx.rootPath);
  const name = path.split("/").slice(-1)[0]?.replaceAll("~1", "/").replaceAll("~0", "~");
  if (!name) return minimal;
  const nested = nestedPropertySchema(schema, relative2);
  const candidates = [];
  const synthesized = generateMinimalValid(nested ?? true, { dialect: ctx.baselineDialect, rootSchema: schema });
  if (synthesized !== void 0) candidates.push(synthesized);
  candidates.push("a", "", 1, 0, true, false, null, [], {}, { id: "a" });
  for (const value2 of candidates) {
    const lifted2 = liftWitness(schema, schema, relative2, value2, ctx.baselineDialect);
    if (lifted2 !== void 0 && certifyRoot(ctx, lifted2, "input")) {
      return lifted2;
    }
    if (isRecord8(minimal)) {
      const next = { ...minimal, [name]: value2 };
      if (certifyRoot(ctx, next, "input")) return next;
    }
  }
  const value = synthesized ?? "";
  const lifted = liftWitness(schema, schema, relative2, value, ctx.baselineDialect);
  if (lifted !== void 0) return lifted;
  if (!isRecord8(minimal)) return void 0;
  return { ...minimal, [name]: value };
}
function nestedPropertySchema(schema, relativePathValue) {
  const parts = relativePathValue.split("/").filter((part) => part.length > 0);
  const propIndex = parts.lastIndexOf("properties");
  if (propIndex < 0 || !parts[propIndex + 1] || !isRecord8(schema)) return void 0;
  let current = schema;
  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index];
    if (part === "properties") {
      const name = parts[index + 1];
      if (!name || !isRecord8(current) || !isRecord8(current.properties)) return void 0;
      current = current.properties[name];
      index += 1;
      continue;
    }
    if (!isRecord8(current) || part === void 0 || !(part in current)) return isSchema3(current) ? current : void 0;
    current = current[part];
  }
  return isSchema3(current) ? current : void 0;
}
function witnessDirection(ctx, finding) {
  if (ctx.direction === "input") return "input-rejected";
  if (finding.code === "OUTPUT_SCHEMA_REMOVED") {
    return "output-rejected";
  }
  return "output-violated";
}
function relativePath(path, rootPath) {
  return path.startsWith(rootPath) ? path.slice(rootPath.length) : path;
}
function prepareSchema(schema, path) {
  const issues = [];
  return { schema: flattenSchema(inlineSchema(schema, schema, [], path, issues, 0)), issues };
}
function reportUnprovenRefs(oldRoot, newRoot, oldPrepared, newPrepared, path, ctx) {
  if (sameJson2(oldRoot, newRoot)) return;
  const seen = /* @__PURE__ */ new Set();
  for (const issue of [...oldPrepared.issues, ...newPrepared.issues]) {
    const key = `${issue.path}\0${issue.message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    push(ctx, "review", "COMPOSITION_CHANGED", issue.path, issue.message);
  }
  if ((oldPrepared.issues.length > 0 || newPrepared.issues.length > 0) && defsChanged(oldRoot, newRoot)) {
    const witness = generateCounterexample(ctx.rawBaseline, ctx.rawCandidate, {
      direction: ctx.direction,
      dialect: ctx.baselineDialect
    });
    if (witness !== void 0 && ctx.direction === "input" && certifyRoot(ctx, witness, "input")) {
      push(ctx, "breaking", "SCHEMA_CONTRAVENTION", `${path}/$defs`, "A referenced definition changed and a certified witness distinguishes the schemas.");
      return;
    }
    push(
      ctx,
      "review",
      "COMPOSITION_CHANGED",
      `${path}/$defs`,
      "A $ref could not be inlined, and $defs or definitions changed. Compatibility for that composition is not proven."
    );
  }
}
function defsChanged(baseline, candidate) {
  if (!isObjectSchema(baseline) || !isObjectSchema(candidate)) return !sameJson2(baseline, candidate);
  return !sameJson2(baseline.$defs, candidate.$defs) || !sameJson2(baseline.definitions, candidate.definitions) || dynamicAnchorsChanged(baseline, candidate);
}
function inlineSchema(schema, root, stack, path, issues, depth) {
  if (depth > MAX_DEPTH) {
    issues.push({ path, message: "Schema nesting exceeded the depth limit while inlining refs." });
    return schema;
  }
  if (typeof schema === "boolean") return schema;
  if (!isObjectSchema(schema)) return schema;
  let current = { ...schema };
  if (typeof current.$dynamicRef === "string") {
    issues.push({
      path: `${path}/$dynamicRef`,
      message: `$dynamicRef ${current.$dynamicRef} is not inlined as a static $ref. Compatibility is certified only when the original schemas distinguish a witness.`
    });
  }
  if (typeof current.$ref === "string") {
    const ref = current.$ref;
    const resolved = resolveLocalRef(ref, root, stack, false);
    if (!resolved.ok) {
      issues.push({ path: `${path}/$ref`, message: resolved.message });
    } else {
      const siblings = { ...current };
      delete siblings.$ref;
      const inlinedTarget = inlineSchema(resolved.schema, root, [...stack, ref], path, issues, depth + 1);
      const merged = mergeResolved(inlinedTarget, siblings);
      if (typeof merged === "boolean") return merged;
      current = merged;
    }
  } else if ("$ref" in current) {
    issues.push({ path: `${path}/$ref`, message: "$ref is not a string. Compatibility for composition is not proven automatically." });
  }
  return inlineChildren(current, root, stack, path, issues, depth);
}
function mergeResolved(target, siblings) {
  const siblingKeys = Object.keys(siblings);
  if (siblingKeys.length === 0) return target;
  const assertionKeys = siblingKeys.filter((key) => !ANNOTATIONS.has(key) && key !== "$defs" && key !== "definitions");
  if (target === true) return { ...siblings };
  if (target === false) return false;
  if (!isRecord8(target)) return { allOf: [target, siblings] };
  if (assertionKeys.length === 0) return { ...target, ...siblings };
  const merged = { ...target };
  let conflict = false;
  for (const key of siblingKeys) {
    if (key === "$defs" || key === "definitions") {
      merged[key] = siblings[key];
      continue;
    }
    if (!(key in merged) || ANNOTATIONS.has(key) || sameJson2(merged[key], siblings[key])) {
      merged[key] = siblings[key];
      continue;
    }
    conflict = true;
  }
  if (!conflict) return merged;
  return { allOf: [target, siblings] };
}
function inlineChildren(schema, root, stack, path, issues, depth) {
  const next = { ...schema };
  for (const key of ["properties", "patternProperties", "dependentSchemas"]) {
    if (!isRecord8(next[key])) continue;
    const group = asRecord2(next[key]);
    const inlined = {};
    for (const [name, value] of Object.entries(group)) {
      inlined[name] = isSchema3(value) ? inlineSchema(value, root, stack, `${path}/${key}/${escapePointer2(name)}`, issues, depth + 1) : value;
    }
    next[key] = inlined;
  }
  for (const key of ["$defs", "definitions"]) {
    if (!isRecord8(next[key])) continue;
    const defs = asRecord2(next[key]);
    const inlinedDefs = {};
    for (const [name, value] of Object.entries(defs)) {
      inlinedDefs[name] = isSchema3(value) ? inlineSchema(value, root, stack, `${path}/${key}/${escapePointer2(name)}`, issues, depth + 1) : value;
    }
    next[key] = inlinedDefs;
  }
  for (const key of ["items", "prefixItems", "propertyNames", "contains", "unevaluatedItems", "additionalItems"]) {
    if (key in next) next[key] = inlineMaybeSchema(next[key], root, stack, `${path}/${key}`, issues, depth + 1);
  }
  if ("unevaluatedProperties" in next && next.unevaluatedProperties !== false) {
    next.unevaluatedProperties = inlineMaybeSchema(next.unevaluatedProperties, root, stack, `${path}/unevaluatedProperties`, issues, depth + 1);
  }
  if ("additionalProperties" in next && next.additionalProperties !== false) {
    next.additionalProperties = inlineMaybeSchema(next.additionalProperties, root, stack, `${path}/additionalProperties`, issues, depth + 1);
  }
  for (const key of ["not", "if", "then", "else"]) {
    if (key in next) next[key] = inlineMaybeSchema(next[key], root, stack, `${path}/${key}`, issues, depth + 1);
  }
  for (const key of ["anyOf", "oneOf", "allOf"]) {
    const branches = asArray(next[key]);
    if (!branches) continue;
    next[key] = branches.map((branch, index) => inlineMaybeSchema(branch, root, stack, `${path}/${key}/${index}`, issues, depth + 1));
  }
  return next;
}
function inlineMaybeSchema(value, root, stack, path, issues, depth) {
  if (Array.isArray(value)) {
    return value.map((item, index) => inlineMaybeSchema(item, root, stack, `${path}/${index}`, issues, depth));
  }
  if (isSchema3(value)) return inlineSchema(value, root, stack, path, issues, depth);
  return value;
}
function resolveLocalRef(ref, root, stack, dynamic) {
  if (!ref.startsWith("#")) {
    return { ok: false, message: `$ref ${ref} is remote. Compatibility for composition is not proven automatically.` };
  }
  if (stack.includes(ref)) {
    return { ok: false, message: `$ref ${ref} is recursive. Compatibility for composition is not proven automatically.` };
  }
  const pointed = resolvePointer(root, ref) ?? resolveAnchor(root, ref);
  if (pointed !== void 0) {
    if (containsRef(pointed, ref) || refCycleFrom(pointed, root, [ref])) {
      return { ok: false, message: `$ref ${ref} is recursive. Compatibility for composition is not proven automatically.` };
    }
    return { ok: true, schema: pointed };
  }
  if (dynamic) {
    return {
      ok: false,
      message: `$dynamicRef ${ref} is not resolved as a static $ref. Compatibility for composition is not proven automatically.`
    };
  }
  return { ok: false, message: `$ref ${ref} could not be resolved in this document.` };
}
function resolveAnchor(root, ref) {
  if (!ref.startsWith("#") || ref === "#" || ref.startsWith("#/")) return void 0;
  return findAnchor2(root, ref.slice(1));
}
function resolvePointer(root, ref) {
  if (ref === "#" || ref === "#/") return root;
  if (!ref.startsWith("#/")) return void 0;
  const tokens = ref.slice(2).split("/").map((token) => decodePointer(token));
  let current = root;
  for (const token of tokens) {
    if (Array.isArray(current)) {
      const index = Number(token);
      if (!Number.isInteger(index) || index < 0 || index >= current.length) return void 0;
      current = current[index];
      continue;
    }
    if (!isRecord8(current) || !(token in current)) return void 0;
    current = current[token];
  }
  return isSchema3(current) ? current : void 0;
}
function findAnchor2(schema, anchor, seen = /* @__PURE__ */ new WeakSet()) {
  if (!isRecord8(schema) || seen.has(schema)) return void 0;
  seen.add(schema);
  if (schema.$anchor === anchor || schema.$dynamicAnchor === anchor) return schema;
  for (const key of ["$defs", "definitions", "properties", "patternProperties", "dependentSchemas"]) {
    const group = schema[key];
    if (!isRecord8(group)) continue;
    for (const child2 of Object.values(group)) {
      if (!isSchema3(child2)) continue;
      const found = findAnchor2(child2, anchor, seen);
      if (found) return found;
    }
  }
  if (isSchema3(schema.items)) {
    const found = findAnchor2(schema.items, anchor, seen);
    if (found) return found;
  }
  if (Array.isArray(schema.items)) {
    for (const item of schema.items) {
      if (!isSchema3(item)) continue;
      const found = findAnchor2(item, anchor, seen);
      if (found) return found;
    }
  }
  if (Array.isArray(schema.prefixItems)) {
    for (const item of schema.prefixItems) {
      if (!isSchema3(item)) continue;
      const found = findAnchor2(item, anchor, seen);
      if (found) return found;
    }
  }
  for (const key of [
    "additionalProperties",
    "unevaluatedProperties",
    "unevaluatedItems",
    "additionalItems",
    "contains",
    "propertyNames",
    "not",
    "if",
    "then",
    "else"
  ]) {
    if (!isSchema3(schema[key])) continue;
    const found = findAnchor2(schema[key], anchor, seen);
    if (found) return found;
  }
  for (const key of ["anyOf", "oneOf", "allOf"]) {
    const branches = asArray(schema[key]);
    if (!branches) continue;
    for (const branch of branches) {
      if (!isSchema3(branch)) continue;
      const found = findAnchor2(branch, anchor, seen);
      if (found) return found;
    }
  }
  return void 0;
}
function refCycleFrom(schema, root, stack) {
  if (!isObjectSchema(schema) && typeof schema !== "boolean") return false;
  for (const ref of collectRefs(schema)) {
    if (stack.includes(ref)) return true;
    const target = resolvePointer(root, ref);
    if (target === void 0) continue;
    if (refCycleFrom(target, root, [...stack, ref])) return true;
  }
  return false;
}
function containsRef(schema, ref) {
  return collectRefs(schema).includes(ref);
}
function collectRefs(schema) {
  const refs = [];
  visitSchema(schema, (node) => {
    if (typeof node.$ref === "string") refs.push(node.$ref);
    if (typeof node.$dynamicRef === "string") refs.push(node.$dynamicRef);
  });
  return refs;
}
function visitSchema(schema, visit) {
  if (!isObjectSchema(schema)) return;
  visit(schema);
  for (const key of ["properties", "patternProperties", "$defs", "definitions", "dependentSchemas"]) {
    const group = asRecord2(schema[key]);
    for (const value of Object.values(group)) {
      if (isSchema3(value)) visitSchema(value, visit);
    }
  }
  if (isSchema3(schema.items)) visitSchema(schema.items, visit);
  if (Array.isArray(schema.items)) {
    for (const item of schema.items) if (isSchema3(item)) visitSchema(item, visit);
  }
  if (Array.isArray(schema.prefixItems)) {
    for (const item of schema.prefixItems) if (isSchema3(item)) visitSchema(item, visit);
  }
  for (const key of ["propertyNames", "additionalProperties", "unevaluatedProperties", "unevaluatedItems", "contains", "additionalItems", "not", "if", "then", "else"]) {
    if (isSchema3(schema[key])) visitSchema(schema[key], visit);
  }
  for (const key of ["anyOf", "oneOf", "allOf"]) {
    const branches = asArray(schema[key]);
    if (!branches) continue;
    for (const branch of branches) if (isSchema3(branch)) visitSchema(branch, visit);
  }
}
function flattenSchema(schema) {
  if (!isRecord8(schema)) return schema;
  let current = { ...schema };
  current = normalizeConstEnum(current);
  if (Array.isArray(current.allOf) && current.allOf.length > 0) {
    const merged = mergeAllOfBranches(current);
    if (merged) current = normalizeConstEnum(merged);
  }
  return current;
}
function mergeAllOfBranches(schema) {
  if (!Array.isArray(schema.allOf)) return void 0;
  const merged = { ...schema };
  delete merged.allOf;
  const leftover = [];
  for (const branch of schema.allOf) {
    if (branch === true) continue;
    if (branch === false) return { not: true };
    if (!isRecord8(branch)) return void 0;
    const flat = flattenSchema(branch);
    if (!isRecord8(flat)) return void 0;
    for (const [key, value] of Object.entries(flat)) {
      if (ANNOTATIONS.has(key) || key === "$defs" || key === "definitions") {
        merged[key] = value;
        continue;
      }
      if (!(key in merged)) {
        merged[key] = value;
        continue;
      }
      const combined = mergeKeyword(key, merged[key], value);
      if (combined.ok) {
        merged[key] = combined.value;
        continue;
      }
      leftover.push({ [key]: merged[key] }, { [key]: value });
    }
  }
  if (leftover.length > 0) merged.allOf = leftover;
  return merged;
}
function mergeKeyword(key, existing, incoming) {
  if (sameJson2(existing, incoming)) return { ok: true, value: existing };
  if (key === "required" && Array.isArray(existing) && Array.isArray(incoming)) {
    return { ok: true, value: [.../* @__PURE__ */ new Set([...asStringArray(existing), ...asStringArray(incoming)])] };
  }
  if ((key === "properties" || key === "patternProperties") && isRecord8(existing) && isRecord8(incoming)) {
    return { ok: true, value: mergeSchemaMaps(existing, incoming) };
  }
  if (key === "dependentRequired" && isRecord8(existing) && isRecord8(incoming)) {
    const merged = {};
    for (const name of /* @__PURE__ */ new Set([...Object.keys(existing), ...Object.keys(incoming)])) {
      merged[name] = [.../* @__PURE__ */ new Set([...asStringArray(existing[name]), ...asStringArray(incoming[name])])];
    }
    return { ok: true, value: merged };
  }
  if (key === "dependentSchemas" && isRecord8(existing) && isRecord8(incoming)) {
    const merged = { ...existing };
    for (const [name, value] of Object.entries(incoming)) {
      merged[name] = name in merged ? { allOf: [merged[name], value] } : value;
    }
    return { ok: true, value: merged };
  }
  if ((key === "minimum" || key === "exclusiveMinimum" || key === "minLength" || key === "minItems" || key === "minProperties" || key === "minContains") && typeof existing === "number" && typeof incoming === "number") {
    return { ok: true, value: Math.max(existing, incoming) };
  }
  if ((key === "maximum" || key === "exclusiveMaximum" || key === "maxLength" || key === "maxItems" || key === "maxProperties" || key === "maxContains") && typeof existing === "number" && typeof incoming === "number") {
    return { ok: true, value: Math.min(existing, incoming) };
  }
  if (key === "type") {
    const mergedType = intersectTypes(existing, incoming);
    if (mergedType !== void 0) return { ok: true, value: mergedType };
  }
  if (key === "enum" && Array.isArray(existing) && Array.isArray(incoming)) {
    return {
      ok: true,
      value: existing.filter((value) => incoming.some((item) => sameJson2(item, value)))
    };
  }
  if (key === "uniqueItems") return { ok: true, value: existing === true || incoming === true };
  if (key === "additionalProperties" || key === "unevaluatedProperties" || key === "items" || key === "unevaluatedItems") {
    if (existing === false || incoming === false) return { ok: true, value: false };
    if (existing === true) return { ok: true, value: incoming };
    if (incoming === true) return { ok: true, value: existing };
    if (isSchema3(existing) && isSchema3(incoming)) return { ok: true, value: { allOf: [existing, incoming] } };
  }
  if (isSchema3(existing) && isSchema3(incoming)) {
    return { ok: true, value: flattenSchema({ allOf: [existing, incoming] }) };
  }
  return { ok: false };
}
function mergeSchemaMaps(existing, incoming) {
  const merged = { ...existing };
  for (const [name, value] of Object.entries(incoming)) {
    if (!(name in merged)) {
      merged[name] = value;
      continue;
    }
    merged[name] = flattenSchema({ allOf: [merged[name], value] });
  }
  return merged;
}
function intersectTypes(left, right) {
  const leftSet = typeSet2(left);
  const rightSet = typeSet2(right);
  if (!leftSet || !rightSet) return void 0;
  const values = [.../* @__PURE__ */ new Set([...leftSet, ...rightSet])].filter((type) => covers(leftSet, type) && covers(rightSet, type));
  if (leftSet.has("number") && rightSet.has("integer") && !values.includes("integer")) values.push("integer");
  if (leftSet.has("integer") && rightSet.has("number") && !values.includes("integer")) values.push("integer");
  if (values.length === 0) return void 0;
  return values.length === 1 ? values[0] : values;
}
function normalizeConstEnum(schema) {
  const next = { ...schema };
  if (Array.isArray(next.enum) && next.enum.length === 1 && !("const" in next)) {
    next.const = next.enum[0];
  }
  if ("const" in next && !Array.isArray(next.enum)) {
    next.enum = [next.const];
  }
  return next;
}
function compositionEquivalent(baseline, candidate, ctx) {
  if (!validatorsAvailable(ctx.rawBaseline, ctx.rawCandidate, ctx.baselineDialect, ctx.candidateDialect)) return false;
  const left = generateSamples(baseline, ctx.baselineDialect);
  const right = generateSamples(candidate, ctx.candidateDialect);
  for (const key of ["anyOf", "oneOf", "allOf"]) {
    left.push(...branchPatternSamples(baseline, candidate, key));
    right.push(...branchPatternSamples(candidate, baseline, key));
  }
  left.push(...oneOfPatternIntersections(baseline, candidate));
  if (ctx.direction === "input") {
    return left.every(
      (sample) => isValidAgainst(baseline, sample, ctx.baselineDialect) !== true || isValidAgainst(candidate, sample, ctx.candidateDialect) === true
    );
  }
  const oldStillGuaranteed = left.every(
    (sample) => isValidAgainst(baseline, sample, ctx.baselineDialect) !== true || isValidAgainst(candidate, sample, ctx.candidateDialect) === true
  );
  const newStillReadable = right.every(
    (sample) => isValidAgainst(candidate, sample, ctx.candidateDialect) !== true || isValidAgainst(baseline, sample, ctx.baselineDialect) === true
  );
  return oldStillGuaranteed && newStillReadable;
}
function generateSamples(schema, dialect) {
  return [
    ...schema && typeof schema === "object" ? generateCounterexamplePool(schema, dialect) : []
  ];
}
function generateCounterexamplePool(schema, dialect) {
  const samples = [];
  const push2 = (value) => samples.push(value);
  const minimal = generateMinimalValid(schema, { dialect, rootSchema: schema, maxSamples: 16 });
  if (minimal !== void 0) push2(minimal);
  const counter = generateCounterexample(schema, schema, { dialect, maxSamples: 24 });
  if (counter !== void 0) push2(counter);
  if (isRecord8(schema) && Array.isArray(schema.enum)) {
    for (const value of schema.enum) push2(value);
  }
  if (isRecord8(schema) && Array.isArray(schema.anyOf)) {
    for (const branch of schema.anyOf) {
      if (isSchema3(branch)) samples.push(...generateCounterexamplePool(branch, dialect));
    }
  }
  if (isRecord8(schema) && Array.isArray(schema.oneOf)) {
    for (const branch of schema.oneOf) {
      if (isSchema3(branch)) samples.push(...generateCounterexamplePool(branch, dialect));
    }
  }
  return samples;
}
function suppressUncertifiedCompositionBreaks(ctx, mark, baseline, candidate) {
  if (!compositionEquivalent(baseline, candidate, ctx)) return;
  for (let index = ctx.findings.length - 1; index >= mark; index -= 1) {
    const finding = ctx.findings[index];
    if (finding?.severity === "breaking" && !patternWitnesses.has(finding)) ctx.findings.splice(index, 1);
  }
}
function oneOfOverlapWitness2(baseline, candidate, ctx) {
  if (!Array.isArray(candidate.oneOf)) return void 0;
  const samples = [
    ...generateCounterexamplePool(baseline, ctx.baselineDialect),
    ...generateCounterexamplePool(candidate, ctx.candidateDialect),
    ...generateCandidatesFromSchema(baseline, { dialect: ctx.baselineDialect, rootSchema: baseline, maxSamples: 48 }),
    "abc",
    "ab",
    "abcd",
    "a",
    ...branchPatternSamples(baseline, candidate, "oneOf"),
    ...branchPatternSamples(candidate, baseline, "oneOf"),
    ...oneOfPatternIntersections(baseline, candidate)
  ];
  for (const sample of samples) {
    if (isValidAgainst(baseline, sample, ctx.baselineDialect) !== true) continue;
    const matches = candidate.oneOf.filter(
      (branch) => isSchema3(branch) && isValidAgainst(branch, sample, ctx.candidateDialect) === true
    ).length;
    if (matches !== 1) return sample;
  }
  return void 0;
}
function branchPatternSamples(from, to, key) {
  const patterns = (schema) => (asArray(schema[key]) ?? []).flatMap(
    (branch) => isRecord8(branch) && typeof branch.pattern === "string" ? [branch.pattern] : []
  );
  const before = patterns(from);
  const after = patterns(to);
  const samples = [];
  for (const left of before.filter((pattern) => !after.includes(pattern)).slice(0, 4)) {
    for (const right of after.filter((pattern) => !before.includes(pattern)).slice(0, 4)) {
      const result = patternContainment(left, right);
      if (result.status === "not-subset") samples.push(result.witness);
    }
  }
  return samples;
}
function oneOfPatternIntersections(baseline, candidate) {
  const patterns = (schema) => (asArray(schema.oneOf) ?? []).map(
    (branch) => isRecord8(branch) && typeof branch.pattern === "string" ? branch.pattern : void 0
  );
  const before = new Set(patterns(baseline));
  const after = patterns(candidate);
  const samples = [];
  for (const changed of after.filter((pattern) => pattern !== void 0 && !before.has(pattern)).slice(0, 4)) {
    for (const sibling of after.filter((pattern) => pattern !== void 0 && pattern !== changed).slice(0, 8)) {
      const common = patternIntersection(changed, sibling);
      if (typeof common === "string") samples.push(common);
    }
  }
  return samples;
}
function extraSchema(schema) {
  if (schema.additionalProperties === false) return false;
  if (isSchema3(schema.additionalProperties) && schema.additionalProperties !== true) return schema.additionalProperties;
  if (schema.additionalProperties !== true && schema.unevaluatedProperties === false && isFlatObject(schema)) {
    return false;
  }
  if (isSchema3(schema.unevaluatedProperties) && schema.unevaluatedProperties !== true && schema.unevaluatedProperties !== false) {
    return schema.unevaluatedProperties;
  }
  return true;
}
function extraClosed(schema) {
  return extraSchema(schema) === false;
}
function flatClosedEquivalent(baseline, candidate) {
  if (!isFlatObject(baseline) || !isFlatObject(candidate)) return false;
  return extraClosed(baseline) && extraClosed(candidate);
}
function isFlatObject(schema) {
  return !("allOf" in schema) && !("anyOf" in schema) && !("oneOf" in schema) && !("if" in schema) && !("$ref" in schema);
}
function hasObjectKeywords2(schema) {
  return "properties" in schema || "required" in schema || "additionalProperties" in schema || "unevaluatedProperties" in schema || "patternProperties" in schema || "minProperties" in schema || "maxProperties" in schema;
}
function draft04DependentRequired2(schema) {
  if (!isRecord8(schema.dependencies)) return void 0;
  const mapped = {};
  for (const [key, value] of Object.entries(schema.dependencies)) {
    if (Array.isArray(value)) mapped[key] = asStringArray(value);
  }
  return Object.keys(mapped).length > 0 ? mapped : void 0;
}
function dynamicAnchorsChanged(baseline, candidate) {
  return !sameJson2(collectAnchors(baseline), collectAnchors(candidate));
}
function collectAnchors(schema) {
  const anchors = [];
  visitSchema(schema, (node) => {
    if (typeof node.$dynamicAnchor === "string") anchors.push(node.$dynamicAnchor);
    if (typeof node.$anchor === "string") anchors.push(node.$anchor);
  });
  return anchors.sort();
}
function sortBranches(branches) {
  return [...branches].sort((left, right) => canonicalKey(left).localeCompare(canonicalKey(right)));
}
function canonicalKey(value) {
  return JSON.stringify(sortKeys(value));
}
function narrowingSeverity(ctx) {
  return ctx.direction === "input" ? "breaking" : "compatible";
}
function push(ctx, severity, code, path, message, fix) {
  const finding = { severity, code, tool: ctx.tool, path, message };
  if (fix) finding.fix = fix;
  ctx.findings.push(finding);
}
function valuesAlreadyMatchTypes(schema, types) {
  const values = valueSet(schema);
  if (!values || values.length === 0) return false;
  return values.every((value) => valueMatchesTypes(value, types));
}
function valueMatchesTypes(value, types) {
  const actual = jsonTypeOf(value);
  if (types.has(actual)) return true;
  return actual === "integer" && types.has("number");
}
function jsonTypeOf(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  return typeof value;
}
function integerAwareBound(schema, dialect, kind) {
  const bound2 = kind === "min" ? effectiveMinimum(schema, dialect) : effectiveMaximum(schema, dialect);
  if (!bound2 || !schemaIntegerValued(schema)) return bound2;
  if (kind === "min") {
    const value2 = bound2.inclusive ? Math.ceil(bound2.value) : Math.floor(bound2.value) + 1;
    return { value: value2, inclusive: true, label: `>= ${value2}` };
  }
  const value = bound2.inclusive ? Math.floor(bound2.value) : Math.ceil(bound2.value) - 1;
  return { value, inclusive: true, label: `<= ${value}` };
}
function schemaIntegerValued(schema) {
  if (schema.type === "integer") return true;
  if (Array.isArray(schema.type) && schema.type.includes("integer") && !schema.type.includes("number")) return true;
  return typeof schema.multipleOf === "number" && Number.isInteger(schema.multipleOf) && schema.multipleOf !== 0;
}
function arrayContainsDisjointFromItems(schema) {
  if (!("contains" in schema)) return false;
  const minContains = typeof schema.minContains === "number" ? schema.minContains : 1;
  if (minContains <= 0) return false;
  const items = schema.items ?? true;
  const contains2 = schema.contains;
  if (isRecord8(contains2) && "const" in contains2) {
    return isValidAgainst(items, contains2.const, detectDialect(schema)) === false;
  }
  const itemTypes = typeSet2(isRecord8(items) ? items.type : void 0);
  const containsTypes = typeSet2(isRecord8(contains2) ? contains2.type : void 0);
  if (!itemTypes || !containsTypes) return false;
  return [...containsTypes].every((type) => !covers(itemTypes, type) && !(type === "number" && itemTypes.has("integer")));
}
function typeSet2(value) {
  if (typeof value === "string") return /* @__PURE__ */ new Set([value]);
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) return new Set(value);
  return null;
}
function covers(types, type) {
  if (types.has(type)) return true;
  return type === "integer" && types.has("number");
}
function formatTypes(types) {
  return [...types].sort().join(" | ");
}
function valueSet(schema) {
  if ("const" in schema) return [schema.const];
  if (Array.isArray(schema.enum)) return schema.enum;
  return null;
}
function asArray(value) {
  return Array.isArray(value) ? value : null;
}
function asRecord2(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) return value;
  return {};
}
function asStringArray(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];
}
function asStringListMap(value) {
  if (!isRecord8(value)) return void 0;
  const mapped = {};
  for (const [key, entry2] of Object.entries(value)) mapped[key] = asStringArray(entry2);
  return mapped;
}
function isRecord8(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function isObjectSchema(value) {
  return isRecord8(value);
}
function isSchema3(value) {
  return typeof value === "boolean" || isRecord8(value);
}
function isUsableSchema(value) {
  return typeof value === "boolean" || isRecord8(value);
}
function sameJson2(a, b) {
  return canonicalKey(a) === canonicalKey(b);
}
function shortJson3(value) {
  const text = JSON.stringify(value);
  return text.length > 80 ? `${text.slice(0, 77)}...` : text;
}
function escapePointer2(value) {
  return value.replaceAll("~", "~0").replaceAll("/", "~1");
}
function decodePointer(value) {
  return value.replaceAll("~1", "/").replaceAll("~0", "~");
}

// src/compat/tools.ts
var DEFAULT_INPUT = { type: "object" };
function compareTools(baseline, candidate, options = {}) {
  const reportDescriptions = options.reportDescriptions ?? true;
  const findings = [];
  const oldMap = indexTools(baseline, "baseline");
  const newMap = indexTools(candidate, "candidate");
  for (const name of oldMap.keys()) {
    if (!newMap.has(name)) {
      findings.push({
        severity: "breaking",
        code: "TOOL_REMOVED",
        tool: name,
        path: `/tools/${name}`,
        message: `Tool "${name}" is missing from the candidate.`,
        fix: "Keep the old name as an alias, or bump a major version and document the removal."
      });
    }
  }
  for (const name of newMap.keys()) {
    if (!oldMap.has(name)) {
      findings.push({
        severity: "compatible",
        code: "TOOL_ADDED",
        tool: name,
        path: `/tools/${name}`,
        message: `Tool "${name}" was added.`
      });
    }
  }
  for (const [name, oldTool] of oldMap) {
    const newTool = newMap.get(name);
    if (!newTool) continue;
    compareSchema(
      oldTool.inputSchema ?? DEFAULT_INPUT,
      newTool.inputSchema ?? DEFAULT_INPUT,
      "input",
      name,
      `/tools/${name}/inputSchema`,
      findings
    );
    if (oldTool.outputSchema !== void 0 || newTool.outputSchema !== void 0) {
      if (oldTool.outputSchema !== void 0 && newTool.outputSchema === void 0) {
        findings.push({
          severity: "breaking",
          code: "OUTPUT_SCHEMA_REMOVED",
          tool: name,
          path: `/tools/${name}/outputSchema`,
          message: `Tool "${name}" no longer declares an outputSchema.`
        });
      } else if (oldTool.outputSchema === void 0 && newTool.outputSchema !== void 0) {
        findings.push({
          severity: "review",
          code: "OUTPUT_SCHEMA_ADDED",
          tool: name,
          path: `/tools/${name}/outputSchema`,
          message: `Tool "${name}" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.`
        });
      } else {
        compareSchema(
          oldTool.outputSchema,
          newTool.outputSchema,
          "output",
          name,
          `/tools/${name}/outputSchema`,
          findings
        );
      }
    }
    if (reportDescriptions && (oldTool.description ?? "") !== (newTool.description ?? "")) {
      findings.push({
        severity: "review",
        code: "DESCRIPTION_CHANGED",
        tool: name,
        path: `/tools/${name}/description`,
        message: `Description of "${name}" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.`
      });
    }
    if (!sameJson3(oldTool.title, newTool.title)) {
      findings.push({
        severity: "review",
        code: "TITLE_CHANGED",
        tool: name,
        path: `/tools/${name}/title`,
        message: `Title of "${name}" changed. Hosts and models may present this label to the caller.`
      });
    }
    if (!sameJson3(oldTool.icons, newTool.icons)) {
      findings.push({
        severity: "review",
        code: "ICONS_CHANGED",
        tool: name,
        path: `/tools/${name}/icons`,
        message: `Icons of "${name}" changed. Hosts may present different artwork for this tool.`
      });
    }
    if (!sameJson3(oldTool.annotations, newTool.annotations)) {
      findings.push({
        severity: "review",
        code: "ANNOTATIONS_CHANGED",
        tool: name,
        path: `/tools/${name}/annotations`,
        message: `Annotations of "${name}" changed. Hosts may treat read-only or destructive hints differently.`
      });
    }
    compareTaskSupport(oldTool, newTool, name, findings);
    if (!sameJson3(oldTool._meta, newTool._meta)) {
      findings.push({
        severity: "review",
        code: "TOOL_META_CHANGED",
        tool: name,
        path: `/tools/${name}/_meta`,
        message: `Tool _meta of "${name}" changed. Hosts and intermediaries may key behavior off this metadata.`
      });
    }
  }
  return {
    findings,
    baselineTools: baseline.length,
    candidateTools: candidate.length
  };
}
function indexTools(tools, side) {
  const map = /* @__PURE__ */ new Map();
  for (const tool of tools) {
    if (map.has(tool.name)) {
      throw new Error(`Duplicate tool name "${tool.name}" in the ${side} catalog.`);
    }
    map.set(tool.name, tool);
  }
  return map;
}
function compareTaskSupport(oldTool, newTool, name, findings) {
  const oldSupport = taskSupportOf(oldTool);
  const newSupport = taskSupportOf(newTool);
  if (normalizeTaskSupport(oldSupport) === normalizeTaskSupport(newSupport)) return;
  if (normalizeTaskSupport(newSupport) === "required" && normalizeTaskSupport(oldSupport) !== "required") {
    findings.push({
      severity: "breaking",
      code: "TASK_SUPPORT_REQUIRED",
      tool: name,
      path: `/tools/${name}/execution/taskSupport`,
      message: `Tool "${name}" now requires task-based execution. Yesterday's non-task callers cannot invoke it.`,
      fix: "Keep taskSupport optional or forbidden, or ship a new tool name."
    });
    return;
  }
  findings.push({
    severity: "review",
    code: "TASK_SUPPORT_CHANGED",
    tool: name,
    path: `/tools/${name}/execution/taskSupport`,
    message: `execution.taskSupport of "${name}" changed from ${oldSupport ?? "absent"} to ${newSupport ?? "absent"}.`
  });
}
function taskSupportOf(tool) {
  const execution = tool.execution;
  if (!execution || typeof execution !== "object" || Array.isArray(execution)) return void 0;
  const support = execution.taskSupport;
  return typeof support === "string" ? support : void 0;
}
function normalizeTaskSupport(value) {
  if (value === "optional" || value === "required") return value;
  return "forbidden";
}
function sameJson3(left, right) {
  return stableStringify(left ?? null) === stableStringify(right ?? null);
}
function worstSeverity(findings) {
  if (findings.some((finding) => finding.severity === "breaking")) return "breaking";
  if (findings.some((finding) => finding.severity === "review")) return "review";
  return "compatible";
}

// src/extract-traces.ts
import { closeSync, constants, fstatSync, lstatSync as lstatSync3, openSync, readSync } from "node:fs";
var DEFAULT_EXTRACT_MAX_BYTES = 20 * 1024 * 1024;
var REDACTED_VALUE = "[redacted]";
var MAX_DEPTH2 = 128;
var MAX_EMBEDDED_ATTEMPTS = 8;
var TRANSCRIPT_CONTAINERS = ["messages", "message", "content", "input", "output"];
var LOG_WRAPPERS = ["request", "payload", "rpc", "body"];
var ExtractError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "ExtractError";
  }
};
function extractTracesFromText(text, options) {
  const collector = {
    stripKeys: (options?.stripKeys ?? []).filter((key) => key.length > 0).map((key) => key.toLowerCase()),
    dedupe: options?.dedupe !== false,
    seen: /* @__PURE__ */ new Set(),
    traces: [],
    duplicatesRemoved: 0
  };
  const body = text.charCodeAt(0) === 65279 ? text.slice(1) : text;
  const lines = body.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.length > 0);
  const scannedLines = lines.length;
  let skippedLines = 0;
  const document = lines.length > 1 ? parseJsonContainer(body.trim()) : void 0;
  if (document !== void 0) {
    if (collect(document, collector, 0) === 0) skippedLines = scannedLines;
  } else {
    for (const line of lines) {
      if (collectLine(line, collector) === 0) skippedLines += 1;
    }
  }
  return {
    traces: collector.traces,
    scannedLines,
    skippedLines,
    duplicatesRemoved: collector.duplicatesRemoved
  };
}
function extractTracesFromFile(path, options) {
  const maxBytes = options?.maxBytes ?? DEFAULT_EXTRACT_MAX_BYTES;
  const rejectSymlinks = options?.rejectSymlinks ?? true;
  if (!Number.isFinite(maxBytes) || maxBytes < 0) {
    throw new ExtractError(`maxBytes must be a non-negative finite number.`);
  }
  let linkStat;
  try {
    linkStat = lstatSync3(path);
  } catch (error) {
    throw cannotRead(path, error);
  }
  if (rejectSymlinks && linkStat.isSymbolicLink()) {
    throw new ExtractError(`${path}: refusing to load a symlink.`);
  }
  if (!linkStat.isSymbolicLink()) {
    if (!linkStat.isFile()) throw new ExtractError(`${path}: log path is not a regular file.`);
    if (linkStat.size > maxBytes) throw tooLarge(path, maxBytes);
  }
  const noFollow = rejectSymlinks && typeof constants.O_NOFOLLOW === "number" ? constants.O_NOFOLLOW : 0;
  let fd;
  try {
    fd = openSync(path, constants.O_RDONLY | noFollow);
  } catch (error) {
    throw cannotRead(path, error);
  }
  let raw;
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile()) throw new ExtractError(`${path}: log path is not a regular file.`);
    if (stat.size > maxBytes) throw tooLarge(path, maxBytes);
    const limit = Math.floor(maxBytes);
    const buffer = Buffer.alloc(Math.min(stat.size, limit) + 1);
    let offset = 0;
    while (offset < buffer.length) {
      const read = readSync(fd, buffer, offset, buffer.length - offset, null);
      if (read === 0) break;
      offset += read;
    }
    if (offset > limit) throw tooLarge(path, maxBytes);
    if (offset === buffer.length) {
      throw new ExtractError(`${path}: file changed while reading.`);
    }
    raw = buffer.subarray(0, offset);
  } catch (error) {
    if (error instanceof ExtractError) throw error;
    throw cannotRead(path, error);
  } finally {
    closeSync(fd);
  }
  return extractTracesFromText(raw.toString("utf8"), options);
}
function formatTracesJsonl(traces) {
  return traces.map((trace) => `${JSON.stringify(trace)}
`).join("");
}
function collectLine(line, collector) {
  const direct = parseJsonContainer(line);
  if (direct !== void 0) return collect(direct, collector, 0);
  if (line.startsWith("{")) return 0;
  if (!line.endsWith("}") && !line.endsWith("]")) return 0;
  let attempts = 0;
  for (let index = 1; index < line.length && attempts < MAX_EMBEDDED_ATTEMPTS; index += 1) {
    const char = line[index];
    if (char !== "{" && char !== "[") continue;
    attempts += 1;
    const embedded = parseJsonContainer(line.slice(index));
    if (embedded !== void 0) return collect(embedded, collector, 0);
  }
  return 0;
}
function collect(value, collector, depth) {
  if (depth > MAX_DEPTH2) return 0;
  if (Array.isArray(value)) {
    let found2 = 0;
    for (const item of value) found2 += collect(item, collector, depth + 1);
    return found2;
  }
  if (!isPlainObject(value)) return 0;
  if (own(value, "method") === "tools/call") return record(toTrace(value, collector.stripKeys), collector);
  const type = own(value, "type");
  if (type === "tool_use") {
    return record(
      buildTrace(own(value, "name"), own(value, "input"), optionalId(own(value, "id")), collector.stripKeys),
      collector
    );
  }
  if (type === "function_call") {
    return record(
      buildTrace(
        own(value, "name"),
        parseFunctionArguments(own(value, "arguments")),
        optionalId(own(value, "call_id")),
        collector.stripKeys
      ),
      collector
    );
  }
  let found = 0;
  for (const key of TRANSCRIPT_CONTAINERS) {
    const child2 = own(value, key);
    if (Array.isArray(child2) || isPlainObject(child2)) found += collect(child2, collector, depth + 1);
  }
  for (const key of LOG_WRAPPERS) {
    const raw = own(value, key);
    const child2 = typeof raw === "string" ? parseJsonContainer(raw.trim()) : raw;
    if (Array.isArray(child2) || isPlainObject(child2)) found += collect(child2, collector, depth + 1);
  }
  return found;
}
function record(entry2, collector) {
  if (!entry2) return 0;
  if (collector.dedupe) {
    const signature = stableStringify([entry2.tool, entry2.arguments]);
    if (collector.seen.has(signature)) {
      collector.duplicatesRemoved += 1;
      return 1;
    }
    collector.seen.add(signature);
  }
  collector.traces.push(entry2);
  return 1;
}
function optionalId(id) {
  if (typeof id === "string") return id;
  if (typeof id === "number" && Number.isFinite(id)) return String(id);
  return void 0;
}
function parseFunctionArguments(raw) {
  if (typeof raw !== "string") return raw;
  if (raw.trim().length === 0) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
function toTrace(message, stripKeys) {
  const params = own(message, "params");
  if (!isPlainObject(params)) return void 0;
  const id = own(message, "id");
  let traceId;
  if (typeof id === "string") traceId = id;
  else if (typeof id === "number" && Number.isFinite(id)) traceId = String(id);
  else if (id !== void 0 && id !== null) return void 0;
  return buildTrace(own(params, "name"), own(params, "arguments"), traceId, stripKeys);
}
function buildTrace(name, rawArgs, traceId, stripKeys) {
  if (typeof name !== "string" || name.length === 0) return void 0;
  const args = rawArgs === void 0 ? {} : rawArgs;
  if (!isPlainObject(args)) return void 0;
  let cloned;
  try {
    cloned = cloneObject(args, stripKeys, 0);
  } catch (error) {
    if (error instanceof TooDeepError) return void 0;
    throw error;
  }
  const entry2 = { tool: name, arguments: cloned };
  if (traceId !== void 0) entry2.id = traceId;
  return entry2;
}
var TooDeepError = class extends Error {
};
function cloneObject(value, stripKeys, depth) {
  if (depth > MAX_DEPTH2) throw new TooDeepError();
  const cloned = /* @__PURE__ */ Object.create(null);
  for (const key of Object.keys(value)) {
    Object.defineProperty(cloned, key, {
      value: shouldRedact(key, stripKeys) ? REDACTED_VALUE : cloneValue(value[key], stripKeys, depth + 1),
      enumerable: true,
      writable: true,
      configurable: true
    });
  }
  return cloned;
}
function cloneValue(value, stripKeys, depth) {
  if (Array.isArray(value)) {
    if (depth > MAX_DEPTH2) throw new TooDeepError();
    return value.map((item) => cloneValue(item, stripKeys, depth + 1));
  }
  if (isPlainObject(value)) return cloneObject(value, stripKeys, depth);
  return value;
}
function shouldRedact(key, stripKeys) {
  if (stripKeys.length === 0) return false;
  const lower = key.toLowerCase();
  const segments = keySegments(key);
  return stripKeys.some((needle) => lower === needle || segments.includes(needle));
}
function keySegments(key) {
  return key.replace(new RegExp("([\\p{Ll}\\p{N}])(\\p{Lu})", "gu"), "$1_$2").replace(new RegExp("(\\p{Lu})(\\p{Lu}\\p{Ll})", "gu"), "$1_$2").split(/[^\p{L}\p{N}]+/u).filter((segment) => segment.length > 0).map((segment) => segment.toLowerCase());
}
function parseJsonContainer(text) {
  if (!text.startsWith("{") && !text.startsWith("[")) return void 0;
  try {
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) || isPlainObject(parsed) ? parsed : void 0;
  } catch {
    return void 0;
  }
}
function own(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key) ? value[key] : void 0;
}
function isPlainObject(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
function cannotRead(path, error) {
  const message = error instanceof Error ? error.message : String(error);
  return new ExtractError(`Cannot read ${path}: ${message}`);
}
function tooLarge(path, maxBytes) {
  return new ExtractError(`${path}: file exceeds the ${maxBytes}-byte log size limit.`);
}

// src/git.ts
import { execFileSync } from "node:child_process";
var GIT_MAX_BYTES = 20 * 1024 * 1024;
var REF_PATTERN = /^[A-Za-z0-9._/~^@-]+$/;
var GitRefError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "GitRefError";
  }
};
function parseAgainstSpec(spec, defaultPath) {
  if (typeof spec !== "string" || spec.length === 0) {
    throw new GitRefError("Git baseline spec is empty.");
  }
  if (spec.includes("\0")) {
    throw new GitRefError("Git baseline spec must not contain null bytes.");
  }
  const colon = spec.indexOf(":");
  let ref;
  let path;
  if (colon === -1) {
    ref = spec;
    path = defaultPath;
  } else {
    ref = spec.slice(0, colon);
    path = spec.slice(colon + 1);
  }
  validateRef(ref);
  if (path === void 0 || path.length === 0) {
    throw new GitRefError(
      `Git baseline spec "${spec}" has no file path. Use <ref>:<path> or pass a default path such as "mcp-tools.json".`
    );
  }
  validateRepoPath(path);
  return { ref, path };
}
function readFileFromGitRef(spec, options) {
  const parsed = parseAgainstSpec(spec, options?.defaultPath);
  const maxBytes = options?.maxBytes ?? GIT_MAX_BYTES;
  if (!Number.isFinite(maxBytes) || maxBytes <= 0) {
    throw new GitRefError("maxBytes must be a positive number.");
  }
  const cwd = options?.cwd;
  const commitSha = resolveCommitSha(parsed.ref, cwd);
  const content = showFileAtCommit(commitSha, parsed.path, cwd, maxBytes);
  return { ref: parsed.ref, path: parsed.path, content, commitSha };
}
function validateRef(ref) {
  if (ref.length === 0) {
    throw new GitRefError("Git ref is empty.");
  }
  if (ref.startsWith("-")) {
    throw new GitRefError(`Git ref "${ref}" must not start with "-".`);
  }
  if (ref.includes("..")) {
    throw new GitRefError(`Git ref "${ref}" must not contain "..".`);
  }
  if (!REF_PATTERN.test(ref)) {
    throw new GitRefError(
      `Git ref "${ref}" contains characters outside [A-Za-z0-9._/~^@-]. Whitespace and shell metacharacters are rejected.`
    );
  }
}
function validateRepoPath(path) {
  if (/[\u0000-\u001f\u007f]/.test(path)) {
    throw new GitRefError("Git file path must not contain ASCII control characters.");
  }
  if (path.includes("\\")) {
    throw new GitRefError(
      `Git file path "${path}" must use POSIX separators ("/"), not backslashes.`
    );
  }
  if (path.startsWith("/") || /^[A-Za-z]:/.test(path)) {
    throw new GitRefError(`Git file path "${path}" must be repository-relative, not absolute.`);
  }
  const segments = path.split("/");
  if (segments.some((segment) => segment.length === 0 || segment === "." || segment === "..")) {
    throw new GitRefError(
      `Git file path "${path}" must not contain empty, ".", or ".." segments.`
    );
  }
}
function resolveCommitSha(ref, cwd) {
  const output = runGit(["rev-parse", "--verify", `${ref}^{commit}`], cwd, 64 * 1024);
  const sha = output.trim();
  if (!/^[0-9a-f]{40,64}$/i.test(sha)) {
    throw new GitRefError(`git rev-parse returned an unexpected commit id for ref "${ref}".`);
  }
  return sha.toLowerCase();
}
function showFileAtCommit(commitSha, path, cwd, maxBytes) {
  try {
    return runGit(["show", `${commitSha}:${path}`], cwd, maxBytes);
  } catch (error) {
    if (error instanceof GitRefError) {
      if (/ENOBUFS|maxBuffer|stdout maxBuffer/i.test(error.message)) {
        throw new GitRefError(
          `File "${path}" at commit ${commitSha} exceeds the ${maxBytes}-byte limit.`
        );
      }
      if (/does not exist|exists on disk, but not in|path .* does not exist|bad object|invalid object/i.test(
        error.message
      )) {
        throw new GitRefError(
          `File "${path}" was not found at commit ${commitSha}. Check the path in the --against spec.`
        );
      }
      throw error;
    }
    throw error;
  }
}
function runGit(args, cwd, maxBuffer) {
  try {
    const options = {
      encoding: "utf8",
      maxBuffer,
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true
    };
    if (cwd !== void 0) options.cwd = cwd;
    return execFileSync("git", args, options);
  } catch (error) {
    throw wrapGitError(error, args, cwd);
  }
}
function wrapGitError(error, args, cwd) {
  const err = error;
  const stderr = bufferToString(err.stderr).trim();
  const stdout = bufferToString(err.stdout).trim();
  const detail = stderr || stdout || err.message || String(error);
  const where = cwd ? ` (cwd ${cwd})` : "";
  if (err.code === "ENOENT" || err.errno === "ENOENT") {
    return new GitRefError(
      `git is not installed or not on PATH${where}. Install Git and retry the --against baseline.`
    );
  }
  if (err.code === "ENOBUFS" || /maxBuffer/i.test(String(err.message))) {
    return new GitRefError(`git ${args.join(" ")} output exceeded the configured size limit.`);
  }
  if (args[0] === "rev-parse") {
    return new GitRefError(
      `Git ref was not found${where}: ${detail}. Check that the ref exists in this repository.`
    );
  }
  if (args[0] === "show") {
    return new GitRefError(`Could not read file from git${where}: ${detail}`);
  }
  return new GitRefError(`git ${args.join(" ")} failed${where}: ${detail}`);
}
function bufferToString(value) {
  if (value === void 0) return "";
  return typeof value === "string" ? value : value.toString("utf8");
}

// src/host.ts
var HOST_IDS = ["claude-code", "cursor", "vscode", "raw"];
var CLAUDE_CODE_NAME_LIMIT = 128;
var CURSOR_NAME_WARNING_BUDGET = 60;
var VSCODE_NAME_BUDGET = 64;
var HostCatalogError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "HostCatalogError";
  }
};
function assembleHostCatalog(input) {
  if (!isHostId(input.host)) {
    throw new HostCatalogError(`Unknown host "${String(input.host)}".`);
  }
  if (typeof input.serverKey !== "string") {
    throw new HostCatalogError("serverKey must be a string.");
  }
  if (!Array.isArray(input.tools)) {
    throw new HostCatalogError("tools must be an array.");
  }
  const findings = [];
  const survivors = [];
  for (const tool of input.tools) {
    assertTool(tool);
    const assembledName = rewriteName(input.host, input.serverKey, tool.name);
    const assembled = copyTool(tool, assembledName);
    if (input.host !== "raw") {
      const sanitizerPath = sanitizerSchemaPath(tool);
      if (sanitizerPath) {
        findings.push(sanitizerFinding(input.host, tool.name, assembledName, sanitizerPath));
      }
    }
    if (input.host === "claude-code" && assembledName.length > CLAUDE_CODE_NAME_LIMIT) {
      findings.push({
        severity: "breaking",
        code: "HOST_TOOL_DROPPED",
        tool: tool.name,
        path: `/tools/${tool.name}`,
        message: `Claude Code omits "${assembledName}" because the assembled name is ${assembledName.length} characters and the documented limit is ${CLAUDE_CODE_NAME_LIMIT}.`,
        fix: "Shorten the tool name or the MCP server key so mcp__<server>__<tool> stays within 128 characters."
      });
      continue;
    }
    if (input.host === "cursor") {
      const combined = input.serverKey.length + assembledName.length;
      if (combined > CURSOR_NAME_WARNING_BUDGET) {
        findings.push({
          severity: "review",
          code: "HOST_NAME_BUDGET",
          tool: tool.name,
          path: `/tools/${tool.name}`,
          message: `Cursor combined server key plus tool name is ${combined} characters, over the ${CURSOR_NAME_WARNING_BUDGET}-character warning budget used by this checker. The assembled catalog keeps "${assembledName}"; this module does not emulate Cursor truncation.`,
          fix: "Shorten the tool name or the MCP server key so server key length plus tool name length stays within 60 characters."
        });
      }
    }
    if (input.host === "vscode" && assembledName.length > VSCODE_NAME_BUDGET) {
      findings.push({
        severity: "review",
        code: "HOST_NAME_BUDGET",
        tool: tool.name,
        path: `/tools/${tool.name}`,
        message: `VS Code rewritten tool name "${assembledName}" is ${assembledName.length} characters, over the ${VSCODE_NAME_BUDGET}-character budget. This checker does not slice the name or build the mcp_ prefix.`,
        fix: "Shorten the tool name so the rewritten name stays within 64 characters."
      });
    }
    survivors.push({ original: tool, assembled });
  }
  return {
    tools: resolveCollisions(survivors, findings),
    findings
  };
}
function loadHostCatalogFromUnknown(value, source) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new HostCatalogError(`${source}: expected { host, serverKey, tools }.`);
  }
  const record2 = value;
  if (!isHostId(record2.host)) {
    throw new HostCatalogError(
      `${source}: host must be one of ${HOST_IDS.join(", ")}.`
    );
  }
  if (typeof record2.serverKey !== "string") {
    throw new HostCatalogError(`${source}: serverKey must be a string.`);
  }
  if (!Array.isArray(record2.tools)) {
    throw new HostCatalogError(`${source}: tools must be an array.`);
  }
  const tools = record2.tools.map((entry2, index) => {
    if (!entry2 || typeof entry2 !== "object" || Array.isArray(entry2)) {
      throw new HostCatalogError(`${source}: tools[${index}] is not an object.`);
    }
    const name = entry2.name;
    if (typeof name !== "string" || name.length === 0) {
      throw new HostCatalogError(`${source}: tools[${index}] is missing a name.`);
    }
    return entry2;
  });
  return { host: record2.host, serverKey: record2.serverKey, tools };
}
function resolveCollisions(survivors, findings) {
  const groups = /* @__PURE__ */ new Map();
  for (const item of survivors) {
    const list = groups.get(item.assembled.name);
    if (list) list.push(item);
    else groups.set(item.assembled.name, [item]);
  }
  const kept = /* @__PURE__ */ new Set();
  for (const [assembledName, group] of groups) {
    const first = group[0];
    if (!first) continue;
    kept.add(first);
    if (group.length === 1) continue;
    const originals = group.map((item) => `"${item.original.name}"`).join(", ");
    findings.push({
      severity: "breaking",
      code: "HOST_NAME_COLLISION",
      tool: first.original.name,
      path: `/tools/${first.original.name}`,
      message: `Tools ${originals} assemble to the same host name "${assembledName}". Later tools are omitted from the assembled catalog.`,
      fix: "Rename the colliding tools so each host-visible name is unique after the documented rewrite."
    });
  }
  return survivors.filter((item) => kept.has(item)).map((item) => item.assembled);
}
function rewriteName(host, serverKey, toolName) {
  switch (host) {
    case "claude-code":
      return `mcp__${sanitizeClaudeServerKey(serverKey)}__${toolName}`;
    case "cursor":
    case "vscode":
      return toolName.replaceAll(".", "_");
    case "raw":
      return toolName;
  }
}
function sanitizeClaudeServerKey(serverKey) {
  return serverKey.replaceAll(/[^A-Za-z0-9_-]/g, "_");
}
function copyTool(tool, name) {
  return { ...tool, name };
}
function diffHostCatalogFindings(baseline, candidate) {
  const baselineKeys = new Set(baseline.findings.map(hostFindingKey));
  const candidateKeys = new Set(candidate.findings.map(hostFindingKey));
  return {
    baselineOnly: baseline.findings.filter((finding) => !candidateKeys.has(hostFindingKey(finding))),
    candidateOnly: candidate.findings.filter((finding) => !baselineKeys.has(hostFindingKey(finding))),
    shared: baseline.findings.filter((finding) => candidateKeys.has(hostFindingKey(finding)))
  };
}
function hostFindingKey(finding) {
  return `${finding.code}\0${finding.tool ?? ""}\0${finding.path}\0${finding.message}`;
}
function sanitizerSchemaPath(tool) {
  if (schemaHasRefOrDefs(tool.inputSchema)) return `/tools/${tool.name}/inputSchema`;
  if (schemaHasRefOrDefs(tool.outputSchema)) return `/tools/${tool.name}/outputSchema`;
  return void 0;
}
function schemaHasRefOrDefs(schema) {
  if (schema === void 0 || typeof schema === "boolean") return false;
  return valueHasRefOrDefs(schema);
}
function valueHasRefOrDefs(value) {
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some(valueHasRefOrDefs);
  const record2 = value;
  if (Object.prototype.hasOwnProperty.call(record2, "$ref") || Object.prototype.hasOwnProperty.call(record2, "$defs") || Object.prototype.hasOwnProperty.call(record2, "definitions")) {
    return true;
  }
  return Object.values(record2).some(valueHasRefOrDefs);
}
function sanitizerFinding(host, originalName, assembledName, path) {
  return {
    severity: "review",
    code: "HOST_SANITIZER_UNPROVEN",
    tool: originalName,
    path,
    message: `Tool "${assembledName}" on host "${host}" has $ref, $defs, or definitions. This checker does not rewrite schemas and cannot prove whether the host strips those keywords.`,
    fix: "Inline $defs/$ref/definitions on the server, or review the schema the named host actually presents."
  };
}
function assertTool(tool) {
  if (!tool || typeof tool !== "object" || typeof tool.name !== "string" || tool.name.length === 0) {
    throw new HostCatalogError("Each tool must be an object with a non-empty name.");
  }
}
function isHostId(value) {
  return typeof value === "string" && HOST_IDS.includes(value);
}

// src/client-config.ts
import { existsSync as existsSync2, readFileSync as readFileSync2, statSync as statSync2 } from "node:fs";
import { basename, dirname as dirname2, join as join2, resolve as resolve2, sep } from "node:path";
import { homedir } from "node:os";
var PROJECT_CONFIG_FILES = [".mcp.json", ".cursor/mcp.json", ".vscode/mcp.json"];
var MAX_CONFIG_BYTES = 1048576;
var VARIABLE = /\$\{([^}]*)\}/g;
var ClientConfigError = class extends Error {
};
function findClientConfig(dir) {
  return PROJECT_CONFIG_FILES.map((file) => join2(dir, file)).find((path) => existsSync2(path));
}
function loadClientConfig(path) {
  const absolute = resolve2(path);
  let parsed;
  try {
    if (statSync2(absolute).size > MAX_CONFIG_BYTES) throw new ClientConfigError(`${path} is larger than 1 MiB.`);
    parsed = JSON.parse(stripJsonComments(readFileSync2(absolute, "utf8")));
  } catch (error) {
    if (error instanceof ClientConfigError) throw error;
    throw new ClientConfigError(`Cannot read ${path}: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!isRecord9(parsed)) throw new ClientConfigError(`${path} is not a JSON object.`);
  const block = parsed.mcpServers ?? parsed.servers;
  if (block !== void 0 && !isRecord9(block)) throw new ClientConfigError(`${path}: the server list is not an object.`);
  const servers = [];
  for (const [name, raw] of Object.entries(block ?? {})) {
    if (isRecord9(raw) && raw.disabled === true) continue;
    servers.push(readServer(path, name, raw));
  }
  const folder = dirname2(absolute);
  const projectDir = [".cursor", ".vscode"].includes(basename(folder)) ? dirname2(folder) : folder;
  return { path: absolute, projectDir, servers };
}
function readServer(path, name, raw) {
  const fail3 = (why) => {
    throw new ClientConfigError(`${path}: server "${name}" ${why}.`);
  };
  if (!isRecord9(raw)) return fail3("is not an object");
  const server = { name };
  if (typeof raw.url === "string") server.url = raw.url;
  if (typeof raw.command === "string") server.command = raw.command;
  if (!server.url === !server.command) return fail3("needs exactly one of command or url");
  if (typeof raw.cwd === "string") server.cwd = raw.cwd;
  if (raw.args !== void 0) {
    if (!Array.isArray(raw.args) || !raw.args.every((arg) => typeof arg === "string")) return fail3("has args that are not strings");
    server.args = [...raw.args];
  }
  for (const key of ["env", "headers"]) {
    const map = raw[key];
    if (map === void 0) continue;
    if (!isRecord9(map) || !Object.values(map).every((value) => value === null || ["string", "number"].includes(typeof value))) {
      return fail3(`has ${key} values that are not strings`);
    }
    server[key] = Object.fromEntries(
      Object.entries(map).flatMap(([name2, value]) => value === null ? [] : [[name2, String(value)]])
    );
  }
  if (raw.envFile !== void 0) server.unsupported = "uses envFile, which is not supported; list the variables in env";
  return server;
}
function expandVariables(text, env, projectDir, onValue) {
  return text.replace(VARIABLE, (match, body) => {
    if (body === "workspaceFolder") return projectDir;
    if (body === "userHome") return homedir();
    if (body === "workspaceFolderBasename") return basename(projectDir);
    if (body === "pathSeparator" || body === "/") return sep;
    const split = body.indexOf(":-");
    const fallback = split === -1 ? void 0 : body.slice(split + 2);
    let name = split === -1 ? body : body.slice(0, split);
    if (name.startsWith("env:")) name = name.slice(4);
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
      throw new ClientConfigError(`${match} cannot be resolved outside the editor. Use an environment variable.`);
    }
    const value = env[name];
    if (value !== void 0 && value !== "") {
      onValue?.(value);
      return value;
    }
    if (fallback !== void 0) return fallback;
    throw new ClientConfigError(`Environment variable ${name} is not set.`);
  });
}
function stripJsonComments(text) {
  const token = /"(?:\\.|[^"\\])*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
  const uncommented = text.replace(token, (part) => part.startsWith('"') ? part : "");
  return uncommented.replace(/"(?:\\.|[^"\\])*"|,(?=\s*[}\]])/g, (part) => part.startsWith('"') ? part : "");
}
function isRecord9(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

// src/policy.ts
import { lstatSync as lstatSync4, readFileSync as readFileSync3, statSync as statSync3 } from "node:fs";
var POLICY_MAX_BYTES = 1 * 1024 * 1024;
var TOP_LEVEL_KEYS = /* @__PURE__ */ new Set(["version", "failOn", "reportDescriptions", "waivers"]);
var WAIVER_KEYS = /* @__PURE__ */ new Set(["rule", "tool", "path", "owner", "expires", "reason", "adr"]);
var FAIL_ON_VALUES = /* @__PURE__ */ new Set(["breaking", "review", "never"]);
var DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
var ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/;
var DANGEROUS_JSON_KEYS = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]);
var PolicyError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "PolicyError";
  }
};
function loadPolicyFile(path, options) {
  const rejectSymlinks = options?.rejectSymlinks ?? true;
  let lst;
  try {
    lst = lstatSync4(path);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new PolicyError(`Cannot read policy ${path}: ${message}`);
  }
  if (rejectSymlinks && lst.isSymbolicLink()) {
    throw new PolicyError(
      `Policy file ${path} is a symbolic link. Pass rejectSymlinks: false only if you trust the target.`
    );
  }
  let size = lst.size;
  if (lst.isSymbolicLink()) {
    try {
      size = statSync3(path).size;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new PolicyError(`Cannot read policy ${path}: ${message}`);
    }
  } else if (!lst.isFile()) {
    throw new PolicyError(`Policy path ${path} is not a regular file.`);
  }
  if (size > POLICY_MAX_BYTES) {
    throw new PolicyError(
      `Policy file ${path} is ${size} bytes, which exceeds the ${POLICY_MAX_BYTES}-byte (1 MiB) limit.`
    );
  }
  let raw;
  try {
    raw = readFileSync3(path, "utf8");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new PolicyError(`Cannot read policy ${path}: ${message}`);
  }
  if (Buffer.byteLength(raw, "utf8") > POLICY_MAX_BYTES) {
    throw new PolicyError(
      `Policy file ${path} exceeds the ${POLICY_MAX_BYTES}-byte (1 MiB) limit.`
    );
  }
  return parsePolicyJson(raw, path);
}
function applyPolicy(result, policy, now = /* @__PURE__ */ new Date()) {
  const waivers = policy.waivers ?? [];
  const expiredWaivers = [];
  const activeWaivers = [];
  for (const waiver of waivers) {
    if (isWaiverExpired(waiver, now)) {
      expiredWaivers.push(waiver);
    } else {
      activeWaivers.push(waiver);
    }
  }
  const waived = [];
  const remaining = [];
  for (const finding of result.findings) {
    const waiver = activeWaivers.find((entry2) => waiverMatchesFinding(entry2, finding));
    if (waiver) {
      waived.push({
        finding: { ...finding, waivedBy: waiver.owner },
        waiver
      });
    } else {
      remaining.push(finding);
    }
  }
  for (const waiver of expiredWaivers) {
    remaining.push(expiredWaiverFinding(waiver));
  }
  return {
    ...result,
    findings: remaining,
    waived,
    expiredWaivers
  };
}
function parsePolicyJson(raw, source) {
  const text = raw.charCodeAt(0) === 65279 ? raw.slice(1) : raw;
  let parsed;
  try {
    parsed = JSON.parse(text, reviveSafeJson);
  } catch (error) {
    if (error instanceof PolicyError) throw error;
    throw new PolicyError(`${source}: file is not valid JSON.`);
  }
  return validatePolicy(parsed, source);
}
function reviveSafeJson(key, value) {
  if (DANGEROUS_JSON_KEYS.has(key)) {
    throw new PolicyError(`Policy JSON contains a forbidden key "${key}".`);
  }
  return value;
}
function validatePolicy(value, source) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new PolicyError(`${source}: policy must be a JSON object.`);
  }
  const record2 = value;
  rejectUnknownKeys(record2, TOP_LEVEL_KEYS, source);
  if (record2.version !== 1) {
    throw new PolicyError(`${source}: "version" must be 1.`);
  }
  const policy = { version: 1 };
  if (record2.failOn !== void 0) {
    if (typeof record2.failOn !== "string" || !FAIL_ON_VALUES.has(record2.failOn)) {
      throw new PolicyError(`${source}: "failOn" must be "breaking", "review", or "never".`);
    }
    policy.failOn = record2.failOn;
  }
  if (record2.reportDescriptions !== void 0) {
    if (typeof record2.reportDescriptions !== "boolean") {
      throw new PolicyError(`${source}: "reportDescriptions" must be a boolean.`);
    }
    policy.reportDescriptions = record2.reportDescriptions;
  }
  if (record2.waivers !== void 0) {
    if (!Array.isArray(record2.waivers)) {
      throw new PolicyError(`${source}: "waivers" must be an array.`);
    }
    policy.waivers = record2.waivers.map(
      (entry2, index) => validateWaiver(entry2, `${source}: waivers[${index}]`)
    );
  }
  return policy;
}
function validateWaiver(value, source) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new PolicyError(`${source} must be an object.`);
  }
  const record2 = value;
  rejectUnknownKeys(record2, WAIVER_KEYS, source);
  const rule = requireNonEmptyString(record2.rule, `${source}.rule`);
  if (rule === "*") {
    throw new PolicyError(
      `${source}.rule must name a specific finding code. Wildcard "*" is not allowed.`
    );
  }
  const waiver = {
    rule,
    owner: requireNonEmptyString(record2.owner, `${source}.owner`),
    expires: validateExpires(record2.expires, `${source}.expires`),
    reason: requireNonEmptyString(record2.reason, `${source}.reason`)
  };
  if (record2.tool !== void 0) {
    waiver.tool = requireNonEmptyString(record2.tool, `${source}.tool`);
  }
  if (record2.path !== void 0) {
    waiver.path = requireNonEmptyString(record2.path, `${source}.path`);
  }
  if (record2.adr !== void 0) {
    waiver.adr = validateAdr(record2.adr, `${source}.adr`);
  }
  return waiver;
}
function rejectUnknownKeys(record2, allowed, source) {
  for (const key of Object.keys(record2)) {
    if (!allowed.has(key)) {
      throw new PolicyError(`${source}: unknown key "${key}".`);
    }
  }
}
function requireNonEmptyString(value, source) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new PolicyError(`${source} must be a non-empty string.`);
  }
  return value;
}
function validateExpires(value, source) {
  if (typeof value !== "string" || value.length === 0) {
    throw new PolicyError(`${source} must be an ISO date (YYYY-MM-DD) or a full ISO timestamp.`);
  }
  if (DATE_ONLY.test(value)) {
    if (!isValidDateOnly(value)) {
      throw new PolicyError(`${source} is not a valid calendar date.`);
    }
    return value;
  }
  if (ISO_TIMESTAMP.test(value)) {
    const parsed = Date.parse(value);
    if (Number.isNaN(parsed)) {
      throw new PolicyError(`${source} is not a valid ISO timestamp.`);
    }
    const datePart = value.slice(0, 10);
    if (!isValidDateOnly(datePart)) {
      throw new PolicyError(`${source} is not a valid calendar date.`);
    }
    return value;
  }
  throw new PolicyError(`${source} must be an ISO date (YYYY-MM-DD) or a full ISO timestamp.`);
}
function isValidDateOnly(value) {
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}
function validateAdr(value, source) {
  const adr = requireNonEmptyString(value, source);
  if (/^https?:\/\//i.test(adr)) {
    try {
      const url = new URL(adr);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        throw new PolicyError(`${source} must be an http(s) URL or a relative document path.`);
      }
    } catch (error) {
      if (error instanceof PolicyError) throw error;
      throw new PolicyError(`${source} must be a valid http(s) URL.`);
    }
    return adr;
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(adr)) {
    throw new PolicyError(`${source} must be an http(s) URL or a relative document path.`);
  }
  if (adr.startsWith("/") || adr.startsWith("\\") || /^[A-Za-z]:[\\/]/.test(adr)) {
    throw new PolicyError(`${source} must be an http(s) URL or a relative document path.`);
  }
  const segments = adr.split(/[\\/]/);
  if (segments.some((segment) => segment === ".." || segment === ".")) {
    throw new PolicyError(`${source} must not contain "." or ".." path segments.`);
  }
  if (adr.includes("\0")) {
    throw new PolicyError(`${source} must not contain null bytes.`);
  }
  return adr;
}
function isWaiverExpired(waiver, now) {
  return expiryInstant(waiver.expires).getTime() < now.getTime();
}
function expiryInstant(expires) {
  if (DATE_ONLY.test(expires)) {
    const year = Number(expires.slice(0, 4));
    const month = Number(expires.slice(5, 7));
    const day = Number(expires.slice(8, 10));
    return new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
  }
  return new Date(expires);
}
function waiverMatchesFinding(waiver, finding) {
  if (waiver.rule !== finding.code) return false;
  if (waiver.tool !== void 0 && waiver.tool !== finding.tool) return false;
  if (waiver.path !== void 0 && !pathMatches(waiver.path, finding.path)) return false;
  return true;
}
function pathMatches(waiverPath, findingPath) {
  if (findingPath === waiverPath) return true;
  const prefix = waiverPath.endsWith("/") ? waiverPath : `${waiverPath}/`;
  return findingPath.startsWith(prefix);
}
function expiredWaiverFinding(waiver) {
  const finding = {
    severity: "breaking",
    code: "WAIVER_EXPIRED",
    path: `/policy/waivers/${waiver.rule}`,
    message: `Waiver for rule "${waiver.rule}" owned by ${waiver.owner} expired on ${waiver.expires}. Renew or remove it so CI fails closed.`,
    proof: "proven",
    fix: "Renew the waiver with a future expires date, or remove it and fix the underlying finding."
  };
  if (waiver.tool !== void 0) finding.tool = waiver.tool;
  return finding;
}

// src/report.ts
var DEFAULT_SARIF_ARTIFACT = "mcp-tools.json";
var REPORT_SCHEMA_VERSION = "mcp-catalog-compat.report.v1";
var WITNESS_CHAR_CAP = 240;
function formatText(result) {
  const breaking = count(result.findings, "breaking");
  const review = count(result.findings, "review");
  const compatible = count(result.findings, "compatible");
  const waived = result.waived ?? [];
  const expiredWaivers = result.expiredWaivers ?? [];
  const summaryParts = [`${breaking} breaking`, `${review} review`, `${compatible} compatible`];
  if (waived.length > 0) summaryParts.push(`${waived.length} waived`);
  const lines = [
    `mcp-catalog-compat  ${result.baselineTools} baseline tools, ${result.candidateTools} candidate tools`,
    summaryParts.join(", ")
  ];
  if (expiredWaivers.length > 0) {
    lines.push(`expired waivers: ${expiredWaivers.length}`);
  }
  lines.push("");
  const ordered = [...result.findings].sort(bySeverity);
  if (ordered.length === 0) {
    lines.push("No differences.");
  } else {
    for (const finding of ordered) {
      appendTextFinding(lines, finding);
    }
  }
  if (waived.length > 0) {
    lines.push("");
    lines.push("Waived:");
    for (const entry2 of waived) {
      const owner = entry2.waiver.owner;
      appendTextFinding(lines, entry2.finding, owner ? ` waivedBy ${owner}` : "");
    }
  }
  if (expiredWaivers.length > 0) {
    lines.push("");
    lines.push("Expired waivers:");
    for (const waiver of expiredWaivers) {
      lines.push(`  ${formatWaiverSummary(waiver)}`);
    }
  }
  return lines.join("\n");
}
function formatJson(result) {
  const summary = {
    breaking: count(result.findings, "breaking"),
    review: count(result.findings, "review"),
    compatible: count(result.findings, "compatible"),
    waived: result.waived?.length ?? 0,
    expiredWaivers: result.expiredWaivers?.length ?? 0
  };
  const payload = {
    schemaVersion: REPORT_SCHEMA_VERSION,
    baselineTools: result.baselineTools,
    candidateTools: result.candidateTools,
    summary,
    findings: result.findings
  };
  if (result.waived !== void 0) payload.waived = result.waived;
  if (result.expiredWaivers !== void 0) payload.expiredWaivers = result.expiredWaivers;
  return `${JSON.stringify(payload, null, 2)}
`;
}
function formatMarkdown(result) {
  const breaking = count(result.findings, "breaking");
  const review = count(result.findings, "review");
  const compatible = count(result.findings, "compatible");
  const waived = result.waived ?? [];
  const expiredWaivers = result.expiredWaivers ?? [];
  const summaryParts = [`${breaking} breaking`, `${review} review`, `${compatible} compatible`];
  if (waived.length > 0) summaryParts.push(`${waived.length} waived`);
  const lines = [
    `**mcp-catalog-compat** \u2014 ${result.baselineTools} baseline tools, ${result.candidateTools} candidate tools`,
    "",
    summaryParts.join(", "),
    ""
  ];
  if (expiredWaivers.length > 0) {
    lines.push(`Expired waivers: ${expiredWaivers.length}`);
    lines.push("");
  }
  const ordered = [...result.findings].sort(bySeverity);
  if (ordered.length === 0) {
    lines.push("No differences.");
  } else {
    lines.push("| Severity | Code | Tool | Path | Message | Fix | Witness |");
    lines.push("| --- | --- | --- | --- | --- | --- | --- |");
    for (const finding of ordered) {
      lines.push(markdownFindingRow(finding));
    }
    const witnessed = ordered.filter(
      (finding) => finding.severity === "breaking" && finding.witness !== void 0 && finding.witnessCertified === true
    );
    if (witnessed.length > 0) {
      lines.push("");
      lines.push("### Witness payloads");
      lines.push("");
      for (const finding of witnessed) {
        const label = [finding.code, finding.tool, finding.path].filter(Boolean).join(" ");
        lines.push(`**${markdownCell(label)}**`);
        lines.push("");
        lines.push("```json");
        lines.push(escapeMarkdownFence(witnessJson(finding.witness)));
        lines.push("```");
        lines.push("");
      }
    }
  }
  if (waived.length > 0) {
    lines.push("");
    lines.push("<details>");
    lines.push(`<summary>Waived findings (${waived.length})</summary>`);
    lines.push("");
    lines.push("| Severity | Code | Tool | Path | Message | Waiver |");
    lines.push("| --- | --- | --- | --- | --- | --- |");
    for (const entry2 of waived) {
      const finding = entry2.finding;
      lines.push(
        `| ${markdownCell(finding.severity)} | ${markdownCell(finding.code)} | ${markdownCell(finding.tool ?? "")} | ${markdownCell(finding.path)} | ${markdownCell(finding.message)} | ${markdownCell(formatWaiverSummary(entry2.waiver))} |`
      );
    }
    lines.push("");
    lines.push("</details>");
  }
  return lines.join("\n");
}
function formatSarif(result, baselinePath) {
  const artifact = artifactUri(baselinePath && baselinePath.length > 0 ? baselinePath : DEFAULT_SARIF_ARTIFACT);
  const ordered = [...result.findings].sort(bySeverity);
  const rules = sarifRules(ordered);
  const document = {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [
      {
        tool: {
          driver: {
            name: "mcp-catalog-compat",
            informationUri: "https://github.com/MiracAkdag/mcp-compat",
            rules
          }
        },
        results: ordered.map((finding) => sarifResult(finding, artifact))
      }
    ]
  };
  return `${JSON.stringify(document, null, 2)}
`;
}
function appendTextFinding(lines, finding, suffix = "") {
  const tool = finding.tool ? ` ${finding.tool}` : "";
  lines.push(`${finding.severity.toUpperCase()} ${finding.code}${tool} ${finding.path}${suffix}`);
  lines.push(`  ${finding.message}`);
  const witnessLine = formatWitnessLine(finding);
  if (witnessLine) lines.push(witnessLine);
  if (finding.proof) lines.push(`  proof: ${finding.proof}`);
  if (finding.fix) lines.push(`  fix: ${finding.fix}`);
}
function formatWitnessLine(finding) {
  if (finding.witness === void 0) return void 0;
  const json = capText(witnessJson(finding.witness), WITNESS_CHAR_CAP);
  const label = finding.witnessCertified === true ? "witness (certified)" : "witness";
  return `  ${label}: ${json}`;
}
function markdownFindingRow(finding) {
  const witness = finding.witness === void 0 ? "" : markdownCell(capText(witnessJson(finding.witness), WITNESS_CHAR_CAP));
  return `| ${markdownCell(finding.severity)} | ${markdownCell(finding.code)} | ${markdownCell(finding.tool ?? "")} | ${markdownCell(finding.path)} | ${markdownCell(finding.message)} | ${markdownCell(finding.fix ?? "")} | ${witness} |`;
}
function formatWaiverSummary(waiver) {
  const parts = [waiver.rule];
  if (waiver.tool) parts.push(waiver.tool);
  if (waiver.path) parts.push(waiver.path);
  parts.push(`owner=${waiver.owner}`, `expires=${waiver.expires}`, waiver.reason);
  return parts.join(" ");
}
function witnessJson(value) {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}
function capText(value, max) {
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1)}\u2026`;
}
function count(findings, severity) {
  return findings.filter((finding) => finding.severity === severity).length;
}
function bySeverity(a, b) {
  return rank(a.severity) - rank(b.severity);
}
function rank(severity) {
  if (severity === "breaking") return 0;
  if (severity === "review") return 1;
  return 2;
}
function markdownCell(value) {
  return value.replaceAll("\\", "\\\\").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("|", "\\|").replaceAll("[", "\\[").replaceAll("]", "\\]").replaceAll("`", "\\`").replaceAll("@", "@\u200B").replaceAll("\r\n", " ").replaceAll("\n", " ").replaceAll("\r", " ");
}
function escapeMarkdownFence(value) {
  return value.replaceAll("```", "'''");
}
function artifactUri(path) {
  return path.replaceAll("\\", "/");
}
function sarifLevel(severity) {
  if (severity === "breaking") return "error";
  if (severity === "review") return "warning";
  return "note";
}
function sarifRules(findings) {
  const byId = /* @__PURE__ */ new Map();
  for (const finding of findings) {
    if (!byId.has(finding.code)) byId.set(finding.code, finding);
  }
  return [...byId.values()].sort((a, b) => a.code.localeCompare(b.code)).map((finding) => ({
    id: finding.code,
    shortDescription: { text: finding.code },
    defaultConfiguration: { level: sarifLevel(finding.severity) }
  }));
}
function sarifResult(finding, artifact) {
  const locationName = finding.tool ? `${finding.tool} ${finding.path}` : finding.path;
  const properties = {
    severity: finding.severity,
    path: finding.path
  };
  if (finding.tool !== void 0) properties.tool = finding.tool;
  if (finding.fix !== void 0) properties.fix = finding.fix;
  if (finding.witness !== void 0) properties.witness = finding.witness;
  if (finding.witnessCertified !== void 0) properties.witnessCertified = finding.witnessCertified;
  if (finding.witnessDirection !== void 0) properties.witnessDirection = finding.witnessDirection;
  if (finding.proof !== void 0) properties.proof = finding.proof;
  if (finding.dialect !== void 0) properties.dialect = finding.dialect;
  if (finding.waivedBy !== void 0) properties.waivedBy = finding.waivedBy;
  return {
    ruleId: finding.code,
    level: sarifLevel(finding.severity),
    message: { text: sarifMessage(finding) },
    locations: [
      {
        physicalLocation: {
          artifactLocation: { uri: artifact }
        },
        logicalLocations: [
          {
            fullyQualifiedName: locationName,
            kind: "member"
          }
        ]
      }
    ],
    properties
  };
}
function sarifMessage(finding) {
  const parts = [finding.message, `JSON path: ${finding.path}`];
  if (finding.tool) parts.splice(1, 0, `Tool: ${finding.tool}`);
  if (finding.fix) parts.push(`Fix: ${finding.fix}`);
  if (finding.witness !== void 0) {
    const certified = finding.witnessCertified === true ? "certified " : "";
    parts.push(`Witness (${certified.trim() || "uncertified"}): ${witnessJson(finding.witness)}`);
  }
  return parts.join(" ");
}

// src/replay.ts
import { lstatSync as lstatSync5, readFileSync as readFileSync4, statSync as statSync4 } from "node:fs";
var REPLAY_SCHEMA_VERSION = "mcp-catalog-compat.replay.v1";
var DEFAULT_TRACES_MAX_BYTES = DEFAULT_CATALOG_MAX_BYTES;
var DANGEROUS_JSON_KEYS2 = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]);
var ReplayError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "ReplayError";
  }
};
function loadTracesFile(path, options) {
  const maxBytes = options?.maxBytes ?? DEFAULT_TRACES_MAX_BYTES;
  const rejectSymlinks = options?.rejectSymlinks ?? true;
  let linkStat;
  try {
    linkStat = lstatSync5(path);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new ReplayError(`Cannot read ${path}: ${message}`);
  }
  if (rejectSymlinks && linkStat.isSymbolicLink()) {
    throw new ReplayError(`${path}: refusing to load a symlink.`);
  }
  let sizeStat = linkStat;
  if (linkStat.isSymbolicLink()) {
    try {
      sizeStat = statSync4(path);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new ReplayError(`Cannot read ${path}: ${message}`);
    }
  } else if (!linkStat.isFile()) {
    throw new ReplayError(`${path}: trace path is not a regular file.`);
  }
  if (sizeStat.size > maxBytes) {
    throw new ReplayError(`${path}: file exceeds the ${maxBytes}-byte trace size limit.`);
  }
  let raw;
  try {
    raw = readFileSync4(path, "utf8");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new ReplayError(`Cannot read ${path}: ${message}`);
  }
  if (Buffer.byteLength(raw, "utf8") > maxBytes) {
    throw new ReplayError(`${path}: file exceeds the ${maxBytes}-byte trace size limit.`);
  }
  return parseTraces(raw, path);
}
function replayTraces(tools, traces) {
  const toolMap = indexTools2(tools);
  const validators = /* @__PURE__ */ new Map();
  const outcomes = [];
  const brokenNames = /* @__PURE__ */ new Set();
  const uniqueNames = /* @__PURE__ */ new Set();
  let ok = 0;
  let broken = 0;
  let unvalidated = 0;
  for (const [index, rawTrace] of traces.entries()) {
    const trace = normalizeTrace(rawTrace, `traces[${index}]`);
    uniqueNames.add(trace.tool);
    const outcome = replayOne(trace, toolMap, validators);
    outcomes.push(outcome);
    if (outcome.status === "ok") ok += 1;
    else if (outcome.status === "unvalidated") unvalidated += 1;
    else {
      broken += 1;
      brokenNames.add(trace.tool);
    }
  }
  const brokenTools = [...brokenNames].sort(compareCodeUnits);
  return {
    schemaVersion: REPLAY_SCHEMA_VERSION,
    summary: {
      total: traces.length,
      ok,
      broken,
      unvalidated,
      uniqueTools: uniqueNames.size,
      brokenTools
    },
    outcomes
  };
}
function formatReplayText(result) {
  const { summary } = result;
  const lines = [
    `mcp-catalog-compat replay  ${summary.total} traces, ${summary.uniqueTools} unique tools`,
    `${summary.ok} ok, ${summary.broken} broken, ${summary.unvalidated} unvalidated`
  ];
  if (summary.brokenTools.length > 0) {
    lines.push(`broken tools: ${summary.brokenTools.join(", ")}`);
  }
  lines.push("");
  if (result.outcomes.length === 0) {
    lines.push("No traces.");
    return lines.join("\n");
  }
  const notable = result.outcomes.filter((outcome) => outcome.status !== "ok");
  if (notable.length === 0) {
    lines.push("All recorded calls still match the catalog.");
    return lines.join("\n");
  }
  for (const outcome of notable) {
    const label = outcome.id ? `${outcome.tool} (${outcome.id})` : outcome.tool;
    const code = outcome.code ? ` ${outcome.code}` : "";
    lines.push(`${outcome.status.toUpperCase()}${code} ${label}`);
    if (outcome.reason) lines.push(`  ${outcome.reason}`);
    if (outcome.dialect) lines.push(`  dialect: ${outcome.dialect}`);
  }
  return lines.join("\n");
}
function formatReplayJson(result) {
  return `${JSON.stringify(result, null, 2)}
`;
}
function replayOne(trace, toolMap, validators) {
  const tool = toolMap.get(trace.tool);
  if (!tool) {
    return withTrace(trace, {
      status: "broken",
      code: "TOOL_REMOVED",
      reason: `Tool "${trace.tool}" is not present in the catalog.`
    });
  }
  if (taskSupportOf2(tool) === "required") {
    return withTrace(trace, {
      status: "broken",
      code: "TASK_SUPPORT_REQUIRED",
      reason: `Tool "${trace.tool}" requires task-based execution (execution.taskSupport is "required").`
    });
  }
  if (tool.inputSchema === void 0) {
    return withTrace(trace, { status: "ok" });
  }
  const compiled2 = compiledFor(tool, validators);
  if (!compiled2.validator.ok) {
    return withTrace(trace, {
      status: "unvalidated",
      code: "SCHEMA_UNCOMPILABLE",
      reason: `inputSchema of tool "${trace.tool}" could not be compiled.`,
      dialect: compiled2.dialect
    });
  }
  let valid = false;
  try {
    valid = compiled2.validator.validate(trace.arguments) === true;
  } catch {
    return withTrace(trace, {
      status: "unvalidated",
      code: "SCHEMA_UNCOMPILABLE",
      reason: `inputSchema of tool "${trace.tool}" could not be compiled.`,
      dialect: compiled2.dialect
    });
  }
  if (valid) {
    return withTrace(trace, { status: "ok", dialect: compiled2.dialect });
  }
  return withTrace(trace, {
    status: "broken",
    code: "INVALID_ARGUMENTS",
    reason: invalidArgumentsReason(trace.tool, tool.inputSchema, trace.arguments),
    dialect: compiled2.dialect
  });
}
function compiledFor(tool, validators) {
  const cached = validators.get(tool.name);
  if (cached) return cached;
  const schema = tool.inputSchema;
  const dialect = detectDialect(schema);
  const compiled2 = {
    dialect,
    validator: createValidator(schema, dialect)
  };
  validators.set(tool.name, compiled2);
  return compiled2;
}
function indexTools2(tools) {
  const map = /* @__PURE__ */ new Map();
  for (const [index, tool] of tools.entries()) {
    if (!tool || typeof tool !== "object" || Array.isArray(tool)) {
      throw new ReplayError(`tools[${index}] is not an object.`);
    }
    if (typeof tool.name !== "string" || tool.name.length === 0) {
      throw new ReplayError(`tools[${index}] is missing a name.`);
    }
    if (map.has(tool.name)) {
      throw new ReplayError(`Duplicate tool name "${tool.name}".`);
    }
    map.set(tool.name, tool);
  }
  return map;
}
function taskSupportOf2(tool) {
  const execution = tool.execution;
  if (!execution || typeof execution !== "object" || Array.isArray(execution)) return void 0;
  const support = execution.taskSupport;
  return typeof support === "string" ? support : void 0;
}
function invalidArgumentsReason(tool, schema, args) {
  if (schema && typeof schema === "object" && !Array.isArray(schema)) {
    const required = schema.required;
    if (Array.isArray(required)) {
      const missing = required.filter(
        (key) => typeof key === "string" && !Object.prototype.hasOwnProperty.call(args, key)
      );
      if (missing.length === 1) {
        return `Tool "${tool}" arguments are missing required property "${missing[0]}".`;
      }
      if (missing.length > 1) {
        return `Tool "${tool}" arguments are missing required properties ${missing.map((key) => `"${key}"`).join(", ")}.`;
      }
    }
  }
  return `Tool "${tool}" arguments do not match inputSchema.`;
}
function parseTraces(raw, source) {
  const text = raw.charCodeAt(0) === 65279 ? raw.slice(1) : raw;
  if (text.trim().length === 0) return [];
  try {
    const parsed = JSON.parse(text, reviveSafeJson2);
    return tracesFromUnknown(parsed, source);
  } catch (error) {
    if (error instanceof ReplayError) throw error;
    return tracesFromJsonl(text, source);
  }
}
function tracesFromUnknown(value, source) {
  if (Array.isArray(value)) {
    return value.map((entry2, index) => normalizeTrace(entry2, `${source}: traces[${index}]`));
  }
  if (isPlainObject2(value) && Object.prototype.hasOwnProperty.call(value, "traces")) {
    if (!Array.isArray(value.traces)) {
      throw new ReplayError(`${source}: "traces" must be an array.`);
    }
    return value.traces.map((entry2, index) => normalizeTrace(entry2, `${source}: traces[${index}]`));
  }
  if (isPlainObject2(value) && Object.prototype.hasOwnProperty.call(value, "tool")) {
    return [normalizeTrace(value, `${source}: trace`)];
  }
  throw new ReplayError(
    `${source}: expected a JSON array of traces, { "traces": [...] }, or JSONL with one trace object per line.`
  );
}
function tracesFromJsonl(text, source) {
  const traces = [];
  const lines = text.split(/\r?\n/);
  for (const [index, line] of lines.entries()) {
    if (line.trim().length === 0) continue;
    let parsed;
    try {
      parsed = JSON.parse(line, reviveSafeJson2);
    } catch (error) {
      if (error instanceof ReplayError) throw error;
      throw new ReplayError(`${source}: line ${index + 1} is not valid JSON.`);
    }
    traces.push(normalizeTrace(parsed, `${source}: line ${index + 1}`));
  }
  return traces;
}
function normalizeTrace(value, source) {
  if (!isPlainObject2(value)) {
    throw new ReplayError(`${source}: trace must be a JSON object.`);
  }
  const tool = value.tool;
  if (typeof tool !== "string" || tool.length === 0) {
    throw new ReplayError(`${source}: "tool" must be a non-empty string.`);
  }
  if (!isPlainObject2(value.arguments)) {
    throw new ReplayError(`${source}: "arguments" must be a plain object.`);
  }
  const entry2 = {
    tool,
    arguments: clonePlainObject(value.arguments)
  };
  if (value.id !== void 0) {
    if (typeof value.id !== "string") {
      throw new ReplayError(`${source}: "id" must be a string when present.`);
    }
    entry2.id = value.id;
  }
  if (value.timestamp !== void 0) {
    if (typeof value.timestamp !== "string") {
      throw new ReplayError(`${source}: "timestamp" must be a string when present.`);
    }
    entry2.timestamp = value.timestamp;
  }
  return entry2;
}
function reviveSafeJson2(_key, value) {
  if (!isPlainObject2(value)) return value;
  return clonePlainObject(value);
}
function clonePlainObject(value) {
  const cloned = /* @__PURE__ */ Object.create(null);
  for (const key of Object.keys(value)) {
    if (DANGEROUS_JSON_KEYS2.has(key)) {
    }
    Object.defineProperty(cloned, key, {
      value: cloneJsonValue(value[key]),
      enumerable: true,
      writable: true,
      configurable: true
    });
  }
  return cloned;
}
function cloneJsonValue(value) {
  if (Array.isArray(value)) return value.map(cloneJsonValue);
  if (isPlainObject2(value)) return clonePlainObject(value);
  return value;
}
function withTrace(trace, fields) {
  const outcome = {
    tool: trace.tool,
    status: fields.status
  };
  if (trace.id !== void 0) outcome.id = trace.id;
  if (fields.reason !== void 0) outcome.reason = fields.reason;
  if (fields.code !== void 0) outcome.code = fields.code;
  if (fields.dialect !== void 0) outcome.dialect = fields.dialect;
  return outcome;
}
function isPlainObject2(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

// src/verify.ts
import { lstatSync as lstatSync6, readFileSync as readFileSync5, writeFileSync as writeFileSync2 } from "node:fs";
import { resolve as resolve3 } from "node:path";
var MCP_LOCK_FORMAT = "mcp-catalog-compat.mcplock.v1";
var DEFAULT_LOCK_FILE = "mcp.lock.json";
var CONCURRENCY = 4;
var NETWORK_ENV = [
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "NO_PROXY",
  "http_proxy",
  "https_proxy",
  "no_proxy",
  "NODE_EXTRA_CA_CERTS",
  "SSL_CERT_FILE"
];
var MIN_SECRET_LENGTH = 6;
var SECRET_NAME = /(key|token|secret|password|passwd|auth|credential|cookie)/i;
var McpLockError = class extends Error {
};
async function captureServers(config, servers, options) {
  const run = { captured: byName(), failed: byName() };
  const queue = [...servers];
  const worker = async () => {
    for (let server = queue.shift(); server; server = queue.shift()) {
      const secrets = /* @__PURE__ */ new Set();
      try {
        run.captured[server.name] = await captureServer(config, server, options, secrets);
      } catch (error) {
        run.failed[server.name] = scrub(error instanceof Error ? error.message : String(error), secrets);
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return run;
}
async function captureServer(config, server, options, secrets) {
  if (server.unsupported) throw new McpLockError(`The config entry ${server.unsupported}.`);
  const env = options.env ?? process.env;
  const expand = (text2) => expandVariables(text2, env, config.projectDir, (value) => {
    if (value.length >= MIN_SECRET_LENGTH) secrets.add(value);
  });
  const expandMap = (map) => Object.fromEntries(Object.entries(map ?? {}).map(([key, value]) => [key, expand(value)]));
  const remember = (value) => {
    if (value.length >= MIN_SECRET_LENGTH && !value.includes("${")) secrets.add(value);
  };
  for (const [name, value] of Object.entries(server.env ?? {})) {
    if (SECRET_NAME.test(name)) remember(value);
  }
  for (const value of Object.values(server.headers ?? {})) {
    remember(value);
    remember(value.replace(/^(Bearer|Basic|Token) /i, ""));
  }
  const configEnv = Object.keys(server.env ?? {}).sort(compareCodeUnits);
  const network = Object.fromEntries(
    NETWORK_ENV.flatMap((name) => env[name] === void 0 ? [] : [[name, env[name]]])
  );
  for (const [name, value] of Object.entries(network)) {
    if (/proxy/i.test(name) && value.includes("@")) secrets.add(value);
  }
  let target;
  let launch;
  if (server.url !== void 0) {
    target = { transport: "http", http: { url: expand(server.url), headers: expandMap(server.headers) } };
    launch = { transport: "http", url: redactTemplate(server.url, redactUrl) };
  } else {
    const command = server.command;
    const args = server.args ?? [];
    target = {
      transport: "stdio",
      stdio: {
        command: expand(command),
        args: args.map(expand),
        env: { ...network, ...expandMap(server.env) },
        cwd: resolve3(config.projectDir, expand(server.cwd ?? "."))
      }
    };
    launch = { transport: "stdio", command, args: redactArgv([...args]) };
    if (server.cwd !== void 0) launch.cwd = server.cwd;
  }
  const catalog = await captureCatalog(target, { timeoutMs: options.timeoutMs });
  const lock = toLockfile({ ...catalog, launch });
  if (server.url === void 0) {
    if (configEnv.length > 0) lock.auth = { envNames: configEnv };
    else delete lock.auth;
  }
  const text = stableStringify(lock);
  if (spellings(secrets).some((secret) => text.includes(JSON.stringify(secret).slice(1, -1)))) {
    throw new McpLockError("The server echoed the value of an environment variable in its catalog, so it was not recorded.");
  }
  return lock;
}
function writeMcpLock(path, servers) {
  if (lstatSync6(path, { throwIfNoEntry: false })?.isSymbolicLink()) {
    throw new McpLockError(`Refusing to overwrite the symlink ${path}.`);
  }
  const sorted = Object.fromEntries(
    Object.keys(servers).sort(compareCodeUnits).map((name) => [name, servers[name]])
  );
  writeFileSync2(path, stableStringify({ format: MCP_LOCK_FORMAT, servers: sorted }), "utf8");
}
function loadMcpLock(path) {
  let parsed;
  try {
    parsed = JSON.parse(readFileSync5(path, "utf8"));
  } catch (error) {
    const missing = error.code === "ENOENT";
    throw new McpLockError(
      missing ? `${path} does not exist. Run \`mcp-catalog-compat lock\` first and commit the file.` : `Cannot read ${path}: ${error instanceof Error ? error.message : String(error)}`
    );
  }
  const lock = parsed;
  if (lock?.format !== MCP_LOCK_FORMAT || !lock.servers || typeof lock.servers !== "object") {
    throw new McpLockError(`${path} is not a ${MCP_LOCK_FORMAT} file.`);
  }
  for (const [name, entry2] of Object.entries(lock.servers)) {
    if (!Array.isArray(entry2?.tools)) throw new McpLockError(`${path}: server "${name}" has no tools list.`);
  }
  return lock;
}
async function verifyServers(config, lock, options) {
  const locked = config.servers.filter((server) => Object.hasOwn(lock.servers, server.name));
  const run = await captureServers(config, locked, options);
  const report = { servers: byName(), failed: run.failed };
  for (const server of config.servers) {
    if (!Object.hasOwn(lock.servers, server.name)) {
      report.servers[server.name] = notice(
        "SERVER_NOT_LOCKED",
        server.name,
        `Server "${server.name}" is in the config and has no entry in the lock. Run \`lock\` to record it.`
      );
      continue;
    }
    const current = run.captured[server.name];
    if (!current) continue;
    const previous = lock.servers[server.name];
    const result = compareTools(previous.tools, current.tools, { reportDescriptions: options.reportDescriptions });
    result.findings.push(...compareCaptureContext(previous, current));
    if (!verifyLockfileHash(previous).ok) {
      result.findings.push({
        severity: "review",
        code: "LOCKFILE_HASH_MISMATCH",
        path: `/servers/${server.name}/hash`,
        message: `The lock entry for "${server.name}" was edited after it was written.`
      });
    }
    report.servers[server.name] = result;
  }
  for (const name of Object.keys(lock.servers)) {
    if (config.servers.some((server) => server.name === name)) continue;
    report.servers[name] = notice(
      "SERVER_REMOVED",
      name,
      `Server "${name}" is in the lock and no longer in the config, so its tools are gone.`
    );
  }
  return report;
}
function byName() {
  return /* @__PURE__ */ Object.create(null);
}
function notice(code, name, message) {
  const finding = { severity: "review", code, path: `/servers/${name}`, message };
  return { findings: [finding], baselineTools: 0, candidateTools: 0 };
}
function redactTemplate(template, redact) {
  const placeholders = [];
  const masked = template.replace(/\$\{[^}]*\}/g, (match) => `mcpvar${placeholders.push(match) - 1}x`);
  if (placeholders.length === 0) return redact(template);
  if (!URL.canParse(masked)) return template.split("?")[0];
  return redact(masked).replace(/mcpvar(\d+)x/g, (_, index) => placeholders[Number(index)]);
}
function scrub(text, secrets) {
  return spellings(secrets).reduce((out, secret) => out.replaceAll(secret, "[redacted]"), text);
}
function spellings(secrets) {
  const all = [...secrets].flatMap((secret) => [
    secret,
    encodeURIComponent(secret),
    encodeURI(secret),
    new URLSearchParams({ v: secret }).toString().slice(2)
  ]);
  return [...new Set(all)].sort((a, b) => b.length - a.length);
}

// src/cli.ts
var CLI_NAME = "mcp-catalog-compat";
var HELP = `${CLI_NAME} \u2014 can yesterday's MCP clients still call today's tools?

Every server in your MCP client config:
  ${CLI_NAME} lock      Record what each server offers today in ${DEFAULT_LOCK_FILE}
  ${CLI_NAME} verify    Fail when a call that worked against the lock no longer works

Usage:
  ${CLI_NAME} lock [--config <file>] [--out <file>] [--timeout <ms>]
  ${CLI_NAME} verify [--config <file>] [--lock <file>] [--json] [--fail-on <level>]
  ${CLI_NAME} demo [breaking|optional-add|description-only|live] [options]
  ${CLI_NAME} compare <baseline.json> <candidate.json> [options]
  ${CLI_NAME} compare examples/baseline.json examples/breaking.json
  ${CLI_NAME} snapshot [options] -- <command> [args...]
  ${CLI_NAME} snapshot --http <url> [options]
  ${CLI_NAME} check <baseline.json> [options] -- <command> [args...]
  ${CLI_NAME} check <baseline.json> --http <url> [options]
  ${CLI_NAME} update <baseline.json> [options] -- <command> [args...]
  ${CLI_NAME} update <baseline.json> --http <url> [options]
  ${CLI_NAME} host <baseline.json> <candidate.json> --host <id> --server-key <key> [options]
  ${CLI_NAME} behavior --allow <tool> [options] -- <command> [args...]
  ${CLI_NAME} behavior --allow <tool> --http <url> [options]
  ${CLI_NAME} replay <catalog.json> <traces.json> [--json]
  ${CLI_NAME} replay corpus/pairs/chrome-devtools-mcp@1.8.0.json examples/traces.jsonl
  ${CLI_NAME} extract-traces <log> [options]
  ${CLI_NAME} ledger [--json]
  ${CLI_NAME} explain <RULE_ID>

Lock and verify:
  --config <file>        Client config. Default: the first of .mcp.json, .cursor/mcp.json,
                         .vscode/mcp.json in the working directory
  --lock <file>          Lock file read by verify (default: ${DEFAULT_LOCK_FILE})
  --out <file>           Lock file written by lock (default: ${DEFAULT_LOCK_FILE})
  Both commands START every command the config declares. Run them only on a config you trust.

Compare options:
  --json                 Print machine-readable findings
  --markdown             Print a Markdown findings table
  --sarif                Print SARIF 2.1.0 findings
  --fail-on <level>      breaking | review | never   (default: breaking)
  --ignore-descriptions  Do not report description changes
  --against <ref[:path]> Load the baseline from a git ref without touching the working tree
  --policy <file>        Apply mcp-compat.policy.json waivers and failOn defaults
  --strict-hash          Exit 2 when a lockfile hash does not match its catalog

Live options:
  --http <url>           Capture a Streamable HTTP server
  --header <Name:Value>  Extra HTTP header; repeatable. Values are never printed
  --header-env <Header-Name=ENV_VAR>
                         Extra HTTP header whose value is read from ENV_VAR, so
                         secrets stay off the command line; repeatable.
                         Requires --http. Values are never printed
  --env <NAME[=VALUE]>   Extra process environment for a stdio server
  --out <file>           Write a canonical lockfile (snapshot)
  --timeout <ms>         Per-request timeout (default: 15000)
  --verbose              Include captured server stderr on failure

Host options:
  --host <id>            claude-code | cursor | vscode | raw
  --server-key <key>     MCP server key used by the named host

Behavior options:
  --allow <tool>         Allowlisted tool name; repeatable. Required.
  --call                 Invoke allowlisted tools. Default is dry-run.

Replay:
  replay <catalog> <traces>
                         Check recorded tools/call arguments against a catalog.
                         Never starts a server and never executes a tool.
                         A missing examples/<name>.jsonl resolves to the bundled example.
  --json                 Print mcp-catalog-compat.replay.v1

Extract traces:
  extract-traces <log>   Extract tools/call requests, Anthropic tool_use blocks, and
                         OpenAI function_call items from a JSONL, JSON, or mixed log
                         into replay JSONL. Runs offline: never executes a tool and
                         never touches the network. Prints to stdout by default.
  --out <file>           Write the JSONL to a file. Refuses to overwrite a symlink
  --strip-key <name>     Redact argument keys that equal <name> or contain it as a
                         whole camelCase, snake_case, or kebab-case word
                         (case-insensitive); repeatable
  --no-dedupe            Keep repeated calls with the same tool and arguments

Everything after the first -- is passed to the spawned server and is never parsed as a CLI flag.

Exit codes:
  0  compatible at the chosen fail-on level, snapshot or extract-traces succeeded, or every replayed call is ok
  1  findings at or above the fail-on level, or a replayed call is broken or unvalidated
  2  usage or input error

Accepted catalog shapes:
  { "tools": [ ... ] }
  { "result": { "tools": [ ... ] } }
  [ ... ]
  a lockfile written by snapshot
`;
var BOOLEAN_FLAGS = /* @__PURE__ */ new Set([
  "--json",
  "--markdown",
  "--sarif",
  "--ignore-descriptions",
  "--verbose",
  "--strict-hash",
  "--call",
  "--no-dedupe",
  "--help",
  "-h"
]);
var VALUE_FLAGS = /* @__PURE__ */ new Set([
  "--fail-on",
  "--timeout",
  "--http",
  "--header",
  "--header-env",
  "--env",
  "--out",
  "--allow",
  "--host",
  "--server-key",
  "--against",
  "--policy",
  "--strip-key",
  "--config",
  "--lock"
]);
var REPEATABLE_VALUE_FLAGS = /* @__PURE__ */ new Set(["--header", "--header-env", "--env", "--allow", "--strip-key"]);
var COMMAND_FLAGS = {
  demo: /* @__PURE__ */ new Set(["--json", "--markdown", "--sarif", "--fail-on", "--ignore-descriptions", "--verbose", "--help", "-h"]),
  compare: /* @__PURE__ */ new Set([
    "--json",
    "--markdown",
    "--sarif",
    "--fail-on",
    "--ignore-descriptions",
    "--against",
    "--policy",
    "--strict-hash",
    "--verbose",
    "--help",
    "-h"
  ]),
  lock: /* @__PURE__ */ new Set(["--config", "--out", "--timeout", "--help", "-h"]),
  verify: /* @__PURE__ */ new Set([
    "--config",
    "--lock",
    "--json",
    "--fail-on",
    "--ignore-descriptions",
    "--timeout",
    "--help",
    "-h"
  ]),
  snapshot: /* @__PURE__ */ new Set([
    "--http",
    "--header",
    "--header-env",
    "--env",
    "--out",
    "--timeout",
    "--verbose",
    "--help",
    "-h"
  ]),
  check: /* @__PURE__ */ new Set([
    "--json",
    "--markdown",
    "--sarif",
    "--fail-on",
    "--ignore-descriptions",
    "--against",
    "--policy",
    "--strict-hash",
    "--http",
    "--header",
    "--header-env",
    "--env",
    "--timeout",
    "--verbose",
    "--help",
    "-h"
  ]),
  update: /* @__PURE__ */ new Set([
    "--json",
    "--markdown",
    "--sarif",
    "--fail-on",
    "--ignore-descriptions",
    "--http",
    "--header",
    "--header-env",
    "--env",
    "--timeout",
    "--verbose",
    "--help",
    "-h"
  ]),
  host: /* @__PURE__ */ new Set([
    "--json",
    "--markdown",
    "--sarif",
    "--fail-on",
    "--ignore-descriptions",
    "--policy",
    "--strict-hash",
    "--host",
    "--server-key",
    "--verbose",
    "--help",
    "-h"
  ]),
  behavior: /* @__PURE__ */ new Set([
    "--json",
    "--markdown",
    "--sarif",
    "--fail-on",
    "--ignore-descriptions",
    "--allow",
    "--call",
    "--http",
    "--header",
    "--header-env",
    "--env",
    "--timeout",
    "--verbose",
    "--help",
    "-h"
  ]),
  ledger: /* @__PURE__ */ new Set(["--json", "--verbose", "--help", "-h"]),
  explain: /* @__PURE__ */ new Set(["--json", "--verbose", "--help", "-h"]),
  replay: /* @__PURE__ */ new Set(["--json", "--verbose", "--help", "-h"]),
  "extract-traces": /* @__PURE__ */ new Set(["--out", "--strip-key", "--no-dedupe", "--verbose", "--help", "-h"])
};
var CI_ENV_VARS = ["CI", "GITHUB_ACTIONS", "TF_BUILD", "JENKINS_URL", "BUILDKITE", "GITLAB_CI", "CIRCLECI"];
async function main(argv) {
  const raw = argv.slice(2);
  const { cliArgs, serverArgs } = splitAtDash(raw);
  if (cliArgs.length === 0 || cliArgs.includes("-h") || cliArgs.includes("--help")) {
    process.stdout.write(HELP);
    return cliArgs.length === 0 ? 2 : 0;
  }
  const command = cliArgs[0];
  const verbose = cliArgs.includes("--verbose") || cliArgs.some((arg) => arg.startsWith("--verbose="));
  try {
    if (!(command in COMMAND_FLAGS) && command !== "help") {
      process.stderr.write(`Unknown command: ${command}

${HELP}`);
      return 2;
    }
    if (command === "help") {
      process.stdout.write(HELP);
      return 0;
    }
    const parsed = parseCli(command, cliArgs, serverArgs);
    if (typeof parsed === "number") return parsed;
    if (command === "lock") return await runLock(parsed);
    if (command === "verify") return await runVerify(parsed);
    if (command === "demo") return await runDemo(parsed);
    if (command === "compare") return runCompare(parsed);
    if (command === "snapshot") return await runSnapshot(parsed);
    if (command === "check") return await runCheck(parsed);
    if (command === "update") return await runUpdate(parsed);
    if (command === "host") return runHost(parsed);
    if (command === "behavior") return await runBehavior(parsed);
    if (command === "replay") return runReplay(parsed);
    if (command === "extract-traces") return runExtractTraces(parsed);
    if (command === "ledger") return runLedger(parsed);
    if (command === "explain") return runExplain(parsed);
    process.stderr.write(`Unknown command: ${command}

${HELP}`);
    return 2;
  } catch (error) {
    return writeFailure(error, verbose);
  }
}
function readConfigRun(command, parsed) {
  if (parsed.positionals.length > 0 || parsed.serverArgs !== void 0) {
    process.stderr.write(`${command} takes no arguments. It reads servers from the client config.
`);
    return 2;
  }
  const timeoutRaw = firstFlag(parsed, "--timeout");
  const timeoutMs = timeoutRaw === void 0 ? 6e4 : Number(timeoutRaw);
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    process.stderr.write(`Invalid --timeout value: ${timeoutRaw}
`);
    return 2;
  }
  const path = firstFlag(parsed, "--config") ?? findClientConfig(process.cwd());
  if (!path) {
    process.stderr.write("No .mcp.json, .cursor/mcp.json or .vscode/mcp.json here. Pass --config <file>.\n");
    return 2;
  }
  const config = loadClientConfig(path);
  if (config.servers.length === 0) {
    process.stderr.write(`${path} declares no enabled MCP servers.
`);
    return 2;
  }
  process.stderr.write(`${command}: ${config.servers.length} server(s) from ${path}
`);
  return { config, timeoutMs };
}
function writeFailedServers(failed) {
  for (const [name, reason] of Object.entries(failed)) {
    process.stderr.write(`could not capture "${name}": ${reason}
`);
  }
}
async function runLock(parsed) {
  if (refuseCiWrite("lock")) return 2;
  const run = readConfigRun("lock", parsed);
  if (typeof run === "number") return run;
  const result = await captureServers(run.config, run.config.servers, {
    timeoutMs: run.timeoutMs,
    reportDescriptions: true
  });
  if (Object.keys(result.failed).length > 0) {
    writeFailedServers(result.failed);
    process.stderr.write("No lock was written.\n");
    return 2;
  }
  const out = firstFlag(parsed, "--out") ?? DEFAULT_LOCK_FILE;
  writeMcpLock(out, result.captured);
  for (const [name, lock] of Object.entries(result.captured)) {
    process.stdout.write(`${name}: ${lock.tools.length} tools
`);
  }
  process.stdout.write(`Wrote ${out}. Commit it, then run \`${CLI_NAME} verify\`.
`);
  return 0;
}
async function runVerify(parsed) {
  const options = readCompareOptions(parsed);
  if (typeof options === "number") return options;
  const run = readConfigRun("verify", parsed);
  if (typeof run === "number") return run;
  const lock = loadMcpLock(firstFlag(parsed, "--lock") ?? DEFAULT_LOCK_FILE);
  const report = await verifyServers(run.config, lock, {
    timeoutMs: run.timeoutMs,
    reportDescriptions: !options.ignoreDescriptions
  });
  process.stdout.write(options.json ? formatVerifyJson(report) : formatVerifyText(report));
  writeFailedServers(report.failed);
  if (Object.keys(report.failed).length > 0) return 2;
  if (options.failOn === "never") return 0;
  const worst = worstSeverity(Object.values(report.servers).flatMap((result) => result.findings));
  return worst === "breaking" || options.failOn === "review" && worst === "review" ? 1 : 0;
}
function formatVerifyJson(report) {
  const servers = Object.fromEntries(
    Object.entries(report.servers).map(([name, result]) => [name, JSON.parse(formatJson(result))])
  );
  return `${JSON.stringify({ schemaVersion: "mcp-catalog-compat.verify.v1", servers, failed: report.failed }, null, 2)}
`;
}
function formatVerifyText(report) {
  const blocks = Object.entries(report.servers).map(
    ([name, result]) => result.findings.length === 0 ? `== ${name}: ${result.candidateTools} tools, no differences` : `== ${name}
${formatText(result)}`
  );
  for (const name of Object.keys(report.failed)) blocks.push(`== ${name}: not captured`);
  const broken = Object.values(report.servers).filter((result) => worstSeverity(result.findings) === "breaking").length;
  blocks.push(`${broken} of ${blocks.length} server(s) break calls that worked against the lock.`);
  return `${blocks.join("\n\n")}
`;
}
var DEMO_CASES = {
  "optional-add": {
    file: "optional-add.json",
    failOn: "breaking",
    expectStatus: 0,
    title: "optional add stays compatible"
  },
  breaking: {
    file: "breaking.json",
    failOn: "breaking",
    expectStatus: 1,
    title: "required add, rename, enum shrink, and lost output guarantee fail"
  },
  "description-only": {
    file: "description-only.json",
    failOn: "breaking",
    expectStatus: 0,
    title: "description rewrite stays review and does not fail default CI"
  }
};
function bundledFile(...parts) {
  const here = dirname3(fileURLToPath(import.meta.url));
  const candidates = [join3(here, "..", ...parts), join3(here, "..", "..", ...parts)];
  for (const candidate of candidates) {
    if (existsSync3(candidate)) return candidate;
  }
  throw new LoadError(`Bundled file ${parts.join("/")} is missing. Reinstall mcp-catalog-compat.`);
}
function bundledExample(name) {
  return bundledFile("examples", name);
}
function resolveCatalogPath(path) {
  if (existsSync3(path)) return path;
  const normalized = path.replaceAll("\\", "/");
  const example = /(?:^|\/)examples\/([^/]+\.json)$/.exec(normalized);
  if (example) {
    try {
      return bundledExample(example[1] ?? basename2(path));
    } catch {
      return path;
    }
  }
  const corpus = /(?:^|\/)corpus\/((?:pairs\/)?[^/]+\.json)$/.exec(normalized);
  if (corpus?.[1]) {
    try {
      return bundledFile("corpus", ...corpus[1].split("/"));
    } catch {
      return path;
    }
  }
  return path;
}
function resolveBundledPath(path) {
  try {
    lstatSync7(path);
    return path;
  } catch (error) {
    if (error.code !== "ENOENT") return path;
  }
  const normalized = path.replaceAll("\\", "/");
  const example = /(?:^|\/)examples\/([^/:\0]+\.jsonl)$/.exec(normalized);
  if (!example?.[1]) return path;
  try {
    return bundledExample(example[1]);
  } catch {
    return path;
  }
}
async function runDemo(parsed) {
  const options = readCompareOptions(parsed);
  if (typeof options === "number") return options;
  const names = parsed.positionals;
  if (names.length > 1) {
    process.stderr.write(
      "demo takes at most one fixture name: breaking, optional-add, description-only, or live.\n"
    );
    return 2;
  }
  const selected = names[0] ?? "";
  if (selected === "live") return runLiveDemo();
  if (selected && !(selected in DEMO_CASES)) {
    process.stderr.write("demo fixture must be breaking, optional-add, description-only, or live.\n");
    return 2;
  }
  const baseline = bundledExample("baseline.json");
  if (selected) {
    const fixture = DEMO_CASES[selected];
    return runComparePaths(baseline, bundledExample(fixture.file), options);
  }
  process.stdout.write(
    `${CLI_NAME} demo \u2014 optional add passes, required add fails, description rewrite is review.

`
  );
  let matched = true;
  for (const [name, fixture] of Object.entries(DEMO_CASES)) {
    process.stdout.write(`== ${name}: ${fixture.title}
`);
    const status = runComparePaths(baseline, bundledExample(fixture.file), {
      ...options,
      failOn: fixture.failOn,
      failOnExplicit: true
    });
    process.stdout.write(`exit ${status}

`);
    if (status !== fixture.expectStatus) matched = false;
  }
  process.stdout.write(
    matched ? "Demo split matched: optional-add 0, breaking 1, description-only 0.\n" : "Demo split did not match the documented verdicts.\n"
  );
  return matched ? 0 : 1;
}
async function runLiveDemo() {
  const dir = mkdtempSync(join3(tmpdir(), "mcp-catalog-compat-demo-"));
  const launch = join3(dir, "server.mjs");
  const baseline = join3(dir, "baseline.json");
  const node = process.execPath;
  try {
    process.stdout.write(
      `${CLI_NAME} demo live \u2014 snapshot A, check A, fail B on a required field, pass C, fail C at review.

`
    );
    copyFileSync(bundledFile("examples", "demo", "server-a.mjs"), launch);
    process.stdout.write("== snapshot A\n");
    const snapshot = await captureCatalog(
      { transport: "stdio", stdio: { command: node, args: [launch] } },
      { timeoutMs: 15e3 }
    );
    writeCatalog(baseline, snapshot);
    process.stderr.write(`Wrote ${snapshot.tools.length} tools to a temporary baseline

`);
    process.stdout.write("== A unchanged\n");
    const same = await runCheckParsed(baseline, void 0, liveStdio(node, [launch]), defaultCompareOptions());
    process.stdout.write(`exit ${same}

`);
    copyFileSync(bundledFile("examples", "demo", "server-b.mjs"), launch);
    process.stdout.write("== B required field and related breaks\n");
    const breaking = await runCheckParsed(baseline, void 0, liveStdio(node, [launch]), defaultCompareOptions());
    process.stdout.write(`exit ${breaking}

`);
    copyFileSync(bundledFile("examples", "demo", "server-c.mjs"), launch);
    process.stdout.write("== C optional add stays compatible\n");
    const optional = await runCheckParsed(baseline, void 0, liveStdio(node, [launch]), defaultCompareOptions());
    process.stdout.write(`exit ${optional}

`);
    process.stdout.write("== C description rewrite fails at review\n");
    const review = await runCheckParsed(baseline, void 0, liveStdio(node, [launch]), {
      ...defaultCompareOptions(),
      failOn: "review",
      failOnExplicit: true
    });
    process.stdout.write(`exit ${review}

`);
    const matched = same === 0 && breaking === 1 && optional === 0 && review === 1;
    process.stdout.write(
      matched ? "Live demo split matched: A 0, B 1, C 0, C review 1.\n" : "Live demo split did not match the documented verdicts.\n"
    );
    return matched ? 0 : 1;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
function runCompare(parsed) {
  const options = readCompareOptions(parsed);
  if (typeof options === "number") return options;
  if (options.against) {
    if (parsed.positionals.length === 1) {
      const candidatePath = resolveCatalogPath(parsed.positionals[0]);
      const baseline = loadCatalogFromGit(options.against, gitDefaultPath(parsed.positionals[0]));
      const candidate = loadCatalogFile(candidatePath);
      return emitLoadedCompare(baseline, candidate, options, parsed.positionals[0]);
    }
    if (parsed.positionals.length === 2) {
      const baselinePath = parsed.positionals[0];
      const candidatePath = resolveCatalogPath(parsed.positionals[1]);
      const baseline = loadCatalogFromGit(options.against, gitDefaultPath(baselinePath));
      const candidate = loadCatalogFile(candidatePath);
      return emitLoadedCompare(baseline, candidate, options, baselinePath);
    }
    process.stderr.write(`compare with --against needs a candidate file.

${HELP}`);
    return 2;
  }
  if (parsed.positionals.length !== 2) {
    process.stderr.write(`compare needs a baseline file and a candidate file.

${HELP}`);
    return 2;
  }
  return runComparePaths(parsed.positionals[0], parsed.positionals[1], options);
}
function runComparePaths(baselinePath, candidatePath, options) {
  const baseline = loadCatalogFile(resolveCatalogPath(baselinePath));
  const candidate = loadCatalogFile(resolveCatalogPath(candidatePath));
  return emitLoadedCompare(baseline, candidate, options, baselinePath);
}
async function runSnapshot(parsed) {
  const live = readLiveOptions(parsed);
  if (typeof live === "number") return live;
  if (live.out && refuseCiWrite("snapshot --out")) return 2;
  const catalog = await captureCatalog(live.target, { timeoutMs: live.timeoutMs });
  const body = serializeCatalog(catalog);
  if (live.out) {
    writeCatalog(live.out, catalog);
    process.stderr.write(`Wrote ${catalog.tools.length} tools to ${live.out}
`);
  } else {
    process.stdout.write(body);
  }
  return 0;
}
async function runCheck(parsed) {
  const options = readCompareOptions(parsed);
  if (typeof options === "number") return options;
  const live = readLiveOptions(parsed);
  if (typeof live === "number") return live;
  if (parsed.positionals.length !== 1) {
    process.stderr.write(`check needs a baseline file and a live server.

${HELP}`);
    return 2;
  }
  return runCheckParsed(parsed.positionals[0], options.against, live, options);
}
async function runCheckParsed(baselineArg, against, live, options) {
  const baselinePath = resolveCatalogPath(baselineArg);
  const baseline = against ? loadCatalogFromGit(against, gitDefaultPath(baselineArg)) : loadCatalogFile(baselinePath);
  const catalog = await captureCatalog(live.target, { timeoutMs: live.timeoutMs });
  return emitLoadedCompare(baseline, catalog, options, baselineArg);
}
async function runUpdate(parsed) {
  const options = readCompareOptions(parsed);
  if (typeof options === "number") return options;
  const live = readLiveOptions(parsed);
  if (typeof live === "number") return live;
  if (refuseCiWrite("update")) return 2;
  if (parsed.positionals.length !== 1) {
    process.stderr.write(`update needs a baseline file and a live server.

${HELP}`);
    return 2;
  }
  const baselineArg = parsed.positionals[0];
  const baselinePath = resolveCatalogPath(baselineArg);
  const baseline = loadCatalogFile(baselinePath);
  const catalog = await captureCatalog(live.target, { timeoutMs: live.timeoutMs });
  emitLoadedCompare(baseline, catalog, { ...options, failOn: "never", failOnExplicit: true }, baselineArg);
  writeCatalog(existsSync3(baselineArg) ? baselineArg : baselinePath, catalog);
  process.stderr.write(`Updated ${baselineArg} with ${catalog.tools.length} tools
`);
  return 0;
}
function runHost(parsed) {
  const options = readCompareOptions(parsed);
  if (typeof options === "number") return options;
  if (parsed.positionals.length !== 2) {
    process.stderr.write(`host needs a baseline file and a candidate file.

${HELP}`);
    return 2;
  }
  const hostFlag = firstFlag(parsed, "--host");
  const serverKeyFlag = firstFlag(parsed, "--server-key");
  const baselinePath = resolveCatalogPath(parsed.positionals[0]);
  const candidatePath = resolveCatalogPath(parsed.positionals[1]);
  const baselineHost = tryLoadHostFile(baselinePath);
  const candidateHost = tryLoadHostFile(candidatePath);
  const host = hostFlag ?? baselineHost?.host ?? candidateHost?.host;
  const serverKey = serverKeyFlag ?? baselineHost?.serverKey ?? candidateHost?.serverKey;
  if (!host || !HOST_IDS.includes(host)) {
    process.stderr.write(`host needs --host ${HOST_IDS.join(" | ")}.
`);
    return 2;
  }
  if (!serverKey) {
    process.stderr.write("host needs --server-key <key>.\n");
    return 2;
  }
  const baselineLoaded = baselineHost ? void 0 : loadCatalogFile(baselinePath);
  const candidateLoaded = candidateHost ? void 0 : loadCatalogFile(candidatePath);
  const hashStatus = checkLockfileHashes(
    [baselineLoaded, candidateLoaded].filter((item) => item !== void 0),
    options.strictHash
  );
  if (typeof hashStatus === "number") return hashStatus;
  const baselineTools = baselineHost?.tools ?? baselineLoaded.tools;
  const candidateTools = candidateHost?.tools ?? candidateLoaded.tools;
  const assembledBaseline = assembleHostCatalog({ host, serverKey, tools: baselineTools });
  const assembledCandidate = assembleHostCatalog({ host, serverKey, tools: candidateTools });
  const compared = compareTools(assembledBaseline.tools, assembledCandidate.tools, {
    reportDescriptions: !options.ignoreDescriptions
  });
  const hostDiff = diffHostCatalogFindings(assembledBaseline, assembledCandidate);
  const result = {
    findings: [
      ...hostDiff.baselineOnly,
      ...hostDiff.candidateOnly,
      ...hostDiff.shared,
      ...hashStatus,
      ...compared.findings
    ],
    baselineTools: assembledBaseline.tools.length,
    candidateTools: assembledCandidate.tools.length
  };
  return emitResult(result, options, parsed.positionals[0]);
}
async function runBehavior(parsed) {
  const options = readCompareOptions(parsed);
  if (typeof options === "number") return options;
  const live = readLiveOptions(parsed);
  if (typeof live === "number") return live;
  const allowlist = readAllowlist(parsed);
  if (typeof allowlist === "number") return allowlist;
  if (allowlist.length === 0) {
    process.stderr.write("behavior needs --allow <tool>.\n");
    return 2;
  }
  const result = await runBehaviorCheck({
    target: live.target,
    allowlist,
    dryRun: !parsed.booleans.has("--call"),
    timeoutMs: live.timeoutMs
  });
  if (options.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}
`);
  } else {
    const compared = {
      findings: result.findings,
      baselineTools: result.tools.length,
      candidateTools: result.tools.length
    };
    process.stdout.write(`${formatText(compared)}
`);
    process.stdout.write(result.dryRun ? "dry-run: no tools were called\n" : "live: allowlisted tools were called\n");
    for (const tool of result.tools) {
      process.stdout.write(
        `  ${tool.name}: args ${tool.argsGenerated ? "proven" : "unproven"}, called ${tool.called ? "yes" : "no"}${tool.skipped ? `, skipped ${tool.skipped}` : ""}
`
      );
    }
  }
  if (options.failOn === "never") return 0;
  const worst = worstSeverity(result.findings);
  if (worst === "breaking") return 1;
  if (options.failOn === "review" && worst === "review") return 1;
  return 0;
}
function runReplay(parsed) {
  if (parsed.positionals.length !== 2) {
    process.stderr.write(`replay needs a catalog file and a traces file.

${HELP}`);
    return 2;
  }
  const catalog = loadCatalogFile(resolveCatalogPath(parsed.positionals[0]));
  const traces = loadTracesFile(resolveBundledPath(parsed.positionals[1]));
  const result = replayTraces(catalog.tools, traces);
  if (parsed.booleans.has("--json")) process.stdout.write(formatReplayJson(result));
  else process.stdout.write(`${formatReplayText(result)}
`);
  return result.summary.broken > 0 || result.summary.unvalidated > 0 ? 1 : 0;
}
function runExtractTraces(parsed) {
  if (parsed.positionals.length !== 1 || parsed.serverArgs !== void 0) {
    process.stderr.write(`extract-traces needs exactly one log file.

${HELP}`);
    return 2;
  }
  const result = extractTracesFromFile(parsed.positionals[0], {
    stripKeys: parsed.flags.get("--strip-key") ?? [],
    dedupe: !parsed.booleans.has("--no-dedupe")
  });
  const body = formatTracesJsonl(result.traces);
  const out = firstFlag(parsed, "--out");
  if (out === void 0) {
    process.stdout.write(body);
    return 0;
  }
  writeTracesFile(out, body);
  process.stderr.write(
    `Wrote ${result.traces.length} traces to ${out} (${result.duplicatesRemoved} duplicates removed, ${result.skippedLines} of ${result.scannedLines} lines skipped)
`
  );
  return 0;
}
function writeTracesFile(path, body) {
  let existing = true;
  try {
    const stat = lstatSync7(path);
    if (stat.isSymbolicLink()) throw new ExtractError(`Refusing to overwrite symlink ${path}.`);
    if (!stat.isFile()) throw new ExtractError(`${path}: output path is not a regular file.`);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    existing = false;
  }
  const noFollow = typeof constants2.O_NOFOLLOW === "number" ? constants2.O_NOFOLLOW : 0;
  const flags = constants2.O_WRONLY | noFollow | (existing ? 0 : constants2.O_CREAT | constants2.O_EXCL);
  const fd = openSync2(path, flags, 438);
  try {
    if (!fstatSync2(fd).isFile()) throw new ExtractError(`${path}: output path is not a regular file.`);
    ftruncateSync(fd, 0);
    writeFileSync3(fd, body, "utf8");
  } finally {
    closeSync2(fd);
  }
}
function runLedger(parsed) {
  const summary = getLedgerSummary();
  if (parsed.booleans.has("--json")) {
    process.stdout.write(
      `${JSON.stringify({ entries: COMPLETENESS_LEDGER, summary }, null, 2)}
`
    );
    return 0;
  }
  const nameWidth = Math.max(4, ...COMPLETENESS_LEDGER.map((entry2) => entry2.name.length));
  const domainWidth = Math.max(6, ...COMPLETENESS_LEDGER.map((entry2) => entry2.domain.length));
  const statusWidth = Math.max(6, ...COMPLETENESS_LEDGER.map((entry2) => entry2.status.length));
  const lines = [
    "mcp-catalog-compat completeness ledger",
    `proven ${summary.proven}, witnessed ${summary.witnessed}, review ${summary.review}, annotation ${summary.annotation}, excluded ${summary.excluded}`,
    "",
    `${"domain".padEnd(domainWidth)}  ${"name".padEnd(nameWidth)}  ${"status".padEnd(statusWidth)}  note`
  ];
  for (const entry2 of COMPLETENESS_LEDGER) {
    lines.push(
      `${entry2.domain.padEnd(domainWidth)}  ${entry2.name.padEnd(nameWidth)}  ${entry2.status.padEnd(statusWidth)}  ${entry2.note}`
    );
  }
  process.stdout.write(`${lines.join("\n")}
`);
  return 0;
}
function runExplain(parsed) {
  if (parsed.positionals.length !== 1) {
    process.stderr.write("explain needs a rule id or ledger name.\n");
    return 2;
  }
  const id = parsed.positionals[0];
  const rule = RULES[id];
  const ledger = getLedgerEntry(id);
  if (!rule && !ledger) {
    process.stderr.write(`Unknown rule: ${id}
`);
    return 2;
  }
  if (parsed.booleans.has("--json")) {
    process.stdout.write(
      `${JSON.stringify(
        {
          id,
          rule: rule ?? null,
          ledger: ledger ?? null
        },
        null,
        2
      )}
`
    );
    return 0;
  }
  const lines = [id];
  if (rule) {
    lines.push(`severity: ${rule.severity}`);
    lines.push(`direction: ${rule.direction}`);
    lines.push(rule.meaning);
  }
  if (ledger) {
    lines.push(`ledger: ${ledger.name} (${ledger.domain}, ${ledger.status})`);
    lines.push(ledger.note);
  }
  process.stdout.write(`${lines.join("\n")}
`);
  return 0;
}
function emitLoadedCompare(baseline, candidate, options, baselinePath) {
  const loaded = [baseline, candidate].filter(hasLockfileHash);
  const hashStatus = checkLockfileHashes(loaded, options.strictHash);
  if (typeof hashStatus === "number") return hashStatus;
  const extra = [
    ...compareCaptureContext(baseline, candidate),
    ...hashStatus
  ];
  return emitCompare(baseline.tools, candidate.tools, options, baselinePath, extra);
}
function emitCompare(baseline, candidate, options, baselinePath, extra = []) {
  const result = compareTools(baseline, candidate, { reportDescriptions: !options.ignoreDescriptions });
  result.findings.push(...extra);
  return emitResult(result, options, baselinePath);
}
function emitResult(result, options, baselinePath) {
  const finalized = options.policy ? applyPolicy(result, options.policy) : result;
  if (options.sarif) process.stdout.write(formatSarif(finalized, baselinePath));
  else if (options.markdown) process.stdout.write(`${formatMarkdown(finalized)}
`);
  else if (options.json) process.stdout.write(formatJson(finalized));
  else process.stdout.write(`${formatText(finalized)}
`);
  if (options.failOn === "never") return 0;
  const worst = worstSeverity(finalized.findings);
  if (worst === "breaking") return 1;
  if (options.failOn === "review" && worst === "review") return 1;
  return 0;
}
function defaultCompareOptions() {
  return {
    json: false,
    markdown: false,
    sarif: false,
    ignoreDescriptions: false,
    failOn: "breaking",
    failOnExplicit: false,
    strictHash: false,
    verbose: false
  };
}
function readCompareOptions(parsed) {
  const failOnExplicit = parsed.failOnExplicit;
  let failOn = firstFlag(parsed, "--fail-on") ?? "breaking";
  if (failOn !== "breaking" && failOn !== "review" && failOn !== "never") {
    process.stderr.write(`Invalid --fail-on value: ${failOn}
`);
    return 2;
  }
  const json = parsed.booleans.has("--json");
  const markdown = parsed.booleans.has("--markdown");
  const sarif = parsed.booleans.has("--sarif");
  if ([json, markdown, sarif].filter(Boolean).length > 1) {
    process.stderr.write("Use only one of --json, --markdown, or --sarif.\n");
    return 2;
  }
  const options = {
    json,
    markdown,
    sarif,
    ignoreDescriptions: parsed.booleans.has("--ignore-descriptions"),
    failOn,
    failOnExplicit,
    strictHash: parsed.booleans.has("--strict-hash"),
    verbose: parsed.booleans.has("--verbose")
  };
  const against = firstFlag(parsed, "--against");
  if (against !== void 0) options.against = against;
  const policyPath = firstFlag(parsed, "--policy");
  if (policyPath !== void 0) {
    const policy = loadPolicyFile(policyPath);
    options.policyPath = policyPath;
    options.policy = policy;
    if (!failOnExplicit && policy.failOn) {
      failOn = policy.failOn;
      options.failOn = failOn;
    }
    if (policy.reportDescriptions === false) options.ignoreDescriptions = true;
  }
  return options;
}
function readLiveOptions(parsed) {
  const timeoutRaw = firstFlag(parsed, "--timeout");
  const timeoutMs = timeoutRaw === void 0 ? 15e3 : Number(timeoutRaw);
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    process.stderr.write(`Invalid --timeout value: ${timeoutRaw}
`);
    return 2;
  }
  const http2 = firstFlag(parsed, "--http");
  const command = commandFromServerArgs(parsed.serverArgs);
  if (http2 && command) {
    process.stderr.write("Use either --http or a stdio command, not both.\n");
    return 2;
  }
  if (!http2 && !command) {
    process.stderr.write("Provide --http <url> or a stdio command after --.\n\n");
    process.stderr.write(HELP);
    return 2;
  }
  const out = firstFlag(parsed, "--out");
  if (http2) {
    const headers = readHeaders(parsed);
    if (typeof headers === "number") return headers;
    const live2 = {
      target: { transport: "http", http: { url: http2, headers } },
      timeoutMs
    };
    if (out) live2.out = out;
    return live2;
  }
  if (parsed.flags.has("--header-env")) {
    process.stderr.write("--header-env requires --http <url>.\n");
    return 2;
  }
  const env = readEnv(parsed);
  if (typeof env === "number") return env;
  const live = {
    target: {
      transport: "stdio",
      stdio: { command: command.command, args: command.args, env }
    },
    timeoutMs
  };
  if (out) live.out = out;
  return live;
}
function readHeaders(parsed) {
  const headers = {};
  for (const raw of parsed.flags.get("--header") ?? []) {
    const split = raw.indexOf(":");
    if (split <= 0) {
      process.stderr.write("--header needs a Name:Value pair.\n");
      return 2;
    }
    headers[raw.slice(0, split).trim()] = raw.slice(split + 1).trim();
  }
  for (const raw of parsed.flags.get("--header-env") ?? []) {
    const match = /^([!#$%&'*+.^_`|~0-9A-Za-z-]+)=([A-Za-z_][A-Za-z0-9_]*)$/.exec(raw);
    if (!match) {
      process.stderr.write("--header-env needs a Header-Name=ENV_VAR pair.\n");
      return 2;
    }
    const name = match[1];
    const envVar = match[2];
    const value = Object.prototype.hasOwnProperty.call(process.env, envVar) ? process.env[envVar]?.trim() : void 0;
    if (!value) {
      process.stderr.write(`--header-env: environment variable ${envVar} is unset or empty.
`);
      return 2;
    }
    try {
      validateHeaderValue(name, value);
    } catch {
      process.stderr.write(`--header-env: environment variable ${envVar} is not a valid HTTP header value.
`);
      return 2;
    }
    for (const existing of Object.keys(headers)) {
      if (existing.toLowerCase() === name.toLowerCase()) delete headers[existing];
    }
    Object.defineProperty(headers, name, { value, enumerable: true, writable: true, configurable: true });
  }
  return headers;
}
function readEnv(parsed) {
  const env = {};
  for (const raw of parsed.flags.get("--env") ?? []) {
    const split = raw.indexOf("=");
    if (split === -1) {
      const value = process.env[raw];
      if (value === void 0) {
        process.stderr.write(`Environment variable ${raw} is not set.
`);
        return 2;
      }
      env[raw] = value;
    } else {
      env[raw.slice(0, split)] = raw.slice(split + 1);
    }
  }
  return env;
}
function readAllowlist(parsed) {
  const names = parsed.flags.get("--allow") ?? [];
  for (const name of names) {
    if (!name || name.startsWith("-")) {
      process.stderr.write("--allow needs a tool name.\n");
      return 2;
    }
  }
  return names;
}
function tryLoadHostFile(path) {
  let raw;
  try {
    raw = readFileSync6(path, "utf8");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new LoadError(`Cannot read ${path}: ${message}`);
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new LoadError(`${path}: file is not valid JSON.`);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return void 0;
  const record2 = parsed;
  if (!("host" in record2) && !("serverKey" in record2)) return void 0;
  return loadHostCatalogFromUnknown(parsed, path);
}
function commandFromServerArgs(serverArgs) {
  if (!serverArgs || serverArgs.length === 0) return void 0;
  const command = serverArgs[0];
  if (!command) return void 0;
  return { command, args: serverArgs.slice(1) };
}
function liveStdio(command, args) {
  return {
    target: { transport: "stdio", stdio: { command, args } },
    timeoutMs: 15e3
  };
}
function splitAtDash(args) {
  const index = args.indexOf("--");
  if (index === -1) return { cliArgs: args, serverArgs: void 0 };
  return { cliArgs: args.slice(0, index), serverArgs: args.slice(index + 1) };
}
function parseCli(command, cliArgs, serverArgs) {
  const allowed = COMMAND_FLAGS[command];
  if (!allowed) {
    process.stderr.write(`Unknown command: ${command}
`);
    return 2;
  }
  const flags = /* @__PURE__ */ new Map();
  const booleans = /* @__PURE__ */ new Set();
  const positionals = [];
  let failOnExplicit = false;
  for (let index = 1; index < cliArgs.length; index += 1) {
    const arg = cliArgs[index];
    if (!arg.startsWith("-") || arg === "-") {
      positionals.push(arg);
      continue;
    }
    const eq = arg.startsWith("--") ? arg.indexOf("=") : -1;
    const name = eq === -1 ? arg : arg.slice(0, eq);
    const inline = eq === -1 ? void 0 : arg.slice(eq + 1);
    if (!BOOLEAN_FLAGS.has(name) && !VALUE_FLAGS.has(name)) {
      process.stderr.write(`Unknown flag: ${name}
`);
      return 2;
    }
    if (!allowed.has(name)) {
      process.stderr.write(`Unknown flag: ${name}
`);
      return 2;
    }
    if (BOOLEAN_FLAGS.has(name)) {
      if (inline !== void 0) {
        process.stderr.write(`Flag ${name} does not take a value.
`);
        return 2;
      }
      booleans.add(name);
      continue;
    }
    let value = inline;
    if (value === void 0) {
      const next = cliArgs[index + 1];
      if (next === void 0 || next.startsWith("-")) {
        process.stderr.write(`Missing value for ${name}.
`);
        return 2;
      }
      value = next;
      index += 1;
    }
    if (value.length === 0) {
      process.stderr.write(`Missing value for ${name}.
`);
      return 2;
    }
    const existing = flags.get(name) ?? [];
    if (existing.length > 0 && !REPEATABLE_VALUE_FLAGS.has(name)) {
      process.stderr.write(`Flag ${name} can be passed only once.
`);
      return 2;
    }
    existing.push(value);
    flags.set(name, existing);
    if (name === "--fail-on") failOnExplicit = true;
  }
  if (booleans.has("--json") || booleans.has("--markdown") || booleans.has("--sarif")) {
    const formats = ["--json", "--markdown", "--sarif"].filter((flag) => booleans.has(flag));
    if (formats.length > 1) {
      process.stderr.write("Use only one of --json, --markdown, or --sarif.\n");
      return 2;
    }
  }
  return { command, flags, booleans, positionals, serverArgs, failOnExplicit };
}
function firstFlag(parsed, name) {
  return parsed.flags.get(name)?.[0];
}
function loadCatalogFromGit(spec, defaultPath) {
  const file = readFileFromGitRef(spec, { defaultPath, cwd: process.cwd() });
  return loadCatalogFromText(file.content, `${file.commitSha}:${file.path}`);
}
function loadCatalogFromText(content, source) {
  const dir = mkdtempSync(join3(tmpdir(), "mcp-compat-git-catalog-"));
  const path = join3(dir, "catalog.json");
  try {
    writeFileSync3(path, content, "utf8");
    return loadCatalogFile(path);
  } catch (error) {
    if (error instanceof LoadError) {
      throw new LoadError(`${source}: ${error.message.replace(`${path}: `, "")}`);
    }
    throw error;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
function gitDefaultPath(catalogPath) {
  const resolved = resolve4(catalogPath);
  const rel = relative(process.cwd(), resolved).replaceAll("\\", "/");
  if (rel.length > 0 && !rel.startsWith("../") && rel !== ".." && !rel.startsWith("/")) return rel;
  return catalogPath.replaceAll("\\", "/");
}
function hasLockfileHash(value) {
  return "hash" in value && typeof value.hash === "string";
}
function checkLockfileHashes(catalogs, strictHash) {
  const findings = [];
  for (const catalog of catalogs) {
    if (typeof catalog.hash !== "string" || catalog.hash.length === 0) continue;
    const checked = verifyLockfileHash(catalog);
    if (checked.ok) continue;
    if (strictHash) {
      process.stderr.write(
        `Lockfile hash mismatch: stored ${checked.expected ?? "(missing)"}, computed ${checked.actual}.
`
      );
      return 2;
    }
    findings.push({
      severity: "review",
      code: "LOCKFILE_HASH_MISMATCH",
      path: "/hash",
      message: `Lockfile hash ${checked.expected ?? "(missing)"} does not match the catalog hash ${checked.actual}.`,
      proof: "proven",
      fix: "Recapture the lockfile, or pass --strict-hash to fail closed on a tampered baseline."
    });
  }
  return findings;
}
function refuseCiWrite(command) {
  for (const name of CI_ENV_VARS) {
    const value = readEnvVar(name);
    if (!isTruthyCiValue(value)) continue;
    process.stderr.write(
      `${command} refuses to write a baseline when ${name}=${value}. Capture locally and commit the file.
`
    );
    return true;
  }
  return false;
}
function readEnvVar(name) {
  if (process.env[name] !== void 0) return process.env[name];
  const match = Object.keys(process.env).find((key) => key.toLowerCase() === name.toLowerCase());
  return match === void 0 ? void 0 : process.env[match];
}
function isTruthyCiValue(value) {
  if (value === void 0) return false;
  const normalized = value.trim().toLowerCase();
  return normalized !== "" && normalized !== "false" && normalized !== "0";
}
function writeFailure(error, verbose) {
  if (error instanceof CaptureError) {
    process.stderr.write(`${error.message}
`);
    if (verbose && error.stderrTail) process.stderr.write(`${error.stderrTail}
`);
    return 2;
  }
  if (error instanceof LoadError || error instanceof ClientConfigError || error instanceof McpLockError || error instanceof GitRefError || error instanceof PolicyError || error instanceof HostCatalogError || error instanceof BehaviorError || error instanceof ReplayError || error instanceof ExtractError) {
    process.stderr.write(`${error.message}
`);
    return 2;
  }
  if (error instanceof Error) {
    process.stderr.write(`${error.message}
`);
    return 2;
  }
  process.stderr.write(`${String(error)}
`);
  return 2;
}
function isCliEntry(entry2 = process.argv[1], self = fileURLToPath(import.meta.url)) {
  if (!entry2) return false;
  try {
    if (realpathSync(entry2) === realpathSync(self)) return true;
  } catch {
  }
  const normalized = entry2.replaceAll("\\", "/");
  const base = normalized.split("/").pop() ?? "";
  return base === "mcp-catalog-compat" || base === "mcp-catalog-compat.cmd" || base === "mcp-compat" || base === "mcp-compat.cmd";
}
var NARROW = "input: breaking; output: compatible";
var WIDEN = "input: compatible; output: review";
var RULES = {
  TOOL_REMOVED: { severity: "breaking", direction: "catalog", meaning: "Baseline tool name is missing from the candidate. A rename is a remove plus an add." },
  TOOL_ADDED: { severity: "compatible", direction: "catalog", meaning: "Candidate lists a tool the baseline did not." },
  OUTPUT_SCHEMA_REMOVED: { severity: "breaking", direction: "output", meaning: "Baseline declared outputSchema; the candidate does not." },
  OUTPUT_SCHEMA_ADDED: { severity: "review", direction: "output", meaning: "Candidate now declares outputSchema. Clients that validate structuredContent may start rejecting old result shapes." },
  DESCRIPTION_CHANGED: { severity: "review", direction: "tool", meaning: "Tool description text changed. Omitted with --ignore-descriptions." },
  TITLE_CHANGED: { severity: "review", direction: "tool", meaning: "Tool title changed." },
  ICONS_CHANGED: { severity: "review", direction: "tool", meaning: "Tool icons JSON changed." },
  ANNOTATIONS_CHANGED: { severity: "review", direction: "tool", meaning: "Tool annotations JSON changed." },
  TOOL_META_CHANGED: { severity: "review", direction: "tool", meaning: "Tool _meta JSON changed after canonical comparison." },
  TASK_SUPPORT_REQUIRED: { severity: "breaking", direction: "tool", meaning: "execution.taskSupport moved to required. Yesterday's non-task callers cannot invoke the tool." },
  TASK_SUPPORT_CHANGED: { severity: "review", direction: "tool", meaning: "execution.taskSupport changed without moving to required, including forbidden / absent and optional." },
  SERVER_NOT_LOCKED: { severity: "review", direction: "catalog", meaning: "The client config declares a server the lock has no entry for." },
  SERVER_REMOVED: { severity: "review", direction: "catalog", meaning: "The lock has a server the client config no longer declares." },
  LAUNCH_PROFILE_CHANGED: { severity: "review", direction: "catalog", meaning: "The baseline records a launch profile and the candidate profile differs or is missing." },
  AUTH_CONTEXT_CHANGED: { severity: "review", direction: "catalog", meaning: "The baseline records auth context names and the candidate names differ or are missing. Values are not stored." },
  PROTOCOL_ERA_CHANGED: { severity: "review", direction: "catalog", meaning: "The baseline records a protocol era or version and the candidate era or version differs." },
  CAPABILITIES_CHANGED: { severity: "review", direction: "catalog", meaning: "Both catalogs record capabilities and the JSON differs." },
  INSTRUCTIONS_CHANGED: { severity: "review", direction: "catalog", meaning: "Both catalogs record instructions and the text differs." },
  CACHE_CONTRACT_CHANGED: { severity: "review", direction: "catalog", meaning: "ttlMs or cacheScope is not the same as the baseline." },
  LOCKFILE_HASH_MISMATCH: { severity: "review", direction: "catalog", meaning: "Stored lockfile hash does not match verifyLockfileHash. --strict-hash exits 2 instead." },
  WAIVER_EXPIRED: { severity: "breaking", direction: "catalog", meaning: "A policy waiver expired. CI fails closed until it is renewed or removed." },
  INVALID_SCHEMA: { severity: "review", direction: "input / output", meaning: "A schema is not a boolean or object, so compatibility is not proven." },
  SCHEMA_DEPTH_LIMIT: { severity: "review", direction: "input / output", meaning: "Schema nesting exceeded the depth limit, so compatibility is not proven." },
  SCHEMA_NOW_REJECTS_ALL: { severity: "breaking", direction: "input / output", meaning: "Candidate schema is false and the baseline was not." },
  SCHEMA_NOW_ACCEPTS_VALUES: { severity: "input: compatible; output: breaking", direction: "input / output", meaning: "Baseline was false and the candidate is not." },
  SCHEMA_NARROWED_FROM_TRUE: { severity: NARROW, direction: "input / output", meaning: "Baseline was true and the candidate adds constraints. Output tightening is a stronger guarantee." },
  SCHEMA_WIDENED_TO_TRUE: { severity: WIDEN, direction: "input / output", meaning: "Candidate is true." },
  TYPE_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate now requires a type. Output type addition is a stronger guarantee." },
  TYPE_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate no longer declares type." },
  TYPE_NARROWED: { severity: "input: breaking; output: compatible if the new type is a subtype, breaking if old readers see a different JSON type", direction: "input / output", meaning: "Input: candidate no longer accepts a type the baseline accepted. Output number \u2192 integer is a stronger guarantee; string \u2192 integer is breaking." },
  TYPE_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "Candidate also accepts or produces a type the baseline did not." },
  ENUM_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate now restricts values to an enum or const finite set." },
  ENUM_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate no longer restricts values to the previous finite set." },
  ENUM_NARROWED: { severity: "input: breaking; output: compatible if values were only dropped, breaking if values were both dropped and added", direction: "input / output", meaning: "Candidate drops a previously listed finite value. Output drop-only is a stronger guarantee. A simultaneous drop and add without const is breaking in both directions." },
  ENUM_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "Candidate enum adds values and drops none." },
  CONST_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate now requires a const value." },
  CONST_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate no longer requires the previous const." },
  CONST_CHANGED: { severity: "breaking", direction: "input / output", meaning: "Finite value set both dropped and added members, and const is involved." },
  FORMAT_ADDED: { severity: "input: breaking for a known format, review for an unknown format; output: review", direction: "input / output", meaning: "Candidate adds format." },
  FORMAT_REMOVED: { severity: "input: compatible; output: review", direction: "input / output", meaning: "Candidate removes format." },
  FORMAT_CHANGED: { severity: "review", direction: "input / output", meaning: "format string changed." },
  MINIMUM_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds a lower bound." },
  MINIMUM_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes the previous lower bound." },
  MINIMUM_RAISED: { severity: NARROW, direction: "input / output", meaning: "Lower bound moved up, or became exclusive at the same number." },
  MINIMUM_LOWERED: { severity: WIDEN, direction: "input / output", meaning: "Lower bound moved down, or became inclusive at the same number." },
  MAXIMUM_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds an upper bound." },
  MAXIMUM_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes the previous upper bound." },
  MAXIMUM_LOWERED: { severity: NARROW, direction: "input / output", meaning: "Upper bound moved down, or became exclusive at the same number." },
  MAXIMUM_RAISED: { severity: WIDEN, direction: "input / output", meaning: "Upper bound moved up, or became inclusive at the same number." },
  MIN_LENGTH_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds minLength." },
  MIN_LENGTH_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes minLength." },
  MIN_LENGTH_NARROWED: { severity: NARROW, direction: "input / output", meaning: "minLength increased." },
  MIN_LENGTH_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "minLength decreased." },
  MAX_LENGTH_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds maxLength." },
  MAX_LENGTH_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes maxLength." },
  MAX_LENGTH_NARROWED: { severity: NARROW, direction: "input / output", meaning: "maxLength decreased." },
  MAX_LENGTH_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "maxLength increased." },
  MIN_ITEMS_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds minItems." },
  MIN_ITEMS_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes minItems." },
  MIN_ITEMS_NARROWED: { severity: NARROW, direction: "input / output", meaning: "minItems increased." },
  MIN_ITEMS_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "minItems decreased." },
  MAX_ITEMS_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds maxItems." },
  MAX_ITEMS_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes maxItems." },
  MAX_ITEMS_NARROWED: { severity: NARROW, direction: "input / output", meaning: "maxItems decreased." },
  MAX_ITEMS_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "maxItems increased." },
  MIN_PROPERTIES_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds minProperties." },
  MIN_PROPERTIES_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes minProperties." },
  MIN_PROPERTIES_NARROWED: { severity: NARROW, direction: "input / output", meaning: "minProperties increased." },
  MIN_PROPERTIES_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "minProperties decreased." },
  MAX_PROPERTIES_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds maxProperties." },
  MAX_PROPERTIES_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes maxProperties." },
  MAX_PROPERTIES_NARROWED: { severity: NARROW, direction: "input / output", meaning: "maxProperties decreased." },
  MAX_PROPERTIES_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "maxProperties increased." },
  MIN_CONTAINS_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds minContains." },
  MIN_CONTAINS_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes minContains." },
  MIN_CONTAINS_NARROWED: { severity: NARROW, direction: "input / output", meaning: "minContains increased." },
  MIN_CONTAINS_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "minContains decreased." },
  MAX_CONTAINS_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds maxContains." },
  MAX_CONTAINS_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes maxContains." },
  MAX_CONTAINS_NARROWED: { severity: NARROW, direction: "input / output", meaning: "maxContains decreased." },
  MAX_CONTAINS_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "maxContains increased." },
  PATTERN_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds a pattern." },
  PATTERN_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes the previous pattern." },
  PATTERN_NARROWED: { severity: NARROW, direction: "input / output", meaning: "An NFA product automaton found a shortest string accepted by the baseline pattern and rejected by the candidate pattern. The breaking input witness is certified by Ajv. On output, the candidate pattern only produces strings the baseline accepted." },
  PATTERN_WIDENED: { severity: "input: compatible; output: breaking", direction: "input / output", meaning: "An NFA product automaton found a shortest string accepted by the candidate pattern and rejected by the baseline pattern. The breaking output witness is certified by Ajv. On input, the candidate pattern accepts every string the baseline accepted." },
  PATTERN_CHANGED: { severity: "review", direction: "input / output", meaning: "pattern string changed. Regex-language containment is not proven." },
  MULTIPLE_OF_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds multipleOf." },
  MULTIPLE_OF_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes multipleOf." },
  MULTIPLE_OF_NARROWED: { severity: NARROW, direction: "input / output", meaning: "multipleOf became stricter." },
  MULTIPLE_OF_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "New multipleOf divides the old one." },
  UNIQUE_ITEMS_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate now requires uniqueItems." },
  UNIQUE_ITEMS_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate no longer requires uniqueItems." },
  CONTAINS_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds a contains constraint." },
  CONTAINS_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes contains." },
  PROPERTY_REMOVED: { severity: "breaking if required or extra properties are closed; otherwise review", direction: "input", meaning: "Input property left the candidate schema. Closed extras include additionalProperties: false and a flat object with unevaluatedProperties: false." },
  PROPERTY_NOW_REJECTED: { severity: "breaking", direction: "input", meaning: "Optional property is now schema false on an open baseline object." },
  REQUIRED_ADDED: { severity: "breaking", direction: "input", meaning: "Property is newly required, either added as required or changed from optional to required." },
  REQUIRED_REMOVED: { severity: "compatible", direction: "input", meaning: "Input property changed from required to optional." },
  OPTIONAL_PROPERTY_ADDED: { severity: "compatible", direction: "input", meaning: "Candidate adds an optional input property, unless that property schema is false." },
  OUTPUT_REQUIRED_REMOVED: { severity: "breaking", direction: "output", meaning: "Required output field is gone." },
  OUTPUT_PROPERTY_REMOVED: { severity: "review", direction: "output", meaning: "Optional output field was removed." },
  OUTPUT_REQUIRED_WEAKENED: { severity: "breaking", direction: "output", meaning: "Output field is no longer required." },
  OUTPUT_REQUIRED_ADDED: { severity: "compatible", direction: "output", meaning: "An existing output field changed from optional to required." },
  OUTPUT_PROPERTY_ADDED: { severity: "compatible", direction: "output", meaning: "Candidate adds an output property." },
  ADDITIONAL_PROPERTIES_CLOSED: { severity: "input: breaking; output: review", direction: "input / output", meaning: "Candidate now rejects undeclared properties." },
  ADDITIONAL_PROPERTIES_OPENED: { severity: "compatible", direction: "input", meaning: "Candidate now accepts undeclared properties." },
  ADDITIONAL_PROPERTIES_NARROWED: { severity: NARROW, direction: "input / output", meaning: "Open extras became a schema." },
  ADDITIONAL_PROPERTIES_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "Extra-property schema was removed." },
  OUTPUT_ADDITIONAL_PROPERTIES_OPENED: { severity: "breaking", direction: "output", meaning: "Output additionalProperties opened, so the server may emit keys the baseline reader schema rejected." },
  UNEVALUATED_PROPERTIES_CLOSED: { severity: "input: breaking; output: review", direction: "input / output", meaning: "Candidate now rejects unevaluated properties." },
  UNEVALUATED_PROPERTIES_OPENED: { severity: "input: compatible; output: breaking", direction: "input / output", meaning: "Candidate no longer closes unevaluated properties." },
  UNEVALUATED_PROPERTIES_NARROWED: { severity: NARROW, direction: "input / output", meaning: "Open unevaluated properties became a schema." },
  UNEVALUATED_ITEMS_CLOSED: { severity: NARROW, direction: "input / output", meaning: "Candidate now rejects unevaluated items." },
  DEPENDENT_REQUIRED_ADDED: { severity: "breaking", direction: "input", meaning: "A property now requires another property when present." },
  DEPENDENT_REQUIRED_REMOVED: { severity: "compatible", direction: "input", meaning: "A property no longer requires another property when present." },
  OUTPUT_DEPENDENT_REQUIRED_ADDED: { severity: "compatible", direction: "output", meaning: "Output now guarantees a dependent required field." },
  OUTPUT_DEPENDENT_REQUIRED_REMOVED: { severity: "breaking", direction: "output", meaning: "Output no longer guarantees a dependent required field." },
  DEPENDENT_SCHEMA_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds dependentSchemas." },
  DEPENDENT_SCHEMA_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes dependentSchemas." },
  PATTERN_PROPERTIES_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds patternProperties." },
  PATTERN_PROPERTIES_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes patternProperties." },
  COMPOSITION_CHANGED: { severity: "review", direction: "input / output", meaning: "anyOf, allOf, oneOf, $ref, $dynamicRef, if, then, else, or not could not be proven." },
  UNKNOWN_KEYWORD_CHANGED: { severity: "review", direction: "input / output", meaning: "A keyword outside the compatibility subset changed." },
  MCP_HEADER_CHANGED: { severity: "review", direction: "input", meaning: "x-mcp-header mapping changed. Compared only on input." },
  NOT_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds a not constraint that can reject previously accepted values." },
  NOT_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes a not constraint." },
  CONDITIONAL_NARROWED: { severity: "breaking", direction: "input / output", meaning: "if / then / else changed and a certified witness distinguishes the schemas." },
  SCHEMA_CONTRAVENTION: { severity: "breaking", direction: "input", meaning: "A certified witness is accepted by the baseline input schema and rejected by the candidate. Also used when a $defs change certifies." },
  OUTPUT_GUARANTEE_WEAKENED: { severity: "breaking", direction: "output", meaning: "A certified witness is produced under the candidate output schema and rejected by the baseline reader schema." },
  ONE_OF_OVERLAP: { severity: "breaking", direction: "input / output", meaning: "A baseline value that matched exactly one oneOf branch matches zero or several candidate branches." },
  HOST_TOOL_DROPPED: { severity: "breaking", direction: "host", meaning: "Claude Code assembled name is longer than 128 characters, so the tool is omitted." },
  HOST_NAME_BUDGET: { severity: "review", direction: "host", meaning: "Cursor combined server-key plus tool-name length is over 60, or a VS Code rewritten name is over 64. The assembled catalog keeps the tool." },
  HOST_NAME_COLLISION: { severity: "breaking", direction: "host", meaning: "Two tools rewrite to the same host-visible name. Later tools are omitted from the assembled catalog." },
  HOST_SANITIZER_UNPROVEN: { severity: "review", direction: "host", meaning: "A named host schema still has $ref, $defs, or definitions." },
  BEHAVIOR_TOOL_MISSING: { severity: "breaking", direction: "behavior", meaning: "Allowlisted tool name is not in the captured catalog." },
  BEHAVIOR_ARGS_UNPROVEN: { severity: "review", direction: "behavior", meaning: "A minimal argument object could not be generated from inputSchema." },
  BEHAVIOR_CALL_FAILED: { severity: "breaking", direction: "behavior", meaning: "A proven argument object failed tools/call, or the result set isError: true." },
  BEHAVIOR_OUTPUT_MISMATCH: { severity: "breaking", direction: "behavior", meaning: "structuredContent does not satisfy the declared outputSchema." },
  BEHAVIOR_INVALID_ARGS_ACCEPTED: { severity: "breaking", direction: "behavior", meaning: "The tool succeeded when a required argument was omitted." },
  BEHAVIOR_PROCESS_CRASHED: { severity: "breaking", direction: "behavior", meaning: "The server process ended during or after tools/call." },
  BEHAVIOR_CONTENT_MISMATCH: { severity: "review", direction: "behavior", meaning: "A single JSON text content entry disagrees with structuredContent." },
  BEHAVIOR_CONTENT_MISSING: { severity: "breaking", direction: "behavior", meaning: "Successful call returned no content array." },
  BEHAVIOR_STRUCTURED_CONTENT_MISSING: { severity: "breaking", direction: "behavior", meaning: "Tool declares outputSchema and a successful call returned no structuredContent." }
};
if (isCliEntry()) {
  void main(process.argv).then((code) => {
    process.exitCode = code;
  });
}
export {
  isCliEntry,
  main,
  resolveBundledPath,
  resolveCatalogPath
};
