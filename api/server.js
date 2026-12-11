import express from 'express'
import cors from 'cors'
import argon2 from 'argon2'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { createServer } from 'node:http'
import { Server } from 'socket.io'
import { createHash, randomBytes } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'

const serverDirectory = path.dirname(fileURLToPath(import.meta.url))
const projectDirectory = path.resolve(serverDirectory, '..')
const distDirectory = path.join(projectDirectory, 'dist')

const jwtSecret = process.env.JWT_SECRET || 'resq-development-secret-change-in-production'
const databaseFallbackCodes = new Set(['P1000', 'P1001', 'P1002', 'P1003', 'P1008', 'P1010', 'P1011', 'P1013', 'P1014', 'P1017', 'P2021', 'P2022'])
const isDatabaseUnavailable = error => {
  const message = `${error?.message || ''} ${error?.cause?.message || ''}`
  return databaseFallbackCodes.has(error?.code) || /ENOTFOUND|tenant\/user .*not found|Can't reach database server/i.test(message)
}
const demoUsers = []
const demoIncidents = []
const demoAuditLogs = []
const demoPasswordResetTokens = []
const demoVerificationRecords = [
  { id: 'HN-001', type: 'Hospital', name: 'Aga Khan University Hospital, Nairobi', phone: '+254203366100', county: 'Nairobi', note: 'Public number supplied; confirm emergency unit.', status: 'PENDING', createdAt: new Date() },
  { id: 'AP-001', type: 'Ambulance provider', name: 'E-Plus Medical Services', phone: '+254700395395', county: 'Nairobi', note: 'Vehicle and coverage information required.', status: 'PENDING', createdAt: new Date() },
]
let prisma = null

if (process.env.DATABASE_URL) {
  const prismaPackage = await import('@prisma/client')
  const PrismaClient = prismaPackage.PrismaClient || prismaPackage.default?.PrismaClient
  prisma = new PrismaClient()
}

const app = express()
const httpServer = createServer(app)
const io = new Server(httpServer, { cors: { origin: process.env.CLIENT_ORIGIN || '*' } })

app.use(cors({ origin: process.env.CLIENT_ORIGIN || true }))
app.use(express.json({ limit: '8mb' }))

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(7).max(24),
  password: z.string().min(12).max(128),
})

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(128),
  role: z.enum(['USER', 'DISPATCHER', 'RESPONDER', 'ADMIN']).optional(),
})

if (!prisma) {
  const seedPassword = await argon2.hash('ResQDemo123!', { type: argon2.argon2id })
  demoUsers.push(
    { id: 'demo-user', fullName: 'Public Demo User', email: 'public@resq.test', phone: '254700000001', passwordHash: seedPassword, role: 'USER', createdAt: new Date() },
    { id: 'demo-dispatcher', fullName: 'Dispatch Demo', email: 'dispatcher@resq.test', phone: '254700000002', passwordHash: seedPassword, role: 'DISPATCHER', createdAt: new Date() },
    { id: 'demo-responder', fullName: 'Responder Demo', email: 'responder@resq.test', phone: '254700000003', passwordHash: seedPassword, role: 'RESPONDER', createdAt: new Date() },
    { id: 'demo-admin', fullName: 'Administrator Demo', email: 'admin@resq.test', phone: '254700000004', passwordHash: seedPassword, role: 'ADMIN', createdAt: new Date() },
  )
}

function createToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, email: user.email }, jwtSecret, { expiresIn: '1h', issuer: 'resq-kenya' })
}

function requireAuth(request, response, next) {
  const authorization = request.headers.authorization
  if (!authorization?.startsWith('Bearer ')) return response.status(401).json({ error: 'Authentication required' })

  try {
    request.auth = jwt.verify(authorization.slice(7), jwtSecret, { issuer: 'resq-kenya' })
    next()
  } catch {
    response.status(401).json({ error: 'Invalid or expired session' })
  }
}

function optionalAuth(request) {
  const authorization = request.headers.authorization
  if (!authorization?.startsWith('Bearer ')) return null
  try { return jwt.verify(authorization.slice(7), jwtSecret, { issuer: 'resq-kenya' }) } catch { return null }
}

function requireRole(...roles) {
  return (request, response, next) => {
    if (!roles.includes(request.auth.role)) return response.status(403).json({ error: 'Insufficient role permissions' })
    next()
  }
}

function addAudit(action, entity, entityId, actorId = null, metadata = null) {
  const entry = { id: crypto.randomUUID(), action, entity, entityId, actorId, metadata, createdAt: new Date() }
  demoAuditLogs.unshift(entry)
  io.emit('audit:created', entry)
}

app.get('/api/weather', async (request, response) => {
  const county = typeof request.query.county === 'string' ? request.query.county.trim().slice(0, 80) : 'Nairobi'
  try {
    const geocodeResponse = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(`${county}, Kenya`)}&count=1&language=en&format=json`)
    if (!geocodeResponse.ok) throw new Error('Weather geocoding unavailable')
    const geocode = await geocodeResponse.json()
    const location = geocode.results?.[0]
    if (!location) return response.status(404).json({ error: 'County location unavailable' })

    const weatherResponse = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&timezone=Africa%2FNairobi`)
    if (!weatherResponse.ok) throw new Error('Weather forecast unavailable')
    const forecast = await weatherResponse.json()
    response.json({
      county,
      location: { name: location.name, latitude: location.latitude, longitude: location.longitude },
      current: forecast.current,
      timezone: 'Africa/Nairobi',
      source: 'Open-Meteo',
    })
  } catch (error) {
    console.error(error)
    response.status(502).json({ error: 'Unable to retrieve weather' })
  }
})

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', database: prisma ? 'configured' : 'demo', timestamp: new Date().toISOString() })
})

app.post('/api/auth/register', async (request, response) => {
  const parsed = registerSchema.safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Invalid registration details', fields: parsed.error.flatten() })

  try {
    const passwordHash = await argon2.hash(parsed.data.password, { type: argon2.argon2id })
    let user

    if (prisma) {
      user = await prisma.user.create({
        data: { fullName: parsed.data.fullName, email: parsed.data.email.toLowerCase(), phone: parsed.data.phone, passwordHash, role: 'USER' },
      })
    } else {
      if (demoUsers.some(existing => existing.email === parsed.data.email.toLowerCase())) {
        return response.status(409).json({ error: 'An account already exists for this email' })
      }
      user = {
        id: crypto.randomUUID(),
        fullName: parsed.data.fullName,
        email: parsed.data.email.toLowerCase(),
        phone: parsed.data.phone,
        passwordHash,
        role: 'USER',
        createdAt: new Date(),
      }
      demoUsers.push(user)
    }

    addAudit('USER_REGISTERED', 'User', user.id, user.id)
    response.status(201).json({ token: createToken(user), user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role } })
  } catch (error) {
    if (error?.code === 'P2002') return response.status(409).json({ error: 'An account already exists for this email or phone number' })
    if (isDatabaseUnavailable(error)) {
      if (demoUsers.some(existing => existing.email === parsed.data.email.toLowerCase())) {
        return response.status(409).json({ error: 'An account already exists for this email' })
      }
      const passwordHash = await argon2.hash(parsed.data.password, { type: argon2.argon2id })
      const user = {
        id: crypto.randomUUID(),
        fullName: parsed.data.fullName,
        email: parsed.data.email.toLowerCase(),
        phone: parsed.data.phone,
        passwordHash,
        role: 'USER',
        createdAt: new Date(),
      }
      demoUsers.push(user)
      addAudit('USER_REGISTERED_OFFLINE_FALLBACK', 'User', user.id, user.id, { database: 'unavailable' })
      return response.status(201).json({ token: createToken(user), user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role }, persistence: 'session-only' })
    }
    console.error('Registration failed:', error?.code || error?.name || 'unknown error')
    response.status(503).json({ error: 'Account storage is unavailable. Check the Supabase connection and schema, then retry.' })
  }
})

app.post('/api/auth/login', async (request, response) => {
  const parsed = loginSchema.safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Invalid login details' })

  try {
    const email = parsed.data.email.toLowerCase()
    const user = prisma
      ? await prisma.user.findUnique({ where: { email } })
      : demoUsers.find(existing => existing.email === email)

    if (!user || !(await argon2.verify(user.passwordHash, parsed.data.password))) {
      return response.status(401).json({ error: 'Invalid email or password' })
    }
    if (parsed.data.role && user.role !== parsed.data.role) {
      return response.status(403).json({ error: `This account is registered as ${user.role}, not ${parsed.data.role}` })
    }

    addAudit('USER_LOGIN', 'User', user.id, user.id)
    response.json({ token: createToken(user), user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role } })
  } catch (error) {
    if (isDatabaseUnavailable(error)) {
      const fallbackUser = demoUsers.find(existing => existing.email === parsed.data.email.toLowerCase())
      if (!fallbackUser || !(await argon2.verify(fallbackUser.passwordHash, parsed.data.password))) {
        return response.status(401).json({ error: 'Account is not available in session-only mode. Create an account again.' })
      }
      if (parsed.data.role && fallbackUser.role !== parsed.data.role) {
        return response.status(403).json({ error: `This account is registered as ${fallbackUser.role}, not ${parsed.data.role}` })
      }
      addAudit('USER_LOGIN_OFFLINE_FALLBACK', 'User', fallbackUser.id, fallbackUser.id, { database: 'unavailable' })
      return response.json({ token: createToken(fallbackUser), user: { id: fallbackUser.id, fullName: fallbackUser.fullName, email: fallbackUser.email, role: fallbackUser.role }, persistence: 'session-only' })
    }
    console.error('Login failed:', error?.code || error?.name || 'unknown error')
    response.status(503).json({ error: 'Account storage is unavailable. Check the Supabase connection and schema, then retry.' })
  }
})

app.get('/api/auth/me', requireAuth, (request, response) => {
  response.json({ user: request.auth })
})

app.patch('/api/auth/password', requireAuth, async (request, response) => {
  const schema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: z.string().min(12).max(128) })
  const parsed = schema.safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Current password and a 12-character new password are required' })

  try {
    const user = prisma
      ? await prisma.user.findUnique({ where: { id: request.auth.sub } })
      : demoUsers.find(existing => existing.id === request.auth.sub)
    if (!user) return response.status(404).json({ error: 'Account not found' })
    if (!(await argon2.verify(user.passwordHash, parsed.data.currentPassword))) return response.status(401).json({ error: 'Current password is incorrect' })

    const passwordHash = await argon2.hash(parsed.data.newPassword, { type: argon2.argon2id })
    if (prisma) await prisma.user.update({ where: { id: user.id }, data: { passwordHash } })
    else user.passwordHash = passwordHash

    addAudit('PASSWORD_CHANGED', 'User', user.id, user.id)
    response.json({ status: 'PASSWORD_CHANGED' })
  } catch (error) {
    console.error(error)
    response.status(500).json({ error: 'Unable to change password' })
  }
})

app.post('/api/auth/recovery', async (request, response) => {
  const parsed = z.object({ email: z.string().email() }).safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'A valid email address is required' })
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    return response.status(503).json({ error: 'Password reset email is not configured. Configure RESEND_API_KEY and EMAIL_FROM.' })
  }

  const email = parsed.data.email.toLowerCase()
  try {
    const user = prisma
      ? await prisma.user.findUnique({ where: { email } })
      : demoUsers.find(existing => existing.email === email)

    if (!user) return response.json({ status: 'RECOVERY_REQUEST_ACCEPTED' })

    const token = randomBytes(32).toString('base64url')
    const tokenHash = createHash('sha256').update(token).digest('hex')
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000)
    if (prisma) {
      await prisma.passwordResetToken.create({ data: { tokenHash, userId: user.id, expiresAt } })
    } else {
      demoPasswordResetTokens.push({ tokenHash, userId: user.id, expiresAt, consumedAt: null })
    }

    const resetUrl = new URL('/', process.env.PUBLIC_APP_URL || `${request.protocol}://${request.get('host')}`)
    resetUrl.searchParams.set('reset_token', token)
    const mailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [email],
        subject: 'Reset your ResQ Kenya password',
        html: `<p>Use this link to reset your ResQ Kenya password. It expires in 30 minutes.</p><p><a href="${resetUrl.toString()}">Reset password</a></p><p>If you did not request this, ignore this email.</p>`,
      }),
    })
    if (!mailResponse.ok) {
      console.error('Password reset email provider returned:', mailResponse.status)
      return response.status(502).json({ error: 'Could not send the password reset email. Try again later.' })
    }

    addAudit('PASSWORD_RECOVERY_REQUESTED', 'User', user.id, user.id)
    response.json({ status: 'RECOVERY_REQUEST_ACCEPTED' })
  } catch (error) {
    console.error('Password recovery failed:', error?.code || error?.name || 'unknown error')
    response.status(503).json({ error: 'Password reset is temporarily unavailable.' })
  }
})

app.post('/api/auth/reset', async (request, response) => {
  const parsed = z.object({ token: z.string().min(20).max(200), newPassword: z.string().min(12).max(128) }).safeParse(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'A valid reset link and a 12-character password are required.' })

  try {
    const tokenHash = createHash('sha256').update(parsed.data.token).digest('hex')
    const now = new Date()
    const passwordHash = await argon2.hash(parsed.data.newPassword, { type: argon2.argon2id })
    let userId

    if (prisma) {
      const reset = await prisma.passwordResetToken.findUnique({ where: { tokenHash } })
      if (!reset || reset.consumedAt || reset.expiresAt <= now) return response.status(400).json({ error: 'This password reset link is invalid or expired.' })
      await prisma.$transaction([
        prisma.user.update({ where: { id: reset.userId }, data: { passwordHash } }),
        prisma.passwordResetToken.update({ where: { id: reset.id }, data: { consumedAt: now } }),
      ])
      userId = reset.userId
    } else {
      const reset = demoPasswordResetTokens.find(item => item.tokenHash === tokenHash)
      if (!reset || reset.consumedAt || reset.expiresAt <= now) return response.status(400).json({ error: 'This password reset link is invalid or expired.' })
      const user = demoUsers.find(item => item.id === reset.userId)
      if (!user) return response.status(400).json({ error: 'This password reset link is invalid or expired.' })
      user.passwordHash = passwordHash
      reset.consumedAt = now
      userId = user.id
    }

    addAudit('PASSWORD_RESET_COMPLETED', 'User', userId, userId)
    response.json({ status: 'PASSWORD_RESET' })
  } catch (error) {
    console.error('Password reset failed:', error?.code || error?.name || 'unknown error')
    response.status(503).json({ error: 'Password reset is temporarily unavailable.' })
  }
})

app.post('/api/incidents', async (request, response) => {
  const { category, details, latitude, longitude, consentLocation, photoDataUrl, landmark } = request.body
  const allowedCategories = ['MEDICAL', 'ACCIDENT', 'ROAD_ACCIDENT', 'Fire', 'FIRE', 'SECURITY', 'MISSING_PERSON', 'DISASTER']

  if (!category || !allowedCategories.includes(category)) return response.status(400).json({ error: 'A valid emergency category is required' })

  try {
    const authenticatedUser = optionalAuth(request)
    const normalizedCategory = category === 'Fire' || category === 'ROAD_ACCIDENT' ? (category === 'Fire' ? 'FIRE' : 'ACCIDENT') : category
    const latitudeValue = consentLocation !== false && Number.isFinite(Number(latitude)) ? Number(latitude) : null
    const longitudeValue = consentLocation !== false && Number.isFinite(Number(longitude)) ? Number(longitude) : null
    const reference = `RQ-${Date.now().toString().slice(-8)}`

    let incident
    if (prisma) {
      incident = await prisma.emergencyIncident.create({
        data: {
          category: normalizedCategory,
          details: typeof details === 'string' ? details.slice(0, 2000) : null,
          latitude: latitudeValue,
          longitude: longitudeValue,
          landmark: typeof landmark === 'string' ? landmark.trim().slice(0, 300) || null : null,
          consentLocation: consentLocation !== false,
          photoDataUrl: typeof photoDataUrl === 'string' && photoDataUrl.startsWith('data:image/') ? photoDataUrl.slice(0, 7000000) : null,
          userId: authenticatedUser?.sub || null,
          reference,
          locations: latitudeValue !== null && longitudeValue !== null ? { create: { latitude: latitudeValue, longitude: longitudeValue } } : undefined,
        },
        include: { locations: true },
      })
    } else {
      incident = {
        id: crypto.randomUUID(), category: normalizedCategory,
        details: typeof details === 'string' ? details.slice(0, 2000) : null,
        latitude: latitudeValue, longitude: longitudeValue, status: 'RECEIVED', reference,
        landmark: typeof landmark === 'string' ? landmark.trim().slice(0, 300) || null : null,
        photoDataUrl: typeof photoDataUrl === 'string' ? photoDataUrl : undefined,
        ownerId: authenticatedUser?.sub || null,
        createdAt: new Date(), updatedAt: new Date(),
      }
      demoIncidents.unshift(incident)
    }

    addAudit('INCIDENT_CREATED', 'EmergencyIncident', incident.id, null, { category: normalizedCategory })
    io.emit('incident:created', incident)
    response.status(201).json({ incident, dispatchStatus: 'NOT_LIVE', note: 'No live responder was contacted. Call an emergency number for immediate assistance.' })
  } catch (error) {
    console.error(error)
    response.status(500).json({ error: 'Unable to create the emergency incident' })
  }
})

app.get('/api/incidents', requireAuth, async (request, response) => {
  if (['DISPATCHER', 'RESPONDER', 'ADMIN'].includes(request.auth.role)) {
    if (!prisma) return response.json({ incidents: demoIncidents, database: 'demo' })
  } else if (!prisma) {
    return response.json({ incidents: demoIncidents.filter(incident => incident.ownerId === request.auth.sub), database: 'demo' })
  }

  try {
    const incidents = await prisma.emergencyIncident.findMany({
      orderBy: { createdAt: 'desc' }, take: 100,
      include: { locations: { orderBy: { createdAt: 'desc' }, take: 1 } },
    })
    response.json({ incidents, database: 'postgresql' })
  } catch (error) {
    console.error(error)
    response.status(500).json({ error: 'Unable to retrieve incidents' })
  }
})

app.patch('/api/incidents/:id/status', requireAuth, requireRole('DISPATCHER', 'ADMIN'), async (request, response) => {
  const allowedStatuses = ['RECEIVED', 'PENDING_DISPATCH', 'AMBULANCE_ASSIGNED', 'RESPONDING', 'ARRIVED', 'PATIENT_HANDOVER', 'CLOSED']
  const status = request.body.status
  if (!allowedStatuses.includes(status)) return response.status(400).json({ error: 'Invalid incident status' })

  let incident
  if (prisma) {
    incident = await prisma.emergencyIncident.update({
      where: { id: request.params.id },
      data: {
        status,
        statusHistory: { create: { status, actorId: request.auth.sub } },
      },
      include: { statusHistory: true },
    })
  } else {
    incident = demoIncidents.find(item => item.id === request.params.id)
    if (!incident) return response.status(404).json({ error: 'Incident not found' })
    incident.status = status
    incident.updatedAt = new Date()
  }

  addAudit('INCIDENT_STATUS_CHANGED', 'EmergencyIncident', incident.id, request.auth.sub, { status })
  io.emit('incident:status', incident)
  response.json({ incident })
})

app.get('/api/verifications', requireAuth, requireRole('DISPATCHER', 'ADMIN'), (_request, response) => {
  response.json({ records: demoVerificationRecords, database: prisma ? 'postgresql-prisma' : 'demo' })
})

app.post('/api/verifications', requireAuth, requireRole('ADMIN'), async (request, response) => {
  const { type, name, phone, county, note } = request.body
  if (!['Hospital', 'Ambulance provider'].includes(type) || typeof name !== 'string' || name.trim().length < 2 || typeof phone !== 'string' || phone.trim().length < 7) {
    return response.status(400).json({ error: 'Valid organization type, name and telephone are required' })
  }

  const record = {
    id: `${type === 'Hospital' ? 'HN' : 'AP'}-${Date.now().toString().slice(-6)}`,
    type,
    name: name.trim(),
    phone: phone.trim(),
    county: typeof county === 'string' ? county : 'Unknown',
    note: typeof note === 'string' && note.trim() ? note.trim() : 'Awaiting documents and verification.',
    status: 'PENDING',
    createdAt: new Date(),
  }

  if (prisma) {
    try {
      if (type === 'Hospital') {
        await prisma.hospital.create({ data: { name: record.name, phone: record.phone, verified: false } })
      } else {
        await prisma.ambulanceProvider.create({ data: { name: record.name, phone: record.phone, verified: false } })
      }
    } catch (error) {
      console.error(error)
      return response.status(500).json({ error: 'Unable to register organization' })
    }
  }

  demoVerificationRecords.unshift(record)
  addAudit('PROVIDER_SUBMITTED', type, record.id, request.auth.sub, { name: record.name, county: record.county })
  io.emit('verification:submitted', record)
  response.status(201).json({ record })
})

app.patch('/api/verifications/:id/status', requireAuth, requireRole('ADMIN'), (request, response) => {
  const status = request.body.status
  if (!['APPROVED', 'REJECTED'].includes(status)) return response.status(400).json({ error: 'Status must be APPROVED or REJECTED' })

  const record = demoVerificationRecords.find(item => item.id === request.params.id)
  if (!record) return response.status(404).json({ error: 'Verification record not found' })

  record.status = status
  record.updatedAt = new Date()
  addAudit(status === 'APPROVED' ? 'PROVIDER_APPROVED' : 'PROVIDER_REJECTED', record.type, record.id, request.auth.sub, { name: record.name })
  io.emit('verification:status', record)
  response.json({ record })
})

app.get('/api/audit-logs', requireAuth, requireRole('DISPATCHER', 'ADMIN'), (_request, response) => {
  response.json({ logs: demoAuditLogs, database: prisma ? 'postgresql-prisma' : 'demo' })
})

io.on('connection', socket => socket.emit('connection:ready', { status: 'connected' }))

if (existsSync(distDirectory)) {
  app.use(express.static(distDirectory, { maxAge: '1h' }))
  app.use((request, response, next) => {
    if (request.method !== 'GET' || request.path.startsWith('/api') || request.path.includes('.')) return next()
    response.sendFile(path.join(distDirectory, 'index.html'))
  })
}

const port = Number(process.env.PORT || 4000)
httpServer.listen(port, () => console.log(`ResQ API listening on http://127.0.0.1:${port}`))
