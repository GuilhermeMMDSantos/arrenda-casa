import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

const cookieName = 'kasa_admin_session'
const sessionLifetimeSeconds = 60 * 60 * 12

function sessionSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error('ADMIN_SESSION_SECRET deve ter pelo menos 32 bytes.')
  }
  return secret
}

function sign(payload: string) {
  return createHmac('sha256', sessionSecret()).update(payload).digest('base64url')
}

function decodeSession(value: string) {
  const separator = value.lastIndexOf('.')
  if (separator <= 0) return null

  const payload = value.slice(0, separator)
  const suppliedSignature = value.slice(separator + 1)
  const expectedSignature = sign(payload)
  const supplied = Buffer.from(suppliedSignature, 'base64url')
  const expected = Buffer.from(expectedSignature, 'base64url')

  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null

  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: unknown
      expiresAt?: unknown
      nonce?: unknown
    }
    if (
      typeof session.email !== 'string' ||
      typeof session.expiresAt !== 'number' ||
      typeof session.nonce !== 'string' ||
      session.expiresAt <= Math.floor(Date.now() / 1000)
    ) return null
    return session.email
  } catch {
    return null
  }
}

export async function getAdminEmail() {
  const sessionCookie = (await cookies()).get(cookieName)?.value
  if (!sessionCookie) return null

  const secret = process.env.ADMIN_SESSION_SECRET
  if (!secret || Buffer.byteLength(secret) < 32) return null
  const email = decodeSession(sessionCookie)
  const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  return email && configuredAdminEmail && email === configuredAdminEmail ? email : null
}

export async function setAdminSession(email: string) {
  const expiresAt = Math.floor(Date.now() / 1000) + sessionLifetimeSeconds
  const payload = Buffer.from(JSON.stringify({
    email: email.toLowerCase(),
    expiresAt,
    nonce: randomBytes(16).toString('base64url'),
  })).toString('base64url')
  const sessionCookie = `${payload}.${sign(payload)}`
  const cookieStore = await cookies()

  cookieStore.set(cookieName, sessionCookie, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: sessionLifetimeSeconds,
  })
}

export async function clearAdminSession() {
  const cookieStore = await cookies()
  cookieStore.delete(cookieName)
}

export function isSameOrigin(request: Request) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('host')
  if (!origin || !host) return false

  try {
    const originUrl = new URL(origin)
    const forwardedProtocol = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim()
    const requestProtocol = forwardedProtocol ?? new URL(request.url).protocol.replace(/:$/, '')
    return originUrl.host.toLowerCase() === host.toLowerCase() &&
      originUrl.protocol === `${requestProtocol}:`
  } catch {
    return false
  }
}
