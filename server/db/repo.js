/**
 * A small document-store layer on top of Firestore (firebase-admin).
 *
 * It replaces the Mongoose models the routes used to rely on. It keeps the
 * same method names (find / findOne / findById / create / findByIdAndUpdate /
 * updateOne / updateMany / deleteOne / countDocuments / exists ...) and the
 * same chaining (.sort / .limit / .select / .populate), so the route code
 * reads almost the same as before.
 *
 * How it works:
 *  - Each collection is a Firestore collection. Document ids are strings.
 *    Every returned document has `_id` and `id` (both the Firestore id), so
 *    the frontend keeps working unchanged.
 *  - Equality on ONE simple field is pushed down to Firestore; everything
 *    else (other filters, sorting, limits) is done in memory. That avoids
 *    needing composite indexes, and is fine for a small app. If a collection
 *    grows into the thousands, add indexes and push more filters down.
 *  - Field whitelists, required fields, defaults, number/date casting and
 *    enum checks run on every write, similar to Mongoose schemas.
 */
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';

export { FieldValue, Timestamp };

export const db = () => getFirestore();

/** Every model, by name, so `populate()` can look up the model a reference points to. */
const registry = {};

export function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export const isValidId = (id) => typeof id === 'string' && id.length > 0 && id.length < 1500 && !id.includes('/');

const isPlainObject = (v) =>
  v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date) && !(v instanceof Timestamp);

/** Firestore Timestamps become JS Dates, recursively. */
export function toPlain(v) {
  if (v instanceof Timestamp) return v.toDate();
  if (Array.isArray(v)) return v.map(toPlain);
  if (isPlainObject(v)) {
    const out = {};
    for (const [k, x] of Object.entries(v)) out[k] = toPlain(x);
    return out;
  }
  return v;
}

/** Firestore rejects `undefined`, so drop those keys recursively. */
export function stripUndefined(v) {
  if (Array.isArray(v)) return v.map(stripUndefined);
  if (isPlainObject(v)) {
    const out = {};
    for (const [k, x] of Object.entries(v)) if (x !== undefined) out[k] = stripUndefined(x);
    return out;
  }
  return v;
}

export function withId(snap) {
  return { ...toPlain(snap.data()), _id: snap.id, id: snap.id };
}

const comparable = (v) => (v instanceof Date ? v.getTime() : v instanceof Timestamp ? v.toMillis() : v);

function sameValue(a, b) {
  if (a instanceof Date || b instanceof Date) {
    const x = new Date(a).getTime();
    const y = new Date(b).getTime();
    return !Number.isNaN(x) && x === y;
  }
  return a === b;
}

function matchEq(value, arg) {
  if (Array.isArray(value)) return value.some((x) => sameValue(x, arg));
  return sameValue(value, arg);
}

function matchOperators(value, cond) {
  return Object.entries(cond).every(([op, arg]) => {
    const v = comparable(value);
    const a = comparable(arg);
    switch (op) {
      case '$in': return arg.some((x) => matchEq(value, x));
      case '$nin': return !arg.some((x) => matchEq(value, x));
      case '$ne': return !matchEq(value, arg);
      case '$eq': return matchEq(value, arg);
      case '$lt': return value != null && v < a;
      case '$lte': return value != null && v <= a;
      case '$gt': return value != null && v > a;
      case '$gte': return value != null && v >= a;
      case '$exists': return (value !== undefined) === Boolean(arg);
      default: throw httpError(500, `Unsupported query operator ${op}`);
    }
  });
}

/** Values found at a path such as "offerings.category" (arrays are walked). */
function valuesAt(doc, parts) {
  let cur = [doc];
  for (const p of parts) {
    cur = cur.flatMap((c) => {
      if (c === null || c === undefined) return [undefined];
      if (Array.isArray(c)) return c.map((x) => (x ? x[p] : undefined));
      return [c[p]];
    });
  }
  return cur;
}

export function matches(doc, where = {}) {
  return Object.entries(where).every(([key, cond]) => {
    if (key === '$or') return cond.some((sub) => matches(doc, sub));
    if (key === '$and') return cond.every((sub) => matches(doc, sub));
    const values = key === '_id' || key === 'id' ? [doc._id] : valuesAt(doc, key.split('.'));
    const test = (value) => (isPlainObject(cond) && Object.keys(cond).some((k) => k.startsWith('$'))
      ? matchOperators(value, cond)
      : matchEq(value, cond));
    return values.some(test);
  });
}

/** Picks one simple equality so Firestore can filter on it. */
function pushdown(where) {
  for (const [k, v] of Object.entries(where)) {
    if (k.startsWith('$') || k.includes('.') || k === '_id' || k === 'id') continue;
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return [k, v];
  }
  return null;
}

/** Plain equality fields of a filter, used to seed new documents on upsert. */
function equalityFields(where) {
  const out = {};
  for (const [k, v] of Object.entries(where)) {
    if (!k.startsWith('$') && !k.includes('.') && (v === null || typeof v !== 'object' || v instanceof Date)) out[k] = v;
  }
  return out;
}

function sortDocs(docs, sort) {
  const entries = Object.entries(sort || {});
  if (!entries.length) return docs;
  return docs.sort((a, b) => {
    for (const [k, dir] of entries) {
      const x = comparable(a[k]) ?? -Infinity;
      const y = comparable(b[k]) ?? -Infinity;
      if (x < y) return -dir;
      if (x > y) return dir;
    }
    return 0;
  });
}

async function fetchById(collection, id) {
  if (!isValidId(id)) return null;
  const snap = await collection.doc(id).get();
  return snap.exists ? withId(snap) : null;
}

async function fetchMany(collection, where = {}) {
  if (typeof where._id === 'string') {
    const doc = await fetchById(collection, where._id);
    return doc && matches(doc, where) ? [doc] : [];
  }
  const pd = pushdown(where);
  const query = pd ? collection.where(pd[0], '==', pd[1]) : collection;
  const snap = await query.get();
  return snap.docs.map(withId).filter((d) => matches(d, where));
}

function pick(doc, fields) {
  if (!fields) return doc;
  const keep = new Set(['_id', 'id', ...fields.split(/\s+/).filter(Boolean)]);
  const out = {};
  for (const k of Object.keys(doc)) if (keep.has(k)) out[k] = doc[k];
  return out;
}

/** Query returned by find / findOne / findById. Awaitable, with chainable sort / limit / select / populate. */
class Query {
  constructor(repo, { where = {}, id, one = false }) {
    this._repo = repo;
    this._where = where;
    this._id = id;
    this._one = one;
    this._sort = null;
    this._limit = null;
    this._populate = [];
  }

  sort(spec) { this._sort = spec; return this; }

  limit(n) { this._limit = n; return this; }

  select() { return this; }

  lean() { return this; }

  populate(path, fields) { this._populate.push({ path, fields }); return this; }

  async exec() {
    const col = this._repo.collection();
    let docs;
    if (this._id !== undefined) {
      const doc = await fetchById(col, this._id);
      docs = doc ? [doc] : [];
    } else {
      docs = await fetchMany(col, this._where);
    }
    sortDocs(docs, this._sort);
    if (this._limit != null) docs = docs.slice(0, this._limit);

    for (const { path, fields } of this._populate) {
      const target = registry[this._repo.refs[path]];
      if (!target) continue;
      const cache = new Map();
      for (const doc of docs) {
        const rid = doc[path];
        if (rid === null || rid === undefined) continue;
        const key = String(rid);
        if (!cache.has(key)) {
          const found = await target.findById(key);
          cache.set(key, found ? pick(found, fields) : null);
        }
        doc[path] = cache.get(key);
      }
    }
    return this._one ? docs[0] ?? null : docs;
  }

  then(resolve, reject) { return this.exec().then(resolve, reject); }

  catch(reject) { return this.exec().catch(reject); }
}

/**
 * Makes a model (collection + rules).
 *   collection  Firestore collection name
 *   fields      whitelist of stored fields (anything else is dropped, like Mongoose strict mode)
 *   required    fields that must be present after defaults are applied
 *   defaults    values used when a field is not provided
 *   casts       { field: 'number' | 'date' } converted on write
 *   enums       { field: [allowed values] } checked on write
 *   timestamps  { updatedAt: true|false } createdAt is always set on create
 *   refs        { field: 'ModelName' } for populate()
 */
export function createRepo(modelName, {
  collection,
  fields = null,
  required = [],
  defaults = {},
  casts = {},
  enums = {},
  timestamps = { updatedAt: false },
  refs = {},
}) {
  const repo = {
    modelName,
    refs,
    _fields: fields,
    _timestamps: timestamps,
    collection: () => db().collection(collection),

    /** Validates and cleans input (whitelist, casts, enums). */
    _prepare(input) {
      const out = {};
      for (const [k, v] of Object.entries(input || {})) {
        if (k === '_id' || k === 'id' || k === '__v' || v === undefined) continue;
        if (fields && !fields.includes(k)) continue;
        out[k] = castValue(k, v, casts[k]);
      }
      for (const [k, allowed] of Object.entries(enums)) {
        if (out[k] !== undefined && out[k] !== null && !allowed.includes(out[k])) {
          throw httpError(400, `${k} has an invalid value.`);
        }
      }
      return out;
    },

    /** The document a create() call would store (used by transactions). */
    prepareCreate(input) {
      const data = repo._prepare(input);
      const payload = { ...structuredClone(defaults), ...data };
      for (const f of required) {
        if (payload[f] === undefined || payload[f] === null || payload[f] === '') {
          throw httpError(400, `${f} is required.`);
        }
      }
      if (timestamps) {
        const now = new Date();
        payload.createdAt = now;
        if (timestamps.updatedAt) payload.updatedAt = now;
      }
      return payload;
    },

    newRef() { return repo.collection().doc(); },

    find(where = {}) { return new Query(repo, { where }); },

    findOne(where = {}) { return new Query(repo, { where, one: true }); },

    findById(id) { return new Query(repo, { id, one: true }); },

    async countDocuments(where = {}) { return (await fetchMany(repo.collection(), where)).length; },

    async exists(where = {}) {
      const doc = await new Query(repo, { where, one: true });
      return doc ? { _id: doc._id } : null;
    },

    /** Creates a document. Pass { id } to choose the id, or { id, unique: true } to fail if it exists. */
    async create(input, opts = {}) {
      const payload = repo.prepareCreate(input);
      const ref = opts.id ? repo.collection().doc(String(opts.id)) : repo.collection().doc();
      const body = stripUndefined(payload);
      if (opts.unique) {
        try {
          await ref.create(body);
        } catch (err) {
          if (err.code === 6) throw httpError(409, 'That already exists.');
          throw err;
        }
      } else {
        await ref.set(body);
      }
      return { ...toPlain(payload), _id: ref.id, id: ref.id };
    },

    async findByIdAndUpdate(id, update) {
      if (!isValidId(id)) return null;
      return updateRef(repo, repo.collection().doc(id), update);
    },

    async findOneAndUpdate(where, update, opts = {}) {
      const doc = await repo.findOne(where);
      if (doc) return updateRef(repo, repo.collection().doc(doc._id), update);
      if (opts.upsert) {
        const set = update.$set ?? update;
        return repo.create({ ...equalityFields(where), ...set, ...(update.$setOnInsert || {}) });
      }
      return null;
    },

    async updateOne(where, update) {
      const doc = await repo.findOne(where);
      if (doc) await updateRef(repo, repo.collection().doc(doc._id), update);
      return { matchedCount: doc ? 1 : 0 };
    },

    async updateMany(where, update) {
      const docs = await fetchMany(repo.collection(), where);
      const payload = buildUpdate(repo, update);
      if (!docs.length || !payload) return { matchedCount: docs.length };
      for (let i = 0; i < docs.length; i += 400) {
        const batch = db().batch();
        for (const d of docs.slice(i, i + 400)) batch.update(repo.collection().doc(d._id), payload);
        await batch.commit();
      }
      return { matchedCount: docs.length };
    },

    async findByIdAndDelete(id) {
      const doc = await fetchById(repo.collection(), id);
      if (doc) await repo.collection().doc(doc._id).delete();
      return doc;
    },

    async deleteOne(where) {
      const doc = await repo.findOne(where);
      if (doc) await repo.collection().doc(doc._id).delete();
      return { deletedCount: doc ? 1 : 0 };
    },

    async deleteMany(where) {
      const docs = await fetchMany(repo.collection(), where);
      for (let i = 0; i < docs.length; i += 400) {
        const batch = db().batch();
        for (const d of docs.slice(i, i + 400)) batch.delete(repo.collection().doc(d._id));
        await batch.commit();
      }
      return { deletedCount: docs.length };
    },

    /** Atomically reads, checks the filter again, and deletes (used to use up a one-time code). */
    async findOneAndDelete(where) {
      const candidate = await repo.findOne(where);
      if (!candidate) return null;
      const ref = repo.collection().doc(candidate._id);
      return db().runTransaction(async (t) => {
        const snap = await t.get(ref);
        if (!snap.exists) return null;
        const current = withId(snap);
        if (!matches(current, where)) return null;
        t.delete(ref);
        return current;
      });
    },
  };

  registry[modelName] = repo;
  return repo;
}

function castValue(key, value, type) {
  if (value === undefined || value === null) return value;
  if (type === 'number') {
    const n = typeof value === 'number' ? value : Number(value);
    if (value === '' || !Number.isFinite(n)) throw httpError(400, `${key} must be a number.`);
    return n;
  }
  if (type === 'date') {
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) throw httpError(400, `${key} must be a valid date.`);
    return d;
  }
  return value;
}

/** Builds the Firestore update payload from { $set, $inc } or a plain object. */
function buildUpdate(repo, update = {}) {
  const hasOps = update.$set || update.$inc;
  const set = hasOps ? update.$set || {} : update;
  const inc = hasOps ? update.$inc || {} : {};
  const payload = stripUndefined(repo._prepare(set));
  for (const [k, v] of Object.entries(inc)) {
    if (repo._fields && !repo._fields.includes(k)) continue;
    payload[k] = FieldValue.increment(Number(v));
  }
  if (repo._timestamps && repo._timestamps.updatedAt) payload.updatedAt = new Date();
  return Object.keys(payload).length ? payload : null;
}

async function updateRef(repo, ref, update) {
  const payload = buildUpdate(repo, update);
  if (payload) {
    try {
      await ref.update(payload);
    } catch (err) {
      if (err.code === 5) return null; // NOT_FOUND
      throw err;
    }
  }
  const snap = await ref.get();
  return snap.exists ? withId(snap) : null;
}

/** Runs a Firestore transaction (all reads first, then writes). */
export function runTransaction(fn) {
  return db().runTransaction(fn);
}
