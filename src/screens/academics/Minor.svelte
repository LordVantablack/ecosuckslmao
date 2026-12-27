<script lang="ts">
  import { show } from '../../core/cgpa'
  import { MIN_GPA, SHARE, type Minor, type MinorSlot, type MinorState } from '../../core/degree'
  import Count from '../../ui/Count.svelte'
  import Page from '../../ui/Page.svelte'
  import MinorPick from './MinorPick.svelte'
  import Private from './Private.svelte'
  import SlotRow from './SlotRow.svelte'
  import UnitBar from './UnitBar.svelte'
  let { m, s, onclose }: { m: Minor; s: MinorState; onclose: () => void } = $props()
  let changing = $state(false)
  const right = (x: MinorSlot) => (x.by ? (x.by.done ? 'Done' : 'This semester') : x.units ? `${x.units} units` : '')
  /** The ones they've taken first. */
  const sorted = (l: MinorSlot[]) => [...l.filter((x) => x.by), ...l.filter((x) => !x.by)]
  const head = (p: MinorState['pools'][number]) => s.pools.length < 2 ? `Electives, any ${s.electives} of ${p.slots.length}` : p.min ? `${p.name}, at least ${p.min} of ${p.slots.length}` : `${p.name}, ${s.electives} from either list`
</script>

{#snippet slot(x: MinorSlot)}<SlotRow title={x.title} codes={x.by ? [x.by.course.code] : x.codes} right={right(x)} tick={!!x.by?.done} />{/snippet}

<Page title="{m.name} minor" nav --row="56px" --arrow="48px" {onclose}>
  {#snippet end()}<button class="change" onclick={() => (changing = true)}>Change</button>{/snippet}
  <div class="fill">
    <div class="nums"><p class="big"><Count value={String(s.left)} /></p><p class="soft">{s.more ? `units, ${s.more} more ${s.more === 1 ? 'course' : 'courses'}` : s.left ? 'units' : 'units left'}</p></div>
    <div class="bar"><UnitBar need={m.units} done={s.done} now={s.now} tall keyed /></div>
    <h2>Core, all {s.core.length}</h2>
    {#each s.core as x (x.codes[0])}{@render slot(x)}{/each}
    {#each s.pools as p (p.name)}<h2>{head(p)}</h2>{#each sorted(p.slots) as x (x.codes[0])}{@render slot(x)}{/each}{/each}
    <div class="foot">
      <p>{#if s.gpa.units}<b>Your GPA in these is {show(s.gpa)}.</b> It has to be {MIN_GPA.toFixed(2)} or more.{:else}<b>Your GPA in these has to be {MIN_GPA.toFixed(2)} or more.</b>{/if}</p>
      <p class="soft">{s.shared > SHARE ? `${s.shared} of these are in your degree’s core too. Only ${SHARE} can count for both.` : s.shared ? `${s.shared} of the ${SHARE} courses you can share with your degree’s core ${s.shared === 1 ? 'is' : 'are'} used.` : `Only ${SHARE} courses can count for both this and your degree’s core.`}</p>
    </div>
    <Private />
  </div>
</Page>
{#if changing}<MinorPick onclose={() => { changing = false }} onpick={() => (changing = false)} />{/if}

<style>
  .fill { min-height: calc(100dvh - env(safe-area-inset-top) - 56px - var(--nav)); margin-bottom: calc(-1 * var(--s5)); display: flex; flex-direction: column; }
  .change { min-height: 44px; padding: 0; font-weight: 700; font-size: var(--t-button); }
  .nums { flex: none; padding-top: var(--s1); display: flex; justify-content: space-between; align-items: flex-end; gap: var(--s3); }
  .big { font-size: 4rem; line-height: 0.9; font-weight: 800; letter-spacing: -0.03em; }
  .bar { flex: none; margin-top: 14px; }
  h2 { flex: none; min-height: 48px; display: flex; align-items: center; font-size: var(--t-body); line-height: 1.2; }
  .foot { position: sticky; bottom: 44px; z-index: 1; flex: none; margin-top: auto; padding: 10px 0 4px; background: var(--bg); border-top: 1px solid var(--line); font-size: var(--t-small); line-height: 1.35; } .foot p + p { margin-top: 2px; }
</style>
