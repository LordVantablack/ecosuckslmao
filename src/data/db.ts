import Dexie, { type Table } from 'dexie'
import type { Eval } from '../core/evals'
import type { SharedScheme } from '../core/scheme'
import type { Resource } from '../core/resources'
import type { SharedEval } from '../core/shared'
import type { Course } from '../core/types'

export interface Setting { key: string; value: unknown }
/** A photo of a notice, or a seating plan. */
export interface Attachment { id: string; evalId: string; role: 'notice' | 'seating'; name: string; blob: Blob }

/** Never edit a version that has shipped. Add the next one, or saved grades are at risk. */
export class CgDb extends Dexie {
  courses!: Table<Course, string>
  settings!: Table<Setting, string>
  evals!: Table<Eval, string>
  files!: Table<Attachment, string>
  shared!: Table<SharedEval, string>
  schemes!: Table<SharedScheme, string>
  resources!: Table<Resource, string>
  constructor(name = 'cg') {
    super(name)
    this.version(1).stores({ courses: 'id, sem', settings: 'key' })
    this.version(2).stores({ evals: 'id', files: 'id, evalId' })
    this.version(3).stores({ shared: 'id' })
    this.version(4).stores({ schemes: 'course' })
    this.version(5).stores({ resources: 'id' })
  }
}
