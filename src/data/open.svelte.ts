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
  /** finishing setup, for someone who put it off */
  setup = $state(false)
  /** set by setup, so choosing sections comes straight after it */
  sections = $state(false)
  /** the semester to move on to, like '2-2' */
  semester = $state<string | null>(null)
}
export const open = new Open()
