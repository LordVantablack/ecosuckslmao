<script lang="ts">
  import { history, show } from '../core/cgpa'
  import { semName } from '../core/semesters'
  import { makeBackup, readBackup, readEvals } from '../data/backup'
  import credits from '../data/credits.txt?raw'
  import Account from './Account.svelte'
  import Admin from './Admin.svelte'
  import Approvals from './Approvals.svelte'
  import ImportSheet from './ImportSheet.svelte'
  import { readPasses } from '../data/passes'
  import ReviewQueue from './ReviewQueue.svelte'
  import SeatingReports from './SeatingReports.svelte'
  import { store } from '../data/store.svelte'

  let importing = $state(false)
  let pasted = $state('')
  let error = $state('')
  let sure = $state(false)
  let failedCopy = $state('')
  const h = $derived(history(store.courses))

  // From BITS Goa's own login page; the Wi-Fi address is from sparshg/wifi-login.
  const links = [
    ['Quanta', 'Course pages and material', 'https://quantaaws.bits-goa.ac.in/'],
    ['ERP', 'Registration and grades', 'https://sis.erp.bits-pilani.ac.in/psp/sisprd/EMPLOYEE/HRMS/h/?tab=DEFAULT'],
    ['Library', 'Search and e-resources', 'https://www.bits-pilani.ac.in/goa/bits-goa-library/'],
    ['BITS Mail', 'Your campus email', 'https://mail.google.com/'],
    ['SWD', 'Student welfare', 'https://swd.bits-goa.ac.in/'],
    ['Complaints', 'Campus maintenance', 'https://apps.bits-goa.ac.in/cms/'],
    ['Wi-Fi login', 'Only opens on campus', 'https://campnet.bits-goa.ac.in:8090/'],
  ]
  function download() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([makeBackup(store.courses, store.evals, undefined, store.passes)], { type: 'application/json' }))
    a.download = `ecosuckslmao-backup-${new Date().toLocaleDateString('en-CA')}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  async function copy() {
    const text = makeBackup(store.courses, store.evals, undefined, store.passes)
    try { await navigator.clipboard.writeText(text); store.say('Backup copied') } catch { failedCopy = text }
  }
  function restore(text: string) {
    error = ''
    try {
      const l = readBackup(text)
      store.addEvals(readEvals(text))
      store.addPasses(readPasses(text))
      store.replaceAll(l, `Restored ${l.length} course${l.length === 1 ? '' : 's'}`)
      pasted = ''
    } catch (e) { error = (e as Error).message }
  }
</script>

<section class="wrap">
  {#if !__PREVIEW__}<Account /><Approvals /><SeatingReports /><ReviewQueue /><Admin />{/if}
  <div>
    <h2>Links</h2>
    <ul>{#each links as [n, d, u]}<li><a href={u} target="_blank" rel="noreferrer"><b>{n}</b><span class="small soft">{d}</span></a></li>{/each}</ul>
  </div>

  <div class="stack">
    <h2>Import from ERP</h2>
    <p class="soft">Fill in past semesters from your performance sheet PDF. Optional, and it’s read on this device.</p>
    <div><button class="btn" onclick={() => (importing = true)}>Import a sheet</button></div>
  </div>
  <div class="stack">
    <h2>Semester by semester</h2>
    {#if h.length}
      <table class="num">
        <thead><tr><th scope="col">Semester</th><th scope="col">SGPA</th><th scope="col">CGPA then</th></tr></thead>
        <tbody>{#each h as r}<tr><th scope="row">{semName(r.sem)}</th><td>{show(r.sgpa)}</td><td>{show(r.cgpa)}</td></tr>{/each}</tbody>
      </table>
    {:else}<p class="soft">Your history shows up here once you’ve added some grades.</p>{/if}
  </div>

  <div class="stack">
    <h2>Move grades to a new phone</h2>
    <p class="soft">Your grades are only on this device, so signing in on a new phone won’t bring them. Save them in a file here and open it there. It’s also your backup. It includes evals, but not their photos and files. It also holds what lets you edit your anonymous reviews, so don’t share it.</p>
    <div class="row">
      {#if !__PREVIEW__}<button class="btn" disabled={!store.courses.length && !store.evals.length} onclick={download}>Download backup</button>{/if}
      <button class="btn" disabled={!store.courses.length && !store.evals.length} onclick={copy}>Copy backup</button>
    </div>
    {#if failedCopy}<label>Copy this text<textarea id="copyout" rows="4" readonly value={failedCopy}></textarea></label>{/if}
    <label>Restore from a file<input id="file" type="file" accept=".json,application/json" onchange={async (e) => { const el = e.currentTarget; const f = el.files?.[0]; if (f) restore(await f.text()); el.value = '' }} /></label>
    <label>Or paste a backup<textarea id="paste" rows="2" bind:value={pasted}></textarea></label>
    {#if pasted.trim()}<button class="btn main" onclick={() => restore(pasted)}>Restore, replacing what’s here</button>{/if}
    {#if error}<p role="alert" class="err">{error}</p>{/if}
  </div>

  {#if !__PREVIEW__}
    <div class="stack">
      <h2>Put it on your home screen</h2>
      <p class="soft"><b>iPhone:</b> open this page in Safari, tap Share, then Add to Home Screen.<br /><b>Android:</b> open the browser menu, then tap Install or Add to Home screen.</p>
    </div>
  {/if}

  <div class="stack">
    <h2>Start over</h2>
    {#if sure}
      <p>Remove all {store.courses.length} courses?</p>
      <div class="row"><button class="btn bad" onclick={() => { store.replaceAll([], 'Everything removed'); sure = false }}>Remove everything</button><button class="btn" onclick={() => (sure = false)}>Keep them</button></div>
    {:else}<div><button class="btn bad" disabled={!store.courses.length} onclick={() => (sure = true)}>Remove all courses</button></div>{/if}
  </div>

  <details><summary>Credits and licences</summary><pre class="small">{credits}</pre></details>
</section>
{#if importing}<ImportSheet onclose={() => (importing = false)} />{/if}

<style>
  .wrap { display: grid; gap: var(--s6); padding-block: var(--s4) var(--s6); max-width: 620px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: var(--s2) 0; border-bottom: 1px solid var(--line); text-align: end; }
  th { font-weight: 400; } th:first-child { text-align: start; }
  thead th { color: var(--ink-soft); font-size: var(--t-small); }
  ul { margin: 0; padding: 0; list-style: none; }
  a { display: flex; justify-content: space-between; align-items: center; gap: var(--s3); min-height: 56px; border-bottom: 1px solid var(--line); color: inherit; text-decoration: none; }
  .err { color: var(--bad); }
  summary { min-height: var(--tap); display: flex; align-items: center; cursor: pointer; color: var(--ink-soft); }
  pre { white-space: pre-wrap; overflow-wrap: anywhere; font-family: inherit; }
</style>
