<script lang="ts">
  import { cleanDetails, cleanLink, hostOf, label, sizeText, spaced, whenOf, type Details } from '../core/resources'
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
  let failed = $state<{ id: number; name: string; error: string }[]>([])
  let busy = $state('')
  let link = $state('')
  let linkError = $state('')
  /** What has gone live since the last pick. */
  let sent = $state.raw<Details[]>([])
  let n = 0

  const push = (x: Pick<Item, 'name' | 'ready' | 'url'>, guess: Partial<Details>) => {
    const last = items.at(-1)?.d // several at once are usually from the same course and year
    items.push({ id: ++n, ...x, error: '', alike: false, there: '', sending: false, d: { title: '', exam: '', sem: last?.sem, year: last?.year, ...guess, courses: course ? [course] : guess.courses ?? last?.courses ?? [] } })
  }
  async function choose(el: HTMLInputElement) {
    const files = [...(el.files ?? [])]
    el.value = ''
    if (!files.length) return
    failed = []; sent = []; busy = 'Opening'
    for (const p of await prepareAll(files, (s) => (busy = s))) {
      if ('error' in p) failed.push({ id: ++n, ...p })
      else if (items.some((i) => i.ready?.facts.from === p.ready.facts.from)) failed.push({ id: ++n, name: p.name, error: 'You’ve already added this one.' })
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
  async function sendAll() { for (const i of [...items]) if (!i.there) await send(i) }
  let titles = $state.raw(new Map<string, string>())
  loadTitles().then((m) => (titles = m), () => {})
  /** Whether some of it came from the file itself, so they know to check it. */
  const filled = (i: Item) => !!i.ready && Object.keys(i.ready.guess).length > 0
  const facts = (i: Item) => i.ready ? `${i.ready.facts.pages} ${i.ready.facts.pages === 1 ? 'page' : 'pages'}, ${sizeText(i.ready.facts.size)}${i.ready.was ? ` (was ${sizeText(i.ready.was)})` : ''}` : 'Make sure anyone at BITS can open this link'
  const waiting = $derived(items.filter((i) => !i.there).length)
  const done = $derived(sent.length > 0 && !items.length && !failed.length)
  const said = $derived(sent.length === 1 ? `${titles.get(sent[0]!.courses[0]!) ?? spaced(sent[0]!.courses[0]!)}, ${label(sent[0]!)}, ${whenOf(sent[0]!)}` : `${sent.length} files`)
  /** 'Already here: X.' in two parts. */
  const headline = (s: string) => s.startsWith('Already here: ') ? ['This is already here', s.slice(14)] : s.startsWith('This says nearly the same') ? ['Very close to another file', s.slice(s.indexOf(': ') + 2)] : ['', s]
</script>

{#snippet problem(text: string)}
  {@const [head, rest] = headline(text)}
  <p role="alert" class="wrong" transition:grow><Icon name="alert" /><span>{#if head}<b>{head}</b><br />{/if}{rest}</span></p>
{/snippet}

<Page title={done ? 'It’s live' : 'Add something for everyone'} above="Upload" {onclose}>
  {#if done}
    <div class="stack" in:fade>
      <Mark code={sent[0]!.courses[0]!} size={88} />
      <p>{said} {sent.length === 1 ? 'is' : 'are'} there for everyone now. If it was a mistake, tap the dots next to it and take it back.</p>
      <button class="btn main" onclick={() => { browse.files(sent[0]!.courses[0]!); onclose() }}>See {sent.length === 1 ? 'it' : 'them'} in Files</button>
      <button class="btn" onclick={() => (sent = [])}>Add another</button>
    </div>
  {:else}
    {#if sent.length}<p role="status" class="note">{sent.length === 1 ? '1 file is' : `${sent.length} files are`} live. {items.length + failed.length} still need a look.</p>{/if}
    {#each failed as f (f.id)}
      <section class="stack" animate:flip={shuffle()} out:fade>
        <div class="card"><b>{f.name}</b><button class="x" aria-label="Leave out {f.name}" onclick={() => (failed = failed.filter((x) => x.id !== f.id))}><Icon name="close" size={22} weight={2.2} /></button></div>
        {@render problem(f.error)}
      </section>
    {/each}
    {#each items as i, k (i.id)}
      <section class="stack" aria-label={i.name} animate:flip={shuffle()} in:fade out:fade>
        <div class="card"><span><b>{i.name}</b><span class="soft small">{facts(i)}</span></span><button class="x" aria-label="Leave out {i.name}" disabled={i.sending} onclick={() => (items = items.filter((x) => x.id !== i.id))}><Icon name="close" size={22} weight={2.2} /></button></div>
        {#if i.there}
          {@render problem(i.error)}
          <div class="acts"><button class="btn" onclick={() => (open.resource = i.there)}>See it</button>
            {#if i.alike}<button class="btn main" disabled={i.sending} onclick={() => send(i)}>{i.sending ? 'Sending…' : 'Mine’s different'}</button>{:else}<button class="btn" onclick={() => (items = items.filter((x) => x.id !== i.id))}>Leave it out</button>{/if}</div>
        {:else}
          {#if filled(i)}<p class="small soft">Filled in from the file. Fix anything that’s wrong.</p>{/if}
          {#if i.ready && !i.ready.readable}<p class="small soft">It’s a scan, so search can only use what you fill in here.</p>{/if}
          <DetailsForm bind:d={items[k]!.d} id="up{i.id}" />
          {#if i.error}{@render problem(i.error)}{/if}
        {/if}
      </section>
    {/each}
    {#if waiting}<button class="btn main big" disabled={!!busy || items.some((i) => i.sending)} onclick={sendAll}>{items.some((i) => i.sending) ? 'Sending…' : waiting > 1 ? `Share ${waiting} with everyone` : 'Share with everyone'}</button>{/if}

    <div class={['stack', items.length && 'more']}>
      {#if items.length}<h2>Add more</h2>{/if}
      <label class={['btn big pick press', !items.length && 'main', busy && 'off']}><Icon name="upload" size={22} weight={2.4} /><span role="status">{busy || 'Choose PDFs or photos'}</span><input id="up-files" type="file" multiple accept=".pdf,application/pdf,image/*" disabled={!!busy} onchange={(e) => choose(e.currentTarget)} /></label>
      {#if !items.length}<p class="small soft">Up to 10 MB each. Big scans are shrunk on your phone first, and photos picked together become one PDF.</p>{/if}
      <form onsubmit={addUrl}><label>Or paste a link<input id="up-link" bind:value={link} inputmode="url" autocomplete="off" placeholder="Google Drive, YouTube" aria-invalid={linkError ? 'true' : undefined} /></label>
        {#if link.trim()}<button class="btn" transition:grow>Add link</button>{/if}</form>
      {#if linkError}{@render problem(linkError)}{/if}
    </div>
    {#if !items.length}<section class="next"><h2>What happens next</h2><p>We check that it opens safely and isn’t already here. Then it’s live for everyone signed in. Other students don’t see who added it, but whoever looks after that course does.</p></section>{/if}
  {/if}
</Page>

<style>
  .big { min-height: 60px; font-size: 1.125rem; }
  .pick { position: relative; display: flex; align-items: center; justify-content: center; gap: var(--s2); font-weight: 700; color: var(--ink); cursor: pointer; text-align: center; }
  .pick.main { color: var(--bg); }
  .pick input { position: absolute; inset: 0; height: 100%; opacity: 0; cursor: pointer; }
  .pick:focus-within { outline: 3px solid var(--ink); outline-offset: 2px; }
  .off { opacity: 0.7; }
  form { display: grid; gap: 10px; }
  .card { display: flex; align-items: center; gap: var(--s2); padding: var(--s2) var(--s1) var(--s2) 14px; min-height: 68px; border: 2px solid var(--ink); overflow-wrap: anywhere; line-height: 1.3; }
  .card > :first-child { flex: 1; } .card span b, .card span .soft { display: block; }
  .x { flex: none; width: 48px; height: 48px; display: grid; place-items: center; }
  .wrong { display: flex; gap: 10px; line-height: 1.4; }
  .acts { display: flex; gap: 10px; } .acts .btn { flex: 1; }
  .note { padding: var(--s3) var(--s4); background: var(--panel); }
  .more, .next { padding-top: var(--s4); border-top: 1px solid var(--line); }
  h2 { font-size: var(--t-body); } .next p { margin-top: 6px; line-height: 1.45; }
</style>
