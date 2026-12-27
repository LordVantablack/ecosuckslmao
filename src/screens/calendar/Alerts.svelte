<script lang="ts">
  import { OWN_ALERTS } from '../../core/evals'
  import { grow } from '../../ui/motion'
  /** When to be reminded. The usual ones first, and the rest behind Other. */
  let { chosen, own = true, personal = false, plain = false, onpick, note = '' }: { /** inside something that already says what it is */ plain?: boolean; /** a reminder, which is usually wanted at the time */ personal?: boolean; chosen: number[]; /** "At the time" is only for your own */ own?: boolean; onpick: (l: number[]) => void; note?: string } = $props()
  const all = $derived((personal ? OWN_ALERTS.toReversed() : OWN_ALERTS).filter(([m]) => own || m))
  const usual = $derived(personal ? [0, 60] : [1440, 60])
  let more = $state(false)
  const words = (m: number, t: string) => (m ? `${t} before` : t)
  const flip = (m: number) => onpick(chosen.includes(m) ? chosen.filter((x) => x !== m) : [...chosen, m])
</script>

<fieldset><legend class={{ plain }}>Remind me</legend>
  <div class="chips">
    {#each all.filter(([m]) => usual.includes(m) || chosen.includes(m)) as [m, t] (m)}<button type="button" class="btn" aria-pressed={chosen.includes(m)} onclick={() => flip(m)}>{words(m, t)}</button>{/each}
    {#if !more}<button type="button" class="btn" aria-pressed="false" onclick={() => (more = true)}>Other</button>{/if}
  </div>
  {#if more}<div class="chips" transition:grow>{#each all.filter(([m]) => !usual.includes(m) && !chosen.includes(m)) as [m, t] (m)}<button type="button" class="btn" aria-pressed="false" onclick={() => flip(m)}>{words(m, t)}</button>{/each}</div>{/if}
  {#if note}<p class="small soft">{note}</p>{/if}
</fieldset>

<style>
  .plain { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  fieldset { border: 0; margin: 0; padding: 0; display: grid; gap: 6px; } legend { padding: 0 0 var(--s2); line-height: 1.2; font-size: 0.9375rem; font-weight: 700; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; } .btn { min-height: 46px; padding: 6px 14px; font-size: 1rem; line-height: 1.2; } [aria-pressed='false'] { font-weight: 600; }
</style>
