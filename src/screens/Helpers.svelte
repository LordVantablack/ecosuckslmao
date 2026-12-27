<script lang="ts">
  import { flip } from 'svelte/animate'
  import { spaced } from '../core/resources'
  import { callName, niceName } from '../core/setup'
  import { unappoint, type Appointed } from '../data/remote'
  import { store } from '../data/store.svelte'
  import Sheet from '../ui/Sheet.svelte'
  import { grow, shuffle } from '../ui/motion'
  import MoreRow from './MoreRow.svelte'
  import Notice from './Notice.svelte'
  /** People who look after one course. The owner can remove them and add more. */
  let { list, titles, onchange }: { list: Appointed[]; titles: Map<string, string>; onchange: () => Promise<unknown> } = $props()
  let going = $state.raw<Appointed | null>(null)
  let error = $state('')
  let busy = $state(false)
  const called = (p: Appointed) => (p.name ? callName('', p.name) : p.email.split('@')[0]!)
  const course = (p: Appointed) => titles.get(p.value) ?? spaced(p.value)
  async function remove(p: Appointed) {
    busy = true; error = ''
    try { await unappoint(p); await onchange(); going = null; store.say(`${called(p)} removed`) } catch (e) { error = (e as Error).message }
    busy = false
  }
</script>

<ul>{#each list as p (`${p.email} ${p.value}`)}<li animate:flip={shuffle()} transition:grow>
  <MoreRow title={course(p)} sub="{p.name ? niceName(p.name) : p.email}{p.volunteer ? ', volunteered' : ''}">{#snippet end()}{#if store.me!.admin}<button class="act" aria-label="Remove {called(p)} from {course(p)}" onclick={() => { error = ''; going = p }}>Remove</button>{/if}{/snippet}</MoreRow>
</li>{/each}</ul>

{#if going}{@const p = going}
  <Sheet title="Remove {called(p)} from {course(p)}?" onclose={() => (going = null)}>
    <p>What they posted stays up. They can’t take this course on again unless you add them.</p>
    <p class="note">This goes in the change log.</p>
    {#if error}<Notice>{error}</Notice>{/if}
    <div class="two"><button class="btn" onclick={() => (going = null)}>Keep</button><button class="btn main" disabled={busy} onclick={() => remove(p)}>Remove</button></div>
  </Sheet>
{/if}
