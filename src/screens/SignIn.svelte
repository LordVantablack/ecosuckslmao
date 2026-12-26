<script lang="ts">
  import { onMount } from 'svelte'
  import wordmark from '../assets/wordmark.svg?raw'
  import { makeBackup } from '../data/backup'
  import { install } from '../data/install.svelte'
  import { SIGN_IN } from '../data/remote'
  import { saveText } from '../data/save'
  import { store } from '../data/store.svelte'
  import { library } from '../opening'
  import Sheet from '../ui/Sheet.svelte'
  import Strollers from '../ui/Strollers.svelte'
  import { fade, place } from '../ui/motion'
  import PrivacySheet from './PrivacySheet.svelte'
  /**
   * Stands in front of the whole app until someone signs in. Someone who opens a shared link for the first time
   * sees what the app is, and going on walks them up to the library door. `arriving` is the moment after Google sends them back.
   */
  let { arriving }: { arriving: boolean } = $props()
  const met = () => { try { return !!localStorage.getItem('met') } catch { return false } }
  let near = $state(install.inside || met() || !!store.courses.length)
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

<div class="page">
  <div class="name" data-after-library>{@html wordmark}</div>
  <div class="words" data-after-library>
    {#key view}
      <div class="say" in:place out:fade>
        {#if view === 'other'}
          <h1>Someone else’s courses are here</h1>
          <p role="alert">They belong to <b>{store.other}</b>. Loading yours removes theirs, grades included, and grades aren’t saved anywhere else. If they still need them, sign out so they can sign in and download a backup first.</p>
        {:else if view === 'sign-in'}
          <h1>Sign in once. That’s it.</h1>
          <p>Your courses, classes and quizzes follow you to any phone or laptop.</p>
        {:else}
          <h1>Your next class, room and quiz on one screen</h1>
          <p>For BITS Goa. Free, and it opens even when the Wi-Fi doesn’t.</p>
        {/if}
      </div>
    {/key}
  </div>
  <div class={['scene', { near: view !== 'hello' }]}>
    <div class="camera"><div class="library" data-library bind:this={slot}></div></div>
    <Strollers />
  </div>
  <div class="ground" data-after-library>
    {#key view}
      <div class="act" in:place out:fade>
        {#if arriving}<p role="status">Signing you in…</p>
        {:else if view === 'other'}
          <button class="btn big" disabled={busy} onclick={() => go(() => store.clearDevice('?signin=ok'))}>Remove theirs, load mine</button>
          <button class="btn plain" disabled={busy} onclick={() => go(() => store.signOut())}>Sign out</button>
        {:else if view === 'sign-in'}
          <a class="btn big" href={SIGN_IN}>Continue with BITS mail</a>
          <p class="promise"><b>Your grades and marks never leave this device.</b> <button class="link" onclick={() => (why = true)}>How that works</button></p>
          {#if store.courses.length}<p class="promise">Your grades are still on this device. Sign in to see them, or <button class="link" onclick={save}>download a copy</button></p>{/if}
        {:else if install.apple || install.offer}
          <button class="btn big" onclick={add}>Install ecosuckslmao</button>
          <button class="btn plain" onclick={closer}>Continue in the browser</button>
        {:else}<button class="btn big" onclick={closer}>Get started</button>{/if}
        {#if error}<p role="alert">{error}</p>{/if}
      </div>
    {/key}
  </div>
</div>
{#if why}<PrivacySheet onclose={() => (why = false)} />{/if}
{#if how}
  <Sheet title="Put it on your Home Screen" onclose={() => (how = false)}>
    <ol>
      <li><b>Tap Share in Safari</b><span>The square with an arrow. It may be inside the three dots.</span></li>
      <li><b>Tap Add to Home Screen</b></li>
      <li><b>Open ecosuckslmao from there and sign in</b><span>Sign in inside the app, not here, so you only do it once.</span></li>
    </ol>
  </Sheet>
{/if}

<style>
  .page { min-height: 100dvh; display: grid; grid-template: auto auto minmax(230px, 1fr) auto / minmax(0, 1fr); overflow: hidden; }
  .name { padding: calc(28px + env(safe-area-inset-top)) var(--s5) 0; }
  .name :global(svg) { display: block; height: 18px; }
  .words, .ground { display: grid; }
  .say, .act { grid-area: 1 / 1; }
  .words { padding: 26px var(--s5) 0; z-index: 1; }
  h1 { font-size: clamp(2.125rem, 10.4vw, 2.75rem); line-height: 1; font-weight: 800; letter-spacing: -0.03em; text-wrap: balance; }
  .say p { margin-top: 14px; color: var(--ink-soft); line-height: 1.35; overflow-wrap: anywhere; }

  /* The library stands back from the edge, so the animals have the lawn and paving to themselves. */
  .scene { position: relative; overflow: hidden; --w: min(108vw, 1000px); --back: 56px; }
  .camera { position: absolute; left: 50%; bottom: calc(var(--w) * -0.1862 + var(--back)); width: var(--w); margin-left: calc(var(--w) / -2); transform-origin: 50% 61.7%; transition: transform 1100ms cubic-bezier(0.5, 0, 0.1, 1); }
  .near .camera { transform: scale(1.9); }
  .library { width: 100%; }
  .library :global(.lib-lib) { --lib-ink: var(--ink); --lib-paper: var(--bg); }
  .library :global(:is(.lib-dr, .lib-ink, .lib-un)) { animation: none; }
  .library :global(.lib-un) { mask: none; }
  /* The opening's own dog, cat and name. Here they'd be one too many. */
  .library :global(:is(.lib-guide, .lib-lib > g[transform])) { display: none; }

  .ground { position: relative; background: var(--ink); color: var(--bg); padding: 20px var(--s5) calc(16px + env(safe-area-inset-bottom)); min-height: 168px; }
  .act { display: grid; align-content: start; gap: 8px; }
  .big { display: grid; place-items: center; min-height: 58px; font-size: 1.125rem; text-decoration: none; }
  .ground .big, .ground .big:active { background: var(--bg); color: var(--ink); }
  .ground .plain, .ground .plain:active { background: none; color: inherit; }
  .promise { padding-top: 6px; line-height: 1.4; }
  .link { padding: 6px 0; margin: -6px 0; border-radius: 0; text-decoration: underline; text-underline-offset: 4px; }
  .ground :focus-visible { outline-color: var(--bg); }
  ol { list-style: none; counter-reset: n; margin: 0; padding: 0 0 var(--s3); display: grid; gap: var(--s5); }
  li { counter-increment: n; display: grid; grid-template-columns: 40px 1fr; line-height: 1.3; }
  li::before { content: counter(n); grid-row: span 2; font-size: 2rem; line-height: 1; font-weight: 800; }
  li b { font-size: var(--t-title); }
  li span { grid-column: 2; color: var(--ink-soft); }

  @media (max-height: 700px) and (max-width: 899px) { .words { padding-top: 18px; } h1 { font-size: 2rem; } .say p { margin-top: 8px; } .ground { min-height: 150px; } }
  /* On a laptop the sky is all picture and the words go on the ground. */
  @media (min-width: 900px) {
    .page { grid-template: minmax(300px, 1fr) auto / minmax(0, 7fr) minmax(0, 5fr); }
    .name { position: absolute; padding: 32px 48px; z-index: 1; }
    .scene { grid-column: 1 / -1; grid-row: 1; --w: min(88vw, 120vh, 1500px); --back: 68px; }
    .near .camera { transform: scale(1.3); }
    .words, .ground { grid-row: 2; background: var(--ink); color: var(--bg); padding: 44px 48px 52px; min-height: 236px; align-items: center; }
    .say p { color: inherit; opacity: 0.8; font-size: 1.1875rem; max-width: 34em; }
    h1 { font-size: clamp(2.75rem, 4.4vw, 4rem); }
    .act { max-width: 420px; width: 100%; justify-self: end; }
  }
</style>
