<script lang="ts">
  import { onMount } from 'svelte'
  import { makeBackup } from '../data/backup'
  import { install } from '../data/install.svelte'
  import { SIGN_IN } from '../data/remote'
  import { saveText } from '../data/save'
  import { store } from '../data/store.svelte'
  import { library } from '../opening'
  import Sheet from '../ui/Sheet.svelte'
  import { fade, place } from '../ui/motion'
  import PrivacySheet from './PrivacySheet.svelte'
  /**
   * Stands in front of the whole app until someone signs in. Someone who opens a shared link for the first time
   * sees what the app is first. `arriving` is the moment after Google sends them back, and `wrong` is when it was with another account.
   */
  let { arriving, wrong = false }: { arriving: boolean; wrong?: boolean } = $props()
  const met = () => { try { return !!localStorage.getItem('met') } catch { return false } }
  // svelte-ignore state_referenced_locally
  let near = $state(wrong || install.inside || met() || !!store.courses.length)
  const view = $derived(store.other ? 'other' : near ? 'sign-in' : 'hello')
  let why = $state(false)
  let how = $state(false)
  let error = $state('')
  let busy = $state(false)
  let slot = $state<HTMLElement>()
  // Coming from the opening, the library arrives by itself (see opening.ts). After signing out, it has to be fetched.
  onMount(() => { if (library && !library.isConnected) slot!.append(library) })

  function closer() {
    near = true
    try { localStorage.setItem('met', '1') } catch { /* they see the first page again next time */ }
  }
  async function add() {
    if (install.apple) how = true
    else if (await install.ask()) closer()
  }
  async function go(run: () => Promise<unknown>) {
    busy = true; error = ''
    try { await run() } catch (e) { error = (e as Error).message }
    busy = false
  }
  /** Someone whose BITS mail has stopped working must still be able to get their grades out. */
  const save = () => saveText(makeBackup(store.courses, store.evals, undefined, store.passes), `ecosuckslmao-backup-${new Date().toLocaleDateString('en-CA')}.json`, 'application/json')
</script>

<div class={['page', { dark: view !== 'hello' }]}>
  <div class="ground" data-after-library={view === 'hello' ? undefined : ''}></div>
  <div class="scene"><div class="library" data-library bind:this={slot}></div></div>
  {#key view}
    <div class="below" in:place out:fade data-after-library>
      {#if view === 'hello'}
        <h1>Your next class, room and quiz on one screen</h1>
        <p class="soft">For BITS Goa. Free, and it opens even when the Wi-Fi doesn’t.</p>
        <div class="act">
          {#if install.apple || install.offer}
            <button class="btn main big" onclick={add}>Install ecosuckslmao</button>
            <button class="btn plain" onclick={closer}>Continue in the browser</button>
          {:else}<button class="btn main big" onclick={closer}>Get started</button>{/if}
        </div>
      {:else if view === 'other'}
        <h1 class="small-head">Someone else’s courses are here</h1>
        <p role="alert">They belong to <b>{store.other}</b>. Loading yours removes theirs, grades included, and grades aren’t saved anywhere else. If they still need them, sign out so they can sign in and download a backup first.</p>
        <div class="act">
          <button class="btn big" disabled={busy} onclick={() => go(() => store.clearDevice('?signin=ok'))}>Remove theirs, load mine</button>
          <button class="btn plain" disabled={busy} onclick={() => go(() => store.signOut())}>Sign out</button>
        </div>
      {:else}
        <h1>Sign in once. That’s it.</h1>
        {#if wrong}
          <div role="alert" class="wrong"><b><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="12" cy="12" r="9.5" /><path d="M12 7v6M12 16.8h.01" /></svg>That isn’t a BITS Goa account</b><span>You picked a personal Gmail. Choose the one ending in @goa.bits-pilani.ac.in.</span></div>
        {:else}<p>Your courses fill themselves in. Classes, quizzes and room changes follow you to any phone or laptop.</p>{/if}
        <div class="act">
          <p class="promise"><b>Your grades and marks never leave this phone.</b> We don’t save them, so we can’t see them. <button class="link" onclick={() => (why = true)}>How that works</button></p>
          {#if arriving}<p role="status" class="waiting">Signing you in…</p>
          {:else}<a class="btn big" href={SIGN_IN}>{wrong ? 'Pick another account' : 'Continue with BITS mail'}</a>{/if}
          {#if store.courses.length}<button class="btn plain" onclick={save}>Download the grades on this phone</button>{/if}
        </div>
      {/if}
      {#if error}<p role="alert">{error}</p>{/if}
    </div>
  {/key}
</div>
{#if why}<PrivacySheet onclose={() => (why = false)} />{/if}
{#if how}
  <div class="steps"><Sheet title="Put ecosuckslmao on your Home Screen" onclose={() => (how = false)}>
    <ol>
      <li><b>Tap Share in Safari</b><span>The square with an arrow. It may be inside the three dots.</span></li>
      <li><b>Tap Add to Home Screen</b></li>
      <li><b>Open ecosuckslmao from there and sign in</b><span>Sign in inside the app, not here, so you only do it once.</span></li>
    </ol>
    <button class="btn main big" onclick={() => (how = false)}>I’ve added it</button>
  </Sheet></div>
{/if}

<style>
  .page { min-height: 100dvh; display: grid; grid-template: auto minmax(0, 1fr) / minmax(0, 1fr); background: var(--bg); transition: color var(--slide); }
  .dark { color: var(--bg); }
  /* The dark ground, apart from the words so that it can wait for the library to come up from the opening */
  .ground { grid-area: 1 / 1 / -1 / -1; background: var(--ink); opacity: 0; transition: opacity var(--slide); }
  .dark .ground { opacity: 1; }

  /* The library that drew itself in the opening, now standing above the words */
  .scene { height: calc(320px + env(safe-area-inset-top)); grid-area: 1 / 1; position: relative; z-index: 1; background: var(--bg); display: grid; align-content: end; justify-content: center; }
  .library { width: 100vw; max-width: 640px; }
  .library :global(.lib-lib) { --lib-ink: var(--ink); --lib-paper: var(--bg); }
  .library :global(:is(.lib-dr, .lib-ink, .lib-un)) { animation: none; }
  .library :global(.lib-un) { mask: none; }
  /* The opening's name, and the cat and dog on its steps, stay in the opening. */
  .library :global(:is(.lib-guide, .lib-lib > g[transform])) { display: none; }

  .below { grid-area: 2 / 1; position: relative; display: flex; flex-direction: column; padding: 28px var(--s5) calc(14px + env(safe-area-inset-bottom)); }
  .dark .below { padding-top: 24px; }
  h1 { font-size: var(--t-head); line-height: 1; font-weight: 800; letter-spacing: -0.02em; }
  .dark h1 { text-wrap: balance; font-size: 2.75rem; line-height: 0.98; letter-spacing: -0.03em; }
  .dark h1.small-head { font-size: 2rem; }
  .below > p { margin-top: 14px; line-height: 1.4; overflow-wrap: anywhere; }
  .dark .below > p { font-size: 1.125rem; line-height: 1.35; }
  .act { margin-top: auto; padding-top: var(--s4); display: grid; }
  .big { display: grid; place-items: center; min-height: 56px; font-size: 1.125rem; text-decoration: none; }
  .dark .big, .dark .big:active { min-height: 60px; background: var(--bg); color: var(--ink); }
  .plain, .plain:active { background: none; color: var(--ink-soft); font-size: 1rem; font-weight: 500; }
  .dark .plain { color: inherit; }
  .promise { margin-bottom: 18px; padding: 14px 16px; border: 2px solid currentColor; line-height: 1.35; }
  .waiting { min-height: 60px; display: grid; place-items: center; }
  .link { padding: 6px 0; margin: -6px 0; border-radius: 0; text-decoration: underline; text-underline-offset: 4px; }
  .wrong { margin-top: 18px; padding: 16px 18px; background: var(--bg); color: var(--ink); }
  .wrong b { display: flex; align-items: center; gap: 8px; font-size: 1.1875rem; line-height: 1.2; }
  .wrong span { display: block; margin-top: 4px; font-size: 1rem; line-height: 1.35; }
  .dark .below :focus-visible { outline-color: var(--bg); }
  .steps { display: contents; --top: 26px; --title: 1.75rem; --gap-in: 22px; }
  .steps :global(h2) { font-weight: 800; line-height: 1.1; }
  ol { list-style: none; counter-reset: n; margin: 0; padding: 0 0 4px; display: grid; gap: 20px; }
  li { counter-increment: n; display: grid; grid-template-columns: 42px 1fr; line-height: 1.25; }
  li::before { content: counter(n); grid-row: span 2; font-size: 2rem; line-height: 1; font-weight: 800; }
  li b { font-size: 1.1875rem; }
  li span { grid-column: 2; margin-top: 2px; font-size: var(--t-small); line-height: 1.35; color: var(--ink-soft); }

  @media (max-height: 780px) and (max-width: 899px) { .scene { height: calc(240px + env(safe-area-inset-top)); } h1, .dark h1 { font-size: 2.25rem; } .below > p { margin-top: 8px; } .promise { margin-bottom: 12px; } }
  @media (min-width: 900px) {
    .page { grid-template: minmax(0, 1fr) / minmax(0, 7fr) minmax(0, 5fr); }
    .scene { height: 100dvh; align-content: center; border-inline-end: 1px solid var(--line); }
    .library { width: min(54vw, 1000px); max-width: none; margin: 0; }
    .below { grid-area: 1 / 2; justify-content: center; padding: 48px clamp(40px, 5vw, 80px); }
    .act { margin-top: 0; padding-top: var(--s6); }
  }
</style>
