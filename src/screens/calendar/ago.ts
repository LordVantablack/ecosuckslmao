import { addDays, say } from '../../core/dates'
import { nowParts } from '../../core/evals'
import { clock } from '../../core/timetable'
/** "today 8:10 AM", "yesterday 9:35 PM" or "12 March". In a sentence, "today, 8:10 AM" or "Sunday, 6:40 PM". */
export function ago(at: number, sentence = false): string {
  const d = new Date(at), { date } = nowParts(d), today = nowParts().date
  const time = clock(d.getHours(), d.getMinutes()), comma = sentence ? ',' : ''
  if (date === today) return `today${comma} ${time}`
  if (sentence && date > addDays(today, -7)) return `${say(date, { weekday: 'long' })}, ${time}`
  return date === addDays(today, -1) ? `yesterday ${time}` : say(date, { day: 'numeric', month: 'long' })
}
