import { createReadStream, promises as fs } from 'fs'
import path from 'path'
import { Readable } from 'stream'
import { loadPitch, pitchDir, pitchFiles } from '../../../../../lib/pitches'

/**
 * A file of a private pitch page (lib/pitches.ts): its watermarked videos,
 * their posters and the business's logo. Only files the pitch's manifest names
 * are served, and only with the right key; anything else is a plain 404, the
 * same as a pitch that does not exist.
 *
 * Videos answer byte ranges (206): Safari on an iPhone will not play or seek
 * an MP4 served without them. Nothing is cached by shared caches, and the
 * response says inline, never attachment.
 */
export const dynamic = 'force-dynamic'

const TYPES: Record<string, string> = { '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.png': 'image/png' }
const notFound = () => new Response(null, { status: 404 })

export async function GET(req: Request, { params }: { params: Promise<{ key: string; file: string }> }) {
  const { key, file } = await params
  const pitch = await loadPitch(key)
  if (!pitch || !pitchFiles(pitch).has(file)) return notFound()
  const full = path.join(pitchDir(), key, file)
  let size: number
  try {
    size = (await fs.stat(full)).size
  } catch {
    return notFound()
  }
  const headers: Record<string, string> = {
    'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
    'Content-Disposition': 'inline',
    'Cache-Control': 'private, max-age=3600',
    'Accept-Ranges': 'bytes',
    'X-Robots-Tag': 'noindex, nofollow',
    'Referrer-Policy': 'no-referrer',
  }
  const range = req.headers.get('range')?.match(/^bytes=(\d*)-(\d*)$/)
  if (range && (range[1] || range[2])) {
    let start = range[1] ? Number(range[1]) : size - Number(range[2])
    let end = range[1] && range[2] ? Number(range[2]) : size - 1
    start = Math.max(0, start)
    end = Math.min(end, size - 1)
    if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } })
    const body = Readable.toWeb(createReadStream(full, { start, end })) as ReadableStream
    return new Response(body, {
      status: 206,
      headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1) },
    })
  }
  const body = Readable.toWeb(createReadStream(full)) as ReadableStream
  return new Response(body, { headers: { ...headers, 'Content-Length': String(size) } })
}
