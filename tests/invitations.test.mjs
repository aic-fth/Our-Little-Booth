import test from 'node:test'
import { URL } from 'node:url'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'

test('private invitation lifecycle and privileges', async t => {
  const db = new PGlite()
  t.after(() => db.close())
  const host = randomUUID(), guest = randomUUID(), other = randomUUID()
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as
      'select current_setting(''request.jwt.claim.sub'', true)::uuid';
    insert into auth.users values ('${host}'), ('${guest}'), ('${other}');
  `)
  await db.exec(await readFile(new URL('../supabase/migrations/202612140001_private_invitations.sql', import.meta.url), 'utf8'))
  const value = async (sql, args = []) => (await db.query(sql, args)).rows[0].v
  const login = async id => db.exec(`set role authenticated; set request.jwt.claim.sub = '${id}'`)
  const token = () => randomBytes(32).toString('hex')
  const create = (secret, time = 5) => value("select public.create_booth_invite($1,$2,'Freestyle') v",
    [createHash('sha256').update(secret).digest('hex'), time])
  const claim = secret => value('select public.accept_booth_invite($1) v', [secret])
  const status = (id, revoke = false) => value('select public.manage_booth_invite($1,$2) v', [id, revoke])
  const secret = token()
  await db.exec('set role anon')
  await assert.rejects(create(secret), /permission denied/)
  await assert.rejects(claim(secret), /permission denied/)
  await login(host)
  await assert.rejects(db.query('select * from booth_private.invitations'), /permission denied/)
  await assert.rejects(create(secret, 9), /check constraint/)
  const { id } = await create(secret)
  assert.equal(await status(id), 'pending')
  assert.equal(await claim(secret), null)
  await login(guest)
  assert.equal(await status(id, true), 'unavailable')
  assert.equal(await claim(token()), null)
  const result = { id, countdown: 5, pose: 'Freestyle' }
  assert.deepEqual(await claim(secret), result)
  assert.deepEqual(await claim(secret), result)
  await login(other)
  assert.equal(await claim(secret), null)
  await login(host)
  assert.equal(await status(id), 'accepted')
  assert.equal(await status(id, true), 'revoked')
  await login(guest)
  assert.equal(await claim(secret), null)
  await login(host)
  const expired = token()
  const old = await create(expired)
  await db.exec("reset role; update booth_private.invitations set expires_at = now() - interval '1 second'")
  await login(other)
  assert.equal(await claim(expired), null)
  await login(host)
  assert.equal(await status(old.id), 'unavailable')
  for (let i = 0; i < 10; i++) await create(token())
  await assert.rejects(create(token()), /limit reached/)
})
