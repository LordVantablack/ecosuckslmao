<script lang="ts">
  import { nav } from '../data/nav.svelte'
  import Tray from '../ui/Tray.svelte'
  import Planner from './Planner.svelte'
  import Semester from './Semester.svelte'
  let part = $state<'cgpa' | 'target'>('cgpa')
</script>

<!-- A laptop has room for both at once. -->
<div class="academics" data-part={part}>
  <div class="parts"><Tray label="Academics" options={[['cgpa', 'CGPA'], ['target', 'Target']]} value={part} onpick={(p) => { part = p; scrollTo(0, 0) }} /></div>
  <div class="cgpa"><Semester onevals={() => nav.go('calendar')} /></div>
  <div class="target"><Planner /></div>
</div>

<style>
  .parts { padding-top: var(--s3); }
  [data-part='cgpa'] .target, [data-part='target'] .cgpa { display: none; }
  @media (min-width: 900px) {
    .academics { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 0 64px; }
    .parts { display: none; }
    .academics > :is(.cgpa, .target) { display: block; }
  }
</style>
