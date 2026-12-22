// A small stand-in for a hosted Supabase project, for development and tests on this computer only. It answers the
// sign-in, data and file requests this app makes, in front of a real Postgres (`database.mjs`), so every query still
// passes the project's own row-level security. It covers what the app uses, not everything Supabase does.
import { createServer } from "node:http";
import { createSign, createVerify, generateKeyPairSync, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const LOCAL = { url: "http://127.0.0.1:54321", anon: "sb_publishable_local", service: "sb_secret_local" };
const HOUR = 3600;

class Reply extends Error {
  constructor(status, body) {
    super(body.msg ?? body.message);
    this.status = status;
    this.body = body;
  }
}
const q = (name) => `"${name.replaceAll('"', '""')}"`;

/* ---------- Tokens and passwords ---------- */

function signer() {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" }), kid = randomBytes(6).toString("hex");
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return {
    jwks: { keys: [{ ...publicKey.export({ format: "jwk" }), kid, alg: "ES256", use: "sig", key_ops: ["verify"] }] },
    sign(claims) {
      const text = `${b64({ alg: "ES256", kid, typ: "JWT" })}.${b64(claims)}`;
      return `${text}.${createSign("SHA256").update(text).sign({ key: privateKey, dsaEncoding: "ieee-p1363" }, "base64url")}`;
    },
    read(token) {
      const [head, body, mark] = token.split(".");
      if (!mark || !createVerify("SHA256").update(`${head}.${body}`).verify({ key: publicKey, dsaEncoding: "ieee-p1363" }, mark, "base64url")) return null;
      const claims = JSON.parse(Buffer.from(body, "base64url").toString());
      return claims.exp * 1000 > Date.now() ? claims : null;
    },
  };
}
const seal = (password, salt = randomBytes(16).toString("hex")) => `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
const opens = (password, sealed) => Boolean(sealed) && timingSafeEqual(Buffer.from(seal(password, sealed.split(":")[0])), Buffer.from(sealed));

/* ---------- Reading a data request ---------- */

/** "id,name,maps(id,created_at)" as a list of columns and embedded tables. */
function columns(text) {
  const out = [];
  let depth = 0, word = "", inner = "";
  const push = () => word && (out.push(inner ? { table: word, columns: columns(inner) } : { name: word }), (word = inner = ""));
  for (const c of text) {
    if (c === ")" && --depth === 0) continue;
    if (depth) inner += c;
    else if (c === ",") push();
    else if (c !== "(" && c !== " ") word += c;
    if (c === "(") depth++;
  }
  push();
  return out;
}
const OPERATORS = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=", like: "like", ilike: "ilike" };
const RESERVED = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);

/** Builds the SQL for one request. Values are always parameters; names are checked against the real schema. */
class Query {
  params = [];
  constructor(schema, table) {
    if (!schema.tables[table]) throw new Reply(404, { code: "PGRST205", message: `Could not find the table 'public.${table}'` });
    this.schema = schema;
    this.table = table;
  }
  type(name, table = this.table) {
    const type = this.schema.tables[table][name];
    if (!type) throw new Reply(400, { code: "42703", message: `column ${table}.${name} does not exist` });
    return type;
  }
  value(v, type) {
    return `$${this.params.push(v)}::text::${type}`;
  }
  where(search) {
    const parts = [...search].filter(([k]) => !RESERVED.has(k)).map(([path, text]) => {
      const no = text.startsWith("not."), [, op, raw] = /^(\w+)\.(.*)$/s.exec(no ? text.slice(4) : text) ?? [];
      // "value->>id" reaches one field inside a JSON column.
      const [name, field] = path.split("->>"), column = this.type(name) && (field ? `(${q(name)} ->> '${field.replaceAll("'", "''")}')` : q(name)), type = field ? "text" : this.type(name);
      let sql;
      if (op === "is") sql = `${column} is ${{ null: "null", true: "true", false: "false" }[raw]}`;
      else if (op === "in") sql = `${column} in (${[...raw.slice(1, -1).matchAll(/"((?:[^"\\]|\\.)*)"|([^,]+)/g)].map((m) => this.value(m[1]?.replace(/\\(.)/g, "$1") ?? m[2], type)).join(",") || "null"})`;
      else if (OPERATORS[op]) sql = `${column} ${OPERATORS[op]} ${this.value(raw, type)}`;
      else throw new Reply(400, { code: "PGRST100", message: `The local server doesn't know the filter "${text}"` });
      return no ? `not (${sql})` : sql;
    });
    return parts.length ? ` where ${parts.join(" and ")}` : "";
  }
  /** The columns to return. An embedded table is one object when this row points at it, and a list when it points here. */
  pick(list, table = this.table, from = q(table)) {
    return list.map((c) => {
      if (c.name === "*") return `${from}.*`;
      if (c.name) return this.type(c.name, table) && `${from}.${q(c.name)}`;
      const up = this.schema.keys.find((k) => k.child === table && k.parent === c.table), down = this.schema.keys.find((k) => k.child === c.table && k.parent === table);
      if (!up && !down) throw new Reply(400, { code: "PGRST200", message: `Could not find a relationship between '${table}' and '${c.table}'` });
      const count = c.columns.length === 1 && c.columns[0].name === "count" && !this.schema.tables[c.table].count;
      const inner = `select ${count ? "count(*)::int as count" : this.pick(c.columns, c.table)} from public.${q(c.table)} where ${up ? `${q(c.table)}.${q(up.parentColumn)} = ${from}.${q(up.column)}` : `${q(c.table)}.${q(down.column)} = ${from}.${q(down.parentColumn)}`}`;
      return `(select ${up ? "to_json(e)" : "coalesce(json_agg(e), '[]')"} from (${inner}) e) as ${q(c.table)}`;
    }).join(", ");
  }
  tail(search) {
    const order = search.get("order")?.split(",").map((o) => {
      const [name, ...how] = o.split(".");
      return this.type(name) && `${q(name)}${how.includes("desc") ? " desc" : ""}${how.includes("nullsfirst") ? " nulls first" : how.includes("nullslast") ? " nulls last" : ""}`;
    });
    const number = (k) => (search.has(k) ? ` ${k} ${Number.parseInt(search.get(k), 10)}` : "");
    return `${order ? ` order by ${order.join(", ")}` : ""}${number("limit")}${number("offset")}`;
  }
}

function dataSql(schema, method, table, search, body, prefer) {
  const query = new Query(schema, table), target = `public.${q(table)}`, list = columns(search.get("select") ?? "*");
  if (method === "GET" || method === "HEAD") {
    const where = query.where(search);
    return { sql: `select row_to_json(r) row from (select ${query.pick(list)} from ${target}${where}${query.tail(search)}) r`, count: `select count(*)::int n from ${target}${where}`, params: query.params };
  }
  const back = prefer.includes("return=representation"), wrap = (sql) => ({ sql: back ? `with ${q(table)} as (${sql} returning *) select row_to_json(r) row from (select ${query.pick(list)} from ${q(table)}) r` : sql, params: query.params });
  if (method === "DELETE") return wrap(`delete from ${target}${query.where(search)}`);

  const rows = Array.isArray(body) ? body : [body], names = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  names.forEach((n) => query.type(n));
  const cols = names.map(q).join(", "), data = `$${query.params.push(JSON.stringify(method === "PATCH" ? body : rows))}::text::json`;
  if (method === "PATCH") return wrap(`update ${target} set (${cols}) = (select ${cols} from json_populate_record(null::${target}, ${data}))${query.where(search)}`);
  const on = search.get("on_conflict"), merge = prefer.includes("resolution=merge-duplicates");
  const keys = on ? on.split(",") : schema.primary[table];
  const conflict = merge ? ` on conflict (${keys.map(q).join(", ")}) do update set ${names.map((n) => `${q(n)} = excluded.${q(n)}`).join(", ")}` : prefer.includes("resolution=ignore-duplicates") ? " on conflict do nothing" : "";
  return wrap(names.length ? `insert into ${target} (${cols}) select ${cols} from json_populate_recordset(null::${target}, ${data})${conflict}` : `insert into ${target} default values`);
}

async function readSchema(db) {
  const cols = await db.query("select table_name t, column_name c, format_type(a.atttypid, a.atttypmod) ty from information_schema.columns i join pg_attribute a on a.attrelid = format('public.%I', table_name)::regclass and a.attname = column_name where table_schema = 'public'");
  const keys = await db.query(`select c.conrelid::regclass::text child, a.attname "column", c.confrelid::regclass::text parent, p.attname "parentColumn" from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1] join pg_attribute p on p.attrelid = c.confrelid and p.attnum = c.confkey[1] where c.contype = 'f' and c.connamespace = 'public'::regnamespace`);
  const primary = await db.query("select c.conrelid::regclass::text t, array_agg(a.attname::text order by a.attnum) k from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey) where c.contype = 'p' and c.connamespace = 'public'::regnamespace group by 1");
  const rpc = await db.query("select proname n, proargnames a, array(select format_type(x, null) from unnest(proargtypes::oid[]) x) t from pg_proc where pronamespace = 'public'::regnamespace");
  const tables = {};
  for (const { t, c, ty } of cols.rows) (tables[t] ??= {})[c] = ty;
  return { tables, keys: keys.rows, primary: Object.fromEntries(primary.rows.map((r) => [r.t, r.k])), rpc: Object.fromEntries(rpc.rows.map((r) => [r.n, Object.fromEntries((r.a ?? []).map((n, i) => [n, r.t[i]]))])) };
}

/* ---------- The server ---------- */

export async function startLocal(db, { port = 54321, host = "127.0.0.1" } = {}) {
  const schema = await readSchema(db), jwt = signer(), refresh = new Map();

  const shape = (u) => u && ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email ?? "", is_anonymous: u.is_anonymous, email_confirmed_at: u.email_confirmed_at, user_metadata: u.raw_user_meta_data, app_metadata: { provider: u.is_anonymous ? "anonymous" : "email" }, identities: [], created_at: u.created_at, updated_at: u.created_at });
  const findUser = async (column, value) => (await db.query(`select * from auth.users where ${column} = $1`, [value])).rows[0];
  const session = (u) => {
    const now = Math.floor(Date.now() / 1000), refresh_token = randomBytes(18).toString("base64url");
    refresh.set(refresh_token, u.id);
    return {
      access_token: jwt.sign({ iss: `http://${host}:${port}/auth/v1`, sub: u.id, aud: "authenticated", role: "authenticated", email: u.email ?? "", is_anonymous: u.is_anonymous, session_id: randomBytes(8).toString("hex"), iat: now, exp: now + HOUR }),
      token_type: "bearer", expires_in: HOUR, expires_at: now + HOUR, refresh_token, user: shape(u),
    };
  };
  const taken = () => new Reply(422, { code: 422, error_code: "user_already_exists", msg: "User already registered" });
  const weak = () => new Reply(422, { code: 422, error_code: "weak_password", msg: "Password should be at least 6 characters." });

  /** Who is asking: the server itself, someone signed in, or anyone. */
  const asker = (headers) => {
    const token = /^Bearer (.+)$/.exec(headers.authorization ?? "")?.[1] ?? headers.apikey;
    if (token === LOCAL.service) return { role: "service_role", claims: { role: "service_role" } };
    if (!token || token === LOCAL.anon) return { role: "anon", claims: { role: "anon" } };
    const claims = jwt.read(token);
    if (!claims) throw new Reply(401, { code: "PGRST301", message: "JWT expired", msg: "invalid JWT" });
    return { role: "authenticated", claims };
  };
  /** Runs as that person, so the row-level security of the migrations decides what they can see and change. */
  const as = (who, work) => db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true), set_config('role', $2, true)", [JSON.stringify(who.claims), who.role]);
    return work(tx);
  });

  async function auth(method, path, search, headers, body) {
    if (path === "settings") return { external: { email: true, anonymous_users: true }, disable_signup: false, mailer_autoconfirm: true };
    if (path === ".well-known/jwks.json") return jwt.jwks;
    if (path === "signup") {
      const { email, password, data = {} } = body;
      if (email && (password ?? "").length < 6) throw weak();
      if (email && (await findUser("email", email.toLowerCase()))) throw taken();
      const { rows } = await db.query("insert into auth.users (email, encrypted_password, email_confirmed_at, raw_user_meta_data, is_anonymous) values ($1, $2, $3, $4, $5) returning *", [email?.toLowerCase() ?? null, email ? seal(password) : null, email ? new Date() : null, data, !email]);
      return session(rows[0]);
    }
    if (path === "token") {
      if (search.get("grant_type") === "refresh_token") {
        const u = await findUser("id", refresh.get(body.refresh_token) ?? null);
        if (!u) throw new Reply(400, { code: 400, error_code: "refresh_token_not_found", msg: "Invalid Refresh Token: Refresh Token Not Found" });
        refresh.delete(body.refresh_token);
        return session(u);
      }
      const u = await findUser("email", body.email?.toLowerCase() ?? null);
      if (!u || !opens(body.password ?? "", u.encrypted_password)) throw new Reply(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
      return session(u);
    }
    const who = asker(headers), other = /^admin\/users\/([\w-]+)$/.exec(path)?.[1];
    if (other) {
      if (who.role !== "service_role") throw new Reply(403, { code: 403, error_code: "not_admin", msg: "User not allowed" });
      const u = await findUser("id", other);
      if (!u) throw new Reply(404, { code: 404, error_code: "user_not_found", msg: "User not found" });
      if (method === "DELETE") await db.query("delete from auth.users where id = $1", [other]);
      return method === "DELETE" ? {} : shape(u);
    }
    const me = who.claims.sub && (await findUser("id", who.claims.sub));
    if (!me) throw new Reply(403, { code: 403, error_code: "user_not_found", msg: "User from sub claim in JWT does not exist" });
    if (path === "logout") return null;
    if (path === "user" && method === "PUT") {
      const { email, password, data } = body, held = email && (await findUser("email", email.toLowerCase()));
      if (held && held.id !== me.id) throw new Reply(422, { code: 422, error_code: "email_exists", msg: "A user with this email address has already been registered" });
      if (password !== undefined && me.is_anonymous) throw new Reply(422, { code: 422, error_code: "validation_failed", msg: "A guest needs an email before a password" });
      if (password !== undefined && password.length < 6) throw weak();
      const { rows } = await db.query("update auth.users set email = coalesce($2, email), encrypted_password = coalesce($3, encrypted_password), raw_user_meta_data = raw_user_meta_data || $4, is_anonymous = is_anonymous and $2::text is null where id = $1 returning *", [me.id, email?.toLowerCase() ?? null, password ? seal(password) : null, data ?? {}]);
      return shape(rows[0]);
    }
    if (path === "user") return shape(me);
    throw new Reply(404, { code: 404, msg: `The local server doesn't know auth/${path}` });
  }

  async function data(method, path, search, headers, body) {
    const who = asker(headers), prefer = headers.prefer ?? "", fn = /^rpc\/(\w+)$/.exec(path)?.[1];
    if (fn) {
      const args = schema.rpc[fn], names = Object.keys(body ?? {});
      if (!args) throw new Reply(404, { code: "PGRST202", message: `Could not find the function public.${fn}` });
      return { body: (await as(who, (tx) => tx.query(`select to_json(public.${q(fn)}(${names.map((n, i) => `${q(n)} => $${i + 1}::text::${args[n]}`).join(", ")})) v`, names.map((n) => String(body[n]))))).rows[0]?.v ?? null };
    }
    const { sql, count, params } = dataSql(schema, method, path, search, body, prefer), one = headers.accept?.includes("vnd.pgrst.object");
    return as(who, async (tx) => {
      const rows = method === "HEAD" ? [] : (await tx.query(sql, params)).rows.map((r) => r.row);
      if (one && rows.length !== 1) throw new Reply(406, { code: "PGRST116", message: "Cannot coerce the result to a single JSON object", details: `The result contains ${rows.length} rows` });
      const total = count && prefer.includes("count=exact") ? (await tx.query(count, params)).rows[0].n : "*";
      const silent = method !== "GET" && method !== "HEAD" && !prefer.includes("return=representation");
      return { status: method === "POST" ? 201 : silent ? 204 : 200, body: silent ? undefined : one ? rows[0] : rows, headers: { "content-range": `${rows.length ? `0-${rows.length - 1}` : "*"}/${total}` } };
    });
  }

  /** Files: only their names are kept. The app reads text out of a PDF in the browser and never downloads it again. */
  async function files(method, path, headers, body) {
    const who = asker(headers), [, bucket, name] = /^object\/([^/]+)\/?(.*)$/.exec(path) ?? [];
    if (method === "POST" && name) {
      await as(who, (tx) => tx.query("insert into storage.objects (bucket_id, name) values ($1, $2)", [bucket, decodeURIComponent(name)]));
      return { Id: randomBytes(8).toString("hex"), Key: `${bucket}/${name}` };
    }
    if (method === "DELETE") return (await as(who, (tx) => tx.query("delete from storage.objects where bucket_id = $1 and name = any ($2) returning name", [bucket, body.prefixes ?? []]))).rows;
    throw new Reply(404, { message: `The local server doesn't know storage/${path}` });
  }

  const STATUS = { 23505: 409, 23503: 409, 42501: 403 };
  const server = createServer(async (req, res) => {
    const cors = { "access-control-allow-origin": req.headers.origin ?? "*", "access-control-allow-headers": req.headers["access-control-request-headers"] ?? "*", "access-control-allow-methods": "GET,HEAD,POST,PUT,PATCH,DELETE", "access-control-expose-headers": "content-range" };
    const send = (status, body, headers = {}) => {
      res.writeHead(status, { ...cors, "content-type": "application/json", ...headers });
      res.end(body === undefined || body === null || req.method === "HEAD" ? undefined : JSON.stringify(body));
    };
    if (req.method === "OPTIONS") return send(204);
    try {
      const url = new URL(req.url, LOCAL.url), [, part, path] = /^\/(auth|rest|storage)\/v1\/(.*)$/.exec(url.pathname) ?? [];
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const json = /json/.test(req.headers["content-type"] ?? "") && chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
      if (part === "auth") {
        const out = await auth(req.method, path, url.searchParams, req.headers, json);
        return send(out === null ? 204 : 200, out);
      }
      if (part === "storage") return send(200, await files(req.method, path, req.headers, json));
      if (part !== "rest") throw new Reply(404, { message: "Not found" });
      const out = await data(req.method, path, url.searchParams, req.headers, json);
      send(out.status ?? 200, out.body, out.headers);
    } catch (e) {
      if (e instanceof Reply) return send(e.status, e.body);
      // Everything else came from Postgres, in the shape PostgREST passes on.
      send(STATUS[e.code] ?? 400, { code: e.code ?? "XX000", message: e.message, details: e.detail ?? null, hint: e.hint ?? null });
    }
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(port, host, resolve));
  return { url: `http://${host}:${server.address().port}`, close: () => new Promise((r) => server.close(r)) };
}
