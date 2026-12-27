<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity'
  import { codeKey } from '../core/cgpa'
  import { academics } from '../data/academics.svelte'
  import { store } from '../data/store.svelte'
  import Icon from '../ui/Icon.svelte'
  import Tray from '../ui/Tray.svelte'
  import { place } from '../ui/motion'
  import Cgpa from './academics/Cgpa.svelte'
  import Degree from './academics/Degree.svelte'
  import Marks from './academics/Marks.svelte'
  import MarksCourse from './academics/MarksCourse.svelte'
  import Target from './academics/Target.svelte'
  import PrivacySheet from './PrivacySheet.svelte'

  /** A laptop keeps CGPA on the left, with Marks, Target or Degree beside it. */
  const wide = new MediaQuery('min-width: 900px')
  const all = [['cgpa', 'CGPA'], ['marks', 'Marks'], ['target', 'Target'], ['degree', 'Degree']] as const
  const part = $derived(wide.current && academics.part === 'cgpa' ? 'marks' : academics.part)
  let privacy = $state(false)
  let course = $state<string | null>(null)
  academics.load()

  // Something elsewhere, such as a notification, asked for a course's marks.
  $effect(() => {
    const code = store.link?.marks
    if (!code || !store.ready) return
    course = store.courses.find((c) => c.sem === store.sem && codeKey(c.code) === codeKey(code))?.id ?? null
    academics.part = 'marks'
    store.link = null
  })
</script>

<div class={['all academics', wide.current && 'wide']}>
<h1>Academics</h1>
<div class={['parts', wide.current && 'two']}>
  {#if wide.current}<div><Cgpa /></div>{/if}
  <div class="side">
    <Tray label="Academics" options={wide.current ? all.slice(1) : all} value={part} onpick={(p) => { academics.part = p; if (!wide.current) scrollTo(0, 0) }} />
    {#key part}<div class="part" in:place>{#if part === 'cgpa'}<Cgpa />{:else if part === 'marks'}<Marks onopen={(id) => (course = id)} />{:else if part === 'target'}<Target />{:else}<Degree />{/if}</div>{/key}
  </div>
</div>
<button class="private flat" onclick={() => (privacy = true)}><Icon name="lock" size={16} />Your grades aren’t saved by us</button>
{#if course}<MarksCourse id={course} onclose={() => (course = null)} />{/if}
</div>

{#if privacy}<PrivacySheet onclose={() => (privacy = false)} />{/if}

<style>
  /* Main buttons here are drawn with 17px words. Everything opened from here takes it too. */
  :global(.academics .btn) { font-size: var(--t-body); }
  .all { min-height: calc(100dvh - env(safe-area-inset-top) - var(--nav)); display: flex; flex-direction: column; }
  h1 { flex: none; height: 56px; display: flex; align-items: center; font-size: 1.25rem; }
  /* Each part fills the screen, so what belongs at the bottom sits there on any phone. */
  .parts, .side, .part { flex: 1; display: flex; flex-direction: column; }
  .part > :global(section) { flex: 1; display: flex; flex-direction: column; }
  .wide { min-height: 0; }
  .two { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 64px; }
  .private { position: sticky; bottom: var(--nav); z-index: 1; flex: none; width: 100%; height: 44px; padding: 0; display: flex; align-items: center; justify-content: center; gap: 7px; background: var(--bg); color: var(--ink-soft); font-size: var(--t-note); }
</style>
