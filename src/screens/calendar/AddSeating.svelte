<script lang="ts">
  import { safeUrl } from '../../core/evals'
  import type { Seating } from '../../core/seating'
  import { prepare } from '../../data/files'
  import { addSeating, RemoteError, seatingOf } from '../../data/remote'
  import { store } from '../../data/store.svelte'
  import Icon from '../../ui/Icon.svelte'
  import Page from '../../ui/Page.svelte'
  import { grow } from '../../ui/motion'
  import Form from './Form.svelte'
  import SeatTop from './SeatTop.svelte'
  /** One seating plan for everyone in the exam: a PDF, a photo or a link. */
  let { of, name, course, onadd, onclose }: { of: string; name: string; course: string; /** the list with theirs in it */ onadd: (l: Seating[]) => void; onclose: () => void } = $props()

  const KINDS = [['pdf', 'PDF', 'doc', '.pdf,application/pdf'], ['photo', 'Photo', 'photo', 'image/*'], ['link', 'Link', 'link', '']] as const
  let kind = $state<'pdf' | 'photo' | 'link' | null>(null)
  let file = $state.raw<{ name: string; blob: Blob } | null>(null)
  let link = $state('')
  let rooms = $state('')
  let error = $state('')
  let busy = $state(false)
  const size = (n: number) => (n < 1e6 ? `${Math.max(1, Math.round(n / 1000))} KB` : `${(n / 1e6).toFixed(1)} MB`)

  async function choose(k: 'pdf' | 'photo', el: HTMLInputElement) {
    const f = el.files?.[0]
    el.value = ''
    if (!f) return
    error = ''
    try { file = await prepare(f); kind = k } catch (e) { error = (e as Error).message }
  }
  async function save() {
    error = ''
    const url = kind === 'link' ? safeUrl(link) : ''
    if (kind === 'link' ? !url : !file) return void (error = kind === 'link' ? 'That link doesn’t look right. Paste the full web address.' : 'Choose a PDF, a photo or a link.')
    busy = true
    const said = rooms.trim() || (kind === 'link' ? 'Seating plan' : file!.name)
    try {
      await addSeating(of, said, kind === 'link' ? new Blob([url!], { type: 'text/uri-list' }) : file!.blob)
      store.say('Added for everyone')
      onadd(await seatingOf(of))
    } catch (e) {
      const there = e instanceof RemoteError && e.status === 409 ? await seatingOf(of).catch(() => null) : null
      if (there?.length) { store.say((e as Error).message); onadd(there) } else error = (e as Error).message
    }
    busy = false
  }
</script>

<Page title="Add a seating plan" bare {onclose} --row="64px" --arrow="48px">
  {#snippet head()}<SeatTop title="Add a seating plan" sub={name} />{/snippet}
  <Form {save} {error} {busy} note="Everyone taking {course} will see it." button="Add for everyone">
    <div class="kinds" role="group" aria-label="What kind?">
      {#each KINDS as [k, label, icon, accept] (k)}
        {#if k === 'link'}<button type="button" class="btn" aria-pressed={kind === k} onclick={() => { kind = 'link'; file = null; error = '' }}><Icon name={icon} />{label}</button>
        {:else}<label class={['btn', { on: kind === k }]}><Icon name={icon} />{label}<input type="file" {accept} aria-label={label} onchange={(e) => choose(k, e.currentTarget)} /></label>{/if}
      {/each}
    </div>
    {#if file}<div class="file" transition:grow><Icon name={kind === 'pdf' ? 'doc' : 'photo'} /><span><b>{file.name}</b><span class="soft">{size(file.blob.size)}</span></span><Icon name="check" weight={2.6} /></div>
    {:else if kind === 'link'}<label class="field at" transition:grow>Link<input id="st-link" type="text" inputmode="url" bind:value={link} autocomplete="off" autocapitalize="none" placeholder="drive.google.com/…" /></label>{/if}
    <label class="field rooms">Which rooms does it cover?<input id="st-rooms" bind:value={rooms} maxlength="80" autocomplete="off" placeholder="DLT5 and DLT6" /></label>
    <p class="soft why">If someone already added the same file, we’ll show you theirs instead.</p>
  </Form>
</Page>

<style>
  .kinds { display: flex; gap: 6px; } .kinds .btn { position: relative; flex: 1 1 0; height: 84px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; font-size: 1rem; line-height: 1.2; color: var(--ink); cursor: pointer; }
  .kinds :is(.on, [aria-pressed='true']) { background: var(--ink); color: var(--bg); } .kinds label:focus-within { outline: 3px solid var(--ink); outline-offset: 2px; } .kinds input { position: absolute; inset: 0; height: 100%; opacity: 0; cursor: pointer; }
  .file { margin-top: var(--s4); padding: 14px var(--s4); border: 2px solid var(--ink); display: flex; align-items: center; gap: 14px; font-size: 1rem; line-height: 1.3; } .file > span { flex: 1; overflow-wrap: anywhere; } .file b { display: block; font-size: 1.0625rem; } .file .soft { font-size: 0.9375rem; }
  .at { padding-top: var(--s4); } .rooms { padding-top: var(--s5); } .why { margin-top: var(--s4); font-size: 0.9375rem; line-height: 1.4; }
</style>
