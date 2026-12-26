<script lang="ts">
  import { prefersReducedMotion } from 'svelte/motion'
  import { CAT, DOG, STRIDE, blend, draw, walk, type Pose } from './animal'
  /** A cat that wanders along the ground, sits, naps and moves on, and a dog that's mostly asleep. Tap either one. */
  let width = $state(0)
  const size = $derived(width > 700 ? 1.6 : 1.25)

  type Act = { do: 'walk'; to: number } | { do: 'sit' | 'sleep' | 'stretch' | 'away'; for: number }
  // Places are fractions of the width.
  const DAY: Act[] = [
    { do: 'walk', to: 0.18 }, { do: 'sit', for: 4.2 }, { do: 'walk', to: 0.42 }, { do: 'sleep', for: 11 }, { do: 'stretch', for: 1.5 },
    { do: 'walk', to: 1.25 }, { do: 'away', for: 2.5 },
  ]
  const SPEED = 40, DOG_AT = 0.8
  const ease = (t: number) => t * t * (3 - 2 * t)
  /** Moves a value towards another without a jump, about `per` seconds to get there. */
  const near = (a: number, b: number, dt: number, per: number) => a + (b - a) * (1 - Math.exp((-3 * dt) / per))

  let x = $state(0), cat = $state.raw(draw(CAT.sit)), dog = $state.raw(draw(DOG.sleep, true))
  const dogX = $derived(width * DOG_AT)

  $effect(() => {
    if (!width) return
    if (prefersReducedMotion.current) { x = width * 0.36; cat = draw(CAT.sleep); dog = draw(DOG.sleep, true); return }
    return live(width, size)
  })
  /** Who was just tapped, until the next frame deals with it. */
  let tapped: '' | 'cat' | 'dog' = ''
  function live(w: number, k: number) {
    let at = -0.12 * w, i = 0, spent = 0, clock = 0, last = 0, phase = 0, pace = 0, frame = 0
    let from: Pose = walk(0, 0), now: Pose = from, still = 1
    /** Seconds left of sitting down because of a tap, and of the dog looking up because of one. */
    let pause = 0, awake = 0, up = 0
    const settle = () => { from = now; still = 0 }
    const next = () => { i = (i + 1) % DAY.length; spent = 0; settle() }
    function step(t: number) {
      // Nobody can see them until the opening has gone, so they wait.
      if (document.getElementById('opening')) return void (frame = requestAnimationFrame(step))
      const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016)
      last = t; clock += dt; spent += dt
      if (tapped === 'dog') awake = 2.4
      // A walking cat sits down, and one that's sitting or asleep gets up and moves on.
      if (tapped === 'cat') { if (DAY[i]!.do === 'walk' && !pause) { pause = 2.6; settle() } else if (pause) pause = 0.01; else next() }
      tapped = ''
      if (pause && (pause = Math.max(0, pause - dt)) === 0) settle()
      awake = Math.max(0, awake - dt)
      const act = DAY[i]!, resting = pause > 0

      const going = act.do === 'walk' && !resting
      const left = act.do === 'walk' ? act.to * w - at : 0
      pace = near(pace, going ? Math.min(1, Math.max(0.25, left / 24)) : 0, dt, 0.35)
      still = Math.min(1, still + dt / (act.do === 'stretch' ? 0.5 : 0.75))
      if (act.do === 'walk') {
        at += SPEED * k * pace * dt; phase += (SPEED * pace * dt) / STRIDE
        if (left < 1) next()
      } else if (spent > act.for) {
        if (act.do === 'away') at = -0.2 * w
        next()
      }
      const goal: Pose = resting ? CAT.sit : act.do === 'walk' || act.do === 'away' ? walk(phase, pace) : CAT[act.do]
      now = still < 1 ? blend(from, goal, ease(still)) : structuredClone(goal)
      const calm = structuredClone(now) as Pose
      if (act.do === 'sit' || resting) {
        // Looks about, blinks, and flicks the end of its tail.
        calm.head[0] += Math.sin(clock * 0.9) * 0.8 * still
        calm.tilt += Math.sin(clock * 0.9) * 0.1 * still
        calm.tail[2][1] -= Math.max(0, Math.sin(clock * 2.6)) * 6 * still
      }
      if (act.do !== 'sleep' && clock % 3.7 < 0.13) calm.eye = 0
      cat = draw(calm, false, act.do === 'sleep' ? still * (0.5 + 0.5 * Math.sin(clock * 1.9)) : 0)
      x = at

      // The dog lifts its head when the cat comes past.
      const looking = awake > 0 || (act.do === 'walk' && Math.abs(at - w * DOG_AT) < 62 * k)
      up = near(up, looking ? 1 : 0, dt, looking ? 0.6 : 1.1)
      const d = blend<Pose>(DOG.sleep, DOG.look, up)
      if (awake) d.tail[2][1] -= (0.5 + 0.5 * Math.sin(clock * 17)) * 9 * up
      if (up > 0.6 && clock % 2.9 < 0.13) d.eye = 0
      dog = draw(d, true, (1 - up) * (0.5 + 0.5 * Math.sin(clock * 1.5)))
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }
</script>

<svg bind:clientWidth={width} aria-hidden="true" data-after-library>
  {#each [{ d: dog, at: dogX, who: 'dog' as const }, { d: cat, at: x, who: 'cat' as const }] as { d, at, who } (who)}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <g style:transform="translate({at}px, 130px) scale({size})" onclick={() => (tapped = who)}>
      <path class="body" d={d.body} /><path class="marks" d={d.marks} /><path class="eye" d={d.eye} />
    </g>
  {/each}
</svg>

<style>
  svg { position: absolute; inset: auto 0 0; width: 100%; height: 130px; overflow: hidden; pointer-events: none; }
  g { pointer-events: auto; cursor: pointer; }
  .body { fill: var(--ink); stroke: var(--bg); stroke-width: 4; stroke-linejoin: round; paint-order: stroke; }
  .marks { fill: none; stroke: var(--bg); stroke-width: 1.3; stroke-linecap: round; stroke-linejoin: round; }
  .eye { fill: var(--bg); }
</style>
