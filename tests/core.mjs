import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

test("가입, 진영 격리, 권한, 거래 원자성, 배정 및 버전 충돌", async () => {
  const db = new PGlite();
  const run = (sql) => db.exec(sql);
  const one = async (sql) => (await db.query(sql)).rows[0];
  await run(`create schema auth;
 create role anon; create role authenticated;
 create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
 create function auth.uid() returns uuid language sql as $$select current_setting('test.uid',true)::uuid$$;
 grant usage on schema auth to authenticated;
 create publication supabase_realtime;
 create schema storage;create table storage.buckets(id text,name text,public boolean,allowed_mime_types text[]);
 create table storage.objects(name text,bucket_id text);`);
  await run(readFileSync("tests/fixtures/core.sql", "utf8"));
  const ids = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
  async function signup(i, site, code) {
    await run(`insert into auth.users select '${ids[i]}','${site}.${i}@ohasu.invalid',
 jsonb_build_object('site','${site}','name','이름','alias','가면','slot',id,'code','${code}') from vacancies('${site}','${code}') limit 1`);
  }
  for (const [i, f] of ["company", "company", "agency"].entries()) {
    const { code } = await one(`insert into invites(site) values('${f}') returning code`);
    await signup(i, f, code);
    assert.equal(await one(`select * from vacancies('${f}','${code}')`), undefined);
  }
  await run(
    `update characters set points=50;insert into content(kind,site,title,capacity,published) values('괴담','company','업무',1,true);set role authenticated;set test.uid='${ids[0]}'`,
  );
  assert.deepEqual(await one("select count(*)::int n from characters"), { n: 2 });
  await assert.rejects(run(`select set_staff('${ids[0]}',true)`));
  const pay = (i, n) => `select transact('${crypto.randomUUID()}','송금','${ids[i]}',null,${n})`;
  await assert.rejects(run(pay(2, 1)));
  await assert.rejects(run(pay(1, 51)));
  const repeat = pay(1, 20);
  await run(repeat);
  await run(repeat);
  assert.equal((await one("select points from profile(auth.uid())")).points, 30);
  await run("select expedition(gen_random_uuid(),id,'신청') from content");
  assert.equal((await one("select status from participants")).status, "진입 대기");
  await run(`set test.uid='${ids[1]}';select expedition(gen_random_uuid(),id,'신청') from content`);
  assert.equal((await one("select status from participants")).status, "대기 중");
  assert.equal((await one("select position from task_summary()")).position, 1);
  assert.equal(await one("select * from events"), undefined);
  await run(`set test.uid='${ids[0]}'`);
  await run("reset role;update accounts set staff=true where id=auth.uid();set role authenticated");
  await run("select expedition(gen_random_uuid(),id,'종료') from content");
  assert.equal((await one("select status from participants")).status, "진입 대기");
  await run("select update_character(id,slot,array[1,2,3,4,5],50,name,alias) from characters where id=auth.uid()");
  await run("update network set enabled=false");
  await assert.rejects(run(`select transact(gen_random_uuid(),'DM','${ids[1]}',null,1,'테스트')`));
  await run("insert into content(kind,site,title,price,published) values('상품','company','물품',10,true)");
  await run("select transact(gen_random_uuid(),'구매',null,id,2) from content where kind='상품'");
  await run(`select transact(gen_random_uuid(),'전달','${ids[1]}',id,1) from content where kind='상품'`);
  assert.equal((await one("select quantity from inventory where person=auth.uid()")).quantity, 1);
  const edit = "select save_manual(id,0,'본문') from content where kind='괴담'";
  await run(edit);
  await assert.rejects(run(edit));
  await db.close();
});
