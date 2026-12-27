<script lang="ts">
  import { codeKey } from '../core/cgpa'
  import { ticked, usualOptions, type Option } from '../core/setup'
  import { loadCatalog, type Entry } from '../data/catalog'
  import { open } from '../data/open.svelte'
  import { store } from '../data/store.svelte'
  import Page from '../ui/Page.svelte'
  import SetupCourses from './SetupCourses.svelte'
  /** The same ticked list as in setup, for each semester after the first. */
  let { sem, onclose }: { sem: string; onclose: () => void } = $props()
  const p = store.profile, old = store.sem
  let options = $state.raw<Option[]>([]), added = $state.raw<Option[]>([]), all = $state.raw<Entry[]>([])
  let ready = $state(false)
  loadCatalog().then((l) => {
    const taken = new Set(store.courses.map((c) => codeKey(c.code)))
    all = l
    // svelte-ignore state_referenced_locally
    options = usualOptions(p.be, p.msc, sem, l, (c) => taken.has(codeKey(c)))
  }, () => {}).finally(() => (ready = true))
  async function done(choose: boolean) {
    await store.startSem(sem, ticked(options, added))
    store.say(`You’re in ${sem} now`)
    onclose()
    open.sections = choose
    // Sends the new list to the account, and points notifications at the new courses.
    store.pull().catch(() => {})
  }
</script>

<Page title="Your courses in {sem}" {onclose}>
  {#if store.courses.some((c) => c.sem === old)}<p class="soft">{old} stays in Academics with its grades and marks. You can still fill in the last ones there.</p>{/if}
  {#if ready}<div class="list"><SetupCourses bind:options bind:added {all} you={{ ...p, id: p.bitsId, typing: false }} {sem} none="No courses this semester" done="Save and go to Home" onnext={done} /></div>{/if}
</Page>

<style>
  .list { margin: 0 calc(-1 * var(--s5)) calc(-1 * var(--s6)); }
</style>
