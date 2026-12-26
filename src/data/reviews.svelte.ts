import { codeKey } from '../core/cgpa'
import type { MyReview, Review, ReviewBody } from '../core/reviews'
import { reportReview, reviewsOf } from './remote'
import { store } from './store.svelte'

/** One course's reviews and your own, shared by the course page, the list of reviews and the form. */
export class CourseReviews {
  readonly course: string
  list = $state.raw<Review[] | null>(null)
  /** Few people hold a pass for this course, so an anonymous review is easier to pin on someone. */
  few = $state(false)
  mine = $state.raw<MyReview | null>(null)
  /** This pass has been used with a name, so it can't be anonymous again. */
  named = $state(false)
  error = $state('')
  pass = $derived.by(() => store.passFor(this.course))
  taken = $derived.by(() => store.courses.some((c) => codeKey(c.code) === this.course))
  constructor(code: string) { this.course = codeKey(code) }

  async load() {
    this.error = ''
    try {
      const r = await reviewsOf(this.course)
      const own = this.pass ? await store.ownReview(this.pass) : { review: null, named: false }
      ;[this.list, this.few, this.mine, this.named] = [r.reviews, r.few, own.review, own.named]
    } catch (e) { this.error = (e as Error).message }
  }
  /** Makes sure this device can write one. Throws an error fit to show. */
  async ready() {
    if (!this.pass) await store.getPasses()
    if (!this.pass?.pass) throw new Error(this.pass?.elsewhere ? 'Your one review of this course belongs to the device you first signed in on. Write it there, or restore that device’s backup here.' : 'Couldn’t get ready to write a review. Try again.')
  }
  async save(r: Omit<ReviewBody, 'course'>, sign: boolean) {
    this.mine = await store.saveReview(this.pass!, { ...r, course: this.course }, sign)
    this.named = sign
    this.list = this.list?.filter((x) => x.id !== this.mine!.id) ?? null
  }
  async drop() {
    await store.dropReview(this.pass!)
    this.list = this.list?.filter((x) => x.id !== this.mine?.id) ?? null
    this.mine = null
  }
  report(id: string, reason: string) { return reportReview(id, reason) }
}
