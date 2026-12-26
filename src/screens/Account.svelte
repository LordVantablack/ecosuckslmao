<script lang="ts">
  import { device } from '../core/device'
  import { BE, MSC, branchCode, branchName, isId, niceName, readMail } from '../core/setup'
  import { store } from '../data/store.svelte'
  import Sheet from '../ui/Sheet.svelte'
  import MorePage from './MorePage.svelte'
  import MoreRow from './MoreRow.svelte'
  import Notice from './Notice.svelte'
  let { onclose }: { onclose: () => void } = $props()

  let ask = $state<'' | 'nick' | 'branch' | 'out' | 'delete'>('')
  let error = $state('')
  let busy = $state(false)
  const p = $derived(store.profile)
  // Kept after signing out, so the page doesn't empty itself while it slides away.
  // svelte-ignore state_referenced_locally
  const me = store.me!

  /** Whether their ID is just what their mail says. */
  const mail = readMail(me.email)
  const worked = $derived(!!mail?.first && p.bitsId.startsWith(String(mail.joined)) && p.bitsId.slice(8, 12) === mail.number)

  let nick = $state('')
  let be = $state('')
  let msc = $state('')
  let keep = $state(true)
  function open(what: typeof ask) {
    error = ''; ask = what
    nick = p.nick; be = p.be; msc = p.msc; keep = true
  }
  function saveNick(e: SubmitEvent) { e.preventDefault(); store.setProfile({ nick: nick.trim() }); ask = '' }
  function saveBranch() {
    // The ID has the branch in it, so it follows.
    store.setProfile({ be, msc, ...(isId(p.bitsId) ? { bitsId: p.bitsId.slice(0, 4) + branchCode(be, msc) + p.bitsId.slice(8) } : {}) })
    ask = ''
  }
  async function go(run: () => Promise<unknown>) {
    busy = true; error = ''
    try { await run() } catch (e) { error = (e as Error).message }
    busy = false
  }
  const leave = () => go(async () => { await store.signOut(); if (!keep) await store.clearDevice() })
</script>

<MorePage title="Account" {onclose}>
  <div>
    <MoreRow title={niceName(me.name)} sub={me.email} first />
    <MoreRow title="Nickname" sub={p.nick || 'None. Your name is used until you add one'}>{#snippet end()}<button class="act" onclick={() => open('nick')}>{p.nick ? 'Change' : 'Add'}</button>{/snippet}</MoreRow>
    <MoreRow title="Branch" sub={[p.msc, p.be].filter(Boolean).map(branchName).join(' and ') || 'Not picked yet'}>{#snippet end()}<button class="act" onclick={() => open('branch')}>{p.be || p.msc ? 'Change' : 'Pick'}</button>{/snippet}</MoreRow>
    {#if p.bitsId}<MoreRow title="ID number" sub="{p.bitsId}{worked ? ', worked out from your mail' : ''}" />{/if}
  </div>
  <div class="box">
    <p><b>Your grades and marks aren’t in your account.</b> They stay on this {device()} and never reach us.</p>
    <span class="more">Your account keeps your courses, sections, evals and reminders, so they’re on any phone or laptop you sign in on.</span>
  </div>
  <div class="end">
    <button class="btn" onclick={() => open('out')}>Sign out</button>
    <button class="leave" onclick={() => open('delete')}>Delete account</button>
  </div>

  {#if ask === 'nick'}
    <Sheet title="What should we call you?" onclose={() => (ask = '')}>
      <form class="stack" onsubmit={saveNick}>
        <!-- svelte-ignore a11y_autofocus -->
        <label class="field">Nickname<input id="ac-nick" bind:value={nick} maxlength="40" autocomplete="nickname" enterkeyhint="done" autofocus /></label>
        <p class="note">Only you see it. Leave it empty to use your name.</p>
        <button class="btn main">Save</button>
      </form>
    </Sheet>
  {:else if ask === 'branch'}
    <Sheet title="Your branch" onclose={() => (ask = '')}>
      {#each [['B.E.', BE], ['M.Sc.', MSC]] as const as [head, list]}
        <fieldset><legend>{head}</legend><div class="pick">
          {#each list as [id, short] (id)}
            {@const on = id === be || id === msc}
            <button class="btn" aria-pressed={on} aria-label={branchName(id)} onclick={() => { if (list === BE) be = on ? '' : id; else msc = on ? '' : id }}>{short}</button>
          {/each}
        </div></fieldset>
      {/each}
      <p class="note">Dual degree? Pick one of each. This doesn’t change your courses.</p>
      <button class="btn main" disabled={!be && !msc} onclick={saveBranch}>Save</button>
    </Sheet>
  {:else if ask === 'out'}
    <Sheet title="Sign out of this {device()}?" onclose={() => (ask = '')}>
      <div class="keep" role="radiogroup" aria-label="Your grades">
        <label class="opt"><input type="radio" name="keep" checked={keep} onchange={() => (keep = true)} /><span><b>Keep my grades here</b><span class="more">They’ll be here when you sign in again.</span></span></label>
        <label class="opt"><input type="radio" name="keep" checked={!keep} onchange={() => (keep = false)} /><span><b>Remove everything</b><span class="more">For a {device()} that isn’t yours. Grades can’t be brought back without a saved file.</span></span></label>
      </div>
      {#if error}<Notice>{error}</Notice>{/if}
      <div class="two"><button class="btn" onclick={() => (ask = '')}>Cancel</button><button class="btn main" disabled={busy} onclick={leave}>{busy ? 'Signing out…' : 'Sign out'}</button></div>
    </Sheet>
  {:else if ask === 'delete'}
    <Sheet title="Delete your account?" onclose={() => (ask = '')}>
      <Notice alert={false}>This can’t be undone</Notice>
      <p>Your courses, sections, evals, reminders and profile are erased, and you’re signed out everywhere.</p>
      <p>Files and evals you posted for everyone stay up. So do your grades on this {device()}.</p>
      <p class="note">Reviews with your name on them are erased. We can’t tell which anonymous ones are yours, so delete those first if you want them gone.</p>
      {#if error}<Notice>{error}</Notice>{/if}
      <div class="two"><button class="btn" onclick={() => (ask = '')}>Keep it</button><button class="btn main" disabled={busy} onclick={() => go(() => store.deleteAccount())}>{busy ? 'Deleting…' : 'Delete account'}</button></div>
    </Sheet>
  {/if}
</MorePage>

<style>
  .leave { min-height: 48px; font-size: 1rem; line-height: 1.2; text-decoration: underline; text-underline-offset: 3px; }
  .more { font-size: 0.9375rem; line-height: 1.3; color: var(--ink-soft); }
  fieldset { margin: 0; padding: 0; border: 0; }
  legend { padding: 0 0 var(--s2); font-size: 0.9375rem; font-weight: 700; }
  .pick { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--s2); }
  .pick .btn { padding: 0 var(--s1); }
  .keep { display: grid; gap: 16px; }
  .opt { display: flex; gap: 12px; align-items: flex-start; padding: 14px; border: 2px solid var(--line); color: var(--ink); cursor: pointer; transition: border-color var(--quick); }
  .opt:has(:checked) { border-color: var(--ink); }
  .opt input { flex: none; width: 22px; min-height: 22px; height: 22px; margin: 0; accent-color: var(--ink); }
  .opt > span { display: grid; gap: 3px; }
  .opt { font-weight: 500; }
  .opt b { font-size: var(--t-body); }
</style>
