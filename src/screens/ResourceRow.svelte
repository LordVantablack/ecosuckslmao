<script lang="ts">
  import { hostOf, label, sizeText, spaced, whenOf, KINDS, type Resource } from '../core/resources'
  import { fileUrl } from '../data/remote'
  import { open } from '../data/open.svelte'
  import Icon from '../ui/Icon.svelte'
  /** `codes` shows which courses it's for, where that isn't obvious, by name if `titleOf` is given. */
  let { r, codes = false, brief = false, when = whenOf(r), titleOf = () => '' }: { r: Resource; codes?: boolean; /** only the course and when, for search results */ brief?: boolean; /** leave out the year where a heading has it */ when?: string; titleOf?: (key: string) => string } = $props()
  const kind = $derived(r.title && !['paper', 'handout', 'other'].includes(r.kind) ? KINDS.find((k) => k[0] === r.kind)![1] : '')
  const what = $derived(r.url ? `Link to ${hostOf(r.url)}` : r.pages ? `${r.pages} ${r.pages === 1 ? 'page' : 'pages'}` : sizeText(r.size!))
</script>

<li>
  <a class="press flat" href={fileUrl(r)} target="_blank" rel="noopener noreferrer">
    <b>{label(r)}</b>
    <span class="soft num">{[...(codes || r.courses.length > 1 ? r.courses.map((c) => titleOf(c) || spaced(c)) : []), ...(brief ? [when] : r.url ? [kind, what, when] : [kind, when, what])].filter(Boolean).join(', ')}</span>
  </a>
  <button class={[r.flags && 'flagged']} aria-label="About {label(r)}, {whenOf(r)}" onclick={() => (open.resource = r.id)}>{#if r.flags}Reported{:else}<Icon name="dots" size={22} weight={1.1} />{/if}</button>
</li>

<style>
  li { display: flex; align-items: center; border-top: 1px solid var(--line); }
  a { flex: 1; display: grid; gap: 2px; align-content: center; min-height: 60px; padding: 9px 0; line-height: 1.25; color: inherit; text-decoration: none; overflow-wrap: anywhere; }
  b { font-weight: 600; } .soft { font-size: 0.9375rem; line-height: 1.35; }
  button { flex: none; min-width: 44px; min-height: 44px; margin-inline-end: -12px; display: grid; place-items: center; }
  .flagged { margin: 0; padding: 0 var(--s2); font-size: var(--t-small); text-decoration: underline; }
</style>
