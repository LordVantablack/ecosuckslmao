<script lang="ts">
  import { tick } from 'svelte'
  import { cleanDetails, cleanLink, guess, hostOf, label, sizeText, spaced, yearText, type Details } from '../core/resources'
  import { RemoteError, addFile, addLink } from '../data/remote'
  import { browse } from '../data/browse.svelte'
  import { loadTitles } from '../data/catalog'
  import { open } from '../data/open.svelte'
  import { store } from '../data/store.svelte'
  import { prepareAll, type Ready } from '../data/upload'
  import { flip } from 'svelte/animate'
  import { fade, grow, shuffle } from '../ui/motion'
  import Icon from '../ui/Icon.svelte'
  import Mark from '../ui/Mark.svelte'
  import Page from '../ui/Page.svelte'
  import DetailsForm from './DetailsForm.svelte'
  let { course = '', onclose }: { course?: string; onclose: () => void } = $props()

  interface Item { id: number; name: string; ready?: Ready; url?: string; d: Partial<Details>; error: string; alike: boolean; /** the one it matches, so they can open it */ there: string; sending: boolean }
  let items = $state<Item[]>([])
  let failed = $state<{ id: number; name: string; size: number; error: string }[]>([])
  let busy = $state('')
  let link = $state('')
  let linkError = $state('')
  /** What has gone live since the last pick. */
  let sent = $state.raw<Details[]>([])
  let n = 0
  let picker = $state<HTMLInputElement>()
  /** Names the one it matches from what's on this phone, as the server only sends its code. */
  const also = (i: Item) => { const r = store.resources.find((x) => x.id === i.there); const [head] = headline(i.error); return r && head ? `${i.alike ? 'This says nearly the same as something already here' : 'Already here'}: ${called(r)}.` : i.error }

  const push = (x: Pick<Item, 'name' | 'ready' | 'url'>, read: Partial<Details>) => {
    const last = items.at(-1)?.d // several at once are usually from the same course and year
    items.push({ id: ++n, ...x, error: '', alike: false, there: '', sending: false, d: { title: '', exam: '', sem: last?.sem, year: last?.year, ...read, courses: course ? [course] : read.courses ?? last?.courses ?? [] } })
  }
  async function choose(el: HTMLInputElement) {
    const files = [...(el.files ?? [])]
    el.value = ''
    if (!files.length) return
    failed = []; sent = []; busy = 'Opening'
    for (const p of await prepareAll(files, (s) => (busy = s))) {
      if ('error' in p) failed.push({ id: ++n, size: files.find((f) => f.name === p.name)?.size ?? 0, ...p })
      else if (items.some((i) => i.ready?.facts.from === p.ready.facts.from)) failed.push({ id: ++n, name: p.name, size: 0, error: 'You’ve already added this one.' })
      else push(p, p.ready.guess)
    }
    busy = ''
  }
  function addUrl(ev: SubmitEvent) {
    ev.preventDefault()
    const u = cleanLink(link)
    linkError = u ? '' : 'That link doesn’t look right.'
    if (!u) return
    push({ name: hostOf(u.href), url: u.href }, {})
    link = ''; sent = []; failed = []
  }
  async function send(i: Item) {
    const d = cleanDetails(i.d, new Date())
    if (typeof d === 'string') { i.error = d; return }
    i.error = i.there = ''; i.sending = true
    try {
      await store.handle(() => (i.url ? addLink(d, i.url) : addFile(d, i.ready!.facts, i.ready!.bytes, i.alike)))
      items = items.filter((x) => x.id !== i.id)
      sent = [...sent, d]
    } catch (e) {
      i.error = (e as Error).message
      i.alike = e instanceof RemoteError && e.more.alike === true
      i.there = e instanceof RemoteError && typeof e.more.there === 'string' ? e.more.there : ''
    }
    i.sending = false
  }
  let top = $state<HTMLElement>()
  async function sendAll() {
    for (const i of [...items]) if (!i.there) await send(i)
    await tick()
    if (looks || done) top?.closest('.body')?.scrollTo(0, 0) // what happened is said at the top
  }
  let titles = $state.raw(new Map<string, string>())
  loadTitles().then((m) => (titles = m), () => {})
  /** Whether some of it came from the file itself, so they know to check it. */
  const filled = (i: Item) => !!i.ready && Object.keys(i.ready.guess).length > 0
  /** Its name said something. If not, what's filled in came from its first page. */
  const named = (i: Item) => Object.keys(guess(i.name, new Date())).length > 0
  const facts = (i: Item) => i.ready ? `${i.ready.facts.pages} ${i.ready.facts.pages === 1 ? 'page' : 'pages'}, ${sizeText(i.ready.facts.size)}${i.ready.was ? ` (was ${sizeText(i.ready.was)})` : ''}` : 'Make sure anyone at BITS can open this link'
  const waiting = $derived(items.filter((i) => !i.there).length)
  const done = $derived(sent.length > 0 && !items.length && !failed.length)
  const said = $derived(sent.length === 1 ? `${called(sent[0]!)},` : `${sent.length} files`)
  /** 'Data Structures midsem paper, 2025-26', or a name of its own. */
  function called(d: Details) {
    const course = titles.get(d.courses[0]!) ?? spaced(d.courses[0]!)
    const what = label(d)
    return `${d.kind === 'paper' || d.kind === 'handout' ? `${course} ${what[0]!.toLowerCase()}${what.slice(1)}` : what}, ${yearText(d.year)}`
  }
  /** Files that are here already, or couldn't be used. */
  const looks = $derived(failed.length + items.filter((i) => i.there).length)
  /** 'Already here: X.' in two parts. */
  const headline = (s: string) => /^(This is a|A)lready here: /.test(s) ? ['This is already here', s.slice(s.indexOf(': ') + 2)] : s.startsWith('Zip files can’t be shared. ') ? ['Zip files can’t be shared', s.slice(27)] : s.startsWith('This says nearly the same') ? ['Very close to another file', s.slice(s.indexOf(': ') + 2)] : ['', s]
</script>

{#snippet problem(text: string)}
  {@const [head, rest] = headline(text)}
  <p role="alert" class="wrong" transition:grow><Icon name="alert" /><span>{#if head}<b>{head}</b><br />{/if}{rest}</span></p>
{/snippet}

<Page title={looks ? `${looks} ${looks === 1 ? 'file needs' : 'files need'} a look` : items.length > 1 ? `${items.length} files to share` : 'Add something for everyone'} above="Upload" icon="arrow" small={looks > 0 || items.length > 1} heading={!done && (looks > 0 || items.length !== 1)} {onclose}>
<div class="in" bind:this={top}>
  {#if done}
    <div class="live" in:fade>
      <Mark code={sent[0]!.courses[0]!} size={88} />
      <h1>{sent.length === 1 ? 'It’s live' : 'They’re live'}</h1>
      <p>{said} {sent.length === 1 ? 'is' : 'are'} there for everyone now. If it was a mistake, you can take it back from its About page.</p>
      <button class="btn main" onclick={() => { browse.files(sent[0]!.courses[0]!); onclose() }}>See {sent.length === 1 ? 'it' : 'them'} in Files</button>
      <button class="btn" onclick={() => (sent = [])}>Add another</button>
    </div>
  {:else}
    {#if sent.length && items.length + failed.length}<p role="status" class="note">{sent.length === 1 ? '1 file is' : `${sent.length} files are`} live. {items.length + failed.length} still need a look.</p>{/if}
    {#each items as i, k (i.id)}
      <section aria-label={i.name} animate:flip={shuffle()} in:fade out:fade>
        <div class="card"><span><b>{i.name}</b><span class="soft">{facts(i)}</span></span>{#if !i.there}<button class="x" aria-label="Leave out {i.name}" disabled={i.sending} onclick={() => (items = items.filter((x) => x.id !== i.id))}><Icon name="close" size={22} weight={2.2} /></button>{/if}</div>
        {#if i.there}
          {@render problem(also(i))}
          <div class="acts">{#if i.alike}<button class="btn main" disabled={i.sending} onclick={() => send(i)}>{i.sending ? 'Sending…' : 'Mine’s different'}</button>{:else}<button class="btn" onclick={() => (open.resource = i.there)}>See it</button>{/if}
            <button class="btn" onclick={() => (items = items.filter((x) => x.id !== i.id))}>Leave it out</button></div>
        {:else}
          {#if filled(i)}<p class="soft hint">Filled in from the file{named(i) ? ' name' : ''}. Fix anything that’s wrong.</p>{/if}
          {#if i.ready && !i.ready.readable}<p class="soft hint">It’s a scan, so search can only use what you fill in here.</p>{/if}
          <div class="details"><DetailsForm bind:d={items[k]!.d} id="up{i.id}" /></div>
          {#if i.error}{@render problem(i.error)}{/if}
        {/if}
      </section>
    {/each}
    {#each failed as f (f.id)}
      <section animate:flip={shuffle()} out:fade>
        <div class="card"><span><b>{f.name}</b>{#if f.size}<span class="soft">{sizeText(f.size)}</span>{/if}</span></div>
        {@render problem(f.error)}
        <button class="btn" onclick={() => { failed = failed.filter((x) => x.id !== f.id); picker?.click() }}>Choose again</button>
      </section>
    {/each}
    {#if waiting}<button class="btn main big share" disabled={!!busy || items.some((i) => i.sending)} onclick={sendAll}>{items.some((i) => i.sending) ? 'Sending…' : waiting > 1 ? `Share ${waiting} with everyone` : 'Share with everyone'}</button>{/if}

    <div class={['pickers', (items.length || failed.length) && 'away']}>
      <label class={['btn big pick press', 'main', busy && 'off']}><Icon name="upload" size={22} weight={2.2} /><span role="status">{busy || 'Choose PDFs or photos'}</span><input bind:this={picker} id="up-files" type="file" multiple accept=".pdf,application/pdf,image/*" disabled={!!busy} onchange={(e) => choose(e.currentTarget)} /></label>
      {#if !items.length}<p class="soft hint">Up to 10 MB each. Big scans are shrunk on your phone first, and photos picked together become one PDF.</p>{/if}
      <form onsubmit={addUrl}><label>Or paste a link<input id="up-link" bind:value={link} inputmode="url" autocomplete="off" placeholder="Google Drive, YouTube" aria-invalid={linkError ? 'true' : undefined} /></label>
        <button class="btn">Add link</button></form>
      {#if linkError}{@render problem(linkError)}{/if}
    </div>
    {#if !items.length && !failed.length}<section class="next"><h2>What happens next</h2><p>We check that it opens safely and isn’t already here. Then it’s live for everyone signed in. Other students don’t see who added it, but the reps for that course do.</p></section>{/if}
  {/if}
</div>
</Page>

<style>
  .in { display: grid; } label { gap: 6px; font-weight: 600; } .share { margin-top: 24px; }
  .btn { min-height: 52px; font-size: var(--t-body); } .big { min-height: 64px; font-size: 1.1875rem; } .big:not(.pick) { min-height: 52px; font-size: var(--t-body); }
  .pick { position: relative; display: flex; align-items: center; justify-content: center; gap: var(--s2); font-weight: 700; color: var(--bg); cursor: pointer; text-align: center; }
  .pick input { position: absolute; inset: 0; height: 100%; opacity: 0; cursor: pointer; }
  .pick:focus-within { outline: 3px solid var(--ink); outline-offset: 2px; }
  .off { opacity: 0.7; }
  .hint { font-size: 0.9375rem; line-height: 1.35; } .pickers .hint { margin: 10px 0 28px; }
  /* still there for Choose again, which opens it */
  .away { display: none; }
  form { display: grid; gap: 10px; }
  section { display: grid; } section + section { margin-top: 28px; }
  .card { display: flex; align-items: center; gap: var(--s2); padding: var(--s3) 6px var(--s3) 14px; border: 2px solid var(--ink); overflow-wrap: anywhere; line-height: 1.3; }
  .card > :first-child { flex: 1; } .card span b, .card span .soft { display: block; } .card .soft { font-size: 0.9375rem; }
  .card + .hint { margin-top: 10px; } .hint + .details { margin-top: 22px; }
  .x { flex: none; width: 44px; height: 44px; display: grid; place-items: center; }
  .wrong { display: flex; gap: 10px; margin-top: 10px; font-size: 1rem; line-height: 1.4; }
  .acts { display: flex; gap: 10px; margin-top: var(--s3); } .acts .btn { flex: 1; min-height: 48px; } .wrong + .btn { min-height: 48px; margin-top: var(--s3); }
  .note { padding: var(--s3) var(--s4); background: var(--panel); }
  .next { margin-top: var(--s6); padding-top: var(--s4); border-top: 1px solid var(--line); }
  h2 { font-size: var(--t-body); line-height: 1.2; } .next p { margin-top: 6px; line-height: 1.45; }
  .live { display: grid; align-content: center; gap: 10px; min-height: calc(100dvh - 80px); } .live h1 { margin-top: 14px; font-size: 2.25rem; line-height: 1.05; letter-spacing: -0.015em; } .live p { margin: 2px 0 18px; line-height: 1.45; }
</style>
