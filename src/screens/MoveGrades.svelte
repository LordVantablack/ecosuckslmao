<script lang="ts">
  import { device } from '../core/device'
  import { cgpa, show } from '../core/cgpa'
  import type { Course } from '../core/types'
  import { aboutBackup, makeBackup, readBackup, readEvals } from '../data/backup'
  import { readPasses } from '../data/passes'
  import { store } from '../data/store.svelte'
  import Sheet from '../ui/Sheet.svelte'
  import MorePage from './MorePage.svelte'
  import MoreRow from './MoreRow.svelte'
  import Notice from './Notice.svelte'
  let { onclose }: { onclose: () => void } = $props()

  const here = device()
  let error = $state('')
  let copied = $state('')
  let pasting = $state(false)
  let pasted = $state('')
  let got = $state.raw<{ text: string; courses: Course[]; savedAt: Date | null; marks: number } | null>(null)
  const many = (n: number) => `${n} ${n === 1 ? 'course' : 'courses'}`
  /** The ones with a grade, which is what moving is for. The rest of the list goes along. */
  const graded = (l: Course[]) => l.filter((c) => c.grade).length || l.length
  const marks = $derived(store.courses.filter((c) => c.marks).length)
  const none = $derived(!store.courses.length && !store.evals.length)
  const text = () => makeBackup(store.courses, store.evals, undefined, store.passes)

  function save() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([text()], { type: 'application/json' }))
    a.download = `ecosuckslmao-grades-${new Date().toLocaleDateString('en-CA')}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    store.say(store.evals.length ? 'Saved. Photos on your evals aren’t in it.' : 'Grades file saved')
  }
  async function copy() {
    const t = text()
    try { await navigator.clipboard.writeText(t); store.say('Copied. Paste it somewhere only you can see.') } catch { copied = t }
  }
  /** Reads it and asks before anything changes. */
  function look(t: string) {
    error = ''
    try { const courses = readBackup(t); got = { text: t, ...aboutBackup(t, courses), courses } } catch (e) { error = (e as Error).message }
  }
  function put() {
    const g = got!
    store.addEvals(readEvals(g.text))
    store.addPasses(readPasses(g.text))
    store.replaceAll(g.courses, `${many(g.courses.length)} put on this ${here}`)
    got = null; pasting = false; pasted = ''
  }
</script>

{#snippet step(n: number)}<span class="step num">{n}</span>{/snippet}

<MorePage title="Move grades" gap={18} {onclose}>
  <p class="lead">Your grades live only on this {here}, so a new {here} starts without them. Carry them over in a file.</p>
  <div>
    <MoreRow title="Save the file here" sub={none ? 'Nothing to save yet' : `${many(graded(store.courses))}${marks ? `, and marks in ${marks}` : ''}`} first h={60}>{#snippet lead()}{@render step(1)}{/snippet}</MoreRow>
    <MoreRow title="Send it to your new {here}" sub="By mail, Drive or however you like" h={60}>{#snippet lead()}{@render step(2)}{/snippet}</MoreRow>
    <MoreRow title="On the new {here}, sign in and open it" sub="In More, on this same page" h={60}>{#snippet lead()}{@render step(3)}{/snippet}</MoreRow>
  </div>
  {#if __PREVIEW__}<button class="btn main" disabled={none} onclick={copy}>Copy your grades as text</button>
  {:else}<button class="btn main" disabled={none} onclick={save}>Save grades file</button>{/if}
  {#if copied}<label class="field">Copy this text<textarea id="copyout" rows="4" readonly value={copied} onfocus={(e) => e.currentTarget.select()}></textarea></label>{/if}
  <Notice alert={false}>Don’t share this file. It has your grades, and it lets whoever has it edit your anonymous reviews.</Notice>

  <div class="end new">
    <h2 class="big">This is the new {here}?</h2>
    {#if __PREVIEW__}<button class="btn" onclick={() => (pasting = true)}>Paste your grades</button>
    {:else}<label class="btn with file">Open a grades file<input id="file" type="file" accept=".json,application/json" onchange={async (e) => { const el = e.currentTarget; const f = el.files?.[0]; if (f) look(await f.text()); el.value = '' }} /></label>{/if}
    {#if error && !pasting}<Notice>{error}</Notice>{/if}
  </div>

  {#if pasting}
    <Sheet title="Paste your grades" onclose={() => { pasting = false; error = '' }}>
      <form class="stack" onsubmit={(e) => { e.preventDefault(); look(pasted) }}>
        <label class="field">The text you copied<textarea id="paste" rows="4" bind:value={pasted}></textarea></label>
        {#if error}<Notice>{error}</Notice>{/if}
        <button class="btn main" disabled={!pasted.trim()}>Check it</button>
      </form>
    </Sheet>
  {/if}
  {#if got}{@const g = got}
    <Sheet title="Put these grades on this {here}?" onclose={() => (got = null)}>
      <div>
        {#if g.savedAt}<MoreRow title="Saved on" first h={48}>{#snippet end()}<b>{g.savedAt!.toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}, {g.savedAt!.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).toUpperCase()}</b>{/snippet}</MoreRow>{/if}
        <MoreRow title="Courses" first={!g.savedAt} h={48}>{#snippet end()}<b>{graded(g.courses)}, CGPA {show(cgpa(g.courses))}</b>{/snippet}</MoreRow>
        {#if g.marks}<MoreRow title="Marks" h={48}>{#snippet end()}<b>{many(g.marks)}</b>{/snippet}</MoreRow>{/if}
      </div>
      <p class="note">{store.courses.some((c) => c.grade || c.marks) ? `This replaces the ${many(graded(store.courses))} here. You can undo it.` : `This ${here} has no grades yet, so nothing gets replaced.`}</p>
      <div class="two"><button class="btn" onclick={() => (got = null)}>Cancel</button><button class="btn main" onclick={put}>Put them here</button></div>
    </Sheet>
  {/if}
</MorePage>

<style>
  .lead { font-size: var(--t-body); }
  .new { border-top: 1px solid var(--line); padding-top: 16px; }
  .file { position: relative; color: var(--ink); cursor: pointer; }
  .file input { position: absolute; inset: 0; height: 100%; opacity: 0; cursor: pointer; }
  .file:focus-within { outline: 3px solid var(--ink); outline-offset: 2px; }
  b { font-size: var(--t-body); }
</style>
