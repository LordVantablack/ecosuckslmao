<script lang="ts">
  import { onMount } from 'svelte'
  import { makeBackup } from '../data/backup'
  import { install } from '../data/install.svelte'
  import { SIGN_IN } from '../data/remote'
  import { saveText } from '../data/save'
  import { store } from '../data/store.svelte'
  import { library } from '../opening'
  import Sheet from '../ui/Sheet.svelte'
  import { cover } from '../ui/motion'
  /**
   * Stands in front of the whole app until someone signs in. Someone who opens a shared link for the first time
   * sees what the app is first. `arriving` is the moment after Google sends them back, and `wrong` is when it was with another account.
   */
  let { arriving, wrong = false }: { arriving: boolean; wrong?: boolean } = $props()
  const met = () => { try { return !!localStorage.getItem('met') } catch { return false } }
  // svelte-ignore state_referenced_locally
  let near = $state(wrong || install.inside || met() || !!store.courses.length)
  const view = $derived(store.other ? 'other' : near ? 'sign-in' : 'hello')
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
  const save = () => saveText(makeBackup(store.courses, store.evals, undefined, store.passes, store.plan), `ecosuckslmao-backup-${new Date().toLocaleDateString('en-CA')}.json`, 'application/json')
</script>

<div class="page">
  <div class="scene"><div class="library" data-library bind:this={slot}></div></div>
  {#key view}
    <div class={['below', { yours: view !== 'hello' }]} in:cover out:cover data-after-library={view === 'hello' ? '' : 'cover'}>
      {#if view === 'hello'}
        <h1>Your next <mark>class</mark>, room and <mark class="red">quiz</mark> on one screen</h1>
        <p class="soft">For BITS Goa. Free, and it opens even when the Wi-Fi doesn’t.</p>
        <div class="act">
          {#if install.apple || install.offer}
            <button class="btn main big" onclick={add}>Install the app</button>
            <button class="btn plain" onclick={closer}>Use it in the browser</button>
          {:else}<button class="btn main big" onclick={closer}>Next: sign in</button>{/if}
        </div>
        <p class="maker">Made by LordVantablack, 2024B3A71053G</p>
      {:else if view === 'other'}
        <h1 class="small-head">Someone else’s courses are here</h1>
        <p role="alert">They belong to <b>{store.other}</b>. Loading yours removes theirs, grades included, and grades aren’t saved anywhere else. If they still need them, sign out so they can sign in and download a backup first.</p>
        <div class="act">
          <button class="btn big" disabled={busy} onclick={() => go(() => store.clearDevice('?signin=ok'))}>Remove theirs, load mine</button>
          <button class="btn plain" disabled={busy} onclick={() => go(() => store.signOut())}>Sign out</button>
        </div>
      {:else}
        <h1>Sign in to use the app</h1>
        {#if wrong}
          <div role="alert" class="wrong"><b><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="12" cy="12" r="9.5" /><path d="M12 7v6M12 16.8h.01" /></svg>That isn’t a BITS account</b><span>You picked a personal Gmail. Choose the one ending in goa.bits-pilani.ac.in or pilani.bits-pilani.ac.in.</span></div>
        {/if}
        <div class="act">
          {#if arriving}<p role="status" class="waiting">Signing you in…</p>
          {:else}<a class="btn big" href={SIGN_IN}>{wrong ? 'Pick another account' : 'Sign in with BITS mail'}</a>{/if}
          {#if store.courses.length}<button class="btn plain" onclick={save}>Download the grades on this phone</button>{/if}
          <a class="privacy" href="/privacy" target="_blank" rel="noopener">Privacy</a>
        </div>
      {/if}
      {#if error}<p role="alert">{error}</p>{/if}
    </div>
  {/key}
</div>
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
  .page { min-height: 100dvh; display: grid; grid-template: auto minmax(0, 1fr) / minmax(0, 1fr); background: var(--bg); overflow: clip; }

  /* The library that drew itself in the opening, now standing above the words */
  .scene { height: calc(320px + env(safe-area-inset-top)); grid-area: 1 / 1; position: relative; z-index: 1; background: var(--bg); display: grid; align-content: end; justify-content: center; }
  .library { width: 100vw; max-width: 640px; }
  .library :global(.lib-lib) { --lib-ink: var(--ink); --lib-paper: var(--bg); }
  .library :global(:is(.lib-pen path, .lib-art, .lib-pane, .lib-name)) { animation: none; }
  /* The name stays in the opening. */
  .library :global(.lib-name) { opacity: 0; }

  .below { grid-area: 2 / 1; position: relative; display: flex; flex-direction: column; padding: 28px var(--s5) calc(14px + env(safe-area-inset-bottom)); }
  .below.yours { padding-top: 24px; background: var(--reminder); color: var(--on-reminder); }
  h1 { font-size: var(--t-head); line-height: 1; font-weight: 800; letter-spacing: -0.02em; }
  .yours h1 { text-wrap: balance; font-size: 2.75rem; line-height: 0.98; letter-spacing: -0.03em; }
  .yours h1.small-head { font-size: 2rem; }
  /* Highlighter over the words, drawn once the words are there. */
  mark { padding: 0 0.1em; margin-inline-start: -0.1em; color: var(--on-class); background: linear-gradient(var(--class) 0 0) no-repeat 0 58% / 100% 0.92em; animation: swipe var(--slide) var(--ease) 560ms backwards; }
  .red { color: var(--on-eval); background-image: linear-gradient(var(--eval) 0 0); animation-delay: 720ms; }
  @keyframes swipe { from { background-size: 0 0.92em; color: var(--ink); } }
  @media (prefers-reduced-motion: reduce) { mark { animation: none; } }
  .below > p { margin-top: 14px; line-height: 1.4; overflow-wrap: anywhere; }
  .below.yours > p { font-size: 1.125rem; line-height: 1.35; }
  .below > .maker { margin-top: 12px; text-align: center; font-size: var(--t-tiny); line-height: 1.2; color: var(--ink-soft); }
  .act { margin-top: auto; padding-top: var(--s4); display: grid; }
  .big { display: grid; place-items: center; min-height: 56px; font-size: 1.125rem; text-decoration: none; }
  .yours .big, .yours .big:active { min-height: 60px; background: var(--on-reminder); color: var(--on-eval); }
  .plain, .plain:active { background: none; color: var(--ink-soft); font-size: 1rem; font-weight: 500; }
  .yours .plain { color: inherit; }
  .privacy { justify-self: center; min-height: 44px; margin-top: 4px; padding-inline: 12px; display: grid; place-items: center; color: inherit; font-size: var(--t-small); text-underline-offset: 3px; }
  .waiting { min-height: 60px; display: grid; place-items: center; }
  .wrong { margin-top: 18px; padding: 16px 18px; background: var(--bg); color: var(--ink); }
  .wrong b { display: flex; align-items: center; gap: 8px; font-size: 1.1875rem; line-height: 1.2; }
  .wrong span { display: block; margin-top: 4px; font-size: 1rem; line-height: 1.35; }
  .yours :focus-visible { outline-color: var(--on-reminder); }
  .steps { display: contents; --top: 26px; --title: 1.75rem; --gap-in: 22px; }
  .steps :global(h2) { font-weight: 800; line-height: 1.1; }
  ol { list-style: none; counter-reset: n; margin: 0; padding: 0 0 4px; display: grid; gap: 20px; }
  li { counter-increment: n; display: grid; grid-template-columns: 42px 1fr; line-height: 1.25; }
  li::before { content: counter(n); grid-row: span 2; font-size: 2rem; line-height: 1; font-weight: 800; }
  li b { font-size: 1.1875rem; }
  li span { grid-column: 2; margin-top: 2px; font-size: var(--t-small); line-height: 1.35; color: var(--ink-soft); }

  @media (max-height: 780px) and (max-width: 899px) { .scene { height: calc(240px + env(safe-area-inset-top)); } h1, .yours h1 { font-size: 2.25rem; } .below > p { margin-top: 8px; } }
  @media (min-width: 900px) {
    .page { grid-template: minmax(0, 1fr) / minmax(0, 7fr) minmax(0, 5fr); }
    .scene { height: 100dvh; align-content: center; border-inline-end: 1px solid var(--line); }
    .library { width: min(54vw, 1000px); max-width: none; margin: 0; }
    .below, .below.yours { grid-area: 1 / 2; justify-content: center; padding: 48px clamp(40px, 5vw, 80px); }
    .act { margin-top: 0; padding-top: var(--s6); }
  }
</style>
