<script lang="ts">
  import { device } from '../core/device'
  import { BE, MSC, branchCode, branchName, isId, niceName } from '../core/setup'
  import { store } from '../data/store.svelte'
  import Page from '../ui/Page.svelte'
  import Sheet from '../ui/Sheet.svelte'
  import MoreRow from './MoreRow.svelte'
  import Notice from './Notice.svelte'
  import PrivacySheet from './PrivacySheet.svelte'
  let { onclose }: { onclose: () => void } = $props()

  let ask = $state<'' | 'nick' | 'branch' | 'out' | 'delete' | 'why'>('')
  let error = $state('')
  let busy = $state(false)
  const p = $derived(store.profile)
  // Kept after signing out, so the page doesn't empty itself while it slides away.
  // svelte-ignore state_referenced_locally
  const me = store.me!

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

<Page title="Account" {onclose}>
  <div>
    <MoreRow title={niceName(me.name)} sub={me.email} />
    <MoreRow title="Nickname" sub={p.nick || 'None. Your name is used until you add one'}>{#snippet end()}<button class="act" onclick={() => open('nick')}>{p.nick ? 'Change' : 'Add'}</button>{/snippet}</MoreRow>
    <MoreRow title="Branch" sub={[p.msc, p.be].filter(Boolean).map(branchName).join(' and ') || 'Not picked yet'}>{#snippet end()}<button class="act" onclick={() => open('branch')}>{p.be || p.msc ? 'Change' : 'Pick'}</button>{/snippet}</MoreRow>
    {#if p.bitsId}<MoreRow title="ID number" sub={p.bitsId} />{/if}
  </div>
  <div class="block stack">
    <p><b>Your grades and marks aren’t in your account.</b> They stay on this {device()} and never reach us.</p>
    <p class="soft">Your account keeps your courses, sections, evals and reminders, so they’re on any phone or laptop you sign in on.</p>
    <button class="act start" onclick={() => open('why')}>How that works</button>
  </div>
  <div class="stack">
    <button class="btn" onclick={() => open('out')}>Sign out</button>
    <button class="act" onclick={() => open('delete')}>Delete account</button>
  </div>

  {#if ask === 'nick'}
    <Sheet title="What should we call you?" onclose={() => (ask = '')}>
      <form class="stack" onsubmit={saveNick}>
        <!-- svelte-ignore a11y_autofocus -->
        <label>Nickname<input id="ac-nick" bind:value={nick} maxlength="40" autocomplete="nickname" enterkeyhint="done" autofocus /></label>
        <p class="small soft">Only you see it. Leave it empty to use your name.</p>
        <button class="btn main">Save</button>
      </form>
    </Sheet>
  {:else if ask === 'branch'}
    <Sheet title="Your branch" onclose={() => (ask = '')}>
      {#each [['B.E.', BE], ['M.Sc.', MSC]] as const as [head, list]}
        <fieldset><legend>{head}</legend><div class="chips">
          {#each list as [id, short] (id)}
            {@const on = id === be || id === msc}
            <button class="btn" aria-pressed={on} aria-label={branchName(id)} onclick={() => { if (list === BE) be = on ? '' : id; else msc = on ? '' : id }}>{short}</button>
          {/each}
        </div></fieldset>
      {/each}
      <p class="small soft">Dual degree? Pick one of each. This doesn’t change your courses.</p>
      <button class="btn main" disabled={!be && !msc} onclick={saveBranch}>Save</button>
    </Sheet>
  {:else if ask === 'out'}
    <Sheet title="Sign out of this {device()}?" onclose={() => (ask = '')}>
      <div class="stack" role="radiogroup" aria-label="Your grades">
        <label class="opt"><input type="radio" name="keep" checked={keep} onchange={() => (keep = true)} /><span><b>Keep my grades here</b><span class="soft">They’ll be here when you sign in again.</span></span></label>
        <label class="opt"><input type="radio" name="keep" checked={!keep} onchange={() => (keep = false)} /><span><b>Remove everything</b><span class="soft">For a {device()} that isn’t yours. Grades, and what lets you edit your reviews, can’t be brought back without a saved file.</span></span></label>
      </div>
      {#if error}<Notice>{error}</Notice>{/if}
      <div class="two"><button class="btn" onclick={() => (ask = '')}>Cancel</button><button class="btn main" disabled={busy} onclick={leave}>{busy ? 'Signing out…' : 'Sign out'}</button></div>
    </Sheet>
  {:else if ask === 'delete'}
    <Sheet title="Delete your account?" onclose={() => (ask = '')}>
      <Notice alert={false}>This can’t be undone</Notice>
      <p>Your courses, sections, evals, reminders, seating plans, profile and any review with your name on it are erased, and you’re signed out everywhere.</p>
      <p>Files and evals you posted for everyone stay up, so take those back first if you want them gone. So do your anonymous reviews, because we can’t tell which are yours. We keep a note of which courses you could review, so nobody reviews one twice.</p>
      <p>Your grades on this {device()} stay.</p>
      {#if error}<Notice>{error}</Notice>{/if}
      <div class="two"><button class="btn" onclick={() => (ask = '')}>Keep it</button><button class="btn main" disabled={busy} onclick={() => go(() => store.deleteAccount())}>{busy ? 'Deleting…' : 'Delete account'}</button></div>
    </Sheet>
  {:else if ask === 'why'}<PrivacySheet onclose={() => (ask = '')} />{/if}
</Page>

<style>
  .act { min-height: var(--tap); padding: 0 var(--s1); font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
  .start { justify-self: start; padding: 0; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s2); }
  fieldset { margin: 0; padding: 0; border: 0; }
  legend { padding: 0 0 var(--s2); font-weight: 700; }
  .chips { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--s2); }
  .chips .btn { padding: 0 var(--s1); }
  .opt { display: flex; gap: var(--s3); align-items: flex-start; padding: var(--s3); border: 2px solid var(--line); color: var(--ink); cursor: pointer; transition: border-color var(--quick); }
  .opt:has(:checked) { border-color: var(--ink); }
  .opt input { flex: none; width: 22px; min-height: 22px; height: 22px; margin: 0; accent-color: var(--ink); }
  .opt span { display: grid; gap: 3px; }
  .opt b { font-size: var(--t-body); }
</style>
