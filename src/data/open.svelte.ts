/** Pages that can be opened from several places. App.svelte shows them. */
class Open {
  /** a course key, like 'CSF213' */
  course = $state<string | null>(null)
  search = $state(false)
  /** a resource's id */
  resource = $state<string | null>(null)
  /** true, or the course key to start from */
  upload = $state<string | boolean>(false)
}
export const open = new Open()
