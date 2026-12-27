<script lang="ts" module>
  export interface You { name: string; nick: string; be: string; msc: string; id: string; /** typing the ID instead of working it out */ typing: boolean; joined: number }
</script>
<script lang="ts">
  import { BE, MSC, branchCode, branchName, callName, isId, makeId, readId, type Mail } from '../core/setup'
  import { cover } from '../ui/motion'
  let { you = $bindable(), mail, arriving, onarrived, last, onnext, onlater }: { you: You; mail: Mail | null; /** coming in over the sign-in page */ arriving: boolean; onarrived: () => void; /** their courses are here already, so this is all */ last: boolean; onnext: () => Promise<void>; onlater: () => Promise<void> } = $props()
  const code = $derived(branchCode(you.be, you.msc))
  /** Masters and PhD students have no branch here. */
  const needsBranch = $derived(!mail || mail.first)
  const missing = $derived(!you.name.trim() ? 'name' : needsBranch && !code ? 'branch' : you.typing && !isId(you.id) && (you.id || !mail) ? 'id' : '')
  const word = $derived({ name: 'Add your name', branch: 'Choose your branch', id: you.id ? 'Check your ID' : 'Add your BITS ID', '': last ? 'Finish and go to Home' : 'Next: your courses' }[missing])
  /** The sign-in page's yellow half goes up to become the card, and the rest comes up from below. */
  const up = (_: Element) => (arriving ? { ...cover(_), css: (_t: number, u: number) => `translate: 0 ${u * 320}px` } : { duration: 0 })
  const below = (el: Element) => (arriving ? cover(el) : { duration: 0 })
  let busy = $state(false)
  let nudge = $state('')
  let error = $state('')
  let idEl = $state<HTMLInputElement>()

  function work() { if (!you.typing && mail) you.id = code ? makeId(mail.joined, mail.number, you.be, you.msc, mail.campus) : '' }
  function pick(k: 'be' | 'msc', id: string) {
    you[k] = you[k] === id ? '' : id
    if (you.typing && isId(you.id) && branchCode(you.be, you.msc)) you.id = you.id.slice(0, 4) + branchCode(you.be, you.msc) + you.id.slice(8)
    work()
  }
  function type(e: Event & { currentTarget: HTMLInputElement }) {
    you.id = e.currentTarget.value = e.currentTarget.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
    const r = readId(you.id)
    if (r.joined && (you.id.length >= 8 || !mail)) you.joined = r.joined
    if (you.id.length >= 8) { you.be = r.be; you.msc = r.msc }
  }
  function edit() {
    you.typing = true
    setTimeout(() => { idEl?.focus(); idEl?.select() })
  }
  async function wait() {
    error = ''
    try { await onlater() } catch { error = 'That didn’t save. Try again.' }
  }
  async function next() {
    if (busy) return
    if (missing) {
      // Shows where, instead of a button that does nothing.
      const at = document.getElementById(`need-${missing}`)
      at?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      nudge = ''
      requestAnimationFrame(() => (nudge = missing))
      if (missing !== 'branch') at?.querySelector('input')?.focus({ preventScroll: true })
      return
    }
    work()
    busy = true; error = ''
    try { await onnext() } catch { error = 'That didn’t save. Try again.' } finally { busy = false }
  }
</script>

{#snippet chips(k: 'be' | 'msc', list: [string, string][])}
  <div class="chips">{#each list as [id, short]}<button class="chip" aria-pressed={you[k] === id} aria-label={branchName(id)} onclick={() => pick(k, id)}>{short}</button>{/each}</div>
{/snippet}

<div class="page">
  <section class={['card', { arriving }]} in:up|global onintroend={onarrived}>
    <h1 tabindex="-1">{mail ? 'Is this you?' : 'Your mail didn’t tell us, so fill these in'}</h1>
    <div id="need-name" class={{ nudge: nudge === 'name' }}><label for="name">Name</label>
      <input id="name" bind:value={you.name} maxlength="80" placeholder="Your name" autocomplete="name" spellcheck="false" enterkeyhint="done" onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /></div>
    <div class="idrow"><label for="bid">BITS ID</label>{#if !you.typing}<button class="link" onclick={edit}>Edit</button>{/if}</div>
    <div id="need-id" class={{ nudge: nudge === 'id' }}>
      {#if you.typing}
        <input id="bid" class="id" bind:this={idEl} value={you.id} oninput={type} maxlength="13" placeholder="2025A7PS0123G" autocapitalize="characters" autocomplete="off" spellcheck="false" />
      {:else}
        <p class="id" aria-live="polite" aria-label={you.id || 'Choose your branch to finish it'}>
          <span>{mail!.joined}</span>{#if code}{#key code}<span class="code">{code}</span>{/key}{:else}<span class="hole"></span>{/if}<span>{mail!.number}</span><span>{mail!.campus}</span>
        </p>
      {/if}
    </div>
  </section>

  <div class="form" in:below|global>
    {#if needsBranch}
      <div id="need-branch" class={[{ nudge: nudge === 'branch' }]}>
        <fieldset><legend>B.E. <span class="opt">Dual degree? Choose one of each</span></legend>{@render chips('be', BE)}</fieldset>
        <fieldset><legend>M.Sc.</legend>{@render chips('msc', MSC)}</fieldset>
      </div>
    {/if}
    <label class="nick" for="nick"><span>What should we call you? <span class="opt">Optional</span></span>
      <input id="nick" class="field" bind:value={you.nick} maxlength="40" placeholder={callName('', you.name) || 'A nickname'} autocomplete="nickname" enterkeyhint="done" onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
    </label>
  </div>

  <footer in:below|global>{#if error}<p role="alert">{error}</p>{/if}<button class={['btn main go', { not: missing }]} aria-busy={busy} onclick={next}>{word}</button><button class="later" onclick={wait}>Set up later</button></footer>
</div>

<style>
  .page { min-height: 100dvh; display: flex; flex-direction: column; }
  .card { background: var(--reminder); color: var(--on-reminder); padding: calc(26px + env(safe-area-inset-top)) var(--s5) 18px; line-height: 1.2; }
  /* Yellow all the way down until the rest has covered it, so the sign-in page doesn't show through the gap. */
  .arriving { position: relative; }
  .arriving::after { content: ''; position: absolute; inset: 100% 0 auto; height: 100dvh; background: var(--reminder); }
  h1 { font-size: var(--t-body); font-weight: 700; line-height: 1.2; outline: 0; }
  .card label { display: block; color: inherit; font-size: var(--t-note); font-weight: 500; line-height: 17px; }
  #need-name { margin-top: 14px; }
  .idrow { display: flex; justify-content: space-between; align-items: center; height: 28px; margin-top: 12px; }
  .link { height: 44px; padding: 0; border-radius: 0; font-size: 1rem; font-weight: 700; text-decoration: underline; text-underline-offset: 4px; }
  .card :focus-visible { outline-color: var(--on-reminder); }
  /* the numbers are drawn to line up with what's typed, so both are the same size */
  p.id { display: flex; align-items: center; gap: 7px; height: 48px; font-size: clamp(1.75rem, 8.72vw, 2.125rem); line-height: 1; font-weight: 800; letter-spacing: -0.01em; }
  .card input { display: block; height: 46px; min-height: 0; padding: 0; border: 0; border-bottom: 2px solid currentColor; background: none; color: inherit; outline: 0; font-size: 2.125rem; font-weight: 800; letter-spacing: -0.02em; line-height: normal; }
  .card input.id { height: 48px; font-size: 2rem; letter-spacing: normal; }
  .card input:focus { border-bottom-width: 4px; }
  .card input::placeholder { color: inherit; opacity: 0.7; }
  .code, .hole { height: 44px; display: grid; place-items: center; }
  .code { padding: 0 8px; background: var(--class); color: var(--on-class); animation: stamp var(--slide) cubic-bezier(0.2, 0.9, 0.3, 1.2); }
  .hole { width: 100px; border: 2px dashed currentColor; }
  @keyframes stamp { from { transform: scale(1.35) rotate(-4deg); opacity: 0; } }

  .form { position: relative; background: var(--bg); flex: 1; padding: 20px var(--s5) 0; }
  fieldset { margin: 0; padding: 0; border: 0; }
  fieldset + fieldset { margin-top: 16px; }
  legend { width: 100%; height: 28px; padding: 0 0 8px; display: flex; justify-content: space-between; align-items: baseline; }
  legend, .nick { font-size: var(--t-body); font-weight: 700; line-height: 20px; color: var(--ink); }
  legend .opt { font-size: 0.9375rem; }
  .opt { font-weight: 500; color: var(--ink-soft); }
  .chips { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; }
  .chip { min-height: 48px; padding: 0 6px; background: var(--panel); font-size: 1rem; font-weight: 700; }
  .chip[aria-pressed='true'] { background: var(--ink); color: var(--bg); }
  .nick { gap: 8px; margin-top: 18px; }
  .field { height: 48px; padding: 0 14px; font-weight: 500; }
  .nudge { animation: nudge 320ms; }
  @keyframes nudge { 20%, 60% { transform: translateX(-6px); } 40%, 80% { transform: translateX(6px); } }

  footer { position: sticky; bottom: 0; padding: 12px var(--s5) calc(6px + env(safe-area-inset-bottom)); background: var(--bg); }
  footer p { padding-bottom: 12px; }
  .later { width: 100%; min-height: 48px; font-size: 1rem; font-weight: 600; }
  .go { width: 100%; min-height: 56px; font-size: 1.125rem; }
  .go.not { background: var(--panel); color: var(--ink-soft); }

  @media (min-width: 900px) {
    .page { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); grid-template-rows: 1fr auto; }
    .card { grid-row: 1 / -1; padding: 0 clamp(32px, 5vw, 80px); display: flex; flex-direction: column; justify-content: center; }
    .card input { height: 60px; font-size: 3rem; }
    .form, footer { width: 100%; max-width: 560px; margin: 0 auto; }
    .form { align-content: end; }
    footer { position: static; padding-bottom: 12vh; }
    .form { padding-top: 12vh; }
  }
</style>
