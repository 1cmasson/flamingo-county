import type { CollectionConfig } from 'payload'
import { isOwnerUser } from '../lib/hqOwner'

/**
 * The owner's devices that get an alert when something waits for his tap
 * (lib/hqPush.ts). One row per browser push subscription, saved by the
 * "Turn on alerts on this device" button on the approvals inbox
 * (/admin/hq/inbox) and removed when the push service says it is gone.
 *
 * Deliberately absent from the MCP plugin's list: a client that could add a
 * row here could have every approval alert sent to its own endpoint.
 */
export const HqPushSubscriptions: CollectionConfig = {
  slug: 'hq-push-subscriptions',
  // Rows are written only by app/api/hq/push (owner-checked, local API). Through
  // the admin or REST, only the owner may see or remove his devices, and nobody
  // may add or change one: another login could otherwise route the alerts to itself.
  access: {
    read: ({ req }) => isOwnerUser(req.user),
    delete: ({ req }) => isOwnerUser(req.user),
    create: () => false,
    update: () => false,
  },
  admin: {
    group: 'HQ',
    useAsTitle: 'device',
    defaultColumns: ['device', 'lastSentAt', 'createdAt'],
    description: 'Devices that get an alert when an approval is waiting. Turn them on from the HQ inbox.',
  },
  defaultSort: '-createdAt',
  fields: [
    // The push service's URL for this browser: unique, it is how a device is recognised again.
    { name: 'endpoint', type: 'text', required: true, unique: true, index: true, admin: { readOnly: true } },
    { name: 'p256dh', type: 'text', required: true, admin: { readOnly: true, hidden: true } },
    { name: 'auth', type: 'text', required: true, admin: { readOnly: true, hidden: true } },
    { name: 'user', type: 'relationship', relationTo: 'users', admin: { readOnly: true } },
    // "iPhone · Safari", from the user agent: only so the owner can tell his devices apart.
    { name: 'device', type: 'text', admin: { readOnly: true } },
    { name: 'lastSentAt', type: 'date', admin: { readOnly: true } },
    { name: 'failures', type: 'number', defaultValue: 0, admin: { readOnly: true } },
  ],
}
