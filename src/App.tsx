import { useEffect, useRef, useState } from 'react'
import offlineDb, { type QueuedIncident } from './offlineDb'
import { kenyaCounties } from './data/kenyaCounties'
import { majorHospitals } from './data/majorHospitals'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  Bell, CalendarDays, Camera, ChevronDown, CloudSun, Cross, Eye, EyeOff, Flame, HeartPulse, Home, LocateFixed,
  Menu, Navigation, Phone, Search, ShieldAlert, Siren, UserRound, X,
} from 'lucide-react'

const apiBaseUrl = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '' : 'http://127.0.0.1:4000')

const facilities = [  ...majorHospitals.map((hospital, index) => ({
    name: hospital.name,
    type: 'Hospital',
    address: `${hospital.address} · ${hospital.county}`,
    distance: index === 0 ? 'Major facility' : 'County facility',
    status: hospital.emergencyPhone || hospital.phone,
  })),
  { name: 'E-Plus Medical Services', type: 'Ambulance', address: 'South C, Nairobi', distance: 'Call for availability', status: '+254700395395' },
  { name: 'St John Ambulance', type: 'Ambulance', address: 'Nairobi and regional network', distance: '24-hour hotline', status: '+254721225285' },
  { name: 'Nairobi Fire Station', type: 'Fire response', address: 'Tom Mboya Street, Nairobi', distance: 'Emergency service', status: '911 / 999' },
  { name: 'Kenya Red Cross', type: 'Rescue', address: 'South C, Nairobi', distance: 'Emergency coordination', status: '1199' },
]

const calls = [
  ['National Ambulance', '922', 'SHA National Ambulance Dispatch'],
  ['National Emergency', '112', 'National emergency response'],
  ['Police Emergency', '999', 'Police and general emergency'],
  ['Red Cross', '1199', 'Humanitarian and disaster assistance'],
]

const firstAid = [
  {
    title: 'Cardiac arrest', detail: 'CPR & AED guidance', Icon: HeartPulse,
    warning: 'Call emergency services first. Do not delay CPR for a detailed check.',
    steps: [
      'Check for danger and ask the person to respond.',
      'Call 112 or 922 immediately and ask for an AED.',
      'Check breathing. If they are not breathing normally, start CPR.',
      'Push hard and fast in the centre of the chest, about 100–120 times per minute.',
      'Continue CPR until help arrives, an AED is ready, or the person responds.'
    ]
  },
  {
    title: 'Severe bleeding', detail: 'Pressure & wound care', Icon: Cross,
    warning: 'Do not remove embedded objects. Avoid direct handling of blood when protective gloves are available.',
    steps: [
      'Move away from immediate danger and call 112 or 922 if bleeding is severe.',
      'Apply firm, continuous pressure over the wound with clean cloth or gauze.',
      'Do not lift the cloth to check. Add another layer if blood soaks through.',
      'If possible, keep the injured area still and raise it above heart level.',
      'Keep pressure until professional help takes over or bleeding stops.'
    ]
  },
  {
    title: 'Road accidents', detail: 'Scene safety', Icon: ShieldAlert,
    warning: 'Never enter a dangerous traffic area, vehicle fire, or unstable scene before it is made safe.',
    steps: [
      'Protect yourself first: stop in a safe position and switch on hazards.',
      'Call 112 or 999 and provide the exact location and number of injured people.',
      'Do not move an injured person unless fire, traffic, or another immediate danger requires it.',
      'Control severe bleeding with firm pressure and keep the person warm and calm.',
      'Do not give food or drink to an unconscious or seriously injured person.'
    ]
  },
  {
    title: 'Burns', detail: 'Cooling & protection', Icon: Flame,
    warning: 'Do not use ice, grease, toothpaste, or tight dressings on a burn.',
    steps: [
      'Move away from the heat source and remove clocks or jewellery only if they come off easily.',
      'Cool the burn under cool running water for at least 20 minutes.',
      'Cover it loosely with clean, non-fluffy cloth or cling film placed without stretching.',
      'Do not burst blisters or apply creams unless advised by a professional.',
      'Call 112 or 999 for burns to the face, airway, hands, feet, genitals, or large areas.'
    ]
  },
]

const viewVariants = {
  initial: { opacity: 0, y: 14, scale: 0.995 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -8, scale: 0.995 },
}

function App() {
  const [view, setView] = useState('dashboard')
  const [menuOpen, setMenuOpen] = useState(false)
  const [sosOpen, setSosOpen] = useState(false)
  const [selectedType, setSelectedType] = useState('')
  const [incidentDetails, setIncidentDetails] = useState('')
  const [incidentPhoto, setIncidentPhoto] = useState<string | undefined>()
  const [incidentLandmark, setIncidentLandmark] = useState('')
  const [shareGpsForIncident, setShareGpsForIncident] = useState(true)
  const [gpsNotice, setGpsNotice] = useState('')
  const [selectedAid, setSelectedAid] = useState<string | null>(null)
  const [aidStep, setAidStep] = useState(0)
  const [capturedAidImages, setCapturedAidImages] = useState<Record<string, string>>({})
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'signin' | 'signup' | 'recovery' | 'reset'>('signin')
  const [authLoading, setAuthLoading] = useState(false)
  const [authName, setAuthName] = useState('')
  const [authPhone, setAuthPhone] = useState('')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authPasswordVisible, setAuthPasswordVisible] = useState(false)
  const [resetPasswordVisible, setResetPasswordVisible] = useState(false)
  const [resetToken, setResetToken] = useState(() => new URLSearchParams(window.location.search).get('reset_token') || '')
  const [resetPassword, setResetPassword] = useState('')
  const [resetPasswordConfirm, setResetPasswordConfirm] = useState('')
  const [authRole, setAuthRole] = useState<'USER' | 'DISPATCHER' | 'RESPONDER' | 'ADMIN'>('USER')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [currentPasswordVisible, setCurrentPasswordVisible] = useState(false)
  const [newPasswordVisible, setNewPasswordVisible] = useState(false)
  const [medicalProfile, setMedicalProfile] = useState(() => {
    try { return JSON.parse(localStorage.getItem('resq-medical-profile') || 'null') || { bloodGroup: '', allergies: '', medicalNotes: '', gpsConsent: true } } catch { return { bloodGroup: '', allergies: '', medicalNotes: '', gpsConsent: true } }
  })
  const [emergencyContacts, setEmergencyContacts] = useState<Array<{id:string;name:string;relation:string;phone:string;verified:boolean}>>(() => {
    try { return JSON.parse(localStorage.getItem('resq-emergency-contacts') || 'null') || [] } catch { return [] }
  })
  const [newContactName, setNewContactName] = useState('')
  const [newContactRelation, setNewContactRelation] = useState('Family')
  const [newContactPhone, setNewContactPhone] = useState('')
  const [selectedCounty, setSelectedCounty] = useState('Nairobi')
  const [countyQuery, setCountyQuery] = useState('')
  const [verificationType, setVerificationType] = useState<'Hospital' | 'Ambulance provider'>('Hospital')
  const [verificationName, setVerificationName] = useState('')
  const [verificationPhone, setVerificationPhone] = useState('')
  const [verificationCounty, setVerificationCounty] = useState('Nairobi')
  const [verificationNote, setVerificationNote] = useState('')
  const [verificationRecords, setVerificationRecords] = useState<Array<{id:string;type:string;name:string;phone:string;county:string;note:string;status:'PENDING'|'APPROVED'|'REJECTED'}>>([
    { id: 'HN-001', type: 'Hospital', name: 'Aga Khan University Hospital, Nairobi', phone: '+254203366100', county: 'Nairobi', note: 'Public number supplied; confirm emergency unit.', status: 'PENDING' },
    { id: 'AP-001', type: 'Ambulance provider', name: 'E-Plus Medical Services', phone: '+254700395395', county: 'Nairobi', note: 'Vehicle and coverage information required.', status: 'PENDING' },
  ])
  const [sessionUser, setSessionUser] = useState<{ id: string; fullName: string; email: string; role: string } | null>(() => {
    try { return JSON.parse(localStorage.getItem('resq-session-user') || 'null') } catch { return null }
  })
  const [landingOpen, setLandingOpen] = useState(() => !localStorage.getItem('resq-session-user'))
  const prefersReducedMotion = useReducedMotion()
  const [toast, setToast] = useState('')
  const [online, setOnline] = useState(navigator.onLine)
  const [weather, setWeather] = useState<{temperature:number; apparent:number; wind:number; rain:number; code:number} | null>(null)
  const [weatherLoading, setWeatherLoading] = useState(false)
  const [clock, setClock] = useState(new Date())
  const [mapReady, setMapReady] = useState(false)
  const [leafletReady, setLeafletReady] = useState(false)
  const mapContainerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!resetToken) return
    setAuthMode('reset')
    setAuthOpen(true)
    window.history.replaceState({}, '', window.location.pathname)
  }, [resetToken])

  useEffect(() => {
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
    if (!apiKey || mapReady || document.querySelector('script[data-resq-google-maps]')) return

    const script = document.createElement('script')
    script.dataset.resqGoogleMaps = 'true'
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places,marker&loading=async`
    script.async = true
    script.onload = () => setMapReady(true)
    document.head.appendChild(script)
  }, [mapReady])

  useEffect(() => {
    if (!mapReady && mapContainerRef.current && !document.querySelector('.leaflet-container')) {
      const center: [number, number] = [-1.2921, 36.8219]
      const leafletMap = L.map(mapContainerRef.current, { zoomControl: true }).setView(center, 12)
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(leafletMap)
      L.marker([-1.2921, 36.8219]).addTo(leafletMap).bindPopup('Nairobi')
      setLeafletReady(true)
    }

    const googleMaps = window.google?.maps
    if (!mapReady || !mapContainerRef.current || !googleMaps) return

    navigator.geolocation?.getCurrentPosition(position => {
      if (!mapContainerRef.current) return
      const center = { lat: position.coords.latitude, lng: position.coords.longitude }
      const map = new googleMaps.Map(mapContainerRef.current, {
        center,
        zoom: 13,
        mapId: 'RESQ_KENYA_MAP',
        disableDefaultUI: true,
        zoomControl: true,
      })
      new googleMaps.Marker({ position: center, map, title: 'Your location' })
    }, () => {
      if (!mapContainerRef.current) return
      const map = new googleMaps.Map(mapContainerRef.current, {
        center: { lat: -1.2921, lng: 36.8219 },
        zoom: 12,
        mapId: 'RESQ_KENYA_MAP',
        disableDefaultUI: true,
        zoomControl: true,
      })
      new googleMaps.Marker({ position: { lat: -1.2921, lng: 36.8219 }, map, title: 'Nairobi' })
    })
  }, [mapReady, selectedCounty])

  useEffect(() => {
    const clockTimer = window.setInterval(() => setClock(new Date()), 1000)
    return () => window.clearInterval(clockTimer)
  }, [])

  useEffect(() => {
    let cancelled = false
    const loadWeather = async () => {
      setWeatherLoading(true)
      try {
        const apiUrl = apiBaseUrl
        const proxyResponse = await fetch(`${apiUrl}/api/weather?county=${encodeURIComponent(selectedCounty)}`)
        if (proxyResponse.ok) {
          const proxy = await proxyResponse.json()
          if (!cancelled) setWeather({
            temperature: proxy.current.temperature_2m,
            apparent: proxy.current.apparent_temperature,
            rain: proxy.current.precipitation,
            code: proxy.current.weather_code,
            wind: proxy.current.wind_speed_10m,
          })
          return
        }
        const locationName = encodeURIComponent(`${selectedCounty}, Kenya`)
        const geocodeResponse = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${locationName}&count=1&language=en&format=json`)
        const geocode = await geocodeResponse.json()
        const location = geocode.results?.[0]
        if (!location) throw new Error('Location unavailable')
        const weatherResponse = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&timezone=Africa%2FNairobi`)
        const result = await weatherResponse.json()
        if (!cancelled) setWeather({
          temperature: result.current.temperature_2m,
          apparent: result.current.apparent_temperature,
          rain: result.current.precipitation,
          code: result.current.weather_code,
          wind: result.current.wind_speed_10m,
        })
      } catch {
        if (!cancelled) setWeather(null)
      } finally {
        if (!cancelled) setWeatherLoading(false)
      }
    }
    void loadWeather()
    return () => { cancelled = true }
  }, [selectedCounty])

  useEffect(() => {
    const token = localStorage.getItem('resq-session-token')
    if (!token) return
    fetch(`${apiBaseUrl}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(response => { if (!response.ok) throw new Error('expired') })
      .catch(() => {
        localStorage.removeItem('resq-session-token')
        localStorage.removeItem('resq-session-user')
        setSessionUser(null)
        setLandingOpen(true)
      })
  }, [])

  useEffect(() => {
    void offlineDb.firstAidImages.toArray().then(images => {
      setCapturedAidImages(Object.fromEntries(images.map(image => [image.topic, image.dataUrl])))
    })

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        void navigator.serviceWorker.register('/service-worker.js').catch(() => {})
      })
      navigator.serviceWorker.addEventListener('message', event => {
        if (event.data?.type === 'RESQ_SYNC_REQUESTED') setOnline(navigator.onLine)
      })
    }

    const syncQueuedIncidents = async () => {
      if (!navigator.onLine) return
      const queued = await offlineDb.queuedIncidents.toArray()
      for (const incident of queued) {
        try {
          const response = await fetch(`${apiBaseUrl}/api/incidents`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(localStorage.getItem('resq-session-token') ? { Authorization: `Bearer ${localStorage.getItem('resq-session-token')}` } : {}),
            },
            body: JSON.stringify(incident),
          })
          if (response.ok) await offlineDb.queuedIncidents.delete(incident.id)
        } catch {
          return
        }
      }
      if (queued.length) notify('Queued emergency reports synchronized')
    }

    const update = () => {
      setOnline(navigator.onLine)
      if (navigator.onLine) void syncQueuedIncidents()
    }
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    void syncQueuedIncidents()
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update) }
  }, [])

  const weatherDescription = (code: number) => {
    if (code === 0) return 'Clear'
    if (code <= 3) return 'Partly cloudy'
    if (code <= 48) return 'Fog'
    if (code <= 67) return 'Rain'
    if (code <= 77) return 'Snow'
    if (code <= 82) return 'Rain showers'
    if (code <= 99) return 'Thunderstorm'
    return 'Current conditions'
  }

  const notify = (message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(''), 2600)
  }

  const openAuth = (mode: 'signin' | 'signup' | 'recovery' | 'reset') => {
    setAuthMode(mode)
    setAuthOpen(true)
  }

  const submitAuth = async () => {
    setAuthLoading(true)
    try {
      const baseUrl = apiBaseUrl
      if (authMode === 'recovery') {
        const recoveryResponse = await fetch(`${baseUrl}/api/auth/recovery`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: authEmail }),
        })
        if (!recoveryResponse.ok) throw new Error('A valid recovery email is required')
        notify('Recovery request accepted')
        setAuthLoading(false)
        setAuthOpen(false)
        return
      }
      if (authMode === 'reset') {
        if (resetPassword !== resetPasswordConfirm) throw new Error('The new passwords do not match.')
        const resetResponse = await fetch(`${baseUrl}/api/auth/reset`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: resetToken, newPassword: resetPassword }),
        })
        const resetResult = await resetResponse.json()
        if (!resetResponse.ok) throw new Error(resetResult.error || 'Unable to reset password')
        setAuthMode('signin')
        setResetToken('')
        setResetPassword('')
        setResetPasswordConfirm('')
        notify('Password reset. Sign in with your new password.')
        return
      }
      const body = authMode === 'signup'
        ? { fullName: authName, phone: authPhone, email: authEmail, password: authPassword }
        : { email: authEmail, password: authPassword, role: authRole }
      const response = await fetch(`${baseUrl}/api/auth/${authMode === 'signup' ? 'register' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Authentication failed')
      if (authMode === 'signin' && authRole !== result.user.role) throw new Error(`This account is registered as ${result.user.role}, not ${authRole}`)
      localStorage.setItem('resq-session-token', result.token)
      localStorage.setItem('resq-session-user', JSON.stringify(result.user))
      setSessionUser(result.user)
      localStorage.setItem('resq-last-login', new Date().toISOString())
      setLandingOpen(false)
      setAuthOpen(false)
      setAuthPassword('')
      notify(result.persistence === 'session-only'
        ? 'Account ready for this session only. Database connection needs setup.'
        : authMode === 'signup' ? 'Account created' : 'Signed in')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Authentication failed')
    } finally {
      setAuthLoading(false)
    }
  }

  const addVerificationRecord = async () => {
    if (!verificationName.trim() || !verificationPhone.trim()) {
      notify('Add an organization name and telephone number')
      return
    }
    setVerificationRecords(records => [{
      id: `${verificationType === 'Hospital' ? 'HN' : 'AP'}-${Date.now().toString().slice(-6)}`,
      type: verificationType,
      name: verificationName.trim(),
      phone: verificationPhone.trim(),
      county: verificationCounty,
      note: verificationNote.trim() || 'Awaiting documents and verification.',
      status: 'PENDING',
    }, ...records])
    setVerificationName('')
    setVerificationPhone('')
    setVerificationNote('')

    const token = localStorage.getItem('resq-session-token')
    if (token) {
      try {
        await fetch(`${apiBaseUrl}/api/verifications`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ type: verificationType, name: verificationName.trim(), phone: verificationPhone.trim(), county: verificationCounty, note: verificationNote.trim() }),
        })
      } catch {
        // The local queue remains available if the API is offline.
      }
    }
    notify(`${verificationType} submitted for verification`)
  }

  const updateVerificationStatus = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    setVerificationRecords(records => records.map(record => record.id === id ? { ...record, status } : record))

    const token = localStorage.getItem('resq-session-token')
    if (token) {
      try {
        await fetch(`${apiBaseUrl}/api/verifications/${id}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ status }),
        })
      } catch {
        // The local review state remains available if the API is offline.
      }
    }
    notify(status === 'APPROVED' ? 'Record approved for publication' : 'Record rejected and retained for review')
  }

  const changePassword = async () => {
    const token = localStorage.getItem('resq-session-token')
    if (!token) return openAuth('signin')
    if (newPassword.length < 12) return notify('New password must contain at least 12 characters')
    try {
      const response = await fetch(`${apiBaseUrl}/api/auth/password`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Unable to change password')
      setCurrentPassword('')
      setNewPassword('')
      notify('Password changed')
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to change password')
    }
  }

  const saveMedicalProfile = () => {
    localStorage.setItem('resq-medical-profile', JSON.stringify(medicalProfile))
    notify('Medical profile saved locally')
  }

  const addEmergencyContact = () => {
    if (!newContactName.trim() || !newContactPhone.trim()) return notify('Add a contact name and telephone number')
    setEmergencyContacts(contacts => [{ id: crypto.randomUUID(), name: newContactName.trim(), relation: newContactRelation, phone: newContactPhone.trim(), verified: false }, ...contacts])
    setNewContactName('')
    setNewContactPhone('')
    notify('Emergency contact added')
  }

  const removeEmergencyContact = (id: string) => {
    setEmergencyContacts(contacts => contacts.filter(contact => contact.id !== id))
    notify('Emergency contact removed')
  }

  useEffect(() => {
    localStorage.setItem('resq-emergency-contacts', JSON.stringify(emergencyContacts))
  }, [emergencyContacts])

  const signOut = () => {
    localStorage.removeItem('resq-session-token')
    localStorage.removeItem('resq-session-user')
    setSessionUser(null)
    setLandingOpen(true)
    setView('dashboard')
    notify('Signed out')
  }

  const readCapturedImage = (file: File) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })

  const captureIncidentPhoto = async (file?: File) => {
    if (!file) return
    if (file.size > 5 * 1024 * 1024) return notify('Choose an image smaller than 5 MB')
    setIncidentPhoto(await readCapturedImage(file))
  }

  const captureFirstAidImage = async (topic: string, file?: File) => {
    if (!file) return
    if (file.size > 5 * 1024 * 1024) return notify('Choose an image smaller than 5 MB')
    const dataUrl = await readCapturedImage(file)
    await offlineDb.firstAidImages.put({
      id: `${topic}-${Date.now()}`,
      topic,
      dataUrl,
      capturedAt: new Date().toISOString(),
    })
    setCapturedAidImages(current => ({ ...current, [topic]: dataUrl }))
    notify(`${topic} reference image saved locally`)
  }

  const submitIncident = async () => {
    if (!selectedType) return notify('Choose the emergency type first')

    const categories: Record<string, string> = {
      'Medical emergency': 'MEDICAL',
      'Road accident': 'ACCIDENT',
      Fire: 'FIRE',
      'Security threat': 'SECURITY',
    }

    let latitude: number | null = null
    let longitude: number | null = null

    if (shareGpsForIncident && navigator.geolocation) {
      try {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: false,
            maximumAge: 60_000,
            timeout: 15_000,
          })
        })
        latitude = position.coords.latitude
        longitude = position.coords.longitude
        setGpsNotice('Device location added to this report.')
      } catch (error) {
        const locationError = error as GeolocationPositionError
        const notice = locationError.code === 1
          ? 'Location permission is off. Enter a nearby landmark below or submit without GPS.'
          : locationError.code === 3
            ? 'GPS timed out. Enter a nearby landmark below or submit without GPS.'
            : 'Device location is unavailable. Enter a nearby landmark below or submit without GPS.'
        setGpsNotice(notice)
      }
    } else if (shareGpsForIncident && !navigator.geolocation) {
      setGpsNotice('This browser does not support GPS. Enter a nearby landmark below.')
    } else {
      setGpsNotice('GPS sharing is off. Only your typed location description will be included.')
      }

    try {
      const response = await fetch(`${apiBaseUrl}/api/incidents`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(localStorage.getItem('resq-session-token') ? { Authorization: `Bearer ${localStorage.getItem('resq-session-token')}` } : {}),
        },
        body: JSON.stringify({
          category: categories[selectedType],
          details: incidentDetails,
          latitude,
          longitude,
          landmark: incidentLandmark.trim() || null,
          consentLocation: shareGpsForIncident && latitude !== null && longitude !== null,
          photoDataUrl: incidentPhoto,
        }),
      })

      if (!response.ok) throw new Error('Incident request failed')
      const result = await response.json()
      setSosOpen(false)
      setIncidentDetails('')
      setIncidentPhoto(undefined)
      setIncidentLandmark('')
      setGpsNotice('')
      setSelectedType('')
      notify(`Emergency report recorded: ${result.incident.reference}`)
    } catch {
      const queuedIncident: QueuedIncident = {
        id: crypto.randomUUID(),
        category: categories[selectedType],
        details: incidentDetails,
        latitude,
        longitude,
        landmark: incidentLandmark.trim() || null,
        consentLocation: shareGpsForIncident && latitude !== null && longitude !== null,
        photoDataUrl: incidentPhoto,
        createdAt: new Date().toISOString(),
      }
      await offlineDb.queuedIncidents.put(queuedIncident)
      setIncidentPhoto(undefined)
      setSosOpen(false)
      notify('The report was saved locally until connectivity returns')
    }
  }

  const navItems = [
    ['dashboard', 'Dashboard', Home], ['nearby', 'Nearby help', LocateFixed],
    ['firstaid', 'First aid', Cross], ['calls', 'Emergency calls', Phone],
    ['contacts', 'Contacts', UserRound], ['profile', 'Medical profile', HeartPulse],
    ['history', 'Emergency history', ShieldAlert], ['dispatcher', 'Dispatcher', Siren],
    ['responder', 'Responder', Navigation], ['admin', 'Administration', UserRound],
  ] as const

  const changeView = (nextView: string) => {
    const role = sessionUser?.role
    const allowedRoles: Record<string, string[]> = {
      dispatcher: ['DISPATCHER', 'ADMIN'],
      responder: ['RESPONDER', 'ADMIN'],
      admin: ['ADMIN'],
    }
    if (allowedRoles[nextView] && (!role || !allowedRoles[nextView].includes(role))) {
      notify(`${nextView[0].toUpperCase()}${nextView.slice(1)} access requires an authorised account`)
      openAuth('signin')
      return
    }
    setView(nextView)
    setMenuOpen(false)
  }

  return (
    <div className="app-shell">
      {landingOpen && <section className="landing-screen">
        <header className="landing-header"><div className="brand"><div className="brand-mark"><span /></div><div><strong>ResQ</strong><small>KENYA</small></div></div><div className="landing-actions"><button onClick={() => openAuth('signin')}>Sign in</button><button className="landing-primary" onClick={() => openAuth('signup')}>Create account</button></div></header>
        <main className="landing-main"><motion.div className="landing-copy" initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} transition={{duration:.45}}><p className="eyebrow">EMERGENCY RESPONSE PLATFORM</p><h1>Help is closer<br />than you think.</h1><p>Request emergency support, find verified contacts, and access first aid while help is on the way.</p><div className="landing-buttons"><button className="landing-primary" onClick={() => openAuth('signup')}>Get started</button><button onClick={() => openAuth('signin')}>Sign in</button></div></motion.div><motion.div className="landing-signal" initial={{opacity:0,scale:.94}} animate={{opacity:1,scale:1}} transition={{duration:.55}}><div className="landing-signal-ring"><button onClick={() => openAuth('signup')}><strong>SOS</strong><small>REQUEST HELP</small></button></div><div className="landing-note"><span></span><div><small>Emergency ready</small><strong>112 · 999 · 922</strong></div></div></motion.div></main>
      </section>}
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="brand"><div className="brand-mark"><span /></div><div><strong>ResQ</strong><small>KENYA</small></div></div>
        <nav className="nav">
          {navItems.map(([id, label, Icon]) => (
            <button key={id} className={`nav-item ${view === id ? 'active' : ''}`} onClick={() => changeView(id)}>
              <Icon size={18} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-status"><div className="status-dot" /><div><small>SYSTEM STATUS</small><strong>{online ? 'Online & ready' : 'Offline assistance'}</strong></div></div>
        {sessionUser ? <button className="profile-row" onClick={signOut}><div className="avatar">{sessionUser.fullName.split(' ').map(name => name[0]).join('').slice(0, 2).toUpperCase()}</div><div><strong>{sessionUser.fullName}</strong><small>{sessionUser.role} · Sign out</small></div><span>•••</span></button> : <button className="profile-row" onClick={() => openAuth('signin')}><div className="avatar">+</div><div><strong>Sign in</strong><small>Create or access account</small></div><span>›</span></button>}
      </aside>

      <main className="main">
        <header className="topbar">
          <button className="menu-button" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <div className="location-pill"><span className="location-dot" /><span>Nairobi, Kenya</span><ChevronDown size={14} /></div>
          <div className="top-actions">
            <div className={`offline-chip ${online ? '' : 'offline'}`}><span />{online ? 'Online' : 'Offline'}</div>
            <button className="icon-button" aria-label="Notifications" onClick={() => notify('No new emergency alerts')}><Bell size={16} /><span className="notification-dot" /></button>
          </div>
        </header>

        <AnimatePresence mode="wait">
        <motion.div key={view} variants={viewVariants} initial={prefersReducedMotion ? false : 'initial'} animate="animate" exit="exit" transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}>
        {view === 'dashboard' && (
          <section className="content">
            <div className="welcome-row"><div><p className="eyebrow">{clock.toLocaleDateString('en-KE', { weekday: 'long', day: '2-digit', month: 'long', timeZone: 'Africa/Nairobi' }).toUpperCase()}</p><h1>{clock.getHours() < 12 ? 'Good morning' : clock.getHours() < 17 ? 'Good afternoon' : 'Good evening'}, {sessionUser?.fullName.split(' ')[0] || 'Guest'}</h1></div><button className="outline-button" onClick={() => notify('Location sharing preview opened')}>◎ Share location</button></div>
            <div className="utility-grid"><article className="weather-widget"><div className="utility-icon"><CloudSun size={20} /></div><div><small>WEATHER · {selectedCounty.toUpperCase()}</small><strong>{weatherLoading ? 'Loading...' : weather ? `${Math.round(weather.temperature)}°C · ${weatherDescription(weather.code)}` : 'Weather unavailable'}</strong><p>{weather ? `Feels ${Math.round(weather.apparent)}°C · Rain ${weather.rain} mm · Wind ${Math.round(weather.wind)} km/h` : 'Check your network connection'}</p></div></article><article className="time-widget"><div className="utility-icon"><CalendarDays size={20} /></div><div><small>KENYA EAST AFRICA TIME</small><strong>{clock.toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Africa/Nairobi' })}</strong><p>{clock.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' })} · EAT (UTC+3)</p></div></article></div>
            <div className="hero-grid">
              <motion.section className="sos-panel" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                <div className="alert-label"><span /> EMERGENCY READY</div>
                <h2>Are you in an emergency?</h2>
                <p>Request help and prepare to connect with available support.</p>
                <motion.button className="sos-button" animate={prefersReducedMotion ? undefined : { boxShadow: ['0 12px 28px rgba(67,4,15,.25)', '0 12px 38px rgba(255,255,255,.38)', '0 12px 28px rgba(67,4,15,.25)'] }} transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }} whileHover={prefersReducedMotion ? undefined : { scale: 1.035, rotate: -1 }} whileTap={{ scale: 0.94 }} onClick={() => setSosOpen(true)}>
                  <span className="sos-rings" /><strong>SOS</strong><small>REQUEST HELP</small>
                </motion.button>
                <small className="demo-note">Emergency requests are stored securely; call 112 or 999 for direct emergency assistance</small>
              </motion.section>

              <section className="map-panel">
                <div className="map-toolbar"><div><small>NEARBY HELP</small><strong>8 services nearby</strong></div><button className="map-locate"><LocateFixed size={16} /></button></div>
                <div className="map-canvas">
                  {mapReady && <div ref={mapContainerRef} className="google-map-canvas" />}
                  {!mapReady && <div ref={mapContainerRef} className="leaflet-map-canvas" />}
                  {!mapReady && <span className="map-mode-label">OpenStreetMap live</span>}
                  {mapReady && <span className="map-mode-label">Google Maps live</span>}
                </div>
              </section>
            </div>

            <div className="quick-grid">
              <button className="quick-card" onClick={() => changeView('nearby')}><div className="quick-icon blue"><LocateFixed size={18} /></div><div><strong>Find nearby help</strong><small>Hospitals & responders</small></div><span>›</span></button>
              <button className="quick-card" onClick={() => changeView('firstaid')}><div className="quick-icon green"><Cross size={18} /></div><div><strong>First aid guides</strong><small>Safety while you wait</small></div><span>›</span></button>
              <button className="quick-card" onClick={() => changeView('calls')}><div className="quick-icon red"><Phone size={18} /></div><div><strong>Emergency calls</strong><small>National emergency numbers</small></div><span>›</span></button>
            </div>

            <section className="directory-section"><div className="section-heading"><div><p className="eyebrow">QUICK ACCESS</p><h2>Emergency directory</h2></div><button className="text-button" onClick={() => changeView('calls')}>View all →</button></div><div className="directory-grid">
              {[['AMBULANCE', '922', 'National Ambulance Dispatch'], ['POLICE', '999 / 112', 'National emergency response'], ['RED CROSS', '1199', 'Humanitarian & disaster']].map(([label, number, detail]) => (
                <article className="directory-card" key={label}><div className="service-icon ambulance"><Phone size={16} /></div><div><small>{label}</small><strong>{number}</strong><p>{detail}</p></div><a href={`tel:${number.split(' ')[0]}`}><Phone size={14} /></a></article>
              ))}
            </div></section>
          </section>
        )}

        {view === 'nearby' && <section className="content secondary-view"><div className="page-heading"><div><p className="eyebrow">LOCATION SERVICES</p><h1>Nearby emergency help</h1></div></div><div className="county-toolbar"><label>County<select value={selectedCounty} onChange={(event) => setSelectedCounty(event.target.value)}>{kenyaCounties.map(county => <option key={county}>{county}</option>)}</select></label><label>Search<input value={countyQuery} onChange={(event) => setCountyQuery(event.target.value)} placeholder="Hospital or provider" /></label></div><div className="search-bar"><Search size={16} /><input placeholder="Search hospitals, ambulance or fire services" /><button>Search</button></div><div className="facility-list">{facilities.filter(item => !selectedCounty || item.address.includes(selectedCounty) || item.address.includes('regional') || item.address.includes('Nairobi')).filter(item => !countyQuery || `${item.name} ${item.address}`.toLowerCase().includes(countyQuery.toLowerCase())).map(item => <article className="facility-card" key={item.name}><div className="facility-icon"><Cross size={18} /></div><div><strong>{item.name}</strong><p>{item.type} · {item.address}</p><span className="distance">{item.status}</span></div>{/^\+|^\d/.test(item.status) ? <a className="facility-call" href={`tel:${item.status.replace(/[^+0-9]/g, '')}`} aria-label={`Call ${item.name}`}><Phone size={15} /></a> : <button className="map-locate"><Navigation size={15} /></button>}</article>)}</div></section>}

        {view === 'firstaid' && <section className="content secondary-view"><div className="page-heading"><div><p className="eyebrow">FIRST AID & EMERGENCY EDUCATION</p><h1>What can we help you with?</h1></div></div><div className="firstaid-grid">{firstAid.map(({ title, detail, Icon }) => <motion.button whileHover={{ y: -3 }} className="firstaid-card" key={title} onClick={() => setSelectedAid(title)}>{capturedAidImages[title] ? <img className="firstaid-preview" src={capturedAidImages[title]} alt={`${title} captured reference`} /> : <div className="aid-icon"><Icon size={20} /></div>}<strong>{title}</strong><small>{detail}</small></motion.button>)}</div></section>}

        {view === 'calls' && <section className="content secondary-view"><div className="page-heading"><div><p className="eyebrow">VERIFIED NUMBERS</p><h1>Emergency calls</h1></div></div><div className="calls-grid">{calls.map(([name, number, detail]) => <article className="call-card" key={number}><div className="service-icon ambulance"><Phone size={15} /></div><div><strong>{number}</strong><p>{name}<br />{detail}</p></div><a href={`tel:${number}`}><Phone size={15} /></a></article>)}</div><p className="verification-note">Directory entries must be verified with providers before operational use. Calling a number does not confirm current vehicle availability.</p></section>}

        {view === 'dispatcher' && <section className="content secondary-view"><div className="page-heading"><div><p className="eyebrow">EMERGENCY OPERATIONS</p><h1>Dispatcher dashboard</h1></div><button className="primary-button" onClick={() => notify('No incident data connected')}>Refresh incidents</button></div><div className="ops-grid"><article className="ops-map"><div className="ops-map-header"><span>LIVE INCIDENT MAP</span><strong>No live feed connected</strong></div><div className="ops-map-canvas"><span className="ops-center">Nairobi</span></div></article><div className="ops-list"><div className="ops-stat-row"><article><small>ACTIVE</small><strong>0</strong></article><article><small>AVAILABLE</small><strong>0</strong></article><article><small>ESCALATIONS</small><strong>0</strong></article></div><article className="ops-empty"><Siren size={24} /><strong>No active incidents</strong><p>Authorised incident events will appear here in real time.</p></article><button className="primary-button full-button" onClick={() => notify('Dispatch assignment requires a verified vehicle and responder')}>Assign nearest responder</button></div></div></section>}

        {view === 'responder' && <section className="content secondary-view"><div className="page-heading"><div><p className="eyebrow">RESPONDER OPERATIONS</p><h1>Ambulance dashboard</h1></div><button className="outline-button" onClick={() => notify('Availability updated locally')}>Availability: Standby</button></div><div className="ops-stat-row responder-stats"><article><small>NEW ASSIGNMENTS</small><strong>0</strong></article><article><small>ACTIVE RESPONSE</small><strong>None</strong></article><article><small>UNIT STATUS</small><strong>Standby</strong></article></div><div className="responder-layout"><article className="ops-empty"><Navigation size={24} /><strong>No assignment</strong><p>Emergency assignments require dispatcher acknowledgement.</p></article><div className="response-actions"><button onClick={() => notify('Assignment acceptance requires authorised dispatch')}>Accept assignment</button><button onClick={() => notify('Assignment rejection requires authorised dispatch')}>Reject assignment</button><button onClick={() => notify('Navigation requires a live assignment')}>Navigate to victim</button><button onClick={() => notify('Patient handover requires authorised dispatch')}>Record handover</button></div></div></section>}

        {view === 'profile' && <section className="content secondary-view"><div className="page-heading"><div><p className="eyebrow">PERSONAL HEALTH</p><h1>Account & medical profile</h1></div><button className="primary-button" onClick={saveMedicalProfile}>Save profile</button></div><div className="account-grid"><article className="account-panel"><div className="verification-heading"><strong>Medical information</strong><small>Shared only with an authorised assigned responder</small></div><label>Blood group<select value={medicalProfile.bloodGroup} onChange={(event) => setMedicalProfile((profile:any) => ({...profile, bloodGroup:event.target.value}))}><option value="">Not set</option>{['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(group => <option key={group}>{group}</option>)}</select></label><label>Allergies<input value={medicalProfile.allergies} onChange={(event) => setMedicalProfile((profile:any) => ({...profile, allergies:event.target.value}))} placeholder="Medication or food allergies" /></label><label>Emergency medical notes<textarea value={medicalProfile.medicalNotes} onChange={(event) => setMedicalProfile((profile:any) => ({...profile, medicalNotes:event.target.value}))} placeholder="Conditions, medicines or special instructions" /></label><label className="consent-row"><input type="checkbox" checked={medicalProfile.gpsConsent} onChange={(event) => setMedicalProfile((profile:any) => ({...profile, gpsConsent:event.target.checked}))} /><span>Consent to GPS location sharing during SOS reports</span></label></article><article className="account-panel"><div className="verification-heading"><strong>Account security</strong><small>One-time setup</small></div><div className="security-status"><span>Argon2id password protection</span><strong>Enabled</strong></div><div className="security-status"><span>Multi-factor authentication</span><strong>Not enabled</strong></div><label>Current password<input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label><label>New password<input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="At least 12 characters" /></label><button className="outline-button account-wide" onClick={changePassword}>Change password</button><button className="outline-button account-wide" onClick={() => notify('MFA setup will require an authenticator app')}>Set up MFA</button></article></div></section>}

        {view === 'history' && <section className="content secondary-view"><div className="page-heading"><div><p className="eyebrow">PERSONAL RECORDS</p><h1>Emergency history</h1></div></div><article className="ops-empty history-empty"><ShieldAlert size={24} /><strong>No emergency reports yet</strong><p>Submitted reports and status updates will appear here.</p></article></section>}

        {view === 'admin' && <section className="content secondary-view"><div className="page-heading"><div><p className="eyebrow">SUPER ADMINISTRATION</p><h1>Provider verification</h1></div><button className="primary-button" onClick={() => notify('Administrator authentication required')}>Admin sign in</button></div><div className="ops-stat-row responder-stats"><article><small>COUNTIES</small><strong>47</strong></article><article><small>PENDING REVIEW</small><strong>{verificationRecords.filter(record => record.status === 'PENDING').length}</strong></article><article><small>APPROVED</small><strong>{verificationRecords.filter(record => record.status === 'APPROVED').length}</strong></article></div><div className="verification-layout"><article className="verification-form"><div className="verification-heading"><strong>Add organization</strong><small>Hospital or ambulance provider</small></div><label>Organization type<select value={verificationType} onChange={(event) => setVerificationType(event.target.value as 'Hospital' | 'Ambulance provider')}><option>Hospital</option><option>Ambulance provider</option></select></label><label>Organization name<input value={verificationName} onChange={(event) => setVerificationName(event.target.value)} placeholder="Official registered name" /></label><label>Public telephone<input value={verificationPhone} onChange={(event) => setVerificationPhone(event.target.value)} placeholder="+254..." /></label><label>County<select value={verificationCounty} onChange={(event) => setVerificationCounty(event.target.value)}>{kenyaCounties.map(county => <option key={county}>{county}</option>)}</select></label><label>Verification note<textarea value={verificationNote} onChange={(event) => setVerificationNote(event.target.value)} placeholder="License, documents, coverage or call-back details" /></label><button className="primary-button full-button" onClick={addVerificationRecord}>Submit for verification</button></article><div className="verification-list"><div className="verification-heading"><strong>Verification queue</strong><small>{verificationRecords.length} organizations</small></div>{verificationRecords.map(record => <article className="verification-card" key={record.id}><div><span className={`verification-status ${record.status.toLowerCase()}`}>{record.status}</span><strong>{record.name}</strong><p>{record.type} · {record.county} · {record.phone}</p><small>{record.note}</small></div><div className="verification-actions"><button onClick={() => updateVerificationStatus(record.id, 'APPROVED')}>Approve</button><button onClick={() => updateVerificationStatus(record.id, 'REJECTED')}>Reject</button></div></article>)}</div></div><div className="county-list-preview">{kenyaCounties.map(county => <span key={county}>{county}</span>)}</div></section>}

        {view === 'contacts' && <section className="content secondary-view"><div className="page-heading"><div><p className="eyebrow">PERSONAL SAFETY</p><h1>Emergency contacts</h1></div></div><div className="contact-manager"><article className="account-panel contact-form"><div className="verification-heading"><strong>Add trusted contact</strong><small>Consent is required before sharing incident details</small></div><label>Full name<input value={newContactName} onChange={(event) => setNewContactName(event.target.value)} placeholder="Contact name" /></label><label>Relationship<select value={newContactRelation} onChange={(event) => setNewContactRelation(event.target.value)}><option>Family</option><option>Parent or guardian</option><option>Spouse or partner</option><option>Friend</option><option>Personal doctor</option></select></label><label>Telephone<input value={newContactPhone} onChange={(event) => setNewContactPhone(event.target.value)} placeholder="+254..." /></label><button className="primary-button full-button" onClick={addEmergencyContact}>Add emergency contact</button></article><div className="contacts-grid">{[['MA', 'Mary Asuva', 'Parent · 0712 555 018'], ['DA', 'Daniel Asuva', 'Brother · 0722 410 933'], ['MN', 'Dr. M. Njeri', 'Personal doctor · 0733 202 615']].map(([initials, name, relation]) => <article className="contact-card" key={name}><button onClick={() => notify(`${name} kept in your contact list`)}><X size={14} /></button><div className="avatar">{initials}</div><strong>{name}</strong><p>{relation}</p></article>)}{emergencyContacts.map(contact => <article className="contact-card" key={contact.id}><button onClick={() => removeEmergencyContact(contact.id)} aria-label={`Remove ${contact.name}`}><X size={14} /></button><div className="avatar">{contact.name.split(' ').map(name => name[0]).join('').slice(0,2).toUpperCase()}</div><strong>{contact.name}</strong><p>{contact.relation} · {contact.phone}</p><small className={contact.verified ? 'contact-verified' : 'contact-pending'}>{contact.verified ? 'Verified' : 'Verification pending'}</small></article>)}</div></div></section>}
        </motion.div>
        </AnimatePresence>
      </main>

      {authOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setAuthOpen(false) }}><motion.div className="auth-modal" initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}><button className="modal-close" onClick={() => setAuthOpen(false)}><X size={20} /></button><div className="brand auth-brand"><div className="brand-mark"><span /></div><div><strong>ResQ</strong><small>KENYA</small></div></div>{authMode !== 'reset' && <div className="auth-tabs"><button className={authMode === 'signin' ? 'active' : ''} onClick={() => setAuthMode('signin')}>Sign in</button><button className={authMode === 'signup' ? 'active' : ''} onClick={() => setAuthMode('signup')}>Create account</button></div>}<h2>{authMode === 'signin' ? 'Welcome back' : authMode === 'signup' ? 'Create your ResQ account' : authMode === 'reset' ? 'Choose a new password' : 'Recover account'}</h2>{authMode === 'signin' && <><label>Account type<select value={authRole} onChange={(event) => setAuthRole(event.target.value as 'USER' | 'DISPATCHER' | 'RESPONDER' | 'ADMIN')}><option value="USER">Public user</option><option value="DISPATCHER">Dispatcher</option><option value="RESPONDER">Ambulance responder</option><option value="ADMIN">Super administrator</option></select></label><p className="role-access-note">{authRole === 'USER' ? 'Access personal SOS, medical profile and emergency history.' : authRole === 'DISPATCHER' ? 'Access incident operations and dispatch management.' : authRole === 'RESPONDER' ? 'Access assigned ambulance response workflows.' : 'Access providers, users, counties and system audit logs.'}</p></>}{authMode === 'signup' && <><label>Full name<input value={authName} onChange={(event) => setAuthName(event.target.value)} placeholder="Emmanuel Asuva" /></label><label>Phone number<input value={authPhone} onChange={(event) => setAuthPhone(event.target.value)} placeholder="2547..." /></label></>}{authMode !== 'reset' && <label>Email address<input type="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} placeholder="name@example.com" /></label>}{(authMode === 'signin' || authMode === 'signup') && <label>Password<div className="password-input-wrap"><input type={authPasswordVisible ? 'text' : 'password'} value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} placeholder={authMode === 'signup' ? 'At least 12 characters' : 'Your password'} /><button type="button" aria-label={authPasswordVisible ? 'Hide password' : 'Show password'} onClick={() => setAuthPasswordVisible(value => !value)}>{authPasswordVisible ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label>}{authMode === 'reset' && <><label>New password<div className="password-input-wrap"><input type={resetPasswordVisible ? 'text' : 'password'} value={resetPassword} onChange={(event) => setResetPassword(event.target.value)} placeholder="At least 12 characters" /><button type="button" aria-label={resetPasswordVisible ? 'Hide password' : 'Show password'} onClick={() => setResetPasswordVisible(value => !value)}>{resetPasswordVisible ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label><label>Confirm new password<input type="password" value={resetPasswordConfirm} onChange={(event) => setResetPasswordConfirm(event.target.value)} placeholder="Repeat new password" /></label></>}<button className="confirm-sos" disabled={authLoading} onClick={submitAuth}>{authLoading ? 'Please wait...' : authMode === 'signin' ? 'Sign in' : authMode === 'signup' ? 'Create account' : authMode === 'reset' ? 'Reset password' : 'Send reset link'}</button>{authMode === 'signin' && <button className="auth-recovery" onClick={() => setAuthMode('recovery')}>Forgot password?</button>}<small className="auth-security">Passwords are hashed with Argon2id; reset links expire after 30 minutes.</small></motion.div></div>}

      {sosOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSosOpen(false) }}><motion.div className="sos-modal" initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}><button className="modal-close" onClick={() => setSosOpen(false)}><X size={20} /></button><div className="modal-alert-icon">!</div><p className="eyebrow">NEW EMERGENCY REPORT</p><h2>What happened?</h2><div className="incident-types">{['Medical emergency', 'Road accident', 'Fire', 'Security threat'].map(type => <button key={type} className={selectedType === type ? 'selected' : ''} onClick={() => setSelectedType(type)}>{type}</button>)}</div><textarea value={incidentDetails} onChange={(event) => setIncidentDetails(event.target.value)} placeholder="Add details (optional)" /><label className="consent-row incident-location-consent"><input type="checkbox" checked={shareGpsForIncident} onChange={(event) => setShareGpsForIncident(event.target.checked)} /><span>Share device GPS location with authorized responders</span></label>{gpsNotice && <p className="location-notice">{gpsNotice}</p>}<label className="incident-landmark-label">Nearby landmark or address<input value={incidentLandmark} onChange={(event) => setIncidentLandmark(event.target.value)} placeholder="Building, street, estate, or local landmark" /></label><label className="capture-button"><Camera size={16} /> Capture incident photo<input type="file" accept="image/*" capture="environment" onChange={(event) => void captureIncidentPhoto(event.target.files?.[0])} /></label>{incidentPhoto && <img className="capture-preview" src={incidentPhoto} alt="Captured incident" />}<button className="confirm-sos" onClick={submitIncident}>Submit emergency report</button><small>Direct emergency calls remain available when immediate help is needed.</small></motion.div></div>}

      {selectedAid && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedAid(null) }}><motion.div className="sos-modal aid-modal" initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}><button className="modal-close" onClick={() => setSelectedAid(null)}><X size={20} /></button><p className="eyebrow">FIRST-AID REFERENCE</p><h2>{selectedAid}</h2>{capturedAidImages[selectedAid] ? <img className="aid-modal-image" src={capturedAidImages[selectedAid]} alt={`${selectedAid} captured reference`} /> : <div className="aid-empty"><Camera size={24} /><span>Capture a local reference image</span></div>}<label className="capture-button"><Camera size={16} /> Capture or choose image<input type="file" accept="image/*" capture="environment" onChange={(event) => void captureFirstAidImage(selectedAid, event.target.files?.[0])} /></label><button className="confirm-sos" onClick={() => setSelectedAid(null)}>Close guide</button><small>Captured images support the guide only. Call emergency services immediately when needed.</small></motion.div></div>}
      <div className={`toast ${toast ? 'show' : ''}`}>{toast}</div>
    </div>
  )
}

export default App
