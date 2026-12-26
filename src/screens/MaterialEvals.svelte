<script lang="ts">
  import { BRANCHES } from '../core/branches'
  import { codeKey } from '../core/cgpa'
  import { EVAL_KINDS, type Eval, type EvalKind } from '../core/evals'
  import { evalGroups } from '../core/materials'
  import { browse } from '../data/browse.svelte'
  import EvalForm from './EvalForm.svelte'
  import EvalRow from './EvalRow.svelte'
  import EvalSheet from './EvalSheet.svelte'
  import Pick from './Pick.svelte'
  /** What's still to come, already searched and narrowed. */
  let { found, titleOf }: { found: Eval[]; titleOf: (key: string) => string } = $props()

  let limit = $state(40)
  $effect(() => { void [browse.q, browse.evalsOf, browse.evalKind]; limit = 40 })
  const groups = $derived(evalGroups(found).reduce<{ left: number; out: ReturnType<typeof evalGroups> }>(({ left, out }, g) => ({ left: left - g.evals.length, out: left > 0 ? [...out, { ...g, evals: g.evals.slice(0, left) }] : out }), { left: limit, out: [] }).out)
  let looking = $state<string | null>(null)
  let editing = $state.raw<Eval | null>(null)
  const current = $derived(found.find((e) => e.id === looking))
  /** 'Quiz 2' after a course's name is 'quiz 2', but 'OS lab' stays. */
  const after = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s)
  const KINDS = EVAL_KINDS.filter((k) => k !== 'Reminder')
</script>

<div class="row">
  <Pick id="me-whose" label="Whose courses" plain="all" options={[['mine', 'My courses'], ['all', 'All courses'], ...BRANCHES.map((b) => [b[0], b[1]] as const)]} value={browse.q.trim() && browse.evalsOf === 'mine' ? 'all' : browse.evalsOf} onpick={(v) => (browse.evalsOf = v)} />
  <Pick id="me-kind" label="Type" options={[['', 'Any type'], ...KINDS.map((k) => [k, k] as const)]} value={browse.evalKind} onpick={(k) => (browse.evalKind = k as EvalKind | '')} />
</div>
{#each groups as g (g.name)}
  <section><h2>{g.name}</h2>{#each g.evals as e (e.id)}<EvalRow {e} name="{titleOf(codeKey(e.code)) || e.code} {after(e.title || e.kind)}" onclick={() => (looking = e.id)} />{/each}</section>
{:else}<p class="soft none" role="status">{browse.q.trim() || browse.evalKind ? 'No coming evals match that.' : 'No evals coming up.'}</p>{/each}
{#if found.length > limit}<div><button class="btn" onclick={() => (limit += 40)}>Show more</button></div>{/if}

{#if current}<EvalSheet e={current} onclose={() => (looking = null)} onedit={(e) => { looking = null; editing = e }} />{/if}
{#if editing}<EvalForm e={editing} onclose={() => (editing = null)} />{/if}

<style>
  section { max-width: 720px; padding-top: var(--s2); }
  h2 { min-height: 44px; display: flex; align-items: center; font-size: var(--t-body); }
  .none { padding-block: var(--s5); }
</style>
