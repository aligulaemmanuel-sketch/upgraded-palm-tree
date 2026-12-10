interface GoogleMapsPosition {
  lat: number
  lng: number
}

interface GoogleMapsMap {
  new (element: HTMLElement, options: Record<string, unknown>): unknown
}

interface GoogleMapsMarker {
  new (options: Record<string, unknown>): unknown
}

interface Window {
  google?: {
    maps?: {
      Map: GoogleMapsMap
      Marker: GoogleMapsMarker
    }
  }
}
