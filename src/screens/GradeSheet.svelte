<script lang="ts">
  import { LETTERS, OTHER, POINTS } from '../core/grades'
  import type { Course, Grade } from '../core/types'
  import { store } from '../data/store.svelte'
  import Sheet from '../ui/Sheet.svelte'
  let { course, onclose }: { course: Course; onclose: () => void } = $props()
  function pick(g: Grade | null) { store.setGrade(course, g); onclose() }
</script>

<Sheet title={course.code || course.title} {onclose}>
  {#if course.code && course.title}<p class="soft">{course.title}</p>{/if}
  <div class="grid">
    {#each LETTERS as g}
      <button class={["g", course.grade === g && "on"]} aria-pressed={course.grade === g} aria-label="{g}, {POINTS[g]} points" onclick={() => pick(g)}>
        <b>{g.replace('-', '−')}</b><span class="small num">{POINTS[g]}</span>
      </button>
    {/each}
  </div>
  <p class="small soft">These don't count towards your CGPA:</p>
  <div class="others">
    {#each OTHER as o}
      <button class={["btn", course.grade === o.grade && "on"]} aria-pressed={course.grade === o.grade} aria-label="{o.grade}, {o.label}" title={o.label} onclick={() => pick(o.grade)}>{o.grade}</button>
    {/each}
  </div>
  {#if course.grade}<button class="btn" onclick={() => pick(null)}>Clear grade</button>{/if}
</Sheet>

<style>
  .grid, .others { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--s2); }
  .g { min-height: 68px; border-radius: var(--r2); background: var(--panel); display: grid; place-content: center; text-align: center; }
  .g b { font-size: 1.5rem; line-height: 1.1; }
  .g:active { background: var(--panel-strong); }
  .on { background: var(--accent); color: var(--on-accent); }
</style>
