import {
  cert,
  getApps,
  initializeApp,
  type ServiceAccount,
} from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase } from 'firebase-admin/database';
import { decodeProtectedHeader, importX509, jwtVerify } from 'jose';
import { QUESTIONS, TOTAL_QUESTIONS } from './questions.ts';

const FIREBASE_PROJECT_ID =
  process.env.FIREBASE_PROJECT_ID || 'dunia-phytagoras';
const FIREBASE_DATABASE_URL =
  process.env.FIREBASE_DATABASE_URL ||
  'https://dunia-phytagoras-default-rtdb.firebaseio.com';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}

let certCache: CertCache | null = null;
let adminAppInitialized = false;

function tryInitAdmin(): boolean {
  if (adminAppInitialized) return true;

  try {
    if (getApps().length > 0) {
      adminAppInitialized = true;
      return true;
    }

    let rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
    if (rawJson) {
      if (
        (rawJson.startsWith("'") && rawJson.endsWith("'")) ||
        (rawJson.startsWith('"') && rawJson.endsWith('"'))
      ) {
        try {
          const unquoted = JSON.parse(rawJson);
          if (typeof unquoted === 'string') {
            rawJson = unquoted;
          }
        } catch {
          if (rawJson.startsWith("'") && rawJson.endsWith("'")) {
            rawJson = rawJson.slice(1, -1);
          }
        }
      }
      const parsed = JSON.parse(rawJson) as ServiceAccount & {
        private_key?: string;
      };
      if (typeof parsed.private_key === 'string') {
        parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
      }
      initializeApp({
        credential: cert(parsed),
        databaseURL: FIREBASE_DATABASE_URL,
      });
      adminAppInitialized = true;
      return true;
    }

    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim();
    if (clientEmail && privateKey) {
      initializeApp({
        credential: cert({
          projectId: FIREBASE_PROJECT_ID,
          clientEmail,
          privateKey: privateKey.replace(/\\n/g, '\n'),
        }),
        databaseURL: FIREBASE_DATABASE_URL,
      });
      adminAppInitialized = true;
      return true;
    }
  } catch (err) {
    console.error(
      '[FirebaseAdmin] Initialization failed:',
      err instanceof Error ? err.message : 'Invalid service account config'
    );
  }
  return false;
}

export function isAdminSdkConfigured(): boolean {
  return tryInitAdmin();
}

export async function verifyAdminRtdbConnection(): Promise<{
  configured: boolean;
  connected: boolean;
  projectId: string;
  reason?: string;
}> {
  if (!tryInitAdmin()) {
    return {
      configured: false,
      connected: false,
      projectId: FIREBASE_PROJECT_ID,
      reason: 'FIREBASE_SERVICE_ACCOUNT_JSON belum aktif di environment server.',
    };
  }
  try {
    const probePromise = getDatabase().ref('__health_probe__').get();
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Koneksi ke Firebase RTDB timeout (4 dtk).')), 4000)
    );
    await Promise.race([probePromise, timeoutPromise]);
    return {
      configured: true,
      connected: true,
      projectId: FIREBASE_PROJECT_ID,
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      projectId: FIREBASE_PROJECT_ID,
      reason:
        err instanceof Error
          ? err.message
          : 'Gagal terhubung ke Firebase RTDB dengan Service Account.',
    };
  }
}

export interface VerifiedAuthUser {
  uid: string;
  email: string | null;
  isAnonymous: boolean;
  idToken: string;
}

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache && certCache.expiresAt > now) {
    return certCache.certs;
  }
  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) {
    throw new Error('Gagal mengambil sertifikat publik Firebase Auth.');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  const certs = (await resp.json()) as Record<string, string>;
  certCache = { certs, expiresAt: now + ttlMs };
  return certs;
}

export async function verifyFirebaseIdToken(
  authHeader: string | undefined
): Promise<VerifiedAuthUser> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new HttpError(401, 'Token autentikasi Firebase diperlukan.');
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    throw new HttpError(401, 'Token autentikasi kosong.');
  }

  if (tryInitAdmin()) {
    try {
      const decoded = await getAuth().verifyIdToken(idToken);
      const provider = decoded.firebase?.sign_in_provider || '';
      return {
        uid: decoded.uid,
        email: decoded.email || null,
        isAnonymous: provider === 'anonymous',
        idToken,
      };
    } catch {
      throw new HttpError(401, 'Token sesi Firebase tidak valid atau kedaluwarsa.');
    }
  }

  try {
    const header = decodeProtectedHeader(idToken);
    if (!header.kid) {
      throw new Error('Missing kid');
    }
    const certs = await getGooglePublicCerts();
    const x509 = certs[header.kid];
    if (!x509) {
      throw new Error('Unknown key ID');
    }
    const publicKey = await importX509(x509, 'RS256');
    const { payload } = await jwtVerify(idToken, publicKey, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID,
    });
    const uid = typeof payload.sub === 'string' ? payload.sub : '';
    if (!uid) {
      throw new Error('Missing sub');
    }
    const firebaseClaim = payload.firebase as
      | { sign_in_provider?: string }
      | undefined;
    const provider = firebaseClaim?.sign_in_provider || '';
    return {
      uid,
      email: typeof payload.email === 'string' ? payload.email : null,
      isAnonymous: provider === 'anonymous',
      idToken,
    };
  } catch {
    throw new HttpError(401, 'Token sesi Firebase tidak valid atau kedaluwarsa.');
  }
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function cleanPath(dbPath: string): string {
  return dbPath.replace(/^\/+|\/+$/g, '');
}

async function rtdbRequest<T = unknown>(
  method: 'GET' | 'PUT' | 'PATCH' | 'DELETE',
  dbPath: string,
  idToken: string,
  body?: unknown
): Promise<T> {
  const path = cleanPath(dbPath);
  if (tryInitAdmin()) {
    const ref = getDatabase().ref(path);
    if (method === 'GET') {
      const snap = await ref.get();
      return (snap.exists() ? snap.val() : null) as T;
    }
    if (method === 'PUT') {
      await ref.set(body);
      return body as T;
    }
    if (method === 'PATCH') {
      await ref.update(body as Record<string, unknown>);
      return body as T;
    }
    if (method === 'DELETE') {
      await ref.remove();
      return null as T;
    }
  }

  const url = `${FIREBASE_DATABASE_URL}/${path}.json?auth=${encodeURIComponent(idToken)}`;
  const resp = await fetch(url, {
    method,
    headers:
      body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    if (resp.status === 401 || resp.status === 403 || errText.includes('Permission denied')) {
      throw new HttpError(
        403,
        'Akses database ditolak oleh Firebase Rules. Pastikan FIREBASE_SERVICE_ACCOUNT_JSON sudah diatur pada environment server.'
      );
    }
    throw new HttpError(502, `Gagal mengakses Firebase RTDB (${resp.status}).`);
  }

  if (method === 'DELETE') return null as T;
  return (await resp.json()) as T;
}

export function computeRewardTitle(correct: number, score: number): string {
  if (correct >= 18 || score >= 2200) return 'Legenda Pythagoras';
  if (correct >= 14 || score >= 1600) return 'Master Geometri';
  if (correct >= 9 || score >= 900) return 'Penjelajah Tangguh';
  return 'Petualang Pemula';
}

interface RoomGameData {
  status?: string;
  questionIndex?: number;
  questionStartedAt?: number;
  duration?: number;
}

interface RoomInfoData {
  className?: string;
  teacherName?: string;
  teacherUid?: string;
  durationPerQuestion?: number;
}

interface PlayerData {
  name?: string;
  className?: string;
  score?: number;
  correct?: number;
  answered?: number;
  streak?: number;
  coins?: number;
  rewardTitle?: string;
  finished?: boolean;
  arrivals?: Record<string, number>;
}

export interface ArriveStationInput {
  roomId: string;
  questionIndex: number;
}

export async function handleArriveStation(
  user: VerifiedAuthUser,
  input: ArriveStationInput
) {
  const roomId = String(input.roomId || '')
    .trim()
    .toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(roomId)) {
    throw new HttpError(400, 'Kode room tidak valid.');
  }

  const questionIndex = Number(input.questionIndex);
  if (
    !Number.isInteger(questionIndex) ||
    questionIndex < 0 ||
    questionIndex >= TOTAL_QUESTIONS
  ) {
    throw new HttpError(400, 'Indeks soal tidak valid.');
  }

  const [game, player] = await Promise.all([
    rtdbRequest<RoomGameData | null>('GET', `rooms/${roomId}/game`, user.idToken),
    rtdbRequest<PlayerData | null>(
      'GET',
      `rooms/${roomId}/players/${user.uid}`,
      user.idToken
    ),
  ]);

  if (!player) {
    throw new HttpError(403, 'Siswa belum terdaftar pada room ini.');
  }

  if (!game || game.status !== 'playing') {
    throw new HttpError(409, 'Permainan belum dimulai atau sudah berakhir.');
  }

  if (game.questionIndex !== questionIndex) {
    throw new HttpError(409, 'Pos soal aktif tidak sesuai dengan pos saat ini.');
  }

  const existingArrived = player.arrivals?.[String(questionIndex)];
  const now = Date.now();
  if (typeof existingArrived === 'number' && existingArrived > 0) {
    return {
      ok: true,
      questionIndex,
      arrivedAt: existingArrived,
      serverNow: now,
    };
  }

  await Promise.all([
    rtdbRequest(
      'PUT',
      `rooms/${roomId}/players/${user.uid}/arrivals/${questionIndex}`,
      user.idToken,
      now
    ),
    rtdbRequest(
      'PUT',
      `rooms/${roomId}/players/${user.uid}/lastActiveAt`,
      user.idToken,
      now
    ).catch(() => null),
  ]);

  return {
    ok: true,
    questionIndex,
    arrivedAt: now,
    serverNow: now,
  };
}

export interface SubmitAnswerInput {
  roomId: string;
  questionIndex: number;
  choice: number | null;
  timeout?: boolean;
}

export async function handleSubmitAnswer(
  user: VerifiedAuthUser,
  input: SubmitAnswerInput
) {
  const roomId = String(input.roomId || '')
    .trim()
    .toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(roomId)) {
    throw new HttpError(400, 'Kode room tidak valid.');
  }

  const questionIndex = Number(input.questionIndex);
  if (
    !Number.isInteger(questionIndex) ||
    questionIndex < 0 ||
    questionIndex >= TOTAL_QUESTIONS
  ) {
    throw new HttpError(400, 'Indeks soal tidak valid.');
  }

  const timeout = Boolean(input.timeout);
  const rawChoice = input.choice === null || input.choice === undefined ? -1 : Number(input.choice);
  if (!Number.isInteger(rawChoice) || rawChoice < -1 || rawChoice > 3) {
    throw new HttpError(400, 'Pilihan jawaban tidak valid.');
  }

  const [game, player, existingAnswer] = await Promise.all([
    rtdbRequest<RoomGameData | null>('GET', `rooms/${roomId}/game`, user.idToken),
    rtdbRequest<PlayerData | null>(
      'GET',
      `rooms/${roomId}/players/${user.uid}`,
      user.idToken
    ),
    rtdbRequest<Record<string, unknown> | null>(
      'GET',
      `rooms/${roomId}/answers/${user.uid}/${questionIndex}`,
      user.idToken
    ),
  ]);

  if (!player) {
    throw new HttpError(403, 'Siswa belum terdaftar pada room ini.');
  }

  if (!game || game.status !== 'playing') {
    throw new HttpError(409, 'Permainan belum dimulai atau sudah berakhir.');
  }

  if (game.questionIndex !== questionIndex) {
    throw new HttpError(409, 'Soal sudah berpindah ke nomor berikutnya.');
  }

  if (existingAnswer) {
    throw new HttpError(409, 'Jawaban untuk soal ini sudah terkirim.');
  }

  const durationSec = Math.max(10, Number(game.duration || 30));
  const personalArrival = player.arrivals?.[String(questionIndex)];
  const startedAt = Number(
    typeof personalArrival === 'number' && personalArrival > 0
      ? personalArrival
      : game.questionStartedAt || Date.now()
  );
  const now = Date.now();
  const elapsedMs = Math.max(0, now - startedAt);
  const personalExpired = elapsedMs > durationSec * 1000 + 3500;
  const effectiveTimeout = timeout || rawChoice === -1 || personalExpired;

  const q = QUESTIONS[questionIndex];
  const isCorrect = !effectiveTimeout && rawChoice === q.c;

  let pointsEarned = 0;
  let speedBonus = 0;
  if (isCorrect) {
    const remainingRatio = Math.max(
      0,
      Math.min(1, 1 - elapsedMs / (durationSec * 1000))
    );
    speedBonus = Math.round(remainingRatio * 50);
    pointsEarned = 100 + speedBonus;
  }

  const nextStreak = isCorrect ? (player.streak || 0) + 1 : 0;
  const coinsEarned = isCorrect ? 15 + Math.min(15, (nextStreak - 1) * 3) : 2;
  const nextScore = (player.score || 0) + pointsEarned;
  const nextCorrect = (player.correct || 0) + (isCorrect ? 1 : 0);
  const nextAnswered = (player.answered || 0) + 1;
  const nextCoins = (player.coins || 0) + coinsEarned;
  const rewardTitle = computeRewardTitle(nextCorrect, nextScore);

  const answerPayload = {
    choice: effectiveTimeout ? -1 : rawChoice,
    choiceText:
      !effectiveTimeout && rawChoice >= 0 && rawChoice <= 3
        ? q.a[rawChoice]
        : 'Waktu Habis',
    correct: isCorrect,
    correctOption: q.c,
    correctText: q.a[q.c],
    pointsEarned,
    speedBonus,
    timeSpentMs: Math.min(durationSec * 1000, elapsedMs),
    timeout: effectiveTimeout,
    answeredAt: now,
  };

  await rtdbRequest(
    'PUT',
    `rooms/${roomId}/answers/${user.uid}/${questionIndex}`,
    user.idToken,
    answerPayload
  );

  await rtdbRequest(
    'PATCH',
    `rooms/${roomId}/players/${user.uid}`,
    user.idToken,
    {
      score: nextScore,
      correct: nextCorrect,
      answered: nextAnswered,
      streak: nextStreak,
      coins: nextCoins,
      rewardTitle,
      lastActiveAt: now,
    }
  );

  return {
    ok: true,
    questionIndex,
    correct: isCorrect,
    timeout: effectiveTimeout,
    correctOption: q.c,
    correctText: q.a[q.c],
    explanation: q.ex,
    pointsEarned,
    speedBonus,
    coinsEarned,
    totalScore: nextScore,
    totalCorrect: nextCorrect,
    answered: nextAnswered,
    streak: nextStreak,
    coins: nextCoins,
    rewardTitle,
  };
}

export interface TeacherActionInput {
  action: 'start' | 'next' | 'end' | 'delete' | 'answer_keys' | 'update_duration';
  roomId: string;
  expectedIndex?: number;
  duration?: number;
}

export async function handleTeacherRoomAction(
  user: VerifiedAuthUser,
  input: TeacherActionInput
) {
  if (user.isAnonymous) {
    throw new HttpError(403, 'Hanya akun guru terautentikasi yang dapat mengelola room.');
  }

  const roomId = String(input.roomId || '')
    .trim()
    .toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(roomId)) {
    throw new HttpError(400, 'Kode room tidak valid.');
  }

  const info = await rtdbRequest<RoomInfoData | null>(
    'GET',
    `rooms/${roomId}/info`,
    user.idToken
  );

  if (!info) {
    throw new HttpError(404, 'Room tidak ditemukan.');
  }

  if (info.teacherUid !== user.uid) {
    throw new HttpError(403, 'Anda tidak memiliki izin atas room milik guru lain.');
  }

  if (input.action === 'answer_keys') {
    return {
      ok: true,
      keys: QUESTIONS.map((q) => ({
        index: q.index,
        mission: q.mission,
        q: q.q,
        a: q.a,
        c: q.c,
        ex: q.ex,
      })),
    };
  }

  if (input.action === 'delete') {
    await Promise.all([
      rtdbRequest('DELETE', `rooms/${roomId}`, user.idToken),
      rtdbRequest(
        'DELETE',
        `teachers/${user.uid}/rooms/${roomId}`,
        user.idToken
      ),
    ]);
    return { ok: true, deleted: true, roomId };
  }

  const [game, players] = await Promise.all([
    rtdbRequest<RoomGameData | null>('GET', `rooms/${roomId}/game`, user.idToken),
    rtdbRequest<Record<string, PlayerData> | null>(
      'GET',
      `rooms/${roomId}/players`,
      user.idToken
    ),
  ]);

  const playerIds = players ? Object.keys(players) : [];
  const now = Date.now();
  const duration = Math.max(10, Math.min(300, Number(info.durationPerQuestion || game?.duration || 30)));

  if (input.action === 'update_duration') {
    const nextDuration = Math.max(10, Math.min(300, Math.round(Number(input.duration || 30))));
    await Promise.all([
      rtdbRequest('PATCH', `rooms/${roomId}/game`, user.idToken, {
        duration: nextDuration,
      }),
      rtdbRequest('PATCH', `rooms/${roomId}/info`, user.idToken, {
        durationPerQuestion: nextDuration,
      }),
      rtdbRequest('PATCH', `teachers/${user.uid}/rooms/${roomId}`, user.idToken, {
        durationPerQuestion: nextDuration,
      }).catch(() => null),
    ]);
    return { ok: true, duration: nextDuration };
  }

  if (input.action === 'start') {
    if (playerIds.length === 0) {
      throw new HttpError(400, 'Tunggu minimal 1 siswa bergabung sebelum memulai.');
    }
    await rtdbRequest('PATCH', `rooms/${roomId}/game`, user.idToken, {
      status: 'playing',
      questionIndex: 0,
      questionStartedAt: now,
      duration,
    });
    await rtdbRequest(
      'PATCH',
      `teachers/${user.uid}/rooms/${roomId}`,
      user.idToken,
      {
        status: 'playing',
        playerCount: playerIds.length,
        startedAt: now,
      }
    );
    return { ok: true, status: 'playing', questionIndex: 0 };
  }

  if (input.action === 'next') {
    if (!game || game.status !== 'playing') {
      return { ok: true, status: game?.status || 'waiting' };
    }
    const currentIdx = Number(game.questionIndex ?? 0);
    if (
      input.expectedIndex !== undefined &&
      currentIdx !== Number(input.expectedIndex)
    ) {
      return { ok: true, skipped: true, questionIndex: currentIdx };
    }

    if (currentIdx + 1 < TOTAL_QUESTIONS) {
      await rtdbRequest('PATCH', `rooms/${roomId}/game`, user.idToken, {
        questionIndex: currentIdx + 1,
        questionStartedAt: now,
      });
      return { ok: true, status: 'playing', questionIndex: currentIdx + 1 };
    }
  }

  // Either 'end' or 'next' past the final question
  await rtdbRequest('PATCH', `rooms/${roomId}/game`, user.idToken, {
    status: 'finished',
    questionIndex: TOTAL_QUESTIONS,
    questionStartedAt: 0,
    finishedAt: now,
  });

  if (playerIds.length > 0) {
    const finishUpdates: Record<string, boolean> = {};
    for (const pid of playerIds) {
      finishUpdates[`${pid}/finished`] = true;
    }
    await rtdbRequest(
      'PATCH',
      `rooms/${roomId}/players`,
      user.idToken,
      finishUpdates
    );
  }

  await rtdbRequest(
    'PATCH',
    `teachers/${user.uid}/rooms/${roomId}`,
    user.idToken,
    {
      status: 'finished',
      playerCount: playerIds.length,
      finishedAt: now,
    }
  );

  return { ok: true, status: 'finished', questionIndex: TOTAL_QUESTIONS };
}
