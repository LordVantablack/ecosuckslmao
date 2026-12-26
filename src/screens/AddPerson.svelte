<script lang="ts">
  import { branchName, type Seat } from '../core/people'
  import { ROLES } from '../core/roles'
  import { callName, niceName } from '../core/setup'
  import { appoint, nameFor } from '../data/remote'
  import { store } from '../data/store.svelte'
  import Page from '../ui/Page.svelte'
  import { grow } from '../ui/motion'
  import Notice from './Notice.svelte'
  let { role, value, onadded, onclose }: { role: Seat; value: string; onadded: () => Promise<unknown>; onclose: () => void } = $props()

  const CAN: Record<Seat, string[]> = {
    president: ['Post and change evals for third year and up', 'Approve or turn down course reviews', 'Take down reported files in those courses', 'Pick the two reps, and cover for them until then'],
    rep2: ['Post and change evals for second-year courses', 'Take down reported files in those courses'],
    rep1: ['Post and change evals for first-year courses', 'Take down reported files in those courses'],
  }
  const domain = store.me!.email.split('@')[1]!
  let typed = $state('')
  /** Just the first part of the mail is enough. */
  const email = $derived.by(() => { const t = typed.trim().toLowerCase(); return t && !t.includes('@') ? `${t}@${domain}` : t })
  const whole = $derived(email.endsWith(`@${domain}`) && /^[a-z]\d{8}@|^[a-z0-9._-]{3,}@/.test(email))
  /** Whose mail that is: null if they've never signed in, undefined until we know. */
  let found = $state.raw<{ email: string; name: string | null } | undefined>()
  const who = $derived(found?.email === email ? found : undefined)
  $effect(() => {
    const e = email
    if (!whole) return
    const t = setTimeout(() => nameFor(e).then((r) => (found = { email: e, name: r.name }), () => {}), 350)
    return () => clearTimeout(t)
  })
  let error = $state('')
  let busy = $state(false)
  const title = $derived(ROLES[role].name.toLowerCase())
  const short = $derived(role === 'president' ? 'president' : 'a rep')
  async function add(e: SubmitEvent) {
    e.preventDefault()
    if (!whole) return void (error = `Type their BITS mail, like f20260311@${domain}.`)
    busy = true; error = ''
    try { await appoint({ email, role, value }); await onadded(); store.say(`${who?.name ? callName('', who.name) : 'Done. They'} ${who?.name ? 'is' : 'are'} now ${role === 'president' ? 'president' : `the ${title}`}`); onclose() } catch (err) { error = (err as Error).message }
    busy = false
  }
</script>

<Page title="Add a {title}" above={branchName(value)} {onclose}>
  <form onsubmit={add}>
    <!-- svelte-ignore a11y_autofocus -->
    <label>Their BITS mail<input id="ap-email" bind:value={typed} oninput={() => (error = '')} type="text" inputmode="email" placeholder="f20260311" autocapitalize="none" autocomplete="off" spellcheck="false" enterkeyhint="done" autofocus /></label>
    {#if who}<div transition:grow><p class="block" role="status"><b>{who.name ? niceName(who.name) : who.email}</b><br /><span class="small soft">{who.name ? who.email : 'Hasn’t signed in yet, so check the spelling. It starts when they do.'}</span></p></div>{/if}
    {#if error}<Notice>{error}</Notice>{/if}
    <div class="stack"><h2>They’ll be able to</h2><ul>{#each CAN[role] as t}<li>{t}</li>{/each}</ul></div>
    <div class="stack"><h2>They won’t see</h2><ul><li>Anyone’s grades or marks. Nobody can, not even the owner</li><li>Who wrote an anonymous review</li></ul></div>
    <p class="small soft">This goes in the change log.</p>
    <button class="btn main" disabled={busy}>{who?.name ? `Make ${callName('', who.name)} ${short}` : `Add as ${short}`}</button>
  </form>
</Page>

<style>
  form { display: grid; gap: var(--s5); }
  ul { margin: 0; padding: 0; list-style: none; display: grid; gap: var(--s2); }
  .block b { font-size: var(--t-title); }
</style>
