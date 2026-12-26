<script lang="ts">
  import { one } from '../../core/marks'
  import type { Scheme } from '../../core/scheme'
  /** How a course is marked, one line for each part. */
  let { s, plain = false }: { s: Scheme; /** just the names and weights */ plain?: boolean } = $props()
</script>

<ul class={{ plain }}>{#each s.parts as p (p.id)}
  {@const outs = [...new Set(p.items.map((i) => i.out))]}
  {@const known = p.items.filter((i) => i.average !== null)}
  <li><span>{p.name}{p.best < p.items.length ? `, best ${p.best} of ${p.items.length}` : ''}{#if !plain}<span class="small soft">{outs.length === 1 ? `${p.items.length > 1 ? `${p.items.length}, each out of` : 'Out of'} ${one(outs[0]!)}` : p.items.map((i) => `${i.name} out of ${one(i.out)}`).join(', ')}{known.length ? `. Class average ${known.map((i) => (p.items.length > 1 ? `${one(i.average!)} in ${i.name}` : one(i.average!))).join(', ')}` : ''}</span>{/if}</span><b>{one(p.weight)}%</b></li>
{/each}</ul>

<style>
  ul { margin: 0; padding: var(--s1) var(--s4); list-style: none; background: var(--panel); }
  li { min-height: 52px; padding-block: var(--s2); display: flex; align-items: center; justify-content: space-between; gap: var(--s3); } li + li { border-top: 1px solid var(--line); }
  .plain li { min-height: 47px; padding-block: 0; } .plain li:first-child { min-height: 46px; }
  .small { display: block; font-size: var(--t-note); } b { flex: none; }
</style>
