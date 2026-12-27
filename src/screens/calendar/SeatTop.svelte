<script lang="ts">
  let { title, sub }: { title: string; sub: string } = $props()
</script>

<header><h1>{title}</h1><p class="soft">{sub}</p></header>

<style>
  /* Beside the arrow, with a second line under it. */
  header { margin: -47px 0 14px 40px; line-height: 1.2; } h1 { font-size: 1.5rem; line-height: 1.2; } p { margin-top: 3px; font-size: 1rem; }
</style>
