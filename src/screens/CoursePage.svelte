<script lang="ts">
  import { KINDS, findResources, label, spaced, whenOf, type Kind } from '../core/resources'
  import { codeKey } from '../core/cgpa'
  import { loadTitles } from '../data/catalog'
  import { SIGN_IN, withdraw } from '../data/remote'
  import { open } from '../data/open.svelte'
  import { store } from '../data/store.svelte'
  import Page from '../ui/Page.svelte'
  import Approvals from './Approvals.svelte'
  import CourseSheet from './CourseSheet.svelte'
  import Reviews from './Reviews.svelte'
  import ResourceRow from './ResourceRow.svelte'
  /** Everything about one course, whether or not you take it. `code` is its key, like 'CSF213'. */
  let { code, onclose }: { code: string; onclose: () => void } = $props()

  const own = $derived([...store.courses].reverse().find((c) => codeKey(c.code) === code))
  let title = $state('')
  $effect(() => { const k = code; loadTitles().then((m) => { if (k === code) title = m.get(k) ?? '' }, () => {}) })
  let editing = $state(false)
  let kind = $state<Kind | ''>('')
  const all = $derived(store.resources.filter((r) => r.courses.includes(code)))
  const kinds = $derived(KINDS.filter((k) => all.some((r) => r.kind === k[0])))
  const shown = $derived(findResources(all, { kind: kinds.some((k) => k[0] === kind) ? kind : '', sort: 'year' }, () => ''))
  const mine = $derived(store.handling.mine.filter((r) => r.courses.includes(code) && r.state !== 'live'))
  $effect(() => { if (store.me) store.loadHandling().catch(() => {}) })
  let error = $state('')
</script>

<Page title={own?.title || title || spaced(code)} above={spaced(code)} {onclose}>
  {#if own}<div><button class="btn" onclick={() => (editing = true)}>Edit course</button></div>{/if}

  <section class="stack" aria-labelledby="cp-notes">
    <div class="head"><h2 id="cp-notes">Notes and papers</h2>{#if store.me}<button class="btn" onclick={() => (open.upload = code)}>Add</button>{/if}</div>
    {#if store.me}
      {#if kinds.length > 1}<div class="row" role="group" aria-label="Show only"><button class={['btn', !kind && 'on']} aria-pressed={!kind} onclick={() => (kind = '')}>All</button>{#each kinds as [k, t]}<button class={['btn', kind === k && 'on']} aria-pressed={kind === k} onclick={() => (kind = k)}>{t}</button>{/each}</div>{/if}
      {#if shown.length}<ul>{#each shown as r (r.id)}<ResourceRow {r} />{/each}</ul>
      {:else}<p class="soft">Nothing here yet. If you have a handout, notes or an old paper, you can be the first to add one.</p>{/if}
      {#if mine.length}<h3>Your uploads</h3><ul>{#each mine as r (r.id)}<li><span>{label(r)}, {whenOf(r)}<br /><span class="small soft">{r.state === 'waiting' ? 'Waiting for approval' : `${r.state === 'rejected' ? 'Turned down' : 'Removed'}: ${r.reason}`}</span></span>{#if r.state === 'waiting'}<button class="btn" onclick={() => store.handle(() => withdraw(r)).catch((e) => (error = e.message))}>Take back</button>{/if}</li>{/each}</ul>{/if}
      {#if error}<p role="alert" class="err">{error}</p>{/if}
    {:else if !__PREVIEW__}<p class="soft">Handouts, notes and past papers are for BITS Goa students, so sign in to see them.</p><div><a class="btn main link" href={SIGN_IN}>Sign in with BITS mail</a></div>
    {:else}<p class="soft">Handouts, notes and past papers show up here in the full app.</p>{/if}
  </section>
  <Approvals course={code} />
  {#if !__PREVIEW__}<Reviews {code} />{/if}
</Page>
{#if editing && own}<CourseSheet course={own} onclose={() => { editing = false; if (!store.courses.some((c) => codeKey(c.code) === code)) onclose() }} />{/if}

<style>
  .head { display: flex; justify-content: space-between; align-items: center; gap: var(--s3); }
  h3 { font-size: var(--t-small); font-weight: 400; color: var(--ink-soft); margin-top: var(--s3); }
  ul { margin: 0; padding: 0; list-style: none; }
  li { display: flex; justify-content: space-between; align-items: center; gap: var(--s3); padding: var(--s2) 0; border-bottom: 1px solid var(--line); overflow-wrap: anywhere; } li .btn { flex: none; }
  .on { background: var(--ink); color: var(--bg); }
  .link { display: inline-grid; place-items: center; text-decoration: none; }
  .err { color: var(--bad); }
</style>
