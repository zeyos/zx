import { translate } from '../../core/i18n.js';
import { uid } from '../../core/util.js';

/** @typedef {null|boolean|number|string|FilterJson[]|{[key:string]: FilterJson}} FilterJson */
/** @typedef {{kind:'condition', id:string, field:string, operator:string, value:FilterJson}} FilterCondition */
/** @typedef {{kind:'group', id:string, logic:'and'|'or', children:FilterNode[]}} FilterGroup */
/** @typedef {FilterCondition|FilterGroup} FilterNode */
/** @typedef {{version:1, root:FilterGroup}} FilterAst */
/** @typedef {{id:string, label:string, arity:'none'|'single'|'pair'|'many', types:string[]}} FilterOperator */
/** @typedef {{id:string, label:string, type:string, operators?:string[], defaultOperator?:string}} FilterField */
/** @typedef {{nodeId:string, code:string, message:string}} FilterValidationError */
/** @typedef {(key:string, ...args:unknown[]) => string} FilterText Resolves a message; a component passes its `msg()`. */

/**
 * Core operators are application-neutral IDs; an adapter maps them to executable query syntax. The
 * labels here are English data that hosts read. What `Filter` shows for a built-in is the
 * `filter.op.<id>` message, see {@link filterOperatorLabel}.
 */
export const filterOperators = /* @__PURE__ */ (() => Object.freeze([
  op('contains', 'contains', 'single', ['text']),
  op('notContains', 'does not contain', 'single', ['text']),
  op('eq', 'is', 'single', ['text', 'number', 'money', 'boolean', 'enum', 'status', 'priority', 'country', 'currency', 'unit', 'entity', 'date', 'datetime']),
  op('neq', 'is not', 'single', ['text', 'number', 'money', 'boolean', 'enum', 'status', 'priority', 'country', 'currency', 'unit', 'entity', 'date', 'datetime']),
  op('startsWith', 'starts with', 'single', ['text']),
  op('endsWith', 'ends with', 'single', ['text']),
  op('lt', 'is less than', 'single', ['number', 'money']),
  op('lte', 'is at most', 'single', ['number', 'money']),
  op('gt', 'is greater than', 'single', ['number', 'money']),
  op('gte', 'is at least', 'single', ['number', 'money']),
  op('on', 'is on', 'single', ['date', 'datetime']),
  op('notOn', 'is not on', 'single', ['date', 'datetime']),
  op('before', 'is before', 'single', ['date', 'datetime']),
  op('onOrBefore', 'is on or before', 'single', ['date', 'datetime']),
  op('after', 'is after', 'single', ['date', 'datetime']),
  op('onOrAfter', 'is on or after', 'single', ['date', 'datetime']),
  op('between', 'is between', 'pair', ['number', 'money', 'date', 'datetime']),
  op('notBetween', 'is not between', 'pair', ['number', 'money', 'date', 'datetime']),
  op('withinLast', 'is within the last', 'pair', ['date', 'datetime']),
  op('withinNext', 'is within the next', 'pair', ['date', 'datetime']),
  op('anyOf', 'is any of', 'many', ['enum', 'status', 'priority', 'country', 'currency', 'unit', 'entity']),
  op('noneOf', 'is none of', 'many', ['enum', 'status', 'priority', 'country', 'currency', 'unit', 'entity']),
  op('containsAny', 'contains any', 'many', ['tags']),
  op('containsAll', 'contains all', 'many', ['tags']),
  op('containsNone', 'contains none', 'many', ['tags']),
  op('isEmpty', 'is empty', 'none', ['text', 'number', 'money', 'date', 'datetime', 'boolean', 'enum', 'status', 'priority', 'country', 'currency', 'unit', 'entity', 'tags']),
  op('isNotEmpty', 'is not empty', 'none', ['text', 'number', 'money', 'date', 'datetime', 'boolean', 'enum', 'status', 'priority', 'country', 'currency', 'unit', 'entity', 'tags'])
]))();

/**
 * Operators for dates as a calendar names them. They take no value, so a saved filter means today on
 * the day it is read. Pass them to a filter whose backend knows them, `new Filter(el, { operators:
 * filterCalendarOperators })`: they are not among {@link filterOperators}, which every filter
 * offers. Zx does not evaluate them. When a week starts, and in which time zone a day begins, is for
 * the backend to say.
 */
export const filterCalendarOperators = /* @__PURE__ */ (() => Object.freeze([
  op('isToday', 'is today', 'none', ['date', 'datetime']),
  op('isYesterday', 'is yesterday', 'none', ['date', 'datetime']),
  op('isThisWeek', 'is this week', 'none', ['date', 'datetime']),
  op('isThisMonth', 'is this month', 'none', ['date', 'datetime']),
  op('isBeforeToday', 'is before today', 'none', ['date', 'datetime'])
]))();

/** The catalogue, for code that runs without a component. @type {FilterText} */
export const filterText = (key, ...args) => translate(key, args);

/** Built-in English labels by operator ID. */
const BUILT_IN_LABELS = /* @__PURE__ */ (() => new Map([...filterOperators, ...filterCalendarOperators].map((operator) => [operator.id, operator.label])))();

/**
 * The name to show for an operator. A built-in reads its `filter.op.<id>` message. A host-supplied
 * operator keeps its own label, or its lack of one, unless that label is the built-in text for its
 * ID: labels are compared rather than objects so that `operators: filterOperators`, or a spread of a
 * built-in that changes something else, translates too.
 * @param {FilterOperator} operator
 * @param {FilterText} [text=filterText]
 * @returns {string}
 */
export function filterOperatorLabel(operator, text = filterText) {
  const builtIn = BUILT_IN_LABELS.has(operator.id) && BUILT_IN_LABELS.get(operator.id) === operator.label;
  return builtIn ? text(`filter.op.${operator.id}`) : operator.label;
}

/** @returns {FilterAst} */
export function emptyFilterAst() {
  return { version: 1, root: { kind: 'group', id: uid('filter-root'), logic: 'and', children: [] } };
}

/** @param {Partial<FilterCondition>} [initial={}] @returns {FilterCondition} */
export function filterCondition(initial = {}) {
  return {
    kind: 'condition',
    id: String(initial.id || uid('filter-condition')),
    field: String(initial.field ?? ''),
    operator: String(initial.operator ?? ''),
    value: cloneFilterValue(initial.value ?? null)
  };
}

/**
 * Returns a defensive JSON-safe copy suitable for a condition value.
 * @param {unknown} value
 * @returns {FilterJson}
 */
export function cloneFilterValue(value) {
  return cloneJson(value);
}

/** @param {'and'|'or'} [logic='and'] @param {FilterNode[]} [children=[]] @returns {FilterGroup} */
export function filterGroup(logic = 'and', children = []) {
  return { kind: 'group', id: uid('filter-group'), logic, children };
}

/**
 * Parses untrusted state into a defensive JSON-safe AST. It rejects structural corruption but
 * deliberately keeps unknown field/operator IDs for semantic validation and migration UI.
 * @param {unknown} value
 * @param {{maxDepth?:number, maxConditions?:number}} [limits={}]
 * @returns {FilterAst}
 */
export function parseFilterAst(value, limits = {}) {
  const maxDepth = finiteLimit(limits.maxDepth, 3);
  const maxConditions = finiteLimit(limits.maxConditions, 50);
  if (!plainObject(value) || value.version !== 1 || !plainObject(value.root)) {
    throw new TypeError('Filter AST must have version 1 and a root group');
  }
  const ids = new Set();
  let conditions = 0;
  const visit = (raw, depth, root = false) => {
    if (!plainObject(raw)) throw new TypeError('Filter nodes must be plain objects');
    const id = String(raw.id ?? '').trim();
    if (!id || ids.has(id)) throw new TypeError('Filter node IDs must be non-empty and unique');
    ids.add(id);
    if (raw.kind === 'group') {
      if (depth > maxDepth) throw new RangeError('Filter group depth exceeds maxDepth');
      if (raw.logic !== 'and' && raw.logic !== 'or') throw new TypeError('Filter group logic must be and or or');
      if (!Array.isArray(raw.children)) throw new TypeError('Filter group children must be an array');
      return {
        kind: 'group', id, logic: raw.logic,
        children: raw.children.map((child) => visit(child, depth + 1, false))
      };
    }
    if (root || raw.kind !== 'condition') throw new TypeError('Filter root must be a group');
    conditions += 1;
    if (conditions > maxConditions) throw new RangeError('Filter condition count exceeds maxConditions');
    return {
      kind: 'condition', id,
      field: String(raw.field ?? ''), operator: String(raw.operator ?? ''),
      value: cloneJson(raw.value)
    };
  };
  const root = visit(value.root, 0, true);
  if (root.kind !== 'group') throw new TypeError('Filter root must be a group');
  return /** @type {FilterAst} */ ({ version: 1, root });
}

/** @param {FilterAst} value @returns {FilterAst} */
export function cloneFilterAst(value) {
  return parseFilterAst(value, { maxDepth: Infinity, maxConditions: Infinity });
}

/** @param {FilterAst} value @returns {string} */
export function stringifyFilterAst(value) {
  return JSON.stringify(cloneFilterAst(value));
}

/**
 * Performs field/operator/arity validation without compiling or executing the expression.
 * @param {FilterAst} ast
 * @param {FilterField[]} fields
 * @param {FilterOperator[]} [operators=filterOperators]
 * @returns {{valid:boolean, errors:FilterValidationError[]}}
 */
export function validateFilterAst(ast, fields, operators = filterOperators) {
  return checkFilterAst(ast, fields, operators, filterText);
}

/**
 * {@link validateFilterAst} with the messages of a component, not exported from the package.
 * @param {FilterAst} ast
 * @param {FilterField[]} fields
 * @param {FilterOperator[]} operators
 * @param {FilterText} [text=filterText] Resolves the messages of the errors.
 * @returns {{valid:boolean, errors:FilterValidationError[]}}
 */
export function checkFilterAst(ast, fields, operators, text = filterText) {
  const errors = [];
  const fieldMap = new Map((Array.isArray(fields) ? fields : []).map((field) => [String(field.id), field]));
  const operatorMap = new Map((Array.isArray(operators) ? operators : []).map((operator) => [String(operator.id), operator]));
  const visit = (node, root = false) => {
    if (node.kind === 'group') {
      if (!root && node.children.length === 0) errors.push(error(node.id, 'empty-group', text('filter.emptyGroup')));
      node.children.forEach((child) => visit(child));
      return;
    }
    const field = fieldMap.get(node.field);
    if (!field) errors.push(error(node.id, 'unknown-field', node.field ? text('filter.fieldUnavailable', node.field) : text('filter.fieldRequired')));
    const operator = operatorMap.get(node.operator);
    if (!operator) {
      errors.push(error(node.id, 'unknown-operator', node.operator ? text('filter.operatorUnavailable', node.operator) : text('filter.operatorRequired')));
      return;
    }
    if (field) {
      const allowed = Array.isArray(field.operators) && field.operators.length
        ? field.operators : operators.filter((candidate) => candidate.types.includes(field.type)).map((candidate) => candidate.id);
      if (!allowed.includes(operator.id) || !operator.types.includes(field.type)) {
        errors.push(error(node.id, 'operator-type', text('filter.operatorType', String(filterOperatorLabel(operator, text)), String(field.label))));
      }
    }
    if (!validArity(operator.arity, node.value)) {
      errors.push(error(node.id, 'value', text(operator.arity === 'pair' ? 'filter.valuePair'
        : operator.arity === 'many' ? 'filter.valueMany'
          : operator.arity === 'none' ? 'filter.valueNone' : 'filter.valueOne')));
    }
  };
  visit(ast.root, true);
  return { valid: errors.length === 0, errors };
}

/** @param {string} id @param {string} label @param {FilterOperator['arity']} arity @param {string[]} types @returns {FilterOperator} */
function op(id, label, arity, types) { return Object.freeze({ id, label, arity, types: Object.freeze(types) }); }

/** @param {string} nodeId @param {string} code @param {string} message @returns {FilterValidationError} */
function error(nodeId, code, message) { return { nodeId, code, message }; }

/** @param {FilterOperator['arity']} arity @param {FilterJson} value @returns {boolean} */
function validArity(arity, value) {
  if (arity === 'none') return value === null;
  if (arity === 'pair') return Array.isArray(value) && value.length === 2 && value.every(filled);
  if (arity === 'many') return Array.isArray(value) && value.length > 0 && value.every(filled);
  return filled(value);
}

/** @param {unknown} value @returns {boolean} */
function filled(value) { return value !== null && value !== undefined && !(typeof value === 'string' && value.trim() === ''); }

/** @param {unknown} value @param {WeakSet<object>} [seen=new WeakSet()] @returns {FilterJson} */
function cloneJson(value, seen = new WeakSet()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError('Filter values cannot contain non-finite numbers');
    return value;
  }
  if (typeof value !== 'object' || value instanceof Date || typeof value.nodeType === 'number') {
    throw new TypeError('Filter values must be JSON-safe');
  }
  if (seen.has(value)) throw new TypeError('Filter values cannot contain cycles');
  seen.add(value);
  if (Array.isArray(value)) {
    const result = value.map((item) => cloneJson(item, seen));
    seen.delete(value);
    return result;
  }
  if (!plainObject(value)) throw new TypeError('Filter values must be plain JSON objects');
  const result = {};
  for (const [key, item] of Object.entries(value)) {
    // Assignment to `__proto__` is special on ordinary objects. Defining an own data property
    // preserves the JSON member without changing the clone's prototype.
    Object.defineProperty(result, key, {
      value: cloneJson(item, seen), enumerable: true, configurable: true, writable: true
    });
  }
  seen.delete(value);
  return result;
}

/** @param {unknown} value @returns {boolean} */
function plainObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** @param {unknown} value @param {number} fallback @returns {number} */
function finiteLimit(value, fallback) {
  if (value === Infinity) return Infinity;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? Math.floor(number) : fallback;
}
