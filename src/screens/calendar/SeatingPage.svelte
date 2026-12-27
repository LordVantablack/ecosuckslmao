<script lang="ts">
  import type { Seating } from '../../core/seating'
  import { flagSeating, removeSeating, seatingOf, seatingUrl } from '../../data/remote'
  import { store } from '../../data/store.svelte'
  import Icon from '../../ui/Icon.svelte'
  import Page from '../../ui/Page.svelte'
  import { grow } from '../../ui/motion'
  import { ago } from './ago'
  import ConfirmSheet from '../ConfirmSheet.svelte'
  import AddSeating from './AddSeating.svelte'
  import SeatTop from './SeatTop.svelte'
  import { raise } from '../../ui/Toast.svelte'
  /** Seating plans for one exam, by the key from seatingKey. Anyone signed in can add one. */
  let { of, name, course, what, list = $bindable(), onclose }: { of: string; name: string; course: string; list: Seating[]; /** what the seats are for, like quiz */ what: string; onclose: () => void } = $props()

  let error = $state('')
  let busy = $state(false)
  let adding = $state(false)
  let gone = $state<Seating | null>(null)
  async function drop(id: string) { await removeSeating(id); list = await seatingOf(of); store.say('Removed for everyone') }
  let wrong = $state<{ id: string; reason: string } | null>(null)
  async function go(run: () => Promise<unknown>, said = '') {
    busy = true; error = ''
    try { await run(); list = await seatingOf(of); if (said) store.say(said) } catch (e) { error = (e as Error).message }
    busy = false
  }
  const newest = $derived(Math.max(...list.map((s) => s.at)))
</script>

<Page title="Seating plans" bare {onclose} --row="64px" --arrow="48px">
  {#snippet head()}<SeatTop title="Seating plans" sub={name} />{/snippet}
  <div class="body fill">
    {#each list.toSorted((a, b) => b.at - a.at) as s (s.id)}
      <div class="plan" transition:grow>
        <a href={seatingUrl(s.id)} target="_blank" rel="noopener" class="press flat"><Icon name={s.type === 'application/pdf' ? 'doc' : s.type === 'link' ? 'link' : 'photo'} /><span><span class="name"><b>{s.name}</b>{#if list.length > 1 && s.at === newest}<i>Newest</i>{/if}</span><span>{s.type === 'application/pdf' ? 'PDF' : s.type === 'link' ? 'Link' : 'Photo'}</span><span class="soft">{s.mine ? 'You' : s.by}, {ago(s.at)}</span></span></a>
        {#if s.mine || s.reports}<button class="btn" disabled={busy} onclick={() => (gone = s)}>Remove</button>
        {:else}<button class="flag" aria-label="Report {s.name}" disabled={busy} onclick={() => (wrong = wrong?.id === s.id ? null : { id: s.id, reason: '' })}><Icon name="flag" size={22} /></button>{/if}
        {#each s.reports ?? [] as r}<p class="small">Reported: {r}</p>{/each}
        {#if wrong?.id === s.id}<form class="stack" transition:grow onsubmit={(e) => { e.preventDefault(); const w = wrong!; go(async () => { await flagSeating(w.id, w.reason); wrong = null }, 'Thanks. Someone will check it.') }}><label>What’s wrong with it?<input id="st-why" bind:value={wrong.reason} maxlength="300" required autocomplete="off" placeholder="It’s last year’s" /></label><button class="btn main" disabled={busy}>Send</button></form>{/if}
      </div>
    {/each}
    {#if error}<p role="alert" class="error"><Icon name="alert" /><span>{error}</span></p>{/if}
    <p class="soft why">Only signed-in Goa students can open these. They’re deleted a day after the {what}, because they carry names and ID numbers.</p>
    <div class="foot" {@attach raise()}><button class="btn main" onclick={() => (adding = true)}>Add a seating plan</button></div>
  </div>
</Page>
{#if adding}<AddSeating {of} {name} {course} onadd={(l) => { list = l; adding = false }} onclose={() => (adding = false)} />{/if}
{#if gone}<ConfirmSheet title="Remove {gone.name}?" text="It’s deleted for everyone, and this can’t be undone." yes="Remove for everyone" onyes={() => drop(gone!.id)} onclose={() => (gone = null)} />{/if}

<style>
  .body { display: flex; flex-direction: column; }
  .plan { display: flex; flex-wrap: wrap; align-items: center; border-top: 1px solid var(--line); } .plan > :is(form, p) { width: 100%; padding-bottom: var(--s3); }
  a { flex: 1; padding: var(--s4) 0; display: flex; gap: 14px; color: var(--ink); text-decoration: none; line-height: 1.3; overflow-wrap: anywhere; } a > span > span { display: block; font-size: 0.9375rem; } a > span > .name { display: flex; align-items: center; gap: var(--s2); } b { font-size: 1.1875rem; }
  i { flex: none; padding: 2px 7px; background: var(--ink); color: var(--bg); font-size: 0.8125rem; font-style: normal; font-weight: 700; }
  .flag { width: var(--tap); height: var(--tap); margin-inline-end: -12px; padding: 0; display: grid; place-items: center; color: var(--ink-soft); }
  .why { padding-top: var(--s4); border-top: 1px solid var(--line); font-size: 0.9375rem; line-height: 1.4; }
  .foot { position: sticky; bottom: 0; margin: auto calc(-1 * var(--s5)) calc(-1 * var(--s5) - env(safe-area-inset-bottom)); padding: 10px var(--s5) calc(var(--s5) + env(safe-area-inset-bottom)); display: grid; background: var(--bg); } .foot .main { min-height: 56px; font-size: 1.125rem; }
</style>
