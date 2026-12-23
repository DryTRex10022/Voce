'use client'
import { Segmented } from './segmented'
import { OperaPerformances } from './opera-performances'
import { performanceTarget, findPerformance, performanceExpired } from '@/lib/opera-performances'
import {Reading} from './ai-reading'
import { OperaDetailHero } from './opera-hero'
import profile from '@/lib/tosca-profile.json'
import './opera-hero.css'
import { Art } from './opera-art'
import { Characters } from './character-lab'
import { newCharacter } from '@/lib/character'
import { Theater } from 'lucide-react'
import { useState, useEffect, type FormEvent, type MouseEvent } from 'react'
import {
  Bookmark,
  Search,
  SlidersHorizontal,
  Plus,
  ChevronRight,
  Trash2,
  Pencil,
  Landmark,
  Check,
  ExternalLink,
  Link2,
  X,
  BookOpen,
  LibraryBig,
} from 'lucide-react'
import { Select, ModalHeader, Field, useStudio, Empty, Actions } from './context'
import { useText } from './locale'
import { type StudyList, type Piece, type Study, uid } from '@/lib/studio'
import {
  type Opera,
  catalogueTitle,
  type Filters,
  defaults,
  matching,
  matchingRoles,
  fold,
  library,
  lookup,
  targetKey,
  toggle,
  operaUrl,
  connections,
  periods,
  voices,
} from '@/lib/opera'

function Mark({ id, role }: { id: string; role?: string }) {
  const { data, open } = useStudio(),
    { tr } = useText()
  const saved = data.studyLists.some((l) => l.items.includes(targetKey(id, role)))
  const label = tr(saved ? 'Manage study lists' : 'Save to study list')
  return (
    <button
      className="iconbtn opera-mark"
      title={label}
      aria-label={label + ' · ' + (role || catalogueTitle(library(data).find((x) => x.id === id)))}
      aria-pressed={saved}
      onClick={() => open({ kind: 'bookmark', id, role })}
    >
      <Bookmark size={18} fill={saved ? 'currentColor' : 'none'} />
    </button>
  )
}
type OpenOpera = (event: MouseEvent<HTMLAnchorElement>, id: string) => void

export function OperaLab({ openOpera }: { openOpera: OpenOpera }) {
  const { data, open } = useStudio(),
    { tr } = useText()
  const [characters, change] = useState(
    () => typeof window !== 'undefined' && location.hash === '#characters',
  )
  useEffect(() => {
    const onChange = () => change(location.hash === '#characters')
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  const switchTab = (show: boolean, lists = false) => {
    change(show)
    setView(lists)
    history.replaceState(null, '', show ? '#characters' : '#opera-lab')
  }
  const [view, setView] = useState(false),
    [f, set] = useState(defaults),
    [extra, expand] = useState(false)
  const works = library(data)
  const result = works.filter((w) => matching(w, f, tr))
  const filter = (k: keyof Filters, label: string, choices: string[], literal = false) => (
    <Select
      value={f[k]}
      label={tr(label)}
      options={[['', tr(label)], ...choices.map((x) => [x, literal ? x : tr(x)] as [string, string])]}
      onChange={(s) => set({ ...f, [k]: s })}
      literal
    />
  )
  const options = (k: 'composer' | 'language' | 'period') => [...new Set(works.map((w) => w[k]))].sort()
  const count = [f.composer, f.language, f.period, f.role].filter(Boolean).length
  return (
    <div className="opera-lab">
      <div className="op-flex">
        <Segmented className="swap">
          <button aria-pressed={!characters && !view} onClick={() => switchTab(false)}>
            <Landmark size={15} />
            {tr('Encyclopedia')}
          </button>
          <button aria-pressed={!characters && view} onClick={() => switchTab(false, true)}>
            <Bookmark size={15} />
            {tr('Study lists')}
            {data.studyLists.length ? ' · ' + data.studyLists.length : ''}
          </button>
          <button aria-pressed={characters} onClick={() => switchTab(true)}>
            <Theater size={16} />
            {tr('Characters')}
          </button>
        </Segmented>
        {characters ? (
          <button
            className="btn gold"
            onClick={() => open({ kind: 'character', item: newCharacter(works[0]) })}
          >
            <Plus />
            {tr('New character')}
          </button>
        ) : (
          !view && (
            <button className="btn gold" onClick={() => open({ kind: 'operaEdit' })}>
              <Plus />
              {tr('Add opera')}
            </button>
          )
        )}
      </div>
      {characters ? (
        <Characters />
      ) : view ? (
        <Lists browse={() => setView(false)} openOpera={openOpera} />
      ) : (
        <>
          <div className="op-search">
            <label>
              <Search size={17} />
              <input
                type="search"
                aria-label={tr('Search operas')}
                placeholder={tr('Opera, composer or character')}
                value={f.query}
                onChange={(e) => set({ ...f, query: e.target.value })}
              />
            </label>
            {filter('voice', 'All voices', voices)}
            <button className="btn outline" aria-expanded={extra} onClick={() => expand(!extra)}>
              <SlidersHorizontal />
              {tr('Filters')}
              {count ? ' · ' + count : ''}
            </button>
          </div>
          {extra && (
            <div className="op-filters">
              {filter('composer', 'All composers', options('composer'), true)}
              {filter('language', 'All languages', options('language'))}
              {filter('period', 'All periods', options('period'))}
              <input
                aria-label={tr('Character')}
                placeholder={tr('Character')}
                value={f.role}
                onChange={(e) => set({ ...f, role: e.target.value })}
              />
            </div>
          )}
          {!Object.values(f).some(Boolean) && works.some(w=>w.id==='tosca') && (() => {
            const featured = works.find(w=>w.id==='tosca')!
            return <a className="nocturne-opera-feature" href={operaUrl(featured.id)} onClick={event=>openOpera(event,featured.id)}>
              <img src="/tenebris/tosca.webp" alt="" decoding="async"/>
              <div><small>{featured.composer}</small><h2>{catalogueTitle(featured)}</h2>
                <p>{[featured.premiere.match(/\d{4}/)?.[0],tr(featured.language)].filter(Boolean).join(' · ')}</p>
                <span className="btn gold">{tr('Explore opera')}</span></div>
            </a>
          })()}
          <div className="op-flex op-count">
            <small role="status">
              {tr('Operas')} · {result.length}　 {tr('Roles')} ·{' '}
              {result.reduce((sum, o) => sum + matchingRoles(o, f).length, 0)}
            </small>
            {Object.values(f).some(Boolean) && (
              <button className="inline" onClick={() => set(defaults)}>
                {tr('Clear filters')}
              </button>
            )}
          </div>
          {result.length ? (
            <div className="opera-grid">
              {result.map((o) => {
                const found = matchingRoles(o, f).filter(
                  (r) => f.voice || f.role || (f.query.trim() && fold(r.name).includes(fold(f.query))),
                )
                return (
                  <article className="opera-card" key={o.id}>
                    <a href={operaUrl(o.id)} onClick={(event) => openOpera(event, o.id)}>
                      <div className="op-poster">
                        <CatalogueArt opera={o} />
                        <span className="op-year">
                          {o.art === -1 ? tr('Personal entry') : o.premiere.match(/\d{4}/)?.[0]}
                        </span>
                      </div>
                      <div className="op-info">
                        <h2>{catalogueTitle(o)}</h2>
                        <small>
                          {o.composer} · {tr(o.language)}
                        </small>
                        {!!found.length && <p>{found.map((r) => r.name.split(' / ')[0]).join(' · ')}</p>}
                      </div>
                    </a>
                    <Mark id={o.id} />
                  </article>
                )
              })}
            </div>
          ) : (
            <Empty icon={<Search />} heading={tr('No matches')}>
              <button className="inline" onClick={() => set(defaults)}>
                {tr('Clear filters')}
              </button>
            </Empty>
          )}
        </>
      )}
    </div>
  )
}

function ListTitle({
  list,
  done,
  target,
}: {
  list?: StudyList
  done: (id: string) => void
  target?: string
}) {
  const { tr } = useText()
  const { data, save, toast, busy } = useStudio()
  const [title, type] = useState(list?.title || '')
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    if (data.studyLists.some((l) => l.id !== list?.id && fold(l.title) === fold(title))) {
      toast(tr('Choose a different list name.'))
      return
    }
    const draft: StudyList = list
      ? { ...list, title: title.trim() }
      : { id: uid(), kind: 'studyList', rev: 0, title: title.trim(), items: target ? [target] : [] }
    if (await save(draft)) {
      type('')
      done(draft.id)
    }
  }
  return (
    <form className="op-list-title" onSubmit={submit}>
      <input
        required
        maxLength={150}
        aria-label={tr('List name')}
        placeholder={tr('List name')}
        value={title}
        onChange={(e) => type(e.target.value)}
      />
      <button className="btn gold" disabled={busy || !title.trim()}>
        {list ? tr('Save') : tr('Create list')}
      </button>
    </form>
  )
}
export function BookmarkDialog({ id, role, recording }: { id: string; role?: string; recording?: string }) {
  const { tr } = useText(),
    { data, save, close, busy } = useStudio()
  const k = recording ? performanceTarget(id, recording) : targetKey(id, role)
  const entry = recording ? findPerformance(k) : undefined
  return (
    <>
      <ModalHeader
        title={entry?.title || role || catalogueTitle(library(data).find((w) => w.id === id)) || ''}
        caption={tr('Study lists')}
      />
      {data.studyLists.map((l) => (
        <button
          key={l.id}
          disabled={busy}
          className="op-list-item"
          aria-pressed={l.items.includes(k)}
          onClick={() => save(toggle(l, k))}
        >
          <Bookmark size={17} />
          <span className="grow">{l.title}</span>
          {l.items.includes(k) && <Check size={18} />}
        </button>
      ))}
      <h3>{tr('New study list')}</h3>
      <ListTitle target={k} done={() => close()} />
      {data.studyLists.length > 0 && (
        <div className="actions">
          <button className="btn outline" onClick={close}>
            {tr('Done')}
          </button>
        </div>
      )}
    </>
  )
}
function Lists({ browse, openOpera }: { browse: () => void; openOpera: OpenOpera }) {
  const { data, save, busy, open } = useStudio(),
    { tr } = useText()
  const [id, select] = useState(''),
    [renaming, rename] = useState(false),
    [adding, create] = useState(false)
  const works = library(data)
  const list = data.studyLists.find((l) => l.id === id) || data.studyLists[0]
  return (
    <section className="card opera-lists">
      <div className="op-flex">
        <h2>{tr('Study lists')}</h2>
        {list && (
          <button
            className="inline"
            onClick={() => {
              create(!adding)
              rename(false)
            }}
          >
            {adding ? <X size={15} /> : <Plus size={15} />}
            {tr('New study list')}
          </button>
        )}
      </div>
      {(!list || adding) && (
        <ListTitle
          done={(v) => {
            select(v)
            create(false)
          }}
        />
      )}
      {list && (
        <>
          <div className="op-flex op-list-tools">
            <Select
              label={tr('Study lists')}
              literal
              value={list.id}
              options={data.studyLists.map((l) => [l.id, l.title] as [string, string])}
              onChange={(v) => {
                rename(false)
                select(v)
              }}
            />
            <button
              className="iconbtn"
              aria-label={tr('Rename list')}
              onClick={() => {
                rename(!renaming)
                create(false)
              }}
            >
              <Pencil size={16} />
            </button>
            <button
              className="iconbtn"
              aria-label={tr('Delete list')}
              disabled={busy}
              onClick={async () => {
                if (
                  confirm(tr('Delete this study list? Your repertoire will stay unchanged.')) &&
                  (await save(list, true))
                ) {
                  select('')
                  rename(false)
                }
              }}
            >
              <Trash2 size={16} />
            </button>
          </div>
          {renaming && <ListTitle list={list} done={() => rename(false)} />}
          {list.items.map((item) => {
            const recording = findPerformance(item)
            if (recording) {
              const expired = performanceExpired(recording)
              const title = recording.title
              const opera = catalogueTitle(works.find(v => v.id === recording.operaId))
              return <div className="op-list-item" key={item}>
                {expired ? <span className="grow">{title}<small>{opera} · {tr('Streaming window ended')}</small></span> :
                  <a className="grow" href={recording.url} referrerPolicy="no-referrer">{title}<small>{opera} · {recording.source}</small></a>}
                <button className="iconbtn" disabled={busy} aria-label={tr('Remove from list') + ' · ' + title}
                  onClick={() => save(toggle(list, item))}><X size={16} /></button>
              </div>
            }
            const [key, role] = item.split('#')
            const o = works.find((v) => v.id === key)
            const r = o?.roles.find((v) => v.name === role)
            return (
              <div className="op-list-item" key={item}>
                {o ? (
                  <>
                    <CatalogueArt opera={o} />
                    <a className="grow" href={operaUrl(key)} onClick={(event) => openOpera(event, key)}>
                      {role || catalogueTitle(o)}
                      <small>
                        {role
                          ? catalogueTitle(o) + ' · ' + (r ? r.voices.map(tr).join(' / ') : tr('Role changed'))
                          : o.composer}
                      </small>
                    </a>
                  </>
                ) : (
                  <span className="grow">{tr('Entry removed')}</span>
                )}
                <button
                  className="iconbtn"
                  disabled={busy}
                  aria-label={tr('Remove from list') + ' · ' + (role || catalogueTitle(o) || '')}
                  onClick={() => save(toggle(list, item))}
                >
                  <X size={16} />
                </button>
              </div>
            )
          })}
        </>
      )}
      {!list?.items.length && (
        <p className="hint">{tr('Use the bookmark beside any opera or role to add it here.')}</p>
      )}
      <button className="inline" onClick={browse}>
        <LibraryBig size={16} />
        {tr('Browse operas')}
      </button>
    </section>
  )
}

function keyArt(id: string) {
  return '/tenebris/opera-art/' + encodeURIComponent(id) + '.webp'
}

function CatalogueArt({ opera }: { opera: Opera }) {
  if (opera.id === 'tosca' || opera.art === -1) return <Art index={opera.art} />
  return <img className="opera-key" src={keyArt(opera.id)} alt="" loading="lazy" decoding="async" />
}

export function OperaDetail({ id }: { id: string }) {
  const { data, ready, open, toast } = useStudio(),
    { tr, duration } = useText()
  const tosca = id === 'tosca'
  const immersive = !id.startsWith('own-')
  const tabOrder = immersive ? (tosca ? [4,1,0,6,5,7,2,3] : [4,1,0,6,7,2,3]) : [0,1,2,3]
  const tabs = immersive ? ['Synopsis','Characters','Sources','My study','Overview','Music','History','Performances & Films'] : ['Story','Roles','Sources','My study']
  const [tab, choose] = useState(immersive ? 4 : 0),
    [first, version] = useState(false),
    [voice, filter] = useState('')
  const o = library(data).find((w) => w.id === id)
  if (!o) return <ModalHeader title={ready ? tr('Entry removed') : tr('Opening your studio…')} />
  const s = lookup(data, id)
  const scenes = first && o.alternate ? o.alternate : o.scenes
  const own = o.art === -1
  const cast = o.roles.filter((r) => !voice || r.voices.includes(voice))
  const refs = own ? o.links : [...o.links, ...s.sources]
  return (
    <div className={immersive ? "opera-detail immersive" : "opera-detail"}>
      <ModalHeader title={catalogueTitle(o)} caption={own ? tr('Personal entry') : tr('Opera Lab')} />
      {immersive && <OperaDetailHero title={catalogueTitle(o)} composer={o.composer}
        synopsis={tosca ? profile.overview : o.plot}
        metadata={tosca
          ? [tr(profile.genre),profile.premiere_date.slice(-4),profile.acts+' acts',tr(o.language),'≈ '+Math.floor(profile.duration_minutes/60)+'h '+String(profile.duration_minutes%60).padStart(2,'0')+'m']
          : [tr('Opera'), o.composed, tr(o.language), o.duration ? '≈ '+duration(o.duration) : ''].filter(Boolean)}
        art={tosca ? {src:'/tenebris/tosca.webp',dust:30,light:'87% 48%'} :
          {src:keyArt(o.id),dust:30,light:'87% 48%'}} />}
      <div className="op-summary">
        {!immersive && <Art index={o.art} />}
        <div>
          {o.translation && o.translation !== o.title && <h3>{catalogueTitle(o) !== o.title ? o.title : o.translation}</h3>}
          <p>{o.composer}</p>
          <small>{[tr(o.language), tr(o.period), o.composed].filter(Boolean).join(' · ')}</small>
          <div className="op-flex op-actions">
            <button className="inline" onClick={() => open({ kind: 'bookmark', id })}>
              <Bookmark
                size={16}
                fill={data.studyLists.some((l) => l.items.includes(id)) ? 'currentColor' : 'none'}
              />
              {tr('Study lists')}
            </button>
            <button
              className="inline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(location.origin + location.pathname + operaUrl(id))
                  toast(tr('Private link copied'))
                } catch {
                  toast(tr('Could not copy link'))
                }
              }}
            >
              <Link2 size={16} />
              {tr('Copy link')}
            </button>
          </div>
        </div>
      </div>
      <Segmented className="op-tabs" role="group" aria-label={catalogueTitle(o)}>
        {tabOrder.map(i => (
          <button key={tabs[i]} aria-pressed={tab === i} onClick={() => choose(i)}>
            {tr(tabs[i])}
            {i === 1 ? ' · ' + o.roles.length : ''}
          </button>
        ))}
      </Segmented>
      {immersive && tab === 4 && <>
        <div className="ten-cards">
          {[1,0,tosca ? 5 : 2,6].map((target,i) =>
            <button key={target} onClick={e => {
              const nav=e.currentTarget.closest('.opera-detail')?.querySelector<HTMLElement>('.op-tabs')
              choose(target)
              nav?.querySelectorAll('button')[tabOrder.indexOf(target)]?.focus({preventScroll:true})
              nav?.scrollIntoView({block:'start'})
            }}>
              {!tosca && i===1 ? <img alt="" src={keyArt(o.id)} /> :
                <img alt="" src={tosca ? `/tenebris/tosca-${i}.webp` : ['/tenebris/studio-1.webp','','/tenebris/tosca-2.webp','/tenebris/studio-2.webp'][i]} />}
              <span>{tr(tabs[target])}</span>
              <small>{tr(['Roles and voice types','Act by Act',tosca ? 'Arias, ensembles, highlights' : 'Scores, libretti & sources','Premiere, context, reception'][i])}</small>
              <b aria-hidden>›</b>
            </button>
          )}
        </div>
        <div className="folio">
          <section><h3>About the opera</h3><p>{o.librettist} · {o.composed}</p><p>{o.premiere}</p>{tosca ? <p>After {profile.based_on}</p> : <p>{o.translation} · {tr(o.period)}</p>}</section>
          <section><h3>Principal characters</h3>{tosca ? profile.principal_characters.slice(0,3).map(r=><p key={r.name}>{r.name}<small>{tr(r.voice_type)}</small></p>) : o.roles.slice(0,3).map(r=><p key={r.name}>{r.name}<small>{r.voices.map(tr).join(' / ')}</small></p>)}</section>
          <section><h3>{tr('Setting')}</h3>{tosca ? <><p>{profile.setting_place}</p><p>{profile.setting_time}</p></> : <p>{o.setting}</p>}</section>
        </div>
      </>}
      {immersive && tab === 7 && <OperaPerformances id={id} />}
      {immersive && tab === 6 && <>
        <h3>{tr('Premiere')}</h3><p>{o.premiere}</p>
        <h3>{tr('Historical context')}</h3><p>{tosca ? profile.historical_context : o.context}</p>
        <h3>{tr('Versions & editions')}</h3><p>{o.edition}</p>
      </>}
      {tosca && tab === 5 && <><h3>Musical highlights</h3>{profile.music_highlights.map((name,i)=><div className="op-list-item" key={name}><small>{['I','I','I','II','III','III'][i]}</small><span>{name}</span></div>)}</>}
      {tab === 0 && (
        <>
          <div className="op-meta">
            {[
              [tr('Librettist'), o.librettist],
              [tr('Premiere'), o.premiere],
              [tr('Setting'), o.setting],
              [tr('Duration'), o.duration ? duration(o.duration) : ''],
            ]
              .filter((v) => v[1])
              .map(([a, b]) => (
                <div key={a}>
                  <small>{a}</small>
                  <div>{b}</div>
                  {a === tr('Duration') && !own && (
                    <small>{tr('Example from the first source. Timings vary.')}</small>
                  )}
                </div>
              ))}
          </div>
          {o.plot && (
            <>
              <h3>{tr('Plot')}</h3>
              <p>{o.plot}</p>
            </>
          )}
          {o.context && (
            <>
              <h3>{tr('Historical context')}</h3>
              <p>{o.context}</p>
            </>
          )}
          {!!scenes.length && (
            <>
              <div className="op-flex">
                <h3>{tr('Acts & scenes')}</h3>
                {o.alternate && (
                  <Segmented className="swap">
                    <button aria-pressed={first} onClick={() => version(true)}>
                      1869
                    </button>
                    <button aria-pressed={!first} onClick={() => version(false)}>
                      1872
                    </button>
                  </Segmented>
                )}
              </div>
              <div className="op-acts">
                {scenes.map((v, i) => (
                  <details key={first + '-' + i}>
                    <summary>{v.act}</summary>
                    <p>{v.summary}</p>{tosca && <p>{profile.actsCopy[i]}</p>}
                  </details>
                ))}
              </div>
            </>
          )}
          {o.edition && (
            <>
              <h3>{tr('Versions & editions')}</h3>
              <p>{o.edition}</p>
            </>
          )}
          <button className="inline" onClick={() => choose(2)}>
            <BookOpen size={16} />
            {tr('Scores, libretti & sources')}
            <ChevronRight size={14} />
          </button>
        </>
      )}
      {tab === 1 && (
        <>
          <div className="op-flex">
            <h3>{tr('Selected roles')}</h3>
            <Select
              label={tr('Voice type')}
              value={voice}
              onChange={filter}
              small
              options={[
                ['', tr('All voices')],
                ...voices.filter((v) => o.roles.some((r) => r.voices.includes(v))),
              ]}
            />
          </div>
          <small>{tr('Voice types can vary by edition and casting.')}</small>
          {cast.map((r) => (
            <div className="op-list-item" key={r.name}>
              <div className="grow">
                {r.name}
                <small>{r.voices.map(tr).join(' / ')}</small>
              </div>
              <button
                className="inline ch-study"
                aria-label={tr('Study role') + ' · ' + r.name}
                onClick={() =>
                  open({
                    kind: 'character',
                    item:
                      data.characters.find(
                        (v) => v.opera === o.id && v.role === r.name && !v.parent && !v.archived,
                      ) || newCharacter(o, r.name),
                  })
                }
              >
                <Theater size={16} />
                {tr('Study role')}
              </button>
              <Mark id={id} role={r.name} />
            </div>
          ))}
          {own && !cast.length && (
            <button className="inline" onClick={() => open({ kind: 'operaEdit', id })}>
              {tr('Edit entry')}
            </button>
          )}
        </>
      )}
      {tab === 2 && (
        <>
          <h3>{tr('Scores, libretti & sources')}</h3>
          <small>
            {tr('Check the edition and local rights before downloading. Translations are reading aids.')}
          </small>
          {refs.map((r, i) => (
            <a key={i} href={r.url} target="_blank" rel="noopener noreferrer" className="op-list-item">
              <span className="grow">
                {own || i >= o.links.length ? r.name : tr(r.name)}
                <small>
                  {own || i >= o.links.length ? tr('Personal source') + ' · ' : ''}
                  {new URL(r.url).hostname.replace(/^www\./, '')}
                </small>
              </span>
              <ExternalLink size={16} />
            </a>
          ))}
          <button className="inline" onClick={() => open({ kind: 'operaEdit', id })}>
            <Plus size={16} />
            {tr('Add source')}
          </button>
        </>
      )}
      {tab === 3 && <StudyView o={o} s={s} />}
    </div>
  )
}

function StudyView({ o, s }: { o: Opera; s: Study }) {
  const { data, save, open, busy } = useStudio(),
    { tr } = useText()
  const linked = connections(data, o)
  const [piece, setPiece] = useState(''),
    [role, setRole] = useState('')
  const available = data.pieces.filter((p) => !linked.some((l) => l.piece.id === p.id))
  async function associate(key: string, omit = false) {
    const next = [
      ...s.connections.filter((l) => l.piece !== key),
      { piece: key, role: omit ? '' : role, omit },
    ]
    if (await save({ ...s, connections: next })) {
      setPiece('')
      setRole('')
    }
  }
  return (
    <>
      <div className="op-flex">
        <h3>{tr('Personal notes')}</h3>
        <button className="inline" onClick={() => open({ kind: 'operaEdit', id: o.id })}>
          <Pencil size={15} />
          {tr(s.work ? 'Edit entry' : 'Notes & sources')}
        </button>
      </div>
      <Reading task="opera" subject={[o.title,o.composer,o.plot].filter(Boolean).join(' · ')}/>
      <Reading task="dramaturgy" subject={[o.title,o.composer,...o.scenes.map(x=>x.act+' '+x.summary)].join(' · ')}/>
      {s.notes ? (
        <p className="notes">{s.notes}</p>
      ) : (
        <small>{tr('Keep your interpretation separate from the reference text.')}</small>
      )}
      <h3>{tr('Linked repertoire')}</h3>
      {linked.map((l) => (
        <div key={l.piece.id} className="op-list-item">
          <button className="grow" onClick={() => open({ kind: 'detail', item: l.piece })}>
            {l.piece.title}
            <small>{[l.role, l.automatic ? tr('Matched by title') : ''].filter(Boolean).join(' · ')}</small>
          </button>
          <button
            className="iconbtn"
            aria-label={tr('Unlink') + ' · ' + l.piece.title}
            disabled={busy}
            onClick={() => associate(l.piece.id, true)}
          >
            <X size={16} />
          </button>
        </div>
      ))}
      {!!available.length && (
        <div className="op-linker">
          <Select
            label={tr('Piece')}
            value={piece}
            literal
            onChange={setPiece}
            options={[
              ['', tr('Select a piece')],
              ...available.map((p) => [p.id, p.title] as [string, string]),
            ]}
          />
          <Select
            label={tr('Character')}
            value={role}
            literal
            onChange={setRole}
            options={[['', tr('Entire opera')], ...o.roles.map((r) => [r.name, r.name] as [string, string])]}
          />
          <button className="btn gold" disabled={busy || !piece} onClick={() => associate(piece)}>
            <Link2 />
            {tr('Link piece')}
          </button>
        </div>
      )}
      {!data.pieces.length && <small>{tr('No matching pieces')}</small>}
    </>
  )
}
export function OperaConnections({ piece }: { piece: Piece }) {
  const { data, open } = useStudio(),
    { tr } = useText()
  const linked = library(data).filter((o) => connections(data, o).some((l) => l.piece.id === piece.id))
  return (
    <>
      {linked.map((o) => (
        <button key={o.id} className="inline op-backlink" onClick={() => open({ kind: 'opera', id: o.id })}>
          <Landmark size={15} />
          {tr('Opera Lab')} · {catalogueTitle(o)}
          <ChevronRight size={14} />
        </button>
      ))}
    </>
  )
}
type Own = NonNullable<Study['work']>
const blank: Own = {
  title: '',
  translation: '',
  composer: '',
  librettist: '',
  language: '',
  period: 'Romantic',
  composed: '',
  premiere: '',
  duration: 0,
  setting: '',
  context: '',
  plot: '',
  edition: '',
  roles: [],
  scenes: [],
}
export function OperaEditor({ id }: { id?: string }) {
  const { data, save, closeSaved, busy, toast, open, go } = useStudio(),
    { tr } = useText()
  const [s, update] = useState<Study>(() =>
    id ? lookup(data, id) : { ...lookup(data, 'own-' + uid()), work: blank },
  )
  const w = s.work
  const [dirty, flag] = useState(false)
  const patch = (part: Partial<Study>) => {
    flag(true)
    update({ ...s, ...part })
  }
  const work = (v: Partial<Own>) => patch({ work: { ...w!, ...v } })
  const fields = [
    'title',
    'translation',
    'composer',
    'librettist',
    'language',
    'composed',
    'premiere',
    'setting',
    'context',
    'plot',
    'edition',
  ] as const
  const names = [
    'Title',
    'Translated title',
    'Composer',
    'Librettist',
    'Language',
    'Composition date',
    'Premiere',
    'Setting',
    'Historical context',
    'Plot',
    'Versions & editions',
  ]
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (w && (!w.title.trim() || !w.composer.trim())) {
      toast(tr('Enter a title and composer.'))
      return
    }
    if (
      w &&
      (new Set(w.roles.map((r) => fold(r.name))).size !== w.roles.length ||
        w.roles.some((r) => r.name.includes('#')))
    ) {
      toast(tr('Use distinct role names without #.'))
      return
    }
    if (
      s.sources.some((r) => {
        try {
          const u = new URL(r.url)
          return !r.name.trim() || u.protocol !== 'https:' || !!u.username || !!u.password
        } catch {
          return true
        }
      })
    ) {
      toast(tr('Give each source a name and a valid HTTPS link.'))
      return
    }
    if (await save(s)) {
      closeSaved()
      toast(tr('Saved'))
      if (!id) open({ kind: 'opera', id: s.id })
    }
  }
  return (
    <form data-unsaved-opera={dirty ? 'true' : undefined} onSubmit={submit}>
      <ModalHeader
        title={id ? tr(w ? 'Edit entry' : 'Notes & sources') : tr('Add opera')}
        caption={catalogueTitle(library(data).find((o) => o.id === id)) || tr('Opera Lab')}
      />
      {w && (
        <>
          <small>{tr('This is a personal entry. Add a reference to document your research.')}</small>
          <div className="op-edit">
            {fields.map((k, i) => (
              <Field key={k} wide={i >= 6} title={tr(names[i])}>
                {i >= 7 ? (
                  <textarea
                    rows={3}
                    maxLength={8000}
                    value={w[k]}
                    onChange={(e) => work({ [k]: e.target.value })}
                  />
                ) : (
                  <input
                    required={k === 'title' || k === 'composer'}
                    maxLength={i === 5 ? 120 : i === 3 || i === 6 ? 250 : 150}
                    value={w[k]}
                    onChange={(e) => work({ [k]: e.target.value })}
                  />
                )}
              </Field>
            ))}
            <Field title={tr('Period')}>
              <Select
                label={tr('Period')}
                options={[['', 'Unknown'], ...periods]}
                value={w.period}
                onChange={(period) => work({ period })}
              />
            </Field>
            <Field title={tr('Duration (min)')}>
              <input
                type="number"
                min={1}
                max={1440}
                value={w.duration || ''}
                onChange={(e) => work({ duration: Number(e.target.value) })}
              />
            </Field>
          </div>
          <h3>{tr('Roles')}</h3>
          {w.roles.map((r, i) => (
            <div className="op-linker" key={i}>
              <input
                required
                maxLength={150}
                aria-label={tr('Character')}
                placeholder={tr('Character')}
                value={r.name}
                onChange={(e) =>
                  work({ roles: w.roles.map((t, j) => (i === j ? { ...t, name: e.target.value } : t)) })
                }
              />
              <Select
                label={tr('Voice type')}
                value={r.voices[0]}
                options={voices}
                onChange={(v) =>
                  work({ roles: w.roles.map((t, j) => (i === j ? { ...t, voices: [v] } : t)) })
                }
              />
              <button
                type="button"
                className="iconbtn"
                aria-label={tr('Remove role')}
                onClick={() => work({ roles: w.roles.filter((_, j) => i !== j) })}
              >
                <X size={16} />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="inline"
            onClick={() => work({ roles: [...w.roles, { name: '', voices: ['Bass'] }] })}
          >
            <Plus size={16} />
            {tr('Add role')}
          </button>
          <h3>{tr('Acts & scenes')}</h3>
          {w.scenes.map((scene, i) => (
            <div className="op-reference" key={i}>
              <input
                required
                aria-label={tr('Act or scene')}
                placeholder={tr('Act or scene')}
                maxLength={150}
                value={scene.act}
                onChange={(e) =>
                  work({ scenes: w.scenes.map((t, j) => (i === j ? { ...t, act: e.target.value } : t)) })
                }
              />
              <textarea
                rows={2}
                maxLength={8000}
                aria-label={tr('Summary')}
                placeholder={tr('Summary')}
                value={scene.summary}
                onChange={(e) =>
                  work({ scenes: w.scenes.map((t, j) => (i === j ? { ...t, summary: e.target.value } : t)) })
                }
              />
              <button
                type="button"
                className="iconbtn"
                aria-label={tr('Remove scene')}
                onClick={() => work({ scenes: w.scenes.filter((_, j) => i !== j) })}
              >
                <X size={16} />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="inline"
            onClick={() => work({ scenes: [...w.scenes, { act: '', summary: '' }] })}
          >
            <Plus size={16} />
            {tr('Add scene')}
          </button>
        </>
      )}
      <h3>{tr('Personal notes')}</h3>
      <textarea
        rows={4}
        maxLength={8000}
        aria-label={tr('Personal notes')}
        value={s.notes}
        onChange={(e) => patch({ notes: e.target.value })}
      />
      <h3>{tr('Sources')}</h3>
      {s.sources.map((v, i) => (
        <div className="op-reference" key={i}>
          <input
            maxLength={150}
            aria-label={tr('Source name')}
            required
            placeholder={tr('Source name')}
            value={v.name}
            onChange={(e) =>
              patch({ sources: s.sources.map((t, j) => (i === j ? { ...t, name: e.target.value } : t)) })
            }
          />
          <input
            maxLength={4096}
            type="url"
            aria-label={tr('Source link')}
            placeholder="https://…"
            required
            value={v.url}
            onChange={(e) =>
              patch({ sources: s.sources.map((t, j) => (i === j ? { ...t, url: e.target.value } : t)) })
            }
          />
          <button
            type="button"
            className="iconbtn"
            aria-label={tr('Remove source')}
            onClick={() => patch({ sources: s.sources.filter((_, j) => i !== j) })}
          >
            <X size={16} />
          </button>
        </div>
      ))}
      <button
        type="button"
        className="inline"
        onClick={() => patch({ sources: [...s.sources, { name: '', url: '' }] })}
      >
        <Plus size={16} />
        {tr('Add source')}
      </button>
      <Actions name={tr('Save')}>
        {id && w && (
          <button
            type="button"
            className="iconbtn delete"
            disabled={busy}
            aria-label={tr('Delete opera')}
            onClick={async () => {
              if (
                confirm(tr('Delete this personal opera and its notes? Linked pieces will be kept.')) &&
                (await save(s, true))
              )
                go('Opera Lab')
            }}
          >
            <Trash2 size={17} />
          </button>
        )}
      </Actions>
    </form>
  )
}
