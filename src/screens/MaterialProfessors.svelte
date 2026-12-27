<script lang="ts">
  import { BRANCHES } from '../core/branches'
  import { teaches, yourCourse, type Professor } from '../core/materials'
  import { browse } from '../data/browse.svelte'
  import { open } from '../data/open.svelte'
  import Mark from '../ui/Mark.svelte'
  import Pick from './Pick.svelte'
  import Row from './Row.svelte'
  let { all, found }: { all: Professor[]; found: Professor[] } = $props()
  const YEARS = [['', 'Any year'], ['1', '1st year'], ['2', '2nd year'], ['3', '3rd year']] as const
  let limit = $state(60)
  $effect(() => { void [browse.q, browse.profBranch, browse.profYear]; limit = 60 })
  const searching = $derived(!!browse.q.trim())
  // Like your courses in Courses, these stay whichever branch is picked. A search keeps its own order, best match first.
  const yours = $derived(searching ? [] : all.filter((p) => yourCourse(p, browse.mine)))
  const rest = $derived(searching ? found : found.filter((p) => !yourCourse(p, browse.mine)))
</script>

{#snippet professor(p: Professor)}
  {@const course = yourCourse(p, browse.mine)}
  <Row name={p.name} sub={teaches(p).join(', ')} onclick={() => (open.professor = p.name)} lead={course ? tile : undefined} />
  {#snippet tile()}<Mark code={course!} />{/snippet}
{/snippet}

{#if !searching}<div class="row"><Pick id="mp-branch" label="Who teach" options={[['', 'All branches'], ...BRANCHES.map((b) => [b[0], b[1]] as const)]} value={browse.profBranch} onpick={(b) => browse.setProfBranch(b)} />{#if browse.profBranch}<Pick id="mp-year" label="Year" options={YEARS} value={browse.profYear} onpick={(y) => browse.setProfYear(y)} />{/if}</div>{/if}
{#if yours.length || rest.length}
  {#if yours.length}<section><h2>Teach your courses</h2><div class="cols">{#each yours as p (p.name)}{@render professor(p)}{/each}</div></section>{/if}
  {#if rest.length}<section class={{ list: !yours.length }}>{#if yours.length}<h2>Everyone else</h2>{/if}<div class="cols">{#each rest.slice(0, limit) as p (p.name)}{@render professor(p)}{/each}</div></section>{/if}
  {#if rest.length > limit}<div><button class="btn" onclick={() => (limit += 60)}>Show more</button></div>{/if}
{:else}<p class="soft none" role="status">No professor matches that.</p>{/if}

<style>
  h2 { min-height: 44px; display: flex; align-items: center; font-size: var(--t-body); }
  section { padding-top: var(--s2); } section + section, .list { padding-top: var(--s3); }
  .none { padding-block: var(--s5); }
  @media (min-width: 900px) { .cols { display: grid; grid-template-columns: 1fr 1fr; column-gap: var(--s6); } }
</style>
