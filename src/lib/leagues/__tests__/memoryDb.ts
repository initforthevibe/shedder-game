// A tiny in-memory stand-in for the supabase client, enough for the league loaders: select with
// eq / in / gt / or-less filters, maybeSingle, insert, update (with optional error injection) and
// head counts. Embedded selects (`profile:profiles(...)`) are resolved through `embeds`.

type Row = Record<string, unknown>;

export interface MemoryDb {
  tables: Record<string, Row[]>;
  writes: { table: string; op: "insert" | "update"; values: Row }[];
  /** Make the next write on a table fail with this error. */
  failWith: Record<string, { code: string; message: string } | undefined>;
}

export function memoryDb(tables: Record<string, Row[]>, embeds: Record<string, (row: Row) => Row> = {}) {
  const state: MemoryDb = { tables, writes: [], failWith: {} };
  const db = {
    from(table: string) {
      const rows = (state.tables[table] ??= []);
      let mode: "select" | "insert" | "update" | "delete" = "select";
      let values: Row = {};
      let head = false;
      const filters: ((r: Row) => boolean)[] = [];
      const q: Record<string, unknown> = {};
      const run = () => {
        if (mode === "insert") {
          const err = state.failWith[table];
          state.writes.push({ table, op: "insert", values });
          if (err) return { data: null, error: err };
          rows.push({ id: `row-${rows.length + 1}`, ...values });
          return { data: null, error: null };
        }
        const hit = rows.filter((r) => filters.every((f) => f(r)));
        if (mode === "delete") {
          for (const r of hit) rows.splice(rows.indexOf(r), 1);
          return { data: null, error: null };
        }
        if (mode === "update") {
          const err = state.failWith[table];
          state.writes.push({ table, op: "update", values });
          if (err) return { data: null, error: err };
          for (const r of hit) Object.assign(r, values);
          return { data: hit, error: null };
        }
        const shaped = hit.map((r) => (embeds[table] ? embeds[table](r) : r));
        return { data: shaped, count: hit.length, error: null };
      };
      q.select = (_cols?: string, opts?: { head?: boolean }) => {
        head = !!opts?.head;
        return q;
      };
      q.eq = (c: string, v: unknown) => (filters.push((r) => r[c] === v), q);
      q.in = (c: string, v: unknown[]) => (filters.push((r) => v.includes(r[c])), q);
      q.neq = (c: string, v: unknown) => (filters.push((r) => r[c] !== v), q);
      q.gt = (c: string, v: string) => (filters.push((r) => String(r[c]) > v), q);
      q.gte = (c: string, v: string) => (filters.push((r) => String(r[c]) >= v), q);
      q.order = () => q;
      q.limit = () => q;
      q.or = () => q;
      q.insert = (v: Row) => ((mode = "insert"), (values = v), Promise.resolve(run()));
      q.delete = () => ((mode = "delete"), q);
      q.update = (v: Row) => ((mode = "update"), (values = v), q);
      const one = () => {
        const r = run();
        const data = Array.isArray(r.data) ? (r.data[0] ?? null) : r.data;
        return Promise.resolve({ data, error: r.error });
      };
      q.single = one;
      q.maybeSingle = one;
      q.then = (res: (v: unknown) => unknown) => {
        const r = run();
        return Promise.resolve(head ? { data: null, count: r.count, error: r.error } : r).then(res);
      };
      return q;
    },
  };
  return { db: db as never, state };
}
