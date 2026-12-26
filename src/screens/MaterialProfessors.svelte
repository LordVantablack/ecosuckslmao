<script lang="ts">
  import { BRANCHES } from '../core/branches'
  import { teaches, type Professor } from '../core/materials'
  import { browse } from '../data/browse.svelte'
  import { open } from '../data/open.svelte'
  import Pick from './Pick.svelte'
  import Row from './Row.svelte'
  let { found }: { found: Professor[] } = $props()
  let limit = $state(60)
  $effect(() => { void [browse.q, browse.profBranch]; limit = 60 })
</script>

{#if !browse.q.trim()}<div class="row"><Pick id="mp-branch" label="Who teach" options={[['', 'All branches'], ...BRANCHES.map((b) => [b[0], b[1]] as const)]} value={browse.profBranch} onpick={(b) => browse.setProfBranch(b)} /></div>{/if}
{#if found.length}
  <div class="cols">{#each found.slice(0, limit) as p (p.name)}<Row name={p.name} sub={teaches(p).join(', ')} onclick={() => (open.professor = p.name)} />{/each}</div>
  {#if found.length > limit}<div><button class="btn" onclick={() => (limit += 60)}>Show more</button></div>{/if}
{:else}<p class="soft none" role="status">No professor matches that.</p>{/if}

<style>
  .none { padding-block: var(--s5); }
  @media (min-width: 900px) { .cols { display: grid; grid-template-columns: 1fr 1fr; column-gap: var(--s6); } }
</style>
