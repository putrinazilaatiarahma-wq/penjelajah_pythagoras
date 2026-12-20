import {
  HttpError,
  handleArriveStation,
  handleSubmitAnswer,
  handleTeacherRoomAction,
  isAdminSdkConfigured,
  verifyFirebaseIdToken,
} from '../../server/firebaseBackend.ts';
import { PUBLIC_QUESTIONS } from '../../server/questions.ts';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const normalizedPath = url.pathname
    .replace(/^\/\.netlify\/functions\/api/, '')
    .replace(/^\/api/, '');

  if (req.method === 'GET' && normalizedPath === '/health') {
    return jsonResponse(200, {
      ok: true,
      adminSdkConfigured: isAdminSdkConfigured(),
      questionCount: PUBLIC_QUESTIONS.length,
      serverNow: Date.now(),
    });
  }

  if (req.method === 'GET' && normalizedPath === '/questions') {
    return jsonResponse(200, { questions: PUBLIC_QUESTIONS, serverNow: Date.now() });
  }

  if (req.method === 'POST' && normalizedPath === '/stations/arrive') {
    try {
      const user = await verifyFirebaseIdToken(
        req.headers.get('authorization') || undefined
      );
      const body = (await req.json()) as Record<string, unknown>;
      const result = await handleArriveStation(user, {
        roomId: String(body?.roomId || ''),
        questionIndex: Number(body?.questionIndex),
      });
      return jsonResponse(200, result);
    } catch (err) {
      if (err instanceof HttpError) {
        return jsonResponse(err.status, { error: err.message });
      }
      console.error('[netlify/api stations/arrive] Error:', err);
      return jsonResponse(500, {
        error: 'Terjadi kesalahan server saat mencatat kedatangan pos.',
      });
    }
  }

  if (req.method === 'POST' && normalizedPath === '/answers/submit') {
    try {
      const user = await verifyFirebaseIdToken(
        req.headers.get('authorization') || undefined
      );
      const body = (await req.json()) as Record<string, unknown>;
      const result = await handleSubmitAnswer(user, {
        roomId: String(body?.roomId || ''),
        questionIndex: Number(body?.questionIndex),
        choice:
          body?.choice === null || body?.choice === undefined
            ? null
            : Number(body.choice),
        timeout: Boolean(body?.timeout),
      });
      return jsonResponse(200, result);
    } catch (err) {
      if (err instanceof HttpError) {
        return jsonResponse(err.status, { error: err.message });
      }
      console.error('[netlify/api answers/submit] Error:', err);
      return jsonResponse(500, {
        error: 'Terjadi kesalahan server saat menilai jawaban.',
      });
    }
  }

  if (req.method === 'POST' && normalizedPath === '/teacher/room-action') {
    try {
      const user = await verifyFirebaseIdToken(
        req.headers.get('authorization') || undefined
      );
      const body = (await req.json()) as Record<string, unknown>;
      const result = await handleTeacherRoomAction(user, {
        action: body?.action as
          | 'start'
          | 'next'
          | 'end'
          | 'delete'
          | 'answer_keys'
          | 'update_duration',
        roomId: String(body?.roomId || ''),
        expectedIndex:
          body?.expectedIndex !== undefined ? Number(body.expectedIndex) : undefined,
        duration:
          body?.duration !== undefined ? Number(body.duration) : undefined,
      });
      return jsonResponse(200, result);
    } catch (err) {
      if (err instanceof HttpError) {
        return jsonResponse(err.status, { error: err.message });
      }
      console.error('[netlify/api teacher/room-action] Error:', err);
      return jsonResponse(500, {
        error: 'Terjadi kesalahan server saat memproses room.',
      });
    }
  }

  return jsonResponse(404, { error: 'Endpoint tidak ditemukan.' });
}
