const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");

if (!admin.apps.length) {
  admin.initializeApp();
}

const QUESTIONS = [
  { c: 2, ex: "Sudut siku-siku besarnya tepat 90°.", a: ["45°", "60°", "90°", "180°"] },
  { c: 1, ex: "Sisi terpanjang yang berhadapan dengan sudut 90° disebut sisi miring (hipotenusa).", a: ["Alas", "Sisi miring", "Tinggi", "Diagonal"] },
  { c: 2, ex: "Dinding tegak dan lantai mendatar membentuk sudut siku-siku 90°.", a: ["Lancip", "Tumpul", "Siku-siku", "Lurus"] },
  { c: 1, ex: "3² + 4² = 9 + 16 = 25 = 5², sehingga 3, 4, 5 adalah segitiga siku-siku.", a: ["2, 3, 4", "3, 4, 5", "4, 5, 6", "5, 6, 7"] },
  { c: 0, ex: "c = √(3² + 4²) = √25 = 5 cm.", a: ["5 cm", "6 cm", "7 cm", "8 cm"] },
  { c: 2, ex: "Tinggi = √(13² − 5²) = √144 = 12 m.", a: ["8 m", "10 m", "12 m", "18 m"] },
  { c: 0, ex: "√(5² + 12²) = √169 = 13 m.", a: ["13 m", "15 m", "17 m", "7 m"] },
  { c: 0, ex: "√(6² + 8²) = √100 = 10 cm.", a: ["10 cm", "12 cm", "14 cm", "16 cm"] },
  { c: 1, ex: "Jumlah kuadrat sisi siku-siku sama dengan kuadrat sisi miring (a² + b² = c²).", a: ["a + b = c", "a² + b² = c²", "a² − b² = c²", "a × b = c"] },
  { c: 0, ex: "c = √(5² + 12²) = √169 = 13 cm.", a: ["13 cm", "15 cm", "17 cm", "10 cm"] },
  { c: 2, ex: "b = √(10² − 6²) = √64 = 8 cm.", a: ["4 cm", "6 cm", "8 cm", "12 cm"] },
  { c: 2, ex: "√(17² − 8²) = √225 = 15 cm.", a: ["9 cm", "12 cm", "15 cm", "16 cm"] },
  { c: 0, ex: "√(4² + 3²) = √25 = 5 m.", a: ["5 m", "6 m", "7 m", "8 m"] },
  { c: 1, ex: "√(9² + 12²) = √225 = 15 m.", a: ["13 m", "15 m", "18 m", "21 m"] },
  { c: 0, ex: "√(6² + 8²) = √100 = 10 m.", a: ["10 m", "12 m", "14 m", "16 m"] },
  { c: 2, ex: "√(25² − 7²) = √576 = 24 m.", a: ["18 m", "20 m", "24 m", "32 m"] },
  { c: 1, ex: "√(9² + 12²) = √225 = 15 cm.", a: ["13 cm", "15 cm", "18 cm", "21 cm"] },
  { c: 0, ex: "√(12² + 5²) = √169 = 13 m.", a: ["13 m", "15 m", "17 m", "7 m"] },
  { c: 0, ex: "√(10² + 10²) = √200 = 10√2 cm.", a: ["10√2 cm", "20 cm", "5√2 cm", "100 cm"] },
  { c: 2, ex: "√(26² − 10²) = √576 = 24 cm.", a: ["16 cm", "20 cm", "24 cm", "25 cm"] }
];

function computeRewardTitle(correct, score) {
  if (correct >= 18 || score >= 2200) return "Legenda Pythagoras";
  if (correct >= 14 || score >= 1600) return "Master Geometri";
  if (correct >= 9 || score >= 900) return "Penjelajah Tangguh";
  return "Petualang Pemula";
}

exports.submitAnswer = onRequest({ cors: true, region: "asia-southeast1" }, async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      res.status(401).json({ error: "Token autentikasi diperlukan." });
      return;
    }

    const decoded = await admin.auth().verifyIdToken(authHeader.slice(7));
    const uid = decoded.uid;
    const roomId = String(req.body?.roomId || "").trim().toUpperCase();
    const questionIndex = Number(req.body?.questionIndex);
    const timeout = Boolean(req.body?.timeout);
    const rawChoice = req.body?.choice === null || req.body?.choice === undefined ? -1 : Number(req.body.choice);

    if (!/^[A-Z0-9]{6}$/.test(roomId) || !Number.isInteger(questionIndex) || questionIndex < 0 || questionIndex >= QUESTIONS.length) {
      res.status(400).json({ error: "Parameter soal atau room tidak valid." });
      return;
    }

    const db = admin.database();
    const [gameSnap, playerSnap, oldAnsSnap] = await Promise.all([
      db.ref(`rooms/${roomId}/game`).get(),
      db.ref(`rooms/${roomId}/players/${uid}`).get(),
      db.ref(`rooms/${roomId}/answers/${uid}/${questionIndex}`).get()
    ]);

    if (!playerSnap.exists()) {
      res.status(403).json({ error: "Siswa belum terdaftar di room ini." });
      return;
    }
    const game = gameSnap.val() || {};
    if (game.status !== "playing" || game.questionIndex !== questionIndex) {
      res.status(409).json({ error: "Soal sudah berpindah atau permainan belum aktif." });
      return;
    }
    if (oldAnsSnap.exists()) {
      res.status(409).json({ error: "Jawaban soal ini sudah dinilai." });
      return;
    }

    const durationSec = Math.max(10, Number(game.duration || 20));
    const elapsedMs = Math.max(0, Date.now() - Number(game.questionStartedAt || Date.now()));
    const effectiveTimeout = timeout || rawChoice === -1 || elapsedMs > durationSec * 1000 + 4000;
    const q = QUESTIONS[questionIndex];
    const isCorrect = !effectiveTimeout && rawChoice === q.c;

    const speedBonus = isCorrect ? Math.round(Math.max(0, Math.min(1, 1 - elapsedMs / (durationSec * 1000))) * 50) : 0;
    const pointsEarned = isCorrect ? 100 + speedBonus : 0;
    const player = playerSnap.val() || {};
    const nextStreak = isCorrect ? (player.streak || 0) + 1 : 0;
    const coinsEarned = isCorrect ? 15 + Math.min(15, (nextStreak - 1) * 3) : 2;
    const nextScore = (player.score || 0) + pointsEarned;
    const nextCorrect = (player.correct || 0) + (isCorrect ? 1 : 0);
    const nextAnswered = (player.answered || 0) + 1;
    const nextCoins = (player.coins || 0) + coinsEarned;
    const rewardTitle = computeRewardTitle(nextCorrect, nextScore);

    await db.ref(`rooms/${roomId}/answers/${uid}/${questionIndex}`).set({
      choice: effectiveTimeout ? -1 : rawChoice,
      choiceText: !effectiveTimeout && rawChoice >= 0 && rawChoice <= 3 ? q.a[rawChoice] : "Waktu Habis",
      correct: isCorrect,
      correctOption: q.c,
      correctText: q.a[q.c],
      pointsEarned,
      speedBonus,
      timeSpentMs: Math.min(durationSec * 1000, elapsedMs),
      timeout: effectiveTimeout,
      answeredAt: Date.now()
    });

    await db.ref(`rooms/${roomId}/players/${uid}`).update({
      score: nextScore,
      correct: nextCorrect,
      answered: nextAnswered,
      streak: nextStreak,
      coins: nextCoins,
      rewardTitle,
      lastActiveAt: Date.now()
    });

    res.json({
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
      rewardTitle
    });
  } catch (err) {
    console.error("submitAnswer error:", err);
    res.status(500).json({ error: "Gagal memproses jawaban." });
  }
});
