"use client"

import { initializeApp, getApps } from "firebase/app"
import { getMessaging, getToken, isSupported, onMessage, type MessagePayload } from "firebase/messaging"

type ForegroundMessageHandler = (payload: MessagePayload) => void
export const FCM_TOKEN_STORAGE_KEY = "fcm_web_token"

// Set from the o2s_fb_* variables by next.config.mjs (the NEXT_PUBLIC_FIREBASE_* names are its output only).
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

/** The Firebase web settings this build lacks (the hosting's o2s_fb_* variables). */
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

/**
 * Firebase web settings that are set but cannot be right, each as a sentence (Firebase answers such a build with 400
 * INVALID_ARGUMENT from firebaseinstallations.googleapis.com). Only the public web values are read; they are in the
 * page's JavaScript anyway.
 */
export function firebaseConfigProblems() {
  const { config, vapidKey } = getFirebaseConfig()
  const problems: string[] = []
  const appId = config.appId ?? ""
  const sender = config.messagingSenderId ?? ""
  const appMatch = /^1:(\d+):web:[0-9a-f]+$/i.exec(appId)
  if (appId && !appMatch) {
    problems.push(
      /:(android|ios):/i.test(appId)
        ? `appId "${appId}" is an ${/:android:/i.test(appId) ? "Android" : "iOS"} app's id: use the Web app's appId (1:<sender id>:web:...) from Firebase console > Project settings > Your apps.`
        : `appId "${appId}" is not a web app id (expected 1:<sender id>:web:<hex>).`,
    )
  }
  if (appMatch && sender && appMatch[1] !== sender) {
    problems.push(`appId belongs to sender ${appMatch[1]} but messagingSenderId is ${sender}: the two come from different projects or apps.`)
  }
  if (sender && !/^\d+$/.test(sender)) problems.push(`messagingSenderId "${sender}" should be digits only.`)
  if (config.apiKey && !/^AIza[0-9A-Za-z_-]{35}$/.test(config.apiKey)) {
    problems.push(`apiKey (…${config.apiKey.slice(-6)}) does not look like a Firebase web API key (AIza… 39 characters).`)
  }
  if (config.projectId && !/^[a-z0-9-]+$/.test(config.projectId)) problems.push(`projectId "${config.projectId}" has characters a project id cannot have.`)
  if (config.authDomain && config.projectId && !config.authDomain.startsWith(`${config.projectId}.`)) {
    problems.push(`authDomain "${config.authDomain}" is not of project ${config.projectId} (expected ${config.projectId}.firebaseapp.com).`)
  }
  if (vapidKey && !/^[A-Za-z0-9_-]{80,100}$/.test(vapidKey)) problems.push("The VAPID key (web push certificate key pair) does not look right: copy the whole public key from Cloud Messaging > Web configuration.")
  return problems
}

/** The public web settings, for comparing with Firebase console (no secret among them). */
export function firebaseConfigSummary() {
  const { config } = getFirebaseConfig()
  return { projectId: config.projectId ?? "", appId: config.appId ?? "", messagingSenderId: config.messagingSenderId ?? "", apiKeyEnd: (config.apiKey ?? "").slice(-6) }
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
