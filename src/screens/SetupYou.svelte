<script lang="ts" module>
  export interface You { nick: string; be: string; msc: string; id: string; /** typing the ID instead of working it out */ typing: boolean; joined: number }
</script>
<script lang="ts">
  import { BE, MSC, branchCode, branchName, callName, isId, joinedFor, makeId, niceName, nth, readId, setupSem, type Mail } from '../core/setup'
  import { store } from '../data/store.svelte'
  let { you = $bindable(), mail, today, last, onnext }: { you: You; mail: Mail | null; today: Date; /** nothing comes after this */ last: boolean; onnext: () => Promise<void> } = $props()
  const name = niceName(store.me!.name)
  const code = $derived(branchCode(you.be, you.msc))
  const year = $derived(you.joined ? Number(setupSem(you.joined, today)[0]) : 0)
  /** Masters and PhD students have no branch here. */
  const needsBranch = $derived(!mail || mail.first)
  const missing = $derived(
    you.typing && you.id && !isId(you.id) ? 'id' : !year ? 'year' : needsBranch && !code ? 'branch' : '')
  const word = $derived({ id: 'Check your ID', year: 'Pick your year', branch: 'Pick your branch', '': last ? 'That’s me, go to Home' : 'That’s me' }[missing])
  let busy = $state(false)
  let nudge = $state('')
  let idEl = $state<HTMLInputElement>()

  function work() { if (!you.typing && mail) you.id = code ? makeId(mail.joined, mail.number, you.be, you.msc) : '' }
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
  async function next() {
    if (busy) return
    if (missing) {
      // Shows where, instead of a button that does nothing.
      const at = document.getElementById(`need-${missing}`)
      at?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      nudge = ''
      requestAnimationFrame(() => (nudge = missing))
      if (missing === 'id') idEl?.focus({ preventScroll: true })
      return
    }
    work()
    busy = true
    try { await onnext() } finally { busy = false }
  }
</script>

{#snippet chips(k: 'be' | 'msc', list: [string, string][])}
  <div class="chips">{#each list as [id, short]}<button class="chip" aria-pressed={you[k] === id} aria-label={branchName(id)} onclick={() => pick(k, id)}>{short}</button>{/each}</div>
{/snippet}

<div class="page">
  <section class="card">
    <h1 tabindex="-1">{mail ? 'Is this you?' : 'Your mail didn’t tell us, so fill these in'}</h1>
    <p class="name">{name}</p>
    <div class="idrow"><label for="bid"><span>BITS ID{#if you.typing}{" "}<span class="opt">Optional</span>{/if}</span></label>{#if !you.typing}<button class="link" onclick={edit}>Edit</button>{/if}</div>
    <div id="need-id" class={{ nudge: nudge === 'id' }}>
      {#if you.typing}
        <input id="bid" class="id" bind:this={idEl} value={you.id} oninput={type} maxlength="13" placeholder="2025A7PS0123G" autocapitalize="characters" autocomplete="off" spellcheck="false" />
      {:else}
        <p class="id" aria-live="polite" aria-label={you.id || 'Pick your branch to finish it'}>
          <span>{mail!.joined}</span>{#if code}{#key code}<span class="code">{code}</span>{/key}{:else}<span class="hole"></span>{/if}<span>{mail!.number}</span><span>G</span>
        </p>
      {/if}
    </div>
  </section>

  <div class="form">
    {#if !mail && !isId(you.id)}
      <fieldset id="need-year" class={{ nudge: nudge === 'year' }}><legend>Year</legend>
        <div class="chips five">{#each [1, 2, 3, 4, 5] as y}<button class="chip" aria-pressed={year === y} onclick={() => (you.joined = joinedFor(y, today))}>{nth(y)}</button>{/each}</div>
      </fieldset>
    {/if}
    {#if needsBranch}
      <div id="need-branch" class={['stack', { nudge: nudge === 'branch' }]}>
        <fieldset><legend>B.E. <span class="opt">Dual degree? Pick one of each</span></legend>{@render chips('be', BE)}</fieldset>
        <fieldset><legend>M.Sc.</legend>{@render chips('msc', MSC)}</fieldset>
      </div>
    {/if}
    <label class="nick" for="nick"><span>What should we call you? <span class="opt">Optional</span></span>
      <input id="nick" class="field" bind:value={you.nick} maxlength="40" placeholder={callName('', name)} autocomplete="nickname" enterkeyhint="done" onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
    </label>
  </div>

  <footer><button class={['btn main go', { not: missing }]} aria-busy={busy} onclick={next}>{word}</button></footer>
</div>

<style>
  .page { min-height: 100dvh; display: flex; flex-direction: column; }
  .card { background: var(--ink); color: var(--bg); padding: calc(26px + env(safe-area-inset-top)) 20px 18px; }
  h1 { font-size: var(--t-body); font-weight: 700; line-height: 1.3; outline: 0; }
  .name { margin-top: 14px; font-size: 2.125rem; line-height: 1.1; font-weight: 800; letter-spacing: -0.02em; overflow-wrap: anywhere; }
  .idrow { display: flex; justify-content: space-between; align-items: center; min-height: 44px; margin-top: var(--s2); }
  .idrow label { color: inherit; font-size: 0.875rem; }
  .link { min-height: 44px; padding: 0; font-weight: 700; text-decoration: underline; text-underline-offset: 4px; transition: opacity var(--quick); }
  .link:active { opacity: 0.6; }
  .card :focus-visible { outline-color: var(--bg); }
  .id { display: flex; align-items: center; gap: 7px; height: 48px; font-size: clamp(1.75rem, 8.7vw, 2.125rem); line-height: 1; font-weight: 800; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; }
  input.id { width: 100%; padding: 0; border: 0; border-bottom: 2px solid currentColor; border-radius: 0; background: none; color: inherit; outline: 0; }
  input.id:focus { border-bottom-width: 4px; }
  input.id::placeholder { color: inherit; opacity: 0.4; }
  .code, .hole { height: 44px; min-width: 96px; display: grid; place-items: center; }
  .code { padding: 0 8px; background: var(--bg); color: var(--ink); animation: stamp 260ms cubic-bezier(0.2, 0.9, 0.3, 1.2); }
  .hole { border: 2px dashed currentColor; }
  @keyframes stamp { from { transform: scale(1.35) rotate(-4deg); opacity: 0; } }

  .form { flex: 1; padding: 20px 20px 12px; display: grid; align-content: start; gap: 16px; }
  fieldset { margin: 0; padding: 0; border: 0; }
  legend, .nick { padding: 0; font-size: var(--t-body); font-weight: 700; color: var(--ink); }
  legend { width: 100%; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: baseline; }
  .opt { font-weight: 500; font-size: 0.9375rem; color: var(--ink-soft); }
  .card .opt { color: inherit; opacity: 0.75; }
  .chips { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; }
  .chips.five { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .chip { min-height: 48px; padding: 0 6px; border-radius: var(--r-button, 10px); background: var(--panel); font-weight: 700; transition: background var(--quick), color var(--quick), transform var(--quick); }
  .chip[aria-pressed='true'] { background: var(--ink); color: var(--bg); }
  .chip:active { transform: scale(0.96); }
  .nick { display: grid; gap: 8px; }
  .nudge { animation: nudge 320ms; }
  @keyframes nudge { 20%, 60% { transform: translateX(-6px); } 40%, 80% { transform: translateX(6px); } }

  footer { position: sticky; bottom: 0; padding: 12px 20px calc(20px + env(safe-area-inset-bottom)); background: var(--bg); }
  .go { width: 100%; min-height: 56px; transition: background var(--quick), color var(--quick), transform var(--quick); }
  .go.not { background: var(--panel); color: var(--ink-soft); }

  @media (min-width: 900px) {
    .page { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); grid-template-rows: 1fr auto; }
    .card { grid-row: 1 / -1; padding: 0 clamp(32px, 5vw, 80px); display: flex; flex-direction: column; justify-content: center; }
    .name { font-size: 3rem; }
    .id { font-size: 2.125rem; }
    .form, footer { width: 100%; max-width: 560px; margin: 0 auto; }
    .form { align-content: end; }
    footer { position: static; padding-bottom: 12vh; }
    .form { padding-top: 12vh; }
  }
</style>
