import Dexie, { type Table } from 'dexie'
import type { Ignored, OwnBreak, SharedBreak } from '../core/breaks'
import type { OwnMove } from '../core/moves'
import type { Eval } from '../core/evals'
import type { SharedScheme } from '../core/scheme'
import type { Resource } from '../core/resources'
import type { SharedEval } from '../core/shared'
import type { Pass } from './passes'
import type { Course } from '../core/types'

export interface Setting { key: string; value: unknown }
/** A photo of a notice, or a seating plan. */
export interface Attachment { id: string; evalId: string; role: 'notice' | 'seating'; name: string; blob: Blob }

/** What the account last had for one item, as JSON. '' means it was removed there but kept here for its grade. */
export interface Synced { key: string; body: string }

/** Never edit a version that has shipped. Add the next one, or saved grades are at risk. */
export class CgDb extends Dexie {
  courses!: Table<Course, string>
  settings!: Table<Setting, string>
  evals!: Table<Eval, string>
  files!: Table<Attachment, string>
  shared!: Table<SharedEval, string>
  schemes!: Table<SharedScheme, string>
  resources!: Table<Resource, string>
  synced!: Table<Synced, string>
  passes!: Table<Pass, string>
  /** Days with no classes for everyone. */
  breaks!: Table<SharedBreak, string>
  ownBreaks!: Table<OwnBreak, string>
  ignoredBreaks!: Table<Ignored, string>
  /** Classes they moved, only for themselves. */
  moves!: Table<OwnMove, string>
  constructor(name = 'cg') {
    super(name)
    this.version(1).stores({ courses: 'id, sem', settings: 'key' })
    this.version(2).stores({ evals: 'id', files: 'id, evalId' })
    this.version(3).stores({ shared: 'id' })
    this.version(4).stores({ schemes: 'course' })
    this.version(5).stores({ synced: 'key' })
    this.version(6).stores({ resources: 'id' })
    this.version(7).stores({ passes: 'id' })
    this.version(8).stores({ breaks: 'id', ownBreaks: 'id', ignoredBreaks: 'id' })
    this.version(9).stores({ moves: 'id' })
  }
}
