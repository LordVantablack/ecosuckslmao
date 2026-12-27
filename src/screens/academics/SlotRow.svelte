<script lang="ts">
  import Icon from '../../ui/Icon.svelte'
  /** A course by its name and code, for lists of what a degree or minor needs. */
  let { title, codes, right = '', tick = false }: { title: string; codes: string[]; right?: string; tick?: boolean } = $props()
</script>

<div><p><b>{title}</b><span>{codes.join(' or ')}</span></p>{#if right}<span class="right">{right}{#if tick}<Icon name="check" size={20} weight={2.6} />{/if}</span>{/if}</div>

<style>
  div { flex: none; min-height: 50px; padding: 3px 0; display: flex; align-items: center; justify-content: space-between; gap: var(--s3); border-top: 1px solid var(--line); }
  p { line-height: 1.2; overflow-wrap: anywhere; } b { display: block; font-weight: 700; } p span { display: block; margin-top: 1px; color: var(--ink-soft); font-size: var(--t-note); }
  .right { flex: none; display: flex; align-items: center; gap: var(--s2); color: var(--ink-soft); font-size: var(--t-small); }
</style>
