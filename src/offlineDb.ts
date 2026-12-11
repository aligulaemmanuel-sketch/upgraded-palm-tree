import Dexie, { type EntityTable } from 'dexie'

export type QueuedIncident = {
  id: string
  category: string
  details: string
  latitude: number | null
  longitude: number | null
  landmark?: string | null
  consentLocation: boolean
  photoDataUrl?: string
  createdAt: string
}

export type CapturedFirstAidImage = {
  id: string
  topic: string
  dataUrl: string
  capturedAt: string
}

const offlineDb = new Dexie('resq-offline') as Dexie & {
  queuedIncidents: EntityTable<QueuedIncident, 'id'>
  firstAidImages: EntityTable<CapturedFirstAidImage, 'id'>
}

offlineDb.version(2).stores({
  queuedIncidents: 'id, createdAt, category',
  firstAidImages: 'id, topic, capturedAt',
})

export default offlineDb
