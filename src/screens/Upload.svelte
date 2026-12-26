<script lang="ts">
  import { canApproveUploads } from '../core/roles'
  import { cleanDetails, cleanLink, hostOf, sizeText, type Details } from '../core/resources'
  import { RemoteError, addFile, addLink } from '../data/remote'
  import { store } from '../data/store.svelte'
  import { prepareAll, type Ready } from '../data/upload'
  import Page from '../ui/Page.svelte'
  import DetailsForm from './DetailsForm.svelte'
  let { course = '', onclose }: { course?: string; onclose: () => void } = $props()

  interface Item { id: number; name: string; ready?: Ready; url?: string; d: Partial<Details>; error: string; alike: boolean; sending: boolean }
  let items = $state<Item[]>([])
  let failed = $state<{ name: string; error: string }[]>([])
  let busy = $state('')
  let link = $state('')
  let linkError = $state('')
  let sent = $state(0)
  let n = 0

  const push = (x: Pick<Item, 'name' | 'ready' | 'url'>, guess: Partial<Details>) => {
    const last = items.at(-1)?.d // several at once are usually from the same course and year
    items.push({ id: ++n, ...x, error: '', alike: false, sending: false, d: { title: '', exam: '', sem: last?.sem, year: last?.year, ...guess, courses: course ? [course] : guess.courses ?? last?.courses ?? [] } })
  }
  async function choose(el: HTMLInputElement) {
    const files = [...(el.files ?? [])]
    el.value = ''
    if (!files.length) return
    failed = []; sent = 0; busy = 'Opening'
    for (const p of await prepareAll(files, (s) => (busy = s))) {
      if ('error' in p) failed.push(p)
      else if (items.some((i) => i.ready?.facts.from === p.ready.facts.from)) failed.push({ name: p.name, error: 'You’ve already added this one.' })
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
    link = ''; sent = 0
  }
  async function send(i: Item) {
    const d = cleanDetails(i.d, new Date())
    if (typeof d === 'string') { i.error = d; return }
    i.error = ''; i.sending = true
    try {
      await store.handle(() => (i.url ? addLink(d, i.url) : addFile(d, i.ready!.facts, i.ready!.bytes, i.alike)))
      items = items.filter((x) => x.id !== i.id)
      sent++
    } catch (e) {
      i.error = (e as Error).message
      i.alike = e instanceof RemoteError && e.more.alike === true
    }
    i.sending = false
  }
  async function sendAll() { for (const i of [...items]) if (!i.alike) await send(i) }
  const direct = $derived(!!store.me && items.every((i) => i.d.courses?.length && i.d.courses.every((c) => canApproveUploads(store.me!, c))))
</script>

<Page title="Add notes or papers" {onclose}>
  {#if sent}<p role="status" class="done">Sent {sent}. {sent === 1 ? 'It shows' : 'They show'} up for everyone once approved. You can follow {sent === 1 ? 'it' : 'them'} under Your uploads.</p>{/if}
  <div class="stack">
    <label class={['btn main pick', busy && 'off']}>{busy || 'Choose PDFs or photos'}<input id="up-files" type="file" multiple accept=".pdf,application/pdf,image/*" disabled={!!busy} onchange={(e) => choose(e.currentTarget)} /></label>
    <p class="small soft">Up to 10 MB each. Big scans are shrunk on your phone first. Photos picked together become one PDF, in order. Whoever approves it sees your name. Other students don’t.</p>
    <form class="link" onsubmit={addUrl}><input id="up-link" bind:value={link} inputmode="url" autocomplete="off" aria-label="Or paste a link" placeholder="Or paste a link, like Google Drive" /><button class="btn" disabled={!link.trim()}>Add</button></form>
    {#if linkError}<p role="alert" class="err">{linkError}</p>{/if}
    {#each failed as f}<p role="alert" class="err"><b>{f.name}</b>: {f.error}</p>{/each}
  </div>

  {#each items as i, k (i.id)}
    <section class="item stack" aria-label={i.name}>
      <div class="top"><div><h2>{i.name}</h2>
        <p class="small soft">{#if i.ready}{i.ready.facts.pages} {i.ready.facts.pages === 1 ? 'page' : 'pages'}, {sizeText(i.ready.facts.size)}{i.ready.was ? `, was ${sizeText(i.ready.was)}` : ''}{i.ready.readable ? '' : '. It’s a scan, so search can only use what you fill in.'}{:else}Make sure anyone at BITS can open this link.{/if}</p></div>
        <button class="btn" disabled={i.sending} onclick={() => (items = items.filter((x) => x.id !== i.id))}>Leave out</button></div>
      <DetailsForm bind:d={items[k]!.d} id="up{i.id}" />
      {#if i.error}<p role="alert" class="err">{i.error}</p>{/if}
      {#if i.alike}<div class="row"><button class="btn" disabled={i.sending} onclick={() => send(i)}>Mine is different, send it</button></div>{/if}
      {#if i.sending}<p role="status" class="soft">Sending…</p>{/if}
    </section>
  {/each}
  {#if items.length}<button class="btn main" disabled={!!busy || items.some((i) => i.sending)} onclick={sendAll}>{direct ? 'Publish' : 'Send for approval'}{items.length > 1 ? ` (${items.length})` : ''}</button>{/if}
</Page>

<style>
  .pick { display: grid; place-items: center; font-size: 1rem; color: var(--on-accent); cursor: pointer; position: relative; min-height: 56px; }
  .pick input { position: absolute; inset: 0; opacity: 0; height: 100%; cursor: pointer; }
  .pick:focus-within { outline: 3px solid var(--accent); outline-offset: 2px; }
  .off { opacity: 0.6; }
  .link { display: grid; grid-template-columns: 1fr auto; gap: var(--s2); }
  .item { border: 2px solid var(--ink); padding: var(--s4); }
  .top { display: flex; justify-content: space-between; align-items: start; gap: var(--s3); overflow-wrap: anywhere; } .top .btn { flex: none; }
  .err { color: var(--bad); }
  .done { padding: var(--s3); background: var(--panel); }
</style>
