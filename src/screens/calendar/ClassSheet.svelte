<script lang="ts">
  import { codeKey } from '../../core/cgpa'
  import { CLASS_WORDS, spanText } from '../../core/calendar'
  import { say } from '../../core/dates'
  import type { Block } from '../../core/timetable'
  import { open } from '../../data/open.svelte'
  import { cal } from '../../data/week.svelte'
  import Icon from '../../ui/Icon.svelte'
  import Sheet from '../../ui/Sheet.svelte'
  let { b, date, onadd, onsections, onclose }: { b: Block; date: string; onadd: () => void; onsections: () => void; onclose: () => void } = $props()
</script>

<Sheet title={cal.titleOf(b.code)} {onclose}>
  <div class="block class">
    <p>{CLASS_WORDS[b.kind]} {b.section}, {say(date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    <p class="big"><span>{spanText((b.from + 7) * 60, (b.to + 7) * 60 - 10)}</span><span>{b.room}</span></p>
  </div>
  <p>{b.code}{b.teacher ? `, with ${b.teacher}` : ''}</p>
  {#if b.clash}<p class="error"><Icon name="alert" /><span>This clashes with another of your classes.</span></p>{/if}
  <div class="stack">
    <button class="btn main" onclick={onadd}>Add an eval for this course</button>
    <button class="btn" onclick={() => { onclose(); open.course = codeKey(b.code) }}>Course page</button>
    <button class="btn" onclick={onsections}>Change section</button>
  </div>
</Sheet>

<style>
  .big { margin-top: var(--s2); display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 var(--s3); font-size: 1.375rem; font-weight: 700; }
  .stack { gap: var(--s2); }
</style>
