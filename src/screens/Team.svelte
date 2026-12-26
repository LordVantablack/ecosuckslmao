<script lang="ts">
  import { SEATS, type Seat, type Team } from '../core/people'
  import { ROLES, canManage } from '../core/roles'
  import { callName, niceName } from '../core/setup'
  import { unappoint, type Appointed } from '../data/remote'
  import { store } from '../data/store.svelte'
  import Sheet from '../ui/Sheet.svelte'
  import Notice from './Notice.svelte'
  /** The three roles of one branch, with who holds each. */
  let { team, onadd, onchange }: { team: Team<Appointed>; onadd: (role: Seat) => void; /** someone was removed */ onchange: () => Promise<unknown> } = $props()

  const YEARS: Record<Seat, string> = { president: 'third year and up', rep2: 'second year', rep1: 'first year' }
  const mine = $derived(store.me!.email)
  const called = (p: Appointed) => (p.email === mine ? 'You' : p.name ? callName('', p.name) : p.email.split('@')[0]!)
  const cover = $derived(team.seats.president && called(team.seats.president))
  let going = $state.raw<Appointed | null>(null)
  let error = $state('')
  let busy = $state(false)
  async function remove(p: Appointed) {
    busy = true; error = ''
    try { await unappoint(p); await onchange(); going = null; store.say(`${called(p)} removed`) } catch (e) { error = (e as Error).message }
    busy = false
  }
</script>

<div>
  {#each SEATS as role (role)}
    {@const p = team.seats[role]}
    <div class="seat">
      <div><span class="small soft">{role === 'president' ? `President, ${YEARS.president}` : ROLES[role].name}</span>
        <b>{p ? (p.name ? niceName(p.name) : p.email) : 'Nobody yet'}</b>
        <span class="small soft">{p ? (p.name ? `Since ${new Date(p.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}` : 'Starts when they sign in') : role !== 'president' && cover ? `${cover} ${cover === 'You' ? 'cover' : 'covers'} ${YEARS[role]} until then` : role === 'president' ? 'Pick one first, and they can pick the reps' : 'Nobody covers this until there’s a president'}</span></div>
      {#if canManage(store.me!, role, team.value)}
        {#if p}<button class="act" aria-label="Remove {called(p)}" onclick={() => { error = ''; going = p }}>Remove</button>{:else}<button class="btn main" aria-label="Add a {ROLES[role].name.toLowerCase()}" onclick={() => onadd(role)}>Add</button>{/if}
      {:else if p?.email === mine}<span class="soft">You</span>{/if}
    </div>
  {/each}
</div>
<p class="soft">Reps post evals and take down reported files for their own year. Presidents also approve reviews.</p>

{#if going}{@const p = going}{@const role = p.role as Seat}
  <Sheet title="Remove {called(p)} as {ROLES[role].name.toLowerCase()}?" onclose={() => (going = null)}>
    <p>{role === 'president' ? 'They can’t post evals for everyone, approve reviews or pick reps any more.' : 'They can’t post evals for everyone or take files down any more.'} Everything already posted stays up.</p>
    <p class="soft">{role === 'president' ? 'The reps keep their roles. ' : cover ? `${cover} ${cover === 'You' ? 'cover' : 'covers'} ${YEARS[role]} until someone else is picked. ` : ''}This goes in the change log.</p>
    {#if error}<Notice>{error}</Notice>{/if}
    <div class="two"><button class="btn" onclick={() => (going = null)}>Keep</button><button class="btn main" disabled={busy} onclick={() => remove(p)}>Remove</button></div>
  </Sheet>
{/if}

<style>
  .seat { border-top: 1px solid var(--line); padding: var(--s3) 0; display: flex; align-items: center; gap: var(--s3); }
  .seat > div { flex: 1; display: grid; gap: 2px; overflow-wrap: anywhere; }
  b { font-size: var(--t-title); line-height: 1.2; }
  .btn, .act { flex: none; }
  .act { min-height: var(--tap); padding: 0 var(--s1); font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s2); }
  .two .btn { width: 100%; }
</style>
