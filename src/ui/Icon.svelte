<script lang="ts" module>
  /** Drawn on a 24 by 24 grid. Add one here rather than in a screen. */
  export const ICONS = {
    home: 'M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z',
    academics: 'M5 20v-6M12 20V9M19 20V4',
    calendar: 'M4 7h16v13H4zM4 11.5h16M8.5 4v4M15.5 4v4',
    materials: 'M6 4h9l4 4v12H6zM14.5 4v4.5H19M9.5 13h6M9.5 16.5h6',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    back: 'M15 5l-7 7 7 7',
    next: 'M9 5l7 7-7 7',
    down: 'M5 9l7 7 7-7',
    close: 'M6 6l12 12M18 6L6 18',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
    search: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5 20 20',
    out: 'M8 16 16 8M9 8h7v7',
    file: 'M6 4h9l4 4v12H6zM14.5 4v4.5H19',
    alert: 'M12 4 22 20H2zM12 10v4M12 17v.01',
  } as const
  export type IconName = keyof typeof ICONS
</script>

<script lang="ts">
  let { name, size = 24, weight = 2 }: { name: IconName; size?: number; weight?: number } = $props()
</script>

<svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={name === 'more' ? weight * 2 : weight} stroke-linecap="round" stroke-linejoin="round"><path d={ICONS[name]} /></svg>

<style>svg { flex: none; display: block; }</style>
