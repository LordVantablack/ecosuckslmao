/** Pages that can be opened from several places. App.svelte shows them. */
class Open {
  /** a course key, like 'CSF213' */
  course = $state<string | null>(null)
  /** a professor's name, as the timetable has it */
  professor = $state<string | null>(null)
  /** a resource's id */
  resource = $state<string | null>(null)
  /** true, or the course key to start from */
  upload = $state<string | boolean>(false)
}
export const open = new Open()
