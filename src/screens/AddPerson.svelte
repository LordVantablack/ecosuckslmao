<script lang="ts">
  import { codeKey } from '../core/cgpa'
  import { branchName } from '../core/people'
  import { ROLES, type Role } from '../core/roles'
  import { branchName as degree, callName, niceName, setupSem } from '../core/setup'
  import { loadCatalog, search, type Entry } from '../data/catalog'
  import { appoint, nameFor, type Known } from '../data/remote'
  import { store } from '../data/store.svelte'
  import { grow } from '../ui/motion'
  import MorePage from './MorePage.svelte'
  import MoreRow from './MoreRow.svelte'
  import Notice from './Notice.svelte'
  let { role, value, onadded, onclose }: { role: Role; value: string; onadded: () => Promise<unknown>; onclose: () => void } = $props()

  const CAN: Record<Role, string[]> = {
    president: ['Post and change evals for third year and up', 'Approve or turn down course reviews', 'Take down reported files in those courses', 'Pick the two reps, and cover for them until then'],
    rep2: ['Post and change evals for second-year courses', 'Take down reported files in those courses'],
    course: ['Post and change evals for that course', 'Take down reported files in it'],
    rep1: ['Post and change evals for first-year courses', 'Take down reported files in those courses'],
  }
  const domain = store.me!.email.split('@')[1]!
  let typed = $state('')
  /** For one course, which one. */
  let q = $state('')
  let course = $state.raw<Entry | null>(null)
  let all = $state.raw<Entry[]>([])
  // svelte-ignore state_referenced_locally
  if (role === 'course') loadCatalog().then((l) => (all = l), () => {})
  const hits = $derived(course ? [] : search(all, q, 4))
  /** Just the first part of the mail is enough. */
  const email = $derived.by(() => { const t = typed.trim().toLowerCase(); return t && !t.includes('@') ? `${t}@${domain}` : t })
  const whole = $derived(email.endsWith(`@${domain}`) && /^[a-z]\d{8}@|^[a-z0-9._-]{3,}@/.test(email))
  /** Whose mail that is: null if they've never signed in, undefined until we know. */
  let found = $state.raw<({ email: string } & Known) | undefined>()
  const who = $derived(found?.email === email ? found : undefined)
  $effect(() => {
    const e = email
    if (role === 'course' && !course) return void (error = 'Pick the course first.')
    if (!whole) return
    const t = setTimeout(() => nameFor(e).then((r) => (found = { email: e, ...r }), () => {}), 350)
    return () => clearTimeout(t)
  })
  /** 'Computer Science, first year' */
  const what = $derived(who && [[who.msc, who.be].filter(Boolean).map((d) => degree(d!)).join(' and '), who.joined ? `${['', 'first', 'second', 'third', 'fourth', 'fifth'][Number(setupSem(who.joined, new Date())[0])]} year` : ''].filter(Boolean).join(', '))
  let error = $state('')
  let busy = $state(false)
  const title = $derived(role === 'course' ? 'course helper' : ROLES[role].name.toLowerCase())
  const short = $derived(role === 'president' ? 'president' : role === 'course' ? 'a helper' : 'a rep')
  async function add(e: SubmitEvent) {
    e.preventDefault()
    if (!whole) return void (error = `Type their BITS mail, like f20260311@${domain}.`)
    busy = true; error = ''
    try { await appoint({ email, role, value: course ? codeKey(course[0]) : value }); await onadded(); store.say(`${who?.name ? callName('', who.name) : 'Done. They'} ${who?.name ? 'is' : 'are'} now ${role === 'president' ? 'president' : role === 'course' ? `looking after ${course![1]}` : `the ${title}`}`); onclose() } catch (err) { error = (err as Error).message }
    busy = false
  }
</script>

<MorePage title="Add a {title}" gap={20} {onclose}>
  {#if role !== 'course'}<p class="note">{branchName(value)}</p>{/if}
  <form onsubmit={add}>
    {#if role === 'course'}<div><label class="field">Course<input id="ap-course" value={course ? `${course[0]} ${course[1]}` : q} oninput={(e) => { course = null; q = e.currentTarget.value; error = '' }} autocomplete="off" placeholder="Code or name" /></label>
      {#each hits as h (h[0])}<div transition:grow><MoreRow title={h[1]} sub={h[0]} plain onclick={() => (course = h)} /></div>{/each}</div>{/if}
    <!-- svelte-ignore a11y_autofocus -->
    <label class="field">Their BITS mail<input id="ap-email" bind:value={typed} oninput={() => (error = '')} type="text" inputmode="email" placeholder="f20260311" autocapitalize="none" autocomplete="off" spellcheck="false" enterkeyhint="done" autofocus={role !== 'course'} /></label>
    {#if who}<div transition:grow><div class="box" role="status"><b>{who.name ? niceName(who.name) : 'Hasn’t signed in yet'}</b><span>{who.name ? what || who.email : `Check the spelling: ${who.email}`}</span></div></div>{/if}
    {#if error}<Notice>{error}</Notice>{/if}
    <div class="group"><h2 class="big">They’ll be able to</h2>{#each CAN[role] as t}<p>{t}</p>{/each}</div>
    <div class="group"><h2 class="big">They won’t see</h2><p>Anyone’s grades or marks. Nobody can, not even the owner</p><p>Who wrote an anonymous review</p></div>
    <div class="end"><p class="note">If they haven’t signed in yet, it starts when they do. This goes in the change log.</p>
      <button class="btn main" disabled={busy}>{who?.name ? `Make ${callName('', who.name)} ${short}` : `Make them ${short}`}</button></div>
  </form>
</MorePage>

<style>
  form { flex: 1; display: flex; flex-direction: column; gap: 20px; }
  .box b { font-size: 1.1875rem; }
  .box span { font-size: 0.9375rem; line-height: 1.3; color: var(--ink-soft); }
</style>
