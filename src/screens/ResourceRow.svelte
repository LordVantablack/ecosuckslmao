<script lang="ts">
  import { hostOf, label, sizeText, spaced, whenOf, type Resource } from '../core/resources'
  import { fileUrl } from '../data/remote'
  import { open } from '../data/open.svelte'
  /** `codes` shows which courses it's for, where that isn't obvious. */
  let { r, codes = false }: { r: Resource; codes?: boolean } = $props()
</script>

<li>
  <a href={fileUrl(r)} target="_blank" rel="noopener noreferrer">
    <span class="name">{label(r)}</span>
    <span class="small soft num">{#if codes || r.courses.length > 1}{r.courses.map(spaced).join(', ') + ' · '}{/if}{whenOf(r)} · {r.url ? hostOf(r.url) : `${r.pages ? `${r.pages} ${r.pages === 1 ? 'page' : 'pages'}, ` : ''}${sizeText(r.size!)}`}</span>
  </a>
  <button class="btn" aria-label="About {label(r)}, {whenOf(r)}" onclick={() => (open.resource = r.id)}>{r.flags ? 'Reported' : 'About'}</button>
</li>

<style>
  li { display: flex; align-items: center; gap: var(--s3); border-bottom: 1px solid var(--line); }
  a { flex: 1; display: grid; align-content: center; min-height: 64px; padding: var(--s2) 0; color: inherit; text-decoration: none; overflow-wrap: anywhere; }
  .name { font-weight: 600; }
  .btn { flex: none; font-size: var(--t-small); font-weight: 400; background: none; padding: 0 var(--s2); color: var(--ink-soft); text-decoration: underline; }
</style>
