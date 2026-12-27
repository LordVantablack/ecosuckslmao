<script lang="ts">
  import type { Snippet } from 'svelte'
  import { layer } from './layer'
  import { open } from './motion'
  import Icon from './Icon.svelte'
  import Nav from './Nav.svelte'
  import Toast, { raise } from './Toast.svelte'
  /**
   * A whole screen on top of the current one. Its arrow, the phone's back button and a back swipe all close it.
   *
   * The title sits beside the arrow. With `above`, that small text does, and the title is a heading under it.
   * With `back`, the arrow says where it goes, and the title is under it, with `under` as a soft line below.
   */
  let { title, above = '', small = false, heading = true, back = '', under = '', icon = 'back', bare = false, kind, nav = false, onclose, end, head, foot, children }: {
    title: string
    above?: string
    /** A 28px heading under `above`, rather than 36px. */
    small?: boolean
    /** False leaves out the heading under `above`, for a screen that has its own. */
    heading?: boolean
    back?: string
    under?: string
    icon?: 'back' | 'arrow' | 'close'
    /** Leaves the title out of the top row, for a `head` that draws it. */
    bare?: boolean
    /** Colours the top. `quiet` is grey. */
    kind?: 'class' | 'eval' | 'reminder' | 'quiet'
    /** Keeps the bottom bar, still, while the page slides. */
    nav?: boolean
    onclose: () => void
    /** At the end of the top row, like Edit. */
    end?: Snippet
    /** Under the top row, inside its colour. It stays while the rest scrolls. */
    head?: Snippet
    /** Pinned to the bottom, like one main button. */
    foot?: Snippet
    children: Snippet
  } = $props()
  // svelte-ignore state_referenced_locally
  const plain = !kind || kind === 'quiet'
</script>

<dialog class={{ nav }} aria-label={title} {@attach layer(() => onclose())}>
  <div class="panel" in:open|global={plain} out:open|global={plain}>
    <div class={['top', kind, back && 'named']}>
      <div class={['row wide', { arrow: icon === 'arrow' }]}>
        {#if back}<button class="back" onclick={onclose}><Icon name={icon} size={22} />{back}</button>
        {:else}<button class="icon" aria-label={icon === 'close' ? 'Close' : 'Back'} onclick={onclose}><Icon name={icon} size={icon === 'arrow' ? 22 : 24} weight={2.2} /></button>{#if above}<p>{above}</p>{:else if !bare}<h1>{title}</h1>{/if}{/if}
        {#if end}<div class="end">{@render end()}</div>{/if}
      </div>
      {#if back}<div class="wide"><h1 class="big">{title}</h1>{#if under}<p class="soft under">{under}</p>{/if}</div>{/if}
      {#if head}<div class="wide">{@render head()}</div>{/if}
    </div>
    <div class="body">
      <div class="in wide">
        {#if above && !back && heading}<h1 class={['big', { small }]}>{title}</h1>{/if}
        {@render children()}
      </div>
    </div>
    {#if foot}<div class={['foot', back && 'line']} {@attach raise()}><div class="wide">{@render foot()}</div></div>{/if}
  </div>
  {#if nav}<Nav />{/if}
  <Toast low={!nav} />
</dialog>

<style>
  dialog { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: none; color: var(--ink); overflow: hidden; outline: 0; }
  dialog::backdrop { background: none; }
  .panel { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--bg); }
  .nav > .panel { inset: 0 0 var(--nav) var(--side); }
  .wide { width: 100%; max-width: 660px; margin-inline: auto; padding-inline: var(--s5); }
  .top { flex: none; padding-top: env(safe-area-inset-top); transition: background-color var(--quick), color var(--quick); }
  .quiet { background: var(--panel); }
  .top:is(.class, .eval, .reminder, .quiet) { --tray: var(--bg); padding-bottom: var(--s4); }
  .row { height: var(--row, 60px); padding-inline: var(--s2) var(--s5); display: flex; flex-wrap: nowrap; align-items: center; gap: var(--s1); }
  .named { padding-bottom: var(--s3); }
  .named .row { height: 54px; padding-top: 10px; }
  .named .big { margin-top: var(--s2); font-size: 2rem; }
  .big.small { font-size: var(--t-main); line-height: 1.1; letter-spacing: 0; }
  .row.arrow { padding-inline-start: 10px; }
  .icon { width: var(--arrow, 44px); height: 44px; }
  .row :is(h1, p) { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .row h1 { font-size: var(--row-title, var(--t-title)); line-height: normal; }
  .row p { font-weight: 600; }
  .back { flex: none; min-height: 44px; margin-inline-start: 12px; padding: 0; display: flex; align-items: center; gap: 6px; font-size: var(--t-button); font-weight: 700; }
  .end { flex: none; margin-inline-start: auto; }
  .body { flex: 1; min-height: 0; overflow: hidden auto; overscroll-behavior: contain; }
  .in { padding-block: 0 calc(var(--s5) + env(safe-area-inset-bottom)); display: grid; align-content: start; gap: var(--gap-in, var(--s5)); }
  /* A form with its own button at the bottom fills the page, so the button stays there. */
  .in:has(> :global(.fill)) { min-height: 100%; align-content: stretch; }
  .big { margin-top: 4px; font-size: 2.25rem; line-height: 1.05; letter-spacing: -0.015em; overflow-wrap: anywhere; }
  .under { margin-top: var(--s2); font-size: var(--t-button); line-height: 1.35; }
  .foot { flex: none; padding-block: var(--s3) calc(var(--s5) + env(safe-area-inset-bottom)); }
  .line { border-top: 1px solid var(--line); }
  .nav > .panel > :is(.foot, .body > .in) { padding-bottom: var(--s5); }
  /* on a laptop, on the same left edge as the place behind it (App.svelte's main) */
  @media (min-width: 900px) { .nav .wide { margin-inline-start: max(40px - var(--s5), (100% - 1080px) / 2 - var(--s5)); } }
</style>
