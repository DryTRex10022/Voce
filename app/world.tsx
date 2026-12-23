'use client'
import { useEffect, useMemo, useState } from 'react'
import {
  RefreshCw,
  Search,
  Newspaper,
  BookOpen,
  BriefcaseBusiness,
  ExternalLink,
  Bookmark,
  Upload,
  Check,
} from 'lucide-react'
import {
  filterStories,
  feeds,
  topics,
  preferences,
  selections,
  identify,
  parseFeed,
  type Story,
} from '@/lib/world'
import { type Reader } from '@/lib/studio'
import { newCall } from '@/lib/career'
import { createResource } from '@/lib/academy'
import { useText } from './locale'
import { Select, useStudio } from './context'

type Edition = { items: Story[]; received: number; failed: string[] }
function NewsRow({ s }: { s: Story }) {
  const { data, save, open, toast, busy } = useStudio(),
    { tr, fmt } = useText()
  const saved = data.resources.find((x) => identify(x.url) === identify(s.url)),
    call = data.applications.find((x) => identify(x.source) === identify(s.url))
  const add = async () => {
    if (saved) {
      open({ kind: 'resource', item: saved })
      return
    }
    const item = createResource(s.topic === 'Interviews' ? 'Interview' : 'Article')
    if (
      await save({
        ...item,
        title: s.title,
        author: s.source,
        url: s.url,
        source: s.source,
        published: s.date,
        tags: [tr(s.topic), s.keywords].filter(Boolean).join(', ').slice(0, 1000),
      })
    )
      toast(tr('Saved to Academy'))
  }
  const career = () => {
    if (call) {
      open({ kind: 'application', item: call })
      return
    }
    const a = newCall()
    const category = /competition/i.test(s.title)
      ? 'Competitions'
      : /masterclass/i.test(s.title)
        ? 'Masterclasses'
        : /audition/i.test(s.title)
          ? 'Auditions'
          : 'Professional Projects'
    open({
      kind: 'application',
      item: {
        ...a,
        title: s.title,
        category,
        source: s.url,
        fields: { 'Personal notes': s.source + ' · ' + s.date + '\n' + s.url },
      },
    })
  }
  return (
    <article className="ac-news">
      <div className="ac-dateline">
        <span>{s.source}</span>
        <small>{fmt(s.date, { day: 'numeric', month: 'short', year: 'numeric' })}</small>
      </div>
      <div>
        <small>{[tr(s.topic), s.language.toUpperCase(), s.country].filter(Boolean).join(' · ')}</small>
        <h3>
          <a href={s.url} target="_blank" rel="noreferrer">
            {s.title} <ExternalLink size={16} />
          </a>
        </h3>
        <div className="ac-news-actions">
          <button className="inline" disabled={busy} onClick={add}>
            {saved ? <Check size={16} /> : <Bookmark size={16} />}
            {tr(saved ? 'In Academy' : 'Save to Academy')}
          </button>
          <button className="inline" onClick={career}>
            <BriefcaseBusiness size={15} />
            {tr(call ? 'In Career' : 'Add to Career')}
          </button>
        </div>
      </div>
    </article>
  )
}
export function OperaWorld() {
  const { data, save, toast, busy } = useStudio(),
    { tr, locale } = useText()
  const [p, change] = useState<Reader>(data.reader || preferences),
    [query, search] = useState(''),
    [cycle, retry] = useState(0)
  const [watch,toggleWatch]=useState(false)
  const [edition, set] = useState<Edition>(),
    [loading, wait] = useState(true),
    [imports, load] = useState<Story[]>([])
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/world', { cache: 'no-store', signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw Error()
        const e = (await res.json()) as Edition
        if (!controller.signal.aborted) set(e)
      })
      .catch(() => {
        if (!controller.signal.aborted) set({ items: [], failed: feeds.map((f) => f.source), received: 0 })
      })
      .finally(() => {
        if (!controller.signal.aborted) wait(false)
      })
    return () => controller.abort()
  }, [cycle])
  const patch = (v: Partial<Reader>) => change({ ...p, ...v })
  const stories = useMemo(() => {
    const seen = new Set<string>()
    const unique = (s: Story) => {
      const k = identify(s.url)
      if (seen.has(k)) return false
      seen.add(k)
      return true
    }
    const live = [...(edition?.items || []), ...imports]
      .filter(unique)
      .sort((a, b) => b.date.localeCompare(a.date))
    return { live, chosen: selections.filter(unique) }
  }, [edition, imports])
  const matchesCall=(s:Story)=>!watch||s.topic==='Professional announcements'||s.topic==='Educational opportunities'||/audition|competition|scholarship|masterclass|apply now|operastudio|vorsingen|wettbewerb|bewerbung|concours|concorso|concurs|прослушивани|конкурс/i.test(s.title+' '+s.keywords)
 const live = filterStories(stories.live, p, query).filter(matchesCall),
    chosen = filterStories(stories.chosen, p, query).filter(matchesCall)
  const select = (k: 'country' | 'language', label: string) => {
    const arr = [
      ...new Set(
        [...stories.live, ...selections]
          .map((s) => s[k])
          .concat(p[k])
          .filter(Boolean),
      ),
    ].sort()
    const names = new Intl.DisplayNames(locale, { type: k === 'language' ? 'language' : 'region' })
    return (
      <Select
        literal
        label={tr(label)}
        value={p[k]}
        options={[
          ['', tr(k === 'language' ? 'All languages' : 'All countries')],
          ...arr.map<[string, string]>((v) => {
            let name = v
            try {
              name = names.of(v) || v
            } catch {}
            return [v, name]
          }),
        ]}
        onChange={(v) => patch({ [k]: v })}
      />
    )
  }
  return (
    <div className="page-block">
      <div className="ac-between">
        <div className="ac-tools">
          <Newspaper size={20} />
          <h2>{tr('Reading room')}</h2>
        </div>
        <button className="btn outline" disabled={loading} onClick={() => {wait(true);retry(cycle + 1)}}>
          <RefreshCw className={loading ? 'spin' : ''} />
          {tr(loading ? 'Checking feeds…' : 'Refresh')}
        </button>
      </div>
      <div className="dict-bar"><button className={watch?'btn gold':'btn outline'} aria-pressed={watch} onClick={()=>toggleWatch(!watch)}>{tr('Opportunity watch')}</button>{watch&&<small>{tr('Check publisher details before applying.')}</small>}</div>
      <div className="ac-filters">
        <label>
          <Search size={16} />
          <input
            aria-label={tr('Search headlines')}
            placeholder={tr('Search headlines')}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <Select
          label={tr('Topic')}
          value={p.topic}
          options={[['', 'All topics'], ...topics]}
          onChange={(topic) => patch({ topic })}
        />
        {select('language', 'Language')}
        {select('country', 'Country')}
      </div>
      <div className="ac-prefs">
        <input
          aria-label={tr('Interests')}
          value={p.interests}
          maxLength={500}
          placeholder={tr('Interests · bass, Wagner, Berlin')}
          onChange={(e) => patch({ interests: e.target.value })}
        />
        <button
          className="inline"
          disabled={busy}
          onClick={async () => {
            if (await save({ ...p, rev: data.reader?.rev || 0 })) toast(tr('Preferences saved'))
          }}
        >
          <Check size={16} />
          {tr('Save filters')}
        </button>
        <button
          className="inline"
          onClick={() => {
            search('')
            change(preferences);toggleWatch(false)
          }}
        >
          {tr('Clear filters')}
        </button>
      </div>
      <details className="ac-feeds">
        <summary>
          {tr('Sources & imports')} · {feeds.map((f) => f.source).join(' / ')}
        </summary>
        <p>
          {tr(
            'Topics and countries are estimated from headlines and feed tags. Separate interests with commas to match any term.',
          )}
        </p>
        <p>
          {tr(
            'Use an RSS or Atom file from a publisher you follow. Imported headlines stay here until you leave this page. Save individual articles to keep them.',
          )}
        </p>
        <label className="inline">
          <Upload size={15} />
          {tr('Import feed')}
          <input
            hidden
            type="file"
            accept=".rss,.atom,.xml"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try {
                if (f.size > 3000000) throw Error()
                const items = parseFeed(await f.text())
                if (!items.length) throw Error()
                load((old) => [...items, ...old].slice(0, 300))
                toast(tr('Feed imported'))
              } catch {
                toast(tr('Choose an RSS or Atom file with dated links, up to 3 MB.'))
              }
            }}
          />
        </label>
      </details>
      {!loading && !!edition?.failed.length && (
        <p className="ac-status" role="status">
          {tr('Feed unavailable')} · {edition.failed.join(', ')}
        </p>
      )}
      {live.length > 0 && (
        <section className="card">
          <div className="ac-between">
            <h2>{tr('Feed headlines')}</h2>
            <small>{live.length}</small>
          </div>
          {live.map((s) => (
            <NewsRow s={s} key={s.url} />
          ))}
        </section>
      )}
      {chosen.length > 0 && (
        <section className="card ac-selected">
          <div className="ac-tools">
            <BookOpen size={19} />
            <h2>{tr('Editor’s picks')}</h2>
          </div>
          {chosen.map((s) => (
            <NewsRow s={s} key={s.url} />
          ))}
        </section>
      )}
      {!loading && !live.length && !chosen.length && (
        <div className="card">
          <h3>{tr('No matches')}</h3>
        </div>
      )}
    </div>
  )
}
