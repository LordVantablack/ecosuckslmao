import { addDays, say } from '../../core/dates'
import { nowParts } from '../../core/evals'
import { clock } from '../../core/timetable'
/** "today, 8:10 AM", "yesterday, 9:35 PM" or "12 March" */
export function ago(at: number): string {
  const d = new Date(at), { date } = nowParts(d), today = nowParts().date
  const time = clock(d.getHours(), d.getMinutes())
  return date === today ? `today, ${time}` : date === addDays(today, -1) ? `yesterday, ${time}` : say(date, { day: 'numeric', month: 'long' })
}
