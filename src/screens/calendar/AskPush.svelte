<script lang="ts">
  import { turnOn, type PushState } from '../../data/push'
  import { store } from '../../data/store.svelte'
  import Sheet from '../../ui/Sheet.svelte'
  /** Asked once, after the first eval or reminder is added. */
  let { state: now, onclose }: { state: PushState; onclose: () => void } = $props()
  let busy = $state(false)
  async function on() {
    busy = true
    try { store.say((await turnOn(store.me!.pushKey, store.codes, store.alerts)) === 'on' ? 'Notifications are on' : 'Notifications are blocked. You can allow them in your phone’s settings.') } catch (e) { store.say((e as Error).message) }
    onclose()
  }
</script>

<Sheet title="Want a reminder before it?" {onclose}>
  {#if now === 'install'}
    <p>On an iPhone, notifications work once this app is on your Home Screen. In Safari, tap Share, then Add to Home Screen, and turn them on in More.</p>
    <button class="btn main" onclick={onclose}>OK</button>
  {:else}
    <p>We’ll notify you before evals and reminders, and when a room or time changes.</p>
    <div class="stack"><button class="btn main" disabled={busy} onclick={on}>Turn on notifications</button><button class="btn" onclick={onclose}>Not now</button></div>
  {/if}
  <p class="small soft">You can change this in More.</p>
</Sheet>

<style>.stack { gap: var(--s2); }</style>
