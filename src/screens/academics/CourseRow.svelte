<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { Course } from '../../core/types'
  import Mark from '../../ui/Mark.svelte'
  /** A course in a list: its pattern and name, one quiet line, and one thing on the right. */
  let { course, sub, label, onopen, children }: { course: Course; sub: string; label: string; onopen: () => void; children?: Snippet } = $props()
</script>

<div class="row">
  <button class="flat" aria-label={label} onclick={onopen}><Mark code={course.code} /><span><b>{course.title || course.code}</b><span class="small soft">{sub}</span></span></button>
  {@render children?.()}
</div>

<style>
  .row { flex: none; box-sizing: border-box; min-height: var(--tall, 60px); display: flex; align-items: center; gap: var(--s3); border-top: 1px solid var(--line); }
  button { flex: 1; min-height: 44px; padding: 2px 0; display: flex; align-items: center; gap: var(--s3); text-align: start; }
  span { display: block; line-height: 1.2; } b { display: block; font-weight: 700; overflow-wrap: anywhere; } .small { margin-top: 2px; font-size: var(--t-note); }
</style>
