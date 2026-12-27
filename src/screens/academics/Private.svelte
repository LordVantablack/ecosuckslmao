<script lang="ts">
  import Icon from '../../ui/Icon.svelte'
  import PrivacySheet from '../PrivacySheet.svelte'
  /** The line at the bottom of every page with grades. */
  let open = $state(false)
</script>

<button class="flat" onclick={() => (open = true)}><Icon name="lock" size={16} />Your grades aren’t saved by us</button>
{#if open}<PrivacySheet onclose={() => (open = false)} />{/if}

<style>
  button { position: sticky; bottom: 0; flex: none; width: 100%; height: 44px; margin-top: auto; padding: 0; display: flex; align-items: center; justify-content: center; gap: 7px; background: var(--bg); color: var(--ink-soft); font-size: var(--t-note); }
</style>
