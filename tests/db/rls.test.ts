import { beforeAll, describe, expect, it } from "vitest";
import { as, createDb, createUser, type Db } from "./harness";

const ADMIN = "00000000-0000-4000-8000-000000000001";
const ALICE = "00000000-0000-4000-8000-000000000002";
const BOB = "00000000-0000-4000-8000-000000000003";
const CARA = "00000000-0000-4000-8000-000000000004";

let db: Db;
let aliceCode: string;

beforeAll(async () => {
  db = await createDb();
  await createUser(db, ADMIN, "owner@example.com");
  await db.query(`update public.profiles set role = 'admin' where id = $1`, [ADMIN]);
  aliceCode = await createUser(db, ALICE, "alice@example.com", { display_name: "Alice" });
  // Bob signs up through Alice's referral link.
  await createUser(db, BOB, "bob@example.com", { ref_code: aliceCode.toLowerCase() });
  // Cara tries to pass a made-up code.
  await createUser(db, CARA, "cara@example.com", { ref_code: "CQ-ZZZZZZ" });
}, 60_000);

describe("profiles", () => {
  it("gives every member a unique, well-formed referral code", async () => {
    const { rows } = await db.query<{ referral_code: string }>(`select referral_code from public.profiles`);
    const codes = rows.map((r) => r.referral_code);
    expect(new Set(codes).size).toBe(codes.length);
    codes.forEach((c) => expect(c).toMatch(/^CQ-[A-HJ-NP-Z2-9]{6}$/));
  });

  it("links a referred signup to the referrer and ignores unknown codes", async () => {
    const { rows } = await db.query<{ id: string; referred_by: string | null }>(
      `select id, referred_by from public.profiles where id in ($1, $2)`,
      [BOB, CARA],
    );
    expect(rows.find((r) => r.id === BOB)?.referred_by).toBe(ALICE);
    expect(rows.find((r) => r.id === CARA)?.referred_by).toBeNull();
  });

  it("lets a member read only their own profile", async () => {
    const rows = await as(db, "authenticated", BOB, async (q) => (await q(`select id from public.profiles`)).rows);
    expect(rows).toEqual([{ id: BOB }]);
  });

  it("hides profiles from visitors", async () => {
    await expect(as(db, "anon", null, (q) => q(`select id from public.profiles`))).rejects.toThrow(/permission denied/);
  });

  it("lets admins read every profile", async () => {
    const rows = await as(db, "authenticated", ADMIN, async (q) => (await q(`select id from public.profiles`)).rows);
    expect(rows).toHaveLength(4);
  });

  it("lets a member change their display name but not role, points or referrer", async () => {
    await as(db, "authenticated", BOB, (q) => q(`update public.profiles set display_name = 'Bob' where id = $1`, [BOB]));
    for (const sql of [
      `update public.profiles set role = 'admin' where id = $1`,
      `update public.profiles set points = 999 where id = $1`,
      `update public.profiles set referred_by = null where id = $1`,
      `update public.profiles set referral_code = 'CQ-AAAAAA' where id = $1`,
    ]) {
      await expect(as(db, "authenticated", BOB, (q) => q(sql, [BOB]))).rejects.toThrow(/permission denied/);
    }
    const { rows } = await db.query<{ role: string; display_name: string }>(
      `select role, display_name from public.profiles where id = $1`,
      [BOB],
    );
    expect(rows[0]).toEqual({ role: "user", display_name: "Bob" });
  });

  it("does not let a member rename someone else", async () => {
    const res = await as(db, "authenticated", BOB, (q) =>
      q(`update public.profiles set display_name = 'x' where id = $1`, [ALICE]),
    );
    expect(res.affectedRows).toBe(0);
  });
});

describe("builds", () => {
  it("shows visitors only published builds", async () => {
    await db.query(
      `insert into public.builds (number, slug, title, category, published) values (2, 'draft-build', 'Draft', 'AI', false)`,
    );
    const rows = await as(db, "anon", null, async (q) => (await q(`select number from public.builds order by number`)).rows);
    expect(rows).toEqual([{ number: 1 }]);
  });

  it("stops members from adding, editing or deleting builds", async () => {
    await expect(
      as(db, "authenticated", ALICE, (q) =>
        q(`insert into public.builds (number, slug, title, category) values (9, 'x', 'x', 'x')`),
      ),
    ).rejects.toThrow(/row-level security/);
    const upd = await as(db, "authenticated", ALICE, (q) => q(`update public.builds set title = 'hacked'`));
    expect(upd.affectedRows).toBe(0);
    const del = await as(db, "authenticated", ALICE, (q) => q(`delete from public.builds`));
    expect(del.affectedRows).toBe(0);
  });

  it("stops visitors from writing builds at all", async () => {
    await expect(as(db, "anon", null, (q) => q(`delete from public.builds`))).rejects.toThrow(/permission denied/);
  });

  it("lets admins manage builds, including drafts", async () => {
    const rows = await as(db, "authenticated", ADMIN, async (q) => {
      await q(`update public.builds set title = 'Draft two' where number = 2`);
      return (await q(`select number, title from public.builds order by number`)).rows;
    });
    expect(rows).toEqual([
      { number: 1, title: "Animated Authentication Interface" },
      { number: 2, title: "Draft two" },
    ]);
  });

  it("rejects unsafe link schemes", async () => {
    for (const url of ["javascript:alert(1)", "//evil.example", "http://plain.example", "data:text/html,x"]) {
      await expect(
        db.query(`update public.builds set demo_url = $1 where number = 1`, [url]),
      ).rejects.toThrow(/check constraint/);
    }
  });
});

describe("enquiries and referral points", () => {
  it("does not let browsers create enquiries directly", async () => {
    await expect(
      as(db, "anon", null, (q) =>
        q(`insert into public.enquiries (name, email, project_type, message) values ('a', 'a@b.co', 'website', 'hi')`),
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it("raises a pending points request when a referred person contacts CQ, once per email", async () => {
    const insert = (email: string, userId: string | null) =>
      as(db, "service_role", null, (q) =>
        q(
          `insert into public.enquiries (name, email, project_type, message, user_id, referrer_id)
           values ('Bob', $1, 'website', 'I need a site', $2, $3)`,
          [email, userId, ALICE],
        ),
      );
    await insert("bob@example.com", BOB);
    await insert("BOB@example.com", BOB); // same person again
    await insert("alice@example.com", ALICE); // Alice using her own code
    const { rows } = await db.query<{ status: string; referrer_id: string }>(
      `select status, referrer_id from public.points_requests`,
    );
    expect(rows).toEqual([{ status: "pending", referrer_id: ALICE }]);
  });

  it("lets the referrer see their request but not other members' enquiries", async () => {
    const reqs = await as(db, "authenticated", ALICE, async (q) => (await q(`select status from public.points_requests`)).rows);
    expect(reqs).toEqual([{ status: "pending" }]);
    const others = await as(db, "authenticated", CARA, async (q) => (await q(`select id from public.enquiries`)).rows);
    expect(others).toEqual([]);
  });

  it("refuses approval from anyone but an admin", async () => {
    const { rows } = await db.query<{ id: string }>(`select id from public.points_requests`);
    await expect(
      as(db, "authenticated", ALICE, (q) => q(`select public.decide_points_request($1, true, 500)`, [rows[0].id])),
    ).rejects.toThrow(/not allowed/);
  });

  it("adds points only when an admin approves, and only once", async () => {
    const { rows } = await db.query<{ id: string }>(`select id from public.points_requests`);
    const id = rows[0].id;
    await as(db, "authenticated", ADMIN, (q) => q(`select public.decide_points_request($1, true, 75, 'Contacted on WhatsApp')`, [id]));
    await expect(
      as(db, "authenticated", ADMIN, (q) => q(`select public.decide_points_request($1, true, 75)`, [id])),
    ).rejects.toThrow(/already decided/);
    const p = await db.query<{ points: number }>(`select points from public.profiles where id = $1`, [ALICE]);
    expect(p.rows[0].points).toBe(75);
    const log = await db.query<{ action: string }>(`select action from public.audit_log`);
    expect(log.rows).toEqual([{ action: "points.approve" }]);
  });

  it("gives members their own referral counts only", async () => {
    const stats = await as(db, "authenticated", ALICE, async (q) => (await q(`select * from public.my_referral_stats()`)).rows[0]);
    expect(stats).toEqual({ signups: 1, enquiries: 3, approved: 1, pending: 0 });
    const overview = await as(db, "authenticated", ALICE, async (q) => (await q(`select id from public.referral_overview`)).rows);
    expect(overview).toEqual([{ id: ALICE }]);
  });
});

describe("rate limiting and admin-only functions", () => {
  it("counts hits per window and blocks past the limit", async () => {
    const results: boolean[] = [];
    for (let i = 0; i < 4; i++) {
      results.push(
        await as(db, "service_role", null, async (q) =>
          (await q<{ ok: boolean }>(`select public.rate_limit_hit('test:1', 3, 60) as ok`)).rows[0].ok,
        ),
      );
    }
    expect(results).toEqual([true, true, true, false]);
  });

  it("keeps the rate limiter away from browsers", async () => {
    await expect(
      as(db, "anon", null, (q) => q(`select public.rate_limit_hit('x', 1, 60)`)),
    ).rejects.toThrow(/permission denied/);
    await expect(
      as(db, "authenticated", ALICE, (q) => q(`select public.rate_limit_hit('x', 1, 60)`)),
    ).rejects.toThrow(/permission denied/);
  });

  it("keeps the audit log and storage writes admin-only", async () => {
    await expect(
      as(db, "authenticated", ALICE, (q) => q(`select public.log_admin_action('x', 'y')`)),
    ).rejects.toThrow(/not allowed/);
    await expect(
      as(db, "authenticated", ALICE, (q) => q(`insert into storage.objects (bucket_id, name) values ('media', 'x.webp')`)),
    ).rejects.toThrow(/row-level security/);
    const ok = await as(db, "authenticated", ADMIN, (q) =>
      q(`insert into storage.objects (bucket_id, name) values ('media', 'x.webp')`),
    );
    expect(ok.affectedRows).toBe(1);
  });
});
