import { build } from 'esbuild'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { zipSync, strToU8 } from 'fflate'
import assert from 'node:assert/strict'
const sql = new DatabaseSync(':memory:')
sql.exec(readFileSync('drizzle/0000_daffy_master_mold.sql', 'utf8'))
let outage = false
const db = {
  prepare(q) {
    const statement = (...args) => ({
      bind: statement,
      first: () => sql.prepare(q).get(...args),
      all: () => ({ results: sql.prepare(q).all(...args) }),
      run() {
        if (outage && q.includes('INSERT INTO library_parts')) throw Error('test outage')
        return { meta: sql.prepare(q).run(...args) }
      },
    })
    return statement()
  },
  batch(queries) {
    sql.exec('BEGIN')
    try {
      const results = queries.map((s) => s.run())
      sql.exec('COMMIT')
      return results
    } catch (e) {
      sql.exec('ROLLBACK')
      throw e
    }
  },
}
const storage = new Map()
let who = '',
  calls = 0,
  paid = false
const id = 'isolated-editor'
globalThis.fixture = {
  env: {
    DB: db,
    OPENROUTER_API_KEY: 'fake',
    BUCKET: { put: (k, body, options) => storage.set(k, { body, ...options }), get: (k) => storage.get(k) },
  },
  user: async () => (who ? { userId: who } : null),
  fetch: async (url, opts) => {
    calls++
    if (url.endsWith('/models'))
      return Response.json({
        data: [
          {
            id: 'openai/gpt-oss-120b:free',
            pricing: { prompt: paid ? '1' : '0', completion: '0', request: '0' },
            supported_parameters: ['structured_outputs'],
          },
        ],
      })
    const x = JSON.parse(opts.body)
    assert.equal(x.provider.allow_fallbacks, false)
    assert.equal(x.provider.max_price.prompt, 0)
    return Response.json({
      choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ text: 'Test draft' }) } }],
      usage: { cost: 0, total_tokens: 10 },
    })
  },
}
const built = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents:
      ['library', 'maestro', 'manager', 'enrich', 'studio', 'backup']
        .map((n) => 'export * as ' + n + ' from "./app/api/' + n + '/route.ts"')
        .join('\n') + '\nexport {lineView} from "./lib/edition"',
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
  define: { fetch: 'globalThis.fixture.fetch', 'process.env.NODE_ENV': '"production"' },
  plugins: [
    {
      name: 'fixture',
      setup(b) {
        b.onResolve({ filter: /^(cloudflare:workers|@\/app\/chatgpt-auth)$/ }, (a) => ({
          path: a.path,
          namespace: 'fixture',
        }))
        b.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({
          contents: 'export const env=globalThis.fixture.env,getChatGPTUser=globalThis.fixture.user',
        }))
        b.onLoad({ filter: /[/\\]mcp\.ts$/ }, ({ path }) => ({
          loader: 'ts',
          contents: readFileSync(path, 'utf8').replace(
            /const ownerHash = '[a-f0-9]+'/,
            "const ownerHash = '" + createHash('sha256').update(id).digest('hex') + "'",
          ),
        }))
      },
    },
  ],
})
const { library, maestro, manager, enrich, studio, backup, lineView } = await import(
  'data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].contents).toString('base64')
)
const get = (route, q = '') =>
  route.GET(new Request('https://example.invalid/?' + q, { headers: { 'x-voce': 'studio' } }))
const post = (route, q = '', body = {}, origin = 'same-origin') =>
  route.POST(
    new Request('https://example.invalid/?' + q, {
      method: 'POST',
      headers: { 'x-voce': 'studio', 'sec-fetch-site': origin },
      body: body instanceof Uint8Array ? body : JSON.stringify(body),
    }),
  )
const gen = { action: 'generate', subject: 'test', task: 'opera', lang: 'it', target: 'en', consent: true }
for (who of ['', 'reader', 'other']) {
  for (const r of [manager, maestro]) {
    assert.equal((await get(r)).status, who ? 403 : 401)
    assert.equal((await post(r, '', gen)).status, who ? 403 : 401)
  }
  assert.equal((await post(enrich, '', { action: 'reading' })).status, 403)
  assert.equal((await get(backup)).status, 403)
  assert.equal((await get(studio)).status, who ? 200 : 401)
}
assert.equal(calls, 0)
who = id
assert.equal((await post(maestro, '', gen, 'cross-site')).status, 403)
assert.equal((await post(maestro, '', { ...gen, consent: false })).status, 400)
assert.equal(calls, 0)
paid = true
assert.equal((await post(maestro, '', gen)).status, 422)
assert.equal(calls, 1)
paid = false
assert.equal((await (await post(maestro, '', gen)).json()).text, 'Test draft')
assert.equal(calls, 3)
assert.equal((await (await get(maestro)).json()).drafts.length, 1)
console.log(
  'PASS owner, two ordinary identities, anonymous, cross-site, explicit consent, changed pricing, mock free draft',
)
const demo = readFileSync('public/edition-example.zip'),
  raw = JSON.parse(readFileSync('docs/example.json'))
const preview = async (data) => (await post(manager, 'action=preview', data)).json()
const inspect = await preview(demo)
assert.ok(inspect.digest, JSON.stringify(inspect))
assert.equal(inspect.digest, (await preview(raw)).digest)
assert.equal((await (await get(manager)).json()).length, 0)
assert.equal(storage.size, 0)
for (const bytes of [
  zipSync({ '../roles.json': strToU8('[]') }),
  zipSync({ 'manifest.json': new Uint8Array(300000) }),
  zipSync({ 'media/a.svg': strToU8('<svg/>') }),
  { ...raw, libretto: [raw.libretto[0], raw.libretto[0]] },
]) {
  assert.equal((await post(manager, 'action=preview', bytes)).status, 400)
}
raw.manifest.demo = false
const a = await preview(raw),
  importQuery = 'action=import&base=&id=' + a.digest
outage = true
assert.equal((await post(manager, importQuery, raw)).status, 500)
assert.equal((await (await get(manager)).json()).length, 0)
outage = false
assert.equal((await post(manager, importQuery, raw)).status, 200)
assert.ok((await (await post(manager, importQuery, raw)).json()).duplicate)
const read = () => get(library, 'opera=tosca&edition=demo-study')
assert.equal((await read()).status, 404)
const step = (action, digest = a.digest) =>
  post(manager, 'action=' + action + '&id=' + digest + '&confirm=' + digest + '&rights=verified')
assert.equal((await step('publish')).status, 409)
assert.equal((await step('review')).status, 200)
assert.equal((await read()).status, 404)
assert.equal((await step('publish')).status, 200)
who = 'reader'
const { book } = await (await read()).json()
assert.deepEqual(book.lines[0].literal, { en: 'Moon', ru: 'Луна' })
assert.deepEqual(
  lineView(book.lines, 'A', '', '', {}, false, false).map((x) => x.id),
  ['l0', 'l2'],
)
assert.equal(lineView(book.lines, 'A', '', '', {}, false, true).length, 3)
assert.deepEqual(await (await get(library, 'q=Репетиция')).json(), ['tosca'])
const mark = {
  opera: 'tosca',
  edition: 'demo-study',
  line: 'l0',
  value: { note: 'private', bookmark: true, learned: true },
  rev: 0,
}
assert.equal((await post(library, '', mark)).status, 200)
assert.equal((await post(library, '', mark)).status, 409)
assert.equal((await (await read()).json()).marks.l0.note, 'private')
assert.equal((await (await get(library, 'progress')).json())[0].learned, 1)
assert.equal((await post(library, '', { ...mark, line: 'missing' })).status, 404)
who = 'other'
assert.deepEqual((await (await read()).json()).marks, {})
assert.deepEqual(await (await get(library, 'progress')).json(), [])
assert.equal(calls, 3)
who = id
raw.metadata.title = 'Second'
const b = await preview(raw)
assert.equal((await post(manager, 'action=import&base=' + a.digest + '&id=' + b.digest, raw)).status, 200)
for (const action of ['review', 'publish', 'rollback'])
  assert.equal((await step(action, b.digest)).status, 200)
assert.equal((await (await read()).json()).book.title, book.title)
assert.equal((await step('rollback')).status, 200)
assert.equal((await read()).status, 404)
const long = Array.from({ length: 12000 }, (_, i) => ({ ...book.lines[i % 3], id: 'r' + i }))
const start = performance.now()
assert.equal(lineView(long, 'A', 'moon', '', {}, false, false).length, 4000)
console.log(
  'PASS dry run, ZIP/JSON, unsafe files, fault rollback, idempotency, review, publish, multilingual search, private marks, stale revision, two rollbacks',
)
console.log('12,000 line search/filter ms', Math.round(performance.now() - start))
