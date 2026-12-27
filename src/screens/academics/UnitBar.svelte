<script lang="ts">
  /** Units done, being taken now, and left, in one bar. `keyed` says what each part is under it. */
  let { need, done, now, tall = false, keyed = false }: { need: number; done: number; now: number; tall?: boolean; keyed?: boolean } = $props()
  const share = (n: number) => `${need ? (n / need) * 100 : 0}%`
</script>

<span class={['bar', { tall }]} aria-hidden="true"><i class="done" style:width={share(done)}></i><i class={{ now: true, some: now > 0 }} style:left={share(done)} style:width={share(now)}></i></span>
{#if keyed}<span class="key"><span><i class="done"></i>{done} done</span>{#if now}<span><i class="some"></i>{now} this semester</span>{/if}<span><i class="left"></i>{Math.max(0, need - done - now)} left</span></span>{/if}

<style>
  .bar { position: relative; display: block; height: 8px; background: var(--panel-strong); } .tall { height: 16px; }
  .bar i { position: absolute; inset-block: 0; left: 0; transition: width var(--move), left var(--move); }
  i.done { background: var(--ink); } i.some { background: var(--bg); border: 2px solid var(--ink); }
  .key { margin-top: var(--s2); display: flex; justify-content: space-between; gap: var(--s2); color: var(--ink-soft); font-size: var(--t-note); }
  .key span { display: flex; align-items: center; gap: 6px; } .key i { flex: none; width: 14px; height: 10px; } .left { background: var(--panel-strong); }
</style>
