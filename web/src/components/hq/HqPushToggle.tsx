'use client'

import { useEffect, useState } from 'react'

const base = 'hq-inbox'
const SW_URL = '/hq-sw.js'
const SW_SCOPE = '/admin/hq/'

type State = 'loading' | 'unsupported' | 'denied' | 'off' | 'on' | 'working'

/** The VAPID public key (URL-safe base64) as the bytes `subscribe` wants. */
function keyBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

/**
 * "Turn on alerts on this device": registers the HQ service worker
 * (public/hq-sw.js), asks for permission on the tap (iOS only allows that from
 * a tap, and only in a Home Screen app), subscribes, and saves the
 * subscription for the owner (app/api/hq/push).
 */
export function HqPushToggle({ vapidKey, csrf, canDecide }: { vapidKey: string | null; csrf: string; canDecide: boolean }) {
  const [state, setState] = useState<State>('loading')
  const [note, setNote] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    ;(async () => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        if (alive) setState('unsupported')
        return
      }
      if (Notification.permission === 'denied') {
        if (alive) setState('denied')
        return
      }
      const reg = await navigator.serviceWorker.getRegistration(SW_SCOPE)
      const sub = await reg?.pushManager.getSubscription()
      if (alive) setState(sub ? 'on' : 'off')
    })().catch(() => alive && setState('unsupported'))
    return () => {
      alive = false
    }
  }, [])

  const post = (method: 'POST' | 'DELETE', body: unknown) =>
    fetch('/api/hq/push', {
      method,
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json', 'x-hq-csrf': csrf },
      body: JSON.stringify(body),
    }).then(async (res) => {
      const json = (await res.json().catch(() => ({}))) as { error?: string; delivered?: number }
      if (!res.ok) throw new Error(json.error ?? `Error ${res.status}`)
      return json
    })

  async function turnOn() {
    if (!vapidKey) return
    setState('working')
    setNote(null)
    try {
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        setState(permission === 'denied' ? 'denied' : 'off')
        return
      }
      const reg = await navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE })
      await navigator.serviceWorker.ready
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(vapidKey) }))
      await post('POST', { subscription: sub.toJSON() })
      setState('on')
      setNote('Alerts are on for this device.')
    } catch (err) {
      setState('off')
      setNote(err instanceof Error ? err.message : 'Could not turn alerts on.')
    }
  }

  async function turnOff() {
    setState('working')
    setNote(null)
    try {
      const reg = await navigator.serviceWorker.getRegistration(SW_SCOPE)
      const sub = await reg?.pushManager.getSubscription()
      if (sub) {
        await post('DELETE', { endpoint: sub.endpoint }).catch(() => undefined)
        await sub.unsubscribe()
      }
      setState('off')
      setNote('Alerts are off for this device.')
    } catch (err) {
      setState('on')
      setNote(err instanceof Error ? err.message : 'Could not turn alerts off.')
    }
  }

  async function test() {
    setNote(null)
    try {
      const { delivered } = await post('POST', { test: true })
      setNote(delivered ? 'Test alert sent.' : 'No device took the test alert.')
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Could not send a test alert.')
    }
  }

  return (
    <section className={`${base}__push`} aria-label="Alerts">
      {!vapidKey ? (
        <p className={`${base}__meta`}>Phone alerts aren&apos;t set up on the server yet (VAPID keys). The inbox works without them.</p>
      ) : !canDecide ? null : state === 'unsupported' ? (
        <p className={`${base}__meta`}>This browser can&apos;t show alerts. On iPhone, add this page to the Home Screen and open it from there.</p>
      ) : state === 'denied' ? (
        <p className={`${base}__meta`}>Alerts are blocked for this site. Allow notifications in the device settings, then reload.</p>
      ) : state === 'on' ? (
        <div className={`${base}__push-row`}>
          <span>🔔 Alerts are on for this device.</span>
          <button className={`${base}__btn ${base}__btn--small`} onClick={test} type="button">
            Send a test
          </button>
          <button className={`${base}__btn ${base}__btn--small ${base}__btn--no`} onClick={turnOff} type="button">
            Turn off
          </button>
        </div>
      ) : (
        <button
          className={`${base}__btn ${base}__btn--yes`}
          disabled={state === 'loading' || state === 'working'}
          onClick={turnOn}
          type="button"
        >
          {state === 'working' ? 'Turning on…' : '🔔 Turn on alerts on this device'}
        </button>
      )}
      {note && (
        <p className={`${base}__meta`} role="status">
          {note}
        </p>
      )}
      <p className={`${base}__meta`}>
        On iPhone, alerts only work after you add this page to the Home Screen (Share → Add to Home Screen, iOS 16.4 or later) and
        turn them on from there.
      </p>
    </section>
  )
}
