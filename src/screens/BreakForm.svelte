<script lang="ts">
  import type { OwnBreak, SharedBreak } from '../core/breaks'
  import Page from '../ui/Page.svelte'
  import BreakFields from './calendar/BreakFields.svelte'
  /** Adds or changes days with no classes. `everyone` is for the owner. */
  let { b, everyone = false, onclose }: { b: OwnBreak | SharedBreak | null; everyone?: boolean; onclose: () => void } = $props()
</script>

<Page title={b ? 'Change the days' : 'Days with no classes'} icon="close" kind="quiet" {onclose} --row="64px" --arrow="48px" --row-title="1.375rem"><BreakFields {b} {everyone} {onclose} /></Page>
