<script lang="ts">
  import credits from '../data/credits.txt?raw'
  import Icon from '../ui/Icon.svelte'
  import MorePage from './MorePage.svelte'
  import MoreRow from './MoreRow.svelte'
  /** Who made the app, and whose work it uses. The notices themselves are in credits.txt and have to stay. */
  let { onclose }: { onclose: () => void } = $props()
  const DATA = [
    ['Pointer', 'Siddharth Mishra. Some course names and units', 'e-iotapi/Pointer'],
    ['Tabulr', 'Aryan Dalmia. Courses and class timings', 'RCR0101/tabulr'],
    ['ChronoFactorem', 'CRUx. Courses and class timings', 'crux-bphc/chronofactorem-rewrite'],
    ['BITS Goa Timetable Generator', 'Its contributors. Courses and class timings', 'Aditya-00786/timetable-generator-bits-goa-data'],
  ] as const
  const TOOLS = [
    ['PDF.js', 'Mozilla. Reads PDFs', 'mozilla/pdf.js'],
    ['Gabarito', 'The Gabarito Project Authors. The font', 'naipefoundry/gabarito'],
  ] as const
</script>

{#snippet list(title: string, l: readonly (readonly [string, string, string])[])}
  <div class="names"><h2>{title}</h2><ul>{#each l as [name, what, repo] (repo)}
    <li><MoreRow title={name} sub={what}>{#snippet end()}<a class="act" href="https://github.com/{repo}" target="_blank" rel="noreferrer" aria-label="Open {name}"><Icon name="out" size={18} weight={2.2} /></a>{/snippet}</MoreRow></li>
  {/each}</ul></div>
{/snippet}

<MorePage title="Credits" gap={24} {onclose}>
  <div class="by"><p>Made by</p><h2>LordVantablack</h2><p class="num">2024B3A71053G</p></div>
  <p>It’s for students at BITS Goa, and isn’t run by the institute. <a href="https://github.com/LordVantablack/ecosuckslmao" target="_blank" rel="noreferrer">The code is open to read.</a> You can use it and change it, but not sell it.</p>
  {@render list('Course and timetable data', DATA)}
  {@render list('Also in the app', TOOLS)}
  <div>
    {#if !__PREVIEW__}<a class="line" href="/privacy" target="_blank">Privacy<Icon name="out" size={18} weight={2.2} /></a>{/if}
    <details><summary class="line">Full licences<Icon name="down" size={18} /></summary><pre class="small">{credits}</pre></details>
  </div>
</MorePage>

<style>
  .by { display: grid; gap: 4px; color: var(--ink-soft); }
  .by h2 { font-size: var(--t-main); line-height: 1.1; color: var(--ink); overflow-wrap: anywhere; }
  p a { color: inherit; }
  .act { padding: 0; display: grid; place-items: center end; color: inherit; }
  .line { min-height: 52px; display: flex; align-items: center; justify-content: space-between; color: var(--ink); font-size: var(--t-body); font-weight: 600; text-decoration: none; cursor: pointer; }
  summary :global(svg) { transition: rotate var(--move); }
  [open] > summary :global(svg) { rotate: 180deg; }
  pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font-family: inherit; color: var(--ink-soft); }
</style>
