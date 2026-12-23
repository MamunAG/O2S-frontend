"use client"

import { initializeApp, getApps } from "firebase/app"
import { getMessaging, getToken, isSupported, onMessage, type MessagePayload } from "firebase/messaging"

type ForegroundMessageHandler = (payload: MessagePayload) => void
export const FCM_TOKEN_STORAGE_KEY = "fcm_web_token"

// Set from the o2s_fb_* variables (or NEXT_PUBLIC_FIREBASE_*) by next.config.mjs.
function getFirebaseConfig() {
  const config = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  }
  // optional: messaging works without them
  const optional = {
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || undefined,
    measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || undefined,
  }

  const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY
  const configured = Object.values(config).every(Boolean) && Boolean(vapidKey)

  return {
    config: { ...config, ...optional },
    vapidKey,
    configured,
  }
}

export function isFirebaseMessagingConfigured() {
  return getFirebaseConfig().configured
}

/** The Firebase web settings this build lacks (the deploy's o2s_fb_* / NEXT_PUBLIC_FIREBASE_* variables). */
export function missingFirebaseConfigKeys() {
  const { config, vapidKey } = getFirebaseConfig()
  const required: Record<string, unknown> = {
    apiKey: config.apiKey,
    authDomain: config.authDomain,
    projectId: config.projectId,
    messagingSenderId: config.messagingSenderId,
    appId: config.appId,
    vapidKey,
  }
  return Object.entries(required).filter(([, value]) => !value).map(([key]) => key)
}

function buildServiceWorkerUrl() {
  const { config } = getFirebaseConfig()
  const params = new URLSearchParams()

  Object.entries(config).forEach(([key, value]) => {
    if (value) {
      params.set(key, value)
    }
  })

  return `/firebase-messaging-sw.js?${params.toString()}`
}

export async function requestFirebaseMessagingToken() {
  const { config, vapidKey, configured } = getFirebaseConfig()

  if (!configured || !vapidKey) {
    return null
  }

  if (!("Notification" in window) || !("serviceWorker" in navigator)) {
    return null
  }

  const supported = await isSupported()

  if (!supported) {
    return null
  }

  const permission = await Notification.requestPermission()

  if (permission !== "granted") {
    return null
  }

  const app = getApps().length ? getApps()[0]! : initializeApp(config)
  const messaging = getMessaging(app)
  const serviceWorkerRegistration = await navigator.serviceWorker.register(buildServiceWorkerUrl())

  const token = await getToken(messaging, {
    vapidKey,
    serviceWorkerRegistration,
  })
  if (token) window.localStorage.setItem(FCM_TOKEN_STORAGE_KEY, token)
  return token
}

/** Why this browser cannot take push, before asking Firebase: missing web settings, no support, or the permission. */
export async function diagnosePushSupport(): Promise<{
  missing: string[]
  supported: boolean
  unsupportedReason?: string
  permission: NotificationPermission | "unsupported"
}> {
  const missing = missingFirebaseConfigKeys()
  if (!("Notification" in window)) return { missing, supported: false, unsupportedReason: "This browser has no notifications.", permission: "unsupported" }
  if (!("serviceWorker" in navigator)) {
    return { missing, supported: false, unsupportedReason: "This browser has no service workers (a private window, or not https).", permission: Notification.permission }
  }
  const supported = await isSupported().catch(() => false)
  return {
    missing,
    supported,
    unsupportedReason: supported ? undefined : "Firebase Messaging does not support this browser.",
    permission: Notification.permission,
  }
}

export async function listenForForegroundMessages(handler: ForegroundMessageHandler) {
  const { config, configured } = getFirebaseConfig()

  if (!configured) {
    return () => undefined
  }

  const supported = await isSupported()

  if (!supported) {
    return () => undefined
  }

  const app = getApps().length ? getApps()[0]! : initializeApp(config)
  const messaging = getMessaging(app)

  return onMessage(messaging, handler)
}
