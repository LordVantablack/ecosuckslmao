<script lang="ts" module>
  /** Drawn on a 24 by 24 grid. Add one here rather than in a screen. */
  export const ICONS = {
    home: 'M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z',
    academics: 'M5 20v-6M12 20V9M19 20V4',
    calendar: 'M4 7h16v13H4zM4 11.5h16M8.5 4v4M15.5 4v4',
    materials: 'M6 4h9l4 4v12H6zM14.5 4v4.5H19M9.5 13h6M9.5 16.5h6',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    back: 'M15 5l-7 7 7 7',
    arrow: 'M19 12H5M11 6l-6 6 6 6',
    next: 'M9 5l7 7-7 7',
    down: 'M6 9.5l6 6 6-6',
    drop: 'M7 10l5 5 5-5',
    dots: 'M12 5h.01M12 12h.01M12 19h.01',
    close: 'M6 6l12 12M18 6L6 18',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    tick: 'M4 12.5l5.5 5.5L20 7',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
    search: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5 20 20',
    seat: 'M7 4v9h10M7 13v7M17 13v7M7 16.5h10',
    doc: 'M7 3h7l5 5v13H7zM14 3v5h5',
    photo: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01',
    link: 'M10 14l4-4M9 8l2.5-2.5a4 4 0 0 1 6 6L15 14M9 10l-2.5 2.5a4 4 0 0 0 6 6L15 16',
    flag: 'M6 21V4h12l-3 4.5L18 13H6',
    clock: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 7v5l3.5 2',
    pin: 'M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12zM12 7a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
    book: 'M5 4h14v16H5zM9 9h6M9 13h6',
    out: 'M8 16 16 8M9 8h7v7',
    file: 'M6 4h9l4 4v12H6zM14.5 4v4.5H19',
    offline: 'M3 3l18 18M8.5 8.2A9.6 9.6 0 0 0 5 10.5M2 7.4A14 14 0 0 1 5 5.4M12 5c3.8 0 7.3 1.4 10 3.6M16 11.5c1.1.5 2.1 1.2 3 2M9 15.5a5 5 0 0 1 5.5-.6M12 19h.01',
    upload: 'M12 19V6M6.5 11 12 5.5l5.5 5.5',
    alert: 'M12 4 22 20H2zM12 10v4M12 17v.01',
    warn: 'M12 3 2.5 20h19zM12 10v4.5M12 17.3v.1',
  } as const
  export type IconName = keyof typeof ICONS
</script>

<script lang="ts">
  let { name, size = 24, weight = 2 }: { name: IconName; size?: number; weight?: number } = $props()
</script>

<svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={name === 'more' ? 4 : name === 'dots' ? weight * 2 : weight} stroke-linecap="round" stroke-linejoin="round"><path d={ICONS[name]} /></svg>

<style>svg { flex: none; display: block; }</style>
