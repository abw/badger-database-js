import { Record } from '@abw/badger-database'
import type { ArtistsTable } from './types.js'

export class Artist extends Record<ArtistsTable> {
  greeting(): string {
    return `Hello ${this.row.name}`
  }
}
