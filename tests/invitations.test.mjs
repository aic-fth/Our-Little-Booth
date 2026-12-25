import test from 'node:test'
import { URL } from 'node:url'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'

async function setupDatabase(t, includePairMigration = false) {
  const db = new PGlite()
  t.after(() => db.close())
  const host = randomUUID(), guest = randomUUID(), other = randomUUID(), third = randomUUID(), fourth = randomUUID()
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as
      'select current_setting(''request.jwt.claim.sub'', true)::uuid';
    insert into auth.users values ('${host}'), ('${guest}'), ('${other}'), ('${third}'), ('${fourth}');
  `)
  await db.exec(await readFile(new URL('../supabase/migrations/202612140001_private_invitations.sql', import.meta.url), 'utf8'))
  if (includePairMigration) {
    await db.exec(await readFile(new URL('../supabase/migrations/202612240001_together_apart_links.sql', import.meta.url), 'utf8'))
    await db.exec(await readFile(new URL('../supabase/migrations/202612250001_unlimited_invites.sql', import.meta.url), 'utf8'))
    await db.exec(await readFile(new URL('../supabase/migrations/202612250002_pair_invite_three_uses.sql', import.meta.url), 'utf8'))
    await db.exec(await readFile(new URL('../supabase/migrations/202612250003_pair_invite_two_hour_window.sql', import.meta.url), 'utf8'))
    await db.exec(await readFile(new URL('../supabase/migrations/202612250004_pair_invite_allow_host.sql', import.meta.url), 'utf8'))
  }
  const value = async (sql, args = []) => (await db.query(sql, args)).rows[0].v
  const login = async id => db.exec(`set role authenticated; set request.jwt.claim.sub = '${id}'`)
  const token = () => randomBytes(32).toString('hex')
  return { db, host, guest, other, third, fourth, value, login, token }
}

test('private invitation lifecycle and privileges', async t => {
  const { db, host, guest, other, value, login, token } = await setupDatabase(t, true)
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
  assert.deepEqual(await claim(secret), { error: 'own_link' })
  await login(guest)
  assert.equal(await status(id, true), 'unavailable')
  assert.deepEqual(await claim(token()), { error: 'unavailable' })
  const result = { id, countdown: 5, pose: 'Freestyle' }
  assert.deepEqual(await claim(secret), result)
  assert.deepEqual(await claim(secret), result)
  await login(other)
  assert.deepEqual(await claim(secret), { error: 'used' })
  await login(host)
  assert.equal(await status(id), 'accepted')
  assert.equal(await status(id, true), 'revoked')
  await login(guest)
  assert.deepEqual(await claim(secret), { error: 'revoked' })
  await login(host)
  const expired = token()
  const old = await create(expired)
  await db.exec("reset role; update booth_private.invitations set expires_at = now() - interval '1 second'")
  await login(other)
  assert.deepEqual(await claim(expired), { error: 'expired' })
  await login(host)
  assert.equal(await status(old.id), 'unavailable')
  for (let i = 0; i < 12; i++) assert.ok((await create(token())).id)
})

test('pair invitation with photos lifecycle and validation', async t => {
  const { db, host, guest, other, third, fourth, value, login, token } = await setupDatabase(t, true)
  const hash = secret => createHash('sha256').update(secret).digest('hex')
  const seq = ['Freestyle', 'Freestyle', 'Freestyle', 'Freestyle']
  const sample = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
  const createPair = (secret, layout, photos, filter = 'Original', reveal = 'Partner Preview') => value(
    `select public.create_pair_invite($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb) v`,
    [hash(secret), 5, 'Freestyle', layout, filter, reveal, JSON.stringify(seq), JSON.stringify(photos)],
  )
  const claim = secret => value('select public.accept_booth_invite($1) v', [secret])
  const status = (id, revoke = false) => value('select public.manage_booth_invite($1,$2) v', [id, revoke])

  await db.exec('set role anon')
  await assert.rejects(createPair(token(), 'Polaroid', [sample]), /permission denied/)

  await login(host)
  await assert.rejects(createPair(token(), 'Polaroid', [sample, sample]), /Invalid photo count/)
  await assert.rejects(createPair(token(), 'Strip', [sample]), /Invalid photo count/)
  await assert.rejects(createPair(token(), 'Polaroid', ['https://evil.example/x.jpg']), /Invalid photo format/)
  await assert.rejects(createPair(token(), 'Polaroid', [sample], 'UnknownFilter'), /check constraint/)
  await assert.rejects(createPair(token(), 'BadLayout', [sample, sample, sample, sample]), /check constraint/)

  const secret = token()
  const { id, expires } = await createPair(secret, 'Strip', [sample, sample, sample, sample], 'Vintage Film', 'Surprise Reveal')
  const ttlHours = (Date.parse(expires) - Date.now()) / 3_600_000
  assert.ok(ttlHours > 1.9 && ttlHours < 2.1, `expected ~2h TTL, got ${ttlHours}h`)
  assert.equal(await status(id), 'pending')

  const expectedPayload = {
    id,
    countdown: 5,
    pose: 'Freestyle',
    layout: 'Strip',
    filter: 'Vintage Film',
    reveal: 'Surprise Reveal',
    sequence: seq,
    photos: [sample, sample, sample, sample],
  }

  // Host can open their own pair invite in the same browser without marking it accepted.
  assert.deepEqual(await claim(secret), expectedPayload)
  assert.equal(await status(id), 'pending')

  await login(guest)
  assert.deepEqual(await claim(secret), expectedPayload)
  assert.deepEqual(await claim(secret), expectedPayload)

  await login(host)
  assert.equal(await status(id), 'accepted')

  await login(other)
  assert.deepEqual(await claim(secret), expectedPayload)

  await login(third)
  assert.deepEqual(await claim(secret), expectedPayload)

  await login(fourth)
  assert.deepEqual(await claim(secret), expectedPayload)

  await login(host)
  assert.equal(await status(id, true), 'revoked')

  await login(guest)
  assert.deepEqual(await claim(secret), { error: 'revoked' })

  const expiredSecret = token()
  await login(host)
  await createPair(expiredSecret, 'Polaroid', [sample])
  await db.exec("reset role; update booth_private.invitations set expires_at = now() - interval '1 second' where token_hash = sha256(convert_to('" + expiredSecret + "', 'UTF8'))")
  await login(guest)
  assert.deepEqual(await claim(expiredSecret), { error: 'expired' })

  await login(host)
  for (let i = 0; i < 12; i++) {
    assert.ok((await createPair(token(), 'Polaroid', [sample])).id)
  }
})

test('feedback submission validation, privileges, and rate limit', async t => {
  const { db, host, value, login } = await setupDatabase(t, true)
  await db.exec(await readFile(new URL('../supabase/migrations/202612250005_feedback.sql', import.meta.url), 'utf8'))
  const send = (message, rating = null, page = '/') =>
    value('select public.submit_feedback($1,$2,$3) v', [message, rating, page])

  await db.exec('set role anon')
  await assert.rejects(send('hi'), /permission denied/)

  await login(host)
  await assert.rejects(db.query('select * from booth_private.feedback'), /permission denied/)
  await assert.rejects(send('   '), /between 1 and 1000/)
  await assert.rejects(send('a'.repeat(1001)), /between 1 and 1000/)
  await assert.rejects(send('nice', 6), /between 1 and 5/)

  assert.ok(await send('Loved it!', 5, '/'))
  assert.ok(await send('Works on mobile', null, '/booth'))
  for (let i = 0; i < 3; i++) assert.ok(await send(`note ${i}`))
  await assert.rejects(send('too fast'), /wait a few minutes/)
})
