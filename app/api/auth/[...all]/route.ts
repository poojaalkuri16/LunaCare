import { toNextJsHandler } from 'better-auth/next-js'
import { auth, prepareDatabase } from '@/lib/auth'

const handlers = toNextJsHandler(auth)

async function handleAuthRequest(request: Request, handler: (request: Request) => Promise<Response>) {
  await prepareDatabase()
  return handler(request)
}

export async function GET(request: Request) {
  return handleAuthRequest(request, handlers.GET)
}

export async function POST(request: Request) {
  return handleAuthRequest(request, handlers.POST)
}
