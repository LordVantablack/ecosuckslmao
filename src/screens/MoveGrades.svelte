<script lang="ts">
  import { device } from '../core/device'
  import { cgpa, show } from '../core/cgpa'
  import type { Course } from '../core/types'
  import { aboutBackup, makeBackup, readBackup, readEvals } from '../data/backup'
  import { readPasses } from '../data/passes'
  import { store } from '../data/store.svelte'
  import Page from '../ui/Page.svelte'
  import Sheet from '../ui/Sheet.svelte'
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
  const marks = $derived(store.courses.filter((c) => c.marks).length)
  const none = $derived(!store.courses.length && !store.evals.length)
  const text = () => makeBackup(store.courses, store.evals, undefined, store.passes)

  function save() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([text()], { type: 'application/json' }))
    a.download = `ecosuckslmao-grades-${new Date().toLocaleDateString('en-CA')}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    store.say('Grades file saved')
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

<Page title="Move grades" {onclose}>
  <p>Your grades live only on this {here}, so a new one starts without them. Carry them over in a file. It’s also your backup.</p>
  <div>
    <MoreRow title="Save the file here" sub={none ? 'Nothing to save yet' : `${many(store.courses.length)}${marks ? `, and marks in ${marks}` : ''}`}>{#snippet lead()}{@render step(1)}{/snippet}</MoreRow>
    <MoreRow title="Send it to your new phone or laptop" sub="By mail, Drive or however you like">{#snippet lead()}{@render step(2)}{/snippet}</MoreRow>
    <MoreRow title="Sign in there and open it" sub="In More, on this same page">{#snippet lead()}{@render step(3)}{/snippet}</MoreRow>
  </div>
  <div class="stack">
    {#if !__PREVIEW__}<button class="btn main" disabled={none} onclick={save}>Save grades file</button>{/if}
    <button class="act" disabled={none} onclick={copy}>Copy it as text instead</button>
    {#if copied}<label>Copy this text<textarea id="copyout" rows="4" readonly value={copied} onfocus={(e) => e.currentTarget.select()}></textarea></label>{/if}
  </div>
  <Notice alert={false}>Don’t share this file. It has your grades, and it lets whoever has it edit your anonymous reviews.</Notice>
  <p class="small soft">Photos and files you added to your own evals aren’t in it.</p>

  <div class="stack new">
    <h2>Is this the new one?</h2>
    <label class="btn file">Open a grades file<input id="file" type="file" accept=".json,application/json" onchange={async (e) => { const el = e.currentTarget; const f = el.files?.[0]; if (f) look(await f.text()); el.value = '' }} /></label>
    <button class="act" onclick={() => (pasting = true)}>Paste text instead</button>
    {#if error && !pasting}<Notice>{error}</Notice>{/if}
  </div>

  {#if pasting}
    <Sheet title="Paste your grades" onclose={() => { pasting = false; error = '' }}>
      <form class="stack" onsubmit={(e) => { e.preventDefault(); look(pasted) }}>
        <label>The text you copied<textarea id="paste" rows="4" bind:value={pasted}></textarea></label>
        {#if error}<Notice>{error}</Notice>{/if}
        <button class="btn main" disabled={!pasted.trim()}>Check it</button>
      </form>
    </Sheet>
  {/if}
  {#if got}{@const g = got}
    <Sheet title="Put these grades on this {here}?" onclose={() => (got = null)}>
      <dl>
        {#if g.savedAt}<div><dt>Saved on</dt><dd>{g.savedAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}, {g.savedAt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).toUpperCase()}</dd></div>{/if}
        <div><dt>Courses</dt><dd>{g.courses.length}, CGPA {show(cgpa(g.courses))}</dd></div>
        {#if g.marks}<div><dt>Marks</dt><dd>{many(g.marks)}</dd></div>{/if}
      </dl>
      <p class="soft">{store.courses.length ? `This replaces the ${many(store.courses.length)} here. You can undo it.` : `This ${here} has no courses yet, so nothing gets replaced.`}</p>
      <div class="two"><button class="btn" onclick={() => (got = null)}>Cancel</button><button class="btn main" onclick={put}>Put them here</button></div>
    </Sheet>
  {/if}
</Page>

<style>
  .step { flex: none; width: 28px; height: 28px; display: grid; place-items: center; border-radius: var(--r-button); background: var(--ink); color: var(--bg); font-weight: 700; font-size: var(--t-small); }
  .act { justify-self: center; min-height: 44px; font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
  .act:disabled { opacity: 0.5; cursor: default; }
  .new { border-top: 1px solid var(--line); padding-top: var(--s4); }
  .file { position: relative; display: grid; place-items: center; font-size: var(--t-body); color: var(--ink); cursor: pointer; }
  .file input { position: absolute; inset: 0; height: 100%; opacity: 0; cursor: pointer; }
  .file:focus-within { outline: 3px solid var(--ink); outline-offset: 2px; }
  dl { margin: 0; }
  dl div { min-height: 48px; display: flex; justify-content: space-between; align-items: center; gap: var(--s3); border-bottom: 1px solid var(--line); }
  dt { color: var(--ink-soft); } dd { margin: 0; font-weight: 700; text-align: end; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s2); }
</style>
