<script lang="ts">
  import Sheet from '../ui/Sheet.svelte'
  let { onclose }: { onclose: () => void } = $props()
</script>

<!-- Every line here is a promise. If something in src/data starts sending more, change that and not this. -->
<Sheet title="Your grades stay with you" {onclose}>
  <p>Your grades, marks, expected grades and CGPA are saved on this device only. We don’t send them to our server, so we can’t see them, store them or share them.</p>
  <p><b>Signing in doesn’t change that.</b> Your account keeps your courses, sections, evals and profile, so other devices can load them, but never how you did in them. Our server refuses anything with a grade or a mark in it.</p>
  <p><b>There’s no copy with us.</b> If you clear this browser’s data or lose your device, your grades go with it. Save a grades file from More to keep them safe or move them.</p>
</Sheet>
