<script lang="ts">
  import { makeBackup } from '../data/backup'
  import { saveText } from '../data/save'
  import { SIGN_IN } from '../data/remote'
  import { store } from '../data/store.svelte'
  import PrivacySheet from './PrivacySheet.svelte'
  /** Stands in front of the whole app until someone signs in. `arriving` is the moment after Google sends them back. */
  let { arriving }: { arriving: boolean } = $props()
  let why = $state(false)
  let error = $state('')
  let busy = $state(false)
  async function go(run: () => Promise<unknown>) {
    busy = true; error = ''
    try { await run() } catch (e) { error = (e as Error).message }
    busy = false
  }
  /** Someone whose BITS mail has stopped working must still be able to get their grades out. */
  const save = () => saveText(makeBackup(store.courses, store.evals, undefined, store.passes), `ecosuckslmao-backup-${new Date().toLocaleDateString('en-CA')}.json`, 'application/json')
</script>

<section class="stack">
  <img src="icon-192.png" alt="" width="96" height="96" />
  <h1>ecosuckslmao</h1>
  {#if arriving}<p role="status">Signing you in…</p>
  {:else if store.other}
    <p role="alert">This device has the courses of <b>{store.other}</b>. Load yours instead? That removes theirs from here, grades included, and grades aren’t saved anywhere else.</p>
    <p class="soft">If they still need them, sign out so they can sign in and download a backup first.</p>
    <div class="row"><button class="btn bad" disabled={busy} onclick={() => go(() => store.clearDevice('?signin=ok'))}>Remove theirs, load mine</button><button class="btn" disabled={busy} onclick={() => go(() => store.signOut())}>Sign out</button></div>
  {:else}
    <p>Your CGPA, marks, timetable, evals and notes in one place, for BITS Goa.</p>
    <a class="btn main go" href={SIGN_IN}>Continue with BITS mail</a>
    <p><b>Your grades and marks never leave this device.</b> Signing in saves your courses and evals, never how you did. <button class="why" onclick={() => (why = true)}>How that works</button></p>
    {#if store.courses.length}<p class="soft">Your courses and grades are still on this device. Sign in to see them, or save a copy.</p><div><button class="btn" onclick={save}>Download my grades</button></div>{/if}
  {/if}
  {#if error}<p role="alert" class="err">{error}</p>{/if}
</section>
{#if why}<PrivacySheet onclose={() => (why = false)} />{/if}

<style>
  section { min-height: 90dvh; align-content: center; max-width: 420px; margin: 0 auto; padding: 0 var(--s4); }
  .go { display: grid; place-items: center; text-decoration: none; }
  .why { min-height: var(--tap); text-decoration: underline; }
  .err { color: var(--bad); }
</style>
