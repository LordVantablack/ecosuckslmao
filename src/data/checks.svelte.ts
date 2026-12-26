import { managed } from '../core/roles'
import type { QueuedReview } from '../core/reviews'
import type { ReportedSeating } from '../core/seating'
import { reportedSeating, reviewQueue } from './remote'
import { store } from './store.svelte'

/** What someone with a role has waiting: reported files and seating plans, and reviews if they approve them. */
class Checks {
  seating = $state.raw<ReportedSeating[]>([])
  reviews = $state.raw<QueuedReview[]>([])
  loaded = $state(false)
  /** Whether they have a role at all. Everyone else never asks the server. */
  any = $derived(!!store.me && (store.me.admin || store.me.roles.length > 0))
  /** The owner and presidents, who also see people and the change log. */
  leads = $derived(!!store.me && managed(store.me)?.length !== 0)
  /** Reviews already turned down stay in the list so they can be approved after all, but nothing is waiting on them. */
  waiting = $derived(this.reviews.filter((r) => r.state !== 'turned-down'))
  files = $derived(store.handling.reported.length + this.seating.length)
  count = $derived(this.files + this.waiting.length)

  /** Throws a RemoteError fit to show. What was there before stays. */
  async load() {
    if (!this.any) { this.seating = []; this.reviews = []; return }
    const [, seating, reviews] = await Promise.all([store.loadHandling(), reportedSeating(), this.leads ? reviewQueue() : []])
    this.seating = seating; this.reviews = reviews; this.loaded = true
  }
}
export const checks = new Checks()
