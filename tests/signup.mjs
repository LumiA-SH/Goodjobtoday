import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

test("회원가입과 진영 정원 및 초대 코드 원자성", async () => {
  const db = new PGlite();
  const run = (sql) => db.exec(sql);
  const one = async (sql) => (await db.query(sql)).rows[0];
  await run(`create role anon;create role authenticated;create schema auth;
 create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
 create function auth.uid() returns uuid language sql as $$select current_setting('test.uid',true)::uuid$$;
 create schema storage;create table storage.buckets(id text,name text,public boolean,allowed_mime_types text[]);
 create table storage.objects(name text,bucket_id text);`);
  for (const file of readdirSync("supabase/migrations")
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    await run(readFileSync("supabase/migrations/" + file, "utf8"));
  }
  const admin = crypto.randomUUID();
  const applicant = crypto.randomUUID();
  await run(`set role anon;select signup_ready();reset role;
 insert into auth.users values('${admin}','root@example.invalid','{}');
 insert into accounts(id,account_type,login_id,display_name) values('${admin}','staff','root','최고 관리자');
 insert into admin_grants(account_id,role_code) values('${admin}','super_admin');
 insert into auth.users values('${applicant}','admin.6162@ohasu.invalid','{"name":"운영진","staff":true}');
 set test.uid='${applicant}';set role authenticated`);
  assert.equal((await one("select my_account() as a")).a, null);
  assert.equal((await one("select my_character() as c")).c, null);
  assert.equal((await one("select cms_request_pending() pending")).pending, true);
  const approve = () => run(`select approve_cms_request('${applicant}')`);
  await assert.rejects(approve());
  await assert.rejects(run("select cms_requests()"));
  await assert.rejects(run("select portal_view('company',true)"));
  await assert.rejects(run("select portal_view('agency',false)"));
  await run(`set test.uid='${admin}'`);
  assert.equal((await one("select cms_requests() requests")).requests[0].id, applicant);
  await assert.rejects(run(`select save_runner_staff(jsonb_build_object('${applicant}',true))`));
  await approve();
  await assert.rejects(approve());
  assert.deepEqual((await one("select cms_requests() requests")).requests, []);
  await run(`set test.uid='${applicant}'`);
  assert.equal((await one("select cms_request_pending() pending")).pending, false);
  assert.equal((await one("select my_account() a")).a.staff, true);
  await run("select portal_view('company',true)");
  await assert.rejects(run("select cms_requests()"));
  await run("reset role");
  for (const site of ["company", "agency"]) {
    const code = crypto.randomUUID().replaceAll("-", "").slice(0, 24);
    const next = crypto.randomUUID().replaceAll("-", "").slice(0, 24);
    await run(
      `insert into invite_codes(faction_id,code,created_by) values('${site}','${code}','${admin}'),('${site}','${next}','${admin}');set role anon`,
    );
    const seats = "select * from vacancies('" + site + "','" + code + "')";
    assert.equal(Number((await one("select sum(remaining) n from (" + seats + ") v")).n), 20);
    const { id } = await one(seats);
    await run("reset role");
    const account = crypto.randomUUID();
    const join = (uid, login, invite) =>
      run(`insert into auth.users values('${uid}','${site}.${login}@ohasu.invalid',
 '{"site":"${site}","slot":"${id}","code":"${invite}","name":"러너","alias":"가면"}')`);
    await join(account, "6162", code);
    await assert.rejects(join(crypto.randomUUID(), "6364", code));
    await assert.rejects(join(crypto.randomUUID(), "6364", next));
    assert.equal((await one(`select status from invite_codes where code='${next}'`)).status, "unused");
    await run(`set test.uid='${account}';set role authenticated`);
    assert.deepEqual((await one("select my_character() c")).c.stats, [300, 300, 300, 300, 300]);
    await run("select runner_records()");
    await assert.rejects(run("select portal_view('" + (site === "company" ? "agency" : "company") + "', false)"));
    await assert.rejects(run("select portal_view('" + site + "', true)"));
    await assert.rejects(run("select portal_save('company','tip','{}')"));
    await run("reset role");
  }
  const peer = crypto.randomUUID();
  await run(
    `insert into auth.users select '${peer}','company.6465@ohasu.invalid',jsonb_build_object('site','company','slot',v.id,'name','동료','alias','가면','code',i.code) from invite_codes i cross join lateral vacancies('company',i.code) v where i.status='unused' and i.faction_id='company' limit 1`,
  );
  const who = async (site) =>
    (await one("select id from accounts where login_id='ab' and faction_id='" + site + "'")).id;
  const sender = await who("company"),
    other = await who("agency");
  await run(`set test.uid='${sender}';set role authenticated`);
  const send = `select send_direct('${peer}','안녕하세요','${crypto.randomUUID()}')`;
  await run(send);
  await run(send);
  assert.equal((await one("select runner_records() r")).r.messages.length, 1);
  await assert.rejects(run(`select send_direct('${other}','test',gen_random_uuid())`));
  await run(`set test.uid='${other}'`);
  assert.equal((await one("select runner_records() r")).r.messages.length, 0);
  await run("reset role");
  await run(
    `set test.uid='${admin}';set role authenticated`,
  );
  for (const site of ["company", "agency"]) {
    const view = (await one("select portal_view('" + site + "',false) as v")).v;
    assert.equal(view.profile, null);
    assert.equal(view.staffView, true);
    assert.equal(view.people.length, site === "company" ? 2 : 1);
    assert.equal(view.accounts, undefined);
    assert.equal(view.invites, undefined);
  }
  await run(`select portal_save('company','notice','{"title":"공지","category":"안내","body":"공지 내용"}');
   select portal_save('agency','calendar','{"title":"일정","date":"2026-12-16"}');
   select portal_save('agency','network','{"enabled":false}');
   select portal_save('company','product','{"title":"상품","category":"misc","options":[{"name":"옵션","price":50,"sale":true}]}');
   select portal_save('agency','task','{"title":"업무","capacity":1,"code":"unit"}')`);
  assert.equal((await one("select portal_view('agency',false) as v")).v.notices.length, 0);
  assert.equal((await one("select portal_view('company',false) as v")).v.products.length, 1);
  const grant = (who, on) => run(`select save_runner_staff(jsonb_build_object('${who}',${on}))`);
  await grant(sender, true);
  await grant(sender, true);
  await run(`set test.uid='${sender}'`);
  assert.equal((await one("select portal_view('company',false) as v")).v.profile.id, sender);
  assert.equal((await one("select portal_view('agency',false) as v")).v.staffView, true);
  assert.ok((await one("select portal_view('company',true) as v")).v.accounts.length);
  const register = (site, slot) => run(`select register_staff_character('${site}','${slot}','테스트 이름','가면')`);
  const slots = (await one("select portal_view('agency',false) as v")).v.seats;
  await assert.rejects(register("agency", slots[1].id));
  await assert.rejects(grant(other, true));
  await run(`set test.uid='${admin}'`);
  await assert.rejects(grant(admin, false));
  await grant(sender, false);
  await run(`set test.uid='${sender}'`);
  await assert.rejects(run("select portal_view('company',true)"));
  await assert.rejects(run("select portal_view('agency',false)"));
  assert.equal((await one("select portal_view('company',false) as v")).v.profile.id, sender);
  await run(`reset role;set test.uid='${admin}';set role authenticated`);
  await assert.rejects(register("company", slots[1].id));
  await assert.rejects(register("agency", slots[0].id));
  assert.equal((await one("select my_character() as c")).c, null);
  await run("begin");
  await register("agency", slots[1].id);
  const own = (await one("select portal_view('agency',false) v")).v;
  assert.equal(own.profile.name, "테스트 이름");
  assert.equal(own.staffView, false);
  assert.deepEqual(own.profile.stats, [240, 240, 240, 240, 240]);
  assert.equal(own.profile.points, 0);
  assert.equal((await one("select portal_view('company',false) v")).v.staffView, true);
  assert.ok((await one("select portal_view('agency',true) v")).v.accounts.length);
  await run("select runner_records()");
  await run("savepoint duplicate");
  await assert.rejects(register("agency", slots[2].id));
  await run("rollback to duplicate;rollback");
  await run("reset role;update admin_grants set revoked_at=now();set role authenticated");
  await assert.rejects(run("select portal_view('company',false)"));
  await db.close();
});
