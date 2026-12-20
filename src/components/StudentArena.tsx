import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  Flame,
  LogOut,
  Maximize2,
  Minimize2,
  Printer,
  RotateCw,
  Timer,
  Trophy,
  XCircle,
  X,
} from 'lucide-react';
import {
  enterLandscapeMode,
  exitLandscapeMode,
  isLikelyMobileDevice,
} from '../lib/orientation';
import {
  studentDb,
  ensureAnonymousStudent,
  friendlyAuthError,
  get,
  getStudentFreshIdToken,
  off,
  onDisconnect,
  onValue,
  ref,
  set,
} from '../lib/firebaseClient';
import { computeFinalGrade, sortPlayers } from '../lib/exportUtils';
import {
  AVATAR_COLORS,
  CharacterPicker,
  CharacterPreviewSvg,
} from './CharacterPicker';
import { GeometryDiagram } from './GeometryDiagram';
import { PythagorasWorld3D } from './PythagorasWorld3D';
import type {
  PlayerPos3D,
  PlayerRecord,
  PublicQuestion,
  RoomSnapshot,
  SubmitAnswerResult,
} from '../types/game';

interface StudentArenaProps {
  questions: PublicQuestion[];
  initialRoomCode?: string;
  clockOffsetMs?: number;
  onToast: (msg: string) => void;
  onConnectionChange: (status: string) => void;
  onBackHome: () => void;
}

export function StudentArena({
  questions,
  initialRoomCode = '',
  clockOffsetMs = 0,
  onToast,
  onConnectionChange,
  onBackHome,
}: StudentArenaProps) {
  // Join form
  const [joinCode, setJoinCode] = useState(initialRoomCode.toUpperCase());
  const [studentName, setStudentName] = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [avatarColor, setAvatarColor] = useState<string>(AVATAR_COLORS[0].hex);
  const [avatarHat, setAvatarHat] = useState<string>('explorer');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  // Active room session
  const [roomId, setRoomId] = useState<string | null>(null);
  const [studentUid, setStudentUid] = useState<string | null>(null);
  const [roomData, setRoomData] = useState<RoomSnapshot | null>(null);

  // Current question local interaction state
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<SubmitAnswerResult | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(30);
  const [challengeOpen, setChallengeOpen] = useState<boolean>(false);
  const [charModalOpen, setCharModalOpen] = useState<boolean>(false);
  const [localArrivals, setLocalArrivals] = useState<Record<number, number>>({});
  const [landscapeModeEnabled, setLandscapeModeEnabled] = useState<boolean>(true);
  const [desktopFullscreen, setDesktopFullscreen] = useState<boolean>(false);
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1024,
    h: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));

  const arenaStageRef = useRef<HTMLDivElement | null>(null);
  const seenQuestionRef = useRef<number>(-1);
  const submittedQuestionRef = useRef<number>(-1);
  const autoTimeoutSentRef = useRef<number>(-1);
  const submittingRef = useRef<boolean>(false);
  const arrivingRef = useRef<number>(-1);
  const rulesToastShownRef = useRef<boolean>(false);

  useEffect(() => {
    const syncViewport = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
    };
  }, []);

  useEffect(() => {
    if (initialRoomCode && !roomId) {
      setJoinCode(initialRoomCode.toUpperCase());
    }
  }, [initialRoomCode, roomId]);

  // Subscribe to room real-time sub-nodes (respects strict RTDB rules)
  useEffect(() => {
    if (!roomId || !studentUid) return;

    const infoRef = ref(studentDb, `rooms/${roomId}/info`);
    const gameRef = ref(studentDb, `rooms/${roomId}/game`);
    const playersRef = ref(studentDb, `rooms/${roomId}/players`);
    const myAnswersRef = ref(studentDb, `rooms/${roomId}/answers/${studentUid}`);
    const onlineRef = ref(studentDb, `rooms/${roomId}/players/${studentUid}/online`);

    set(onlineRef, true).catch(() => {});
    const dc = onDisconnect(onlineRef);
    dc.set(false).catch(() => {});

    const unsubInfo = onValue(
      infoRef,
      (snap) => {
        if (!snap.exists()) {
          onToast('Room telah ditutup atau dihapus oleh guru.');
          setRoomId(null);
          setRoomData(null);
          onConnectionChange('Belum terhubung');
          return;
        }
        const infoVal = snap.val() as RoomSnapshot['info'];
        setRoomData((prev) => ({
          info: infoVal,
          game: prev?.game || {
            status: 'waiting',
            questionIndex: -1,
            questionStartedAt: 0,
            duration: 20,
          },
          players: prev?.players,
          answers: prev?.answers,
        }));
        onConnectionChange(`Terhubung di Room ${roomId}`);
      },
      () => {
        onToast('Tidak dapat membaca data room.');
      }
    );

    const unsubGame = onValue(
      gameRef,
      (snap) => {
        if (!snap.exists()) return;
        const gameVal = snap.val() as RoomSnapshot['game'];
        setRoomData((prev) =>
          prev ? { ...prev, game: gameVal } : prev
        );
      },
      () => {}
    );

    const unsubPlayers = onValue(
      playersRef,
      (snap) => {
        const playersVal = (snap.val() || {}) as RoomSnapshot['players'];
        setRoomData((prev) =>
          prev ? { ...prev, players: playersVal } : prev
        );
      },
      () => {}
    );

    const unsubAnswers = onValue(
      myAnswersRef,
      (snap) => {
        const ansVal = (snap.val() || {}) as Record<string, any>;
        setRoomData((prev) =>
          prev
            ? {
                ...prev,
                answers: {
                  ...(prev.answers || {}),
                  [studentUid]: ansVal,
                },
              }
            : prev
        );
      },
      () => {}
    );

    return () => {
      dc.cancel().catch(() => {});
      set(onlineRef, false).catch(() => {});
      off(infoRef);
      off(gameRef);
      off(playersRef);
      off(myAnswersRef);
      unsubInfo();
      unsubGame();
      unsubPlayers();
      unsubAnswers();
    };
  }, [roomId, studentUid, onToast, onConnectionChange]);

  // Question synchronization & countdown timer
  const game = roomData?.game;
  const currentQIdx = game?.questionIndex ?? -1;
  const currentQuestion =
    currentQIdx >= 0 && currentQIdx < questions.length
      ? questions[currentQIdx]
      : null;

  const isPlayStageActive = Boolean(
    roomId && roomData && game?.status !== 'finished'
  );

  // Release orientation lock & fullscreen when leaving play or reaching final certificate
  useEffect(() => {
    if (!isPlayStageActive) {
      setDesktopFullscreen(false);
      void exitLandscapeMode();
    }
  }, [isPlayStageActive]);

  useEffect(() => {
    return () => {
      void exitLandscapeMode();
    };
  }, []);

  const myPlayer: PlayerRecord | null = useMemo(() => {
    if (!studentUid || !roomData?.players?.[studentUid]) return null;
    return { id: studentUid, ...roomData.players[studentUid] };
  }, [roomData?.players, studentUid]);

  const myExistingAnswer = useMemo(() => {
    if (!studentUid || currentQIdx < 0) return null;
    return roomData?.answers?.[studentUid]?.[String(currentQIdx)] || null;
  }, [roomData?.answers, studentUid, currentQIdx]);

  const myArrivedAt = useMemo(() => {
    if (currentQIdx < 0) return null;
    const dbVal = myPlayer?.arrivals?.[String(currentQIdx)];
    if (typeof dbVal === 'number' && dbVal > 0) return dbVal;
    const localVal = localArrivals[currentQIdx];
    return typeof localVal === 'number' && localVal > 0 ? localVal : null;
  }, [myPlayer?.arrivals, localArrivals, currentQIdx]);

  const hasArrivedAtCurrent = myArrivedAt !== null;

  useEffect(() => {
    if (!game || game.status !== 'playing' || currentQIdx < 0) return;

    if (seenQuestionRef.current !== currentQIdx) {
      seenQuestionRef.current = currentQIdx;
      autoTimeoutSentRef.current = -1;
      arrivingRef.current = -1;
      setSelectedChoice(null);
      setFeedback(null);
      setSubmitError(null);
      setSubmitting(false);
      submittingRef.current = false;
      setChallengeOpen(false);
      setCharModalOpen(false);
    }

    // If reconnecting to an already-answered question, restore feedback from DB
    if (myExistingAnswer && !feedback) {
      submittedQuestionRef.current = currentQIdx;
      setSelectedChoice(
        myExistingAnswer.choice >= 0 ? myExistingAnswer.choice : null
      );
      setFeedback({
        ok: true,
        questionIndex: currentQIdx,
        correct: myExistingAnswer.correct,
        timeout: myExistingAnswer.timeout,
        correctOption: myExistingAnswer.correctOption,
        correctText: myExistingAnswer.correctText,
        explanation: myExistingAnswer.correct
          ? 'Jawaban benar tercatat di server.'
          : `Jawaban yang tepat adalah ${myExistingAnswer.correctText}.`,
        pointsEarned: myExistingAnswer.pointsEarned,
        speedBonus: myExistingAnswer.speedBonus,
        coinsEarned: 0,
        totalScore: myPlayer?.score || 0,
        totalCorrect: myPlayer?.correct || 0,
        answered: myPlayer?.answered || 0,
        streak: myPlayer?.streak || 0,
        coins: myPlayer?.coins || 0,
        rewardTitle: myPlayer?.rewardTitle || 'Petualang Pemula',
      });
    }

    const duration = game.duration || 30;

    // Personal timer only starts AFTER the student reaches this station!
    if (!myArrivedAt) {
      setRemainingSec(duration);
      return;
    }

    const updateTick = () => {
      const alignedNow = Date.now() + clockOffsetMs;
      const remain = Math.max(
        0,
        Math.ceil((myArrivedAt + duration * 1000 - alignedNow) / 1000)
      );
      setRemainingSec(remain);

      if (
        remain <= 0 &&
        submittedQuestionRef.current !== currentQIdx &&
        autoTimeoutSentRef.current !== currentQIdx &&
        !myExistingAnswer &&
        !submittingRef.current
      ) {
        autoTimeoutSentRef.current = currentQIdx;
        void submitStudentAnswer(null, true, currentQIdx);
      }
    };

    updateTick();
    const timerId = setInterval(updateTick, 250);
    return () => clearInterval(timerId);
  }, [
    game?.status,
    game?.questionIndex,
    game?.duration,
    currentQIdx,
    myArrivedAt,
    myExistingAnswer,
    clockOffsetMs,
  ]);

  const playersList = useMemo<PlayerRecord[]>(() => {
    const raw = roomData?.players || {};
    return Object.entries(raw).map(([id, p]) => ({ ...p, id }));
  }, [roomData?.players]);

  const sortedLeaderboard = useMemo(() => sortPlayers(playersList), [playersList]);

  const myRank = useMemo(() => {
    if (!studentUid) return 0;
    const idx = sortedLeaderboard.findIndex((p) => p.id === studentUid);
    return idx >= 0 ? idx + 1 : 0;
  }, [sortedLeaderboard, studentUid]);

  async function handleJoinRoom(e: React.FormEvent) {
    e.preventDefault();
    if (joining) return;

    const code = joinCode.trim().toUpperCase();
    const name = studentName.trim();
    const cls = studentClass.trim();

    if (!/^[A-Z0-9]{6}$/.test(code)) {
      onToast('Kode room harus terdiri dari 6 huruf/angka.');
      return;
    }
    if (!name || !cls) {
      onToast('Isi nama lengkap dan kelasmu terlebih dahulu.');
      return;
    }

    setJoining(true);
    setJoinError(null);
    setLandscapeModeEnabled(true);

    // Attempt hardware fullscreen + landscape lock inside the user gesture on mobile/portrait devices
    const shouldAutoNativeLandscape =
      isLikelyMobileDevice() || window.innerHeight > window.innerWidth;
    if (shouldAutoNativeLandscape) {
      void enterLandscapeMode(document.documentElement);
    }

    try {
      const anonUser = await ensureAnonymousStudent();
      const uid = anonUser.uid;
      const [infoSnap, gameSnap, playersSnap] = await Promise.all([
        get(ref(studentDb, `rooms/${code}/info`)),
        get(ref(studentDb, `rooms/${code}/game`)),
        get(ref(studentDb, `rooms/${code}/players`)),
      ]);

      if (!infoSnap.exists()) {
        void exitLandscapeMode();
        onToast('Room tidak ditemukan. Periksa kembali kode dari guru.');
        return;
      }

      const infoData = infoSnap.val() as RoomSnapshot['info'];
      const gameData = (gameSnap.val() || {
        status: 'waiting',
        questionIndex: -1,
        questionStartedAt: 0,
        duration: 20,
      }) as RoomSnapshot['game'];
      const playersData = (playersSnap.val() || {}) as NonNullable<
        RoomSnapshot['players']
      >;
      const existingPlayer = playersData[uid];

      // Allow seamless rejoin if this browser session already belongs to the room
      if (!existingPlayer) {
        if (gameData.status !== 'waiting') {
          onToast('Permainan di room ini sudah dimulai atau selesai.');
          return;
        }
        const duplicateName = Object.values(playersData).some(
          (p) => (p.name || '').toLowerCase() === name.toLowerCase()
        );
        if (duplicateName) {
          onToast('Nama tersebut sudah dipakai siswa lain di room ini.');
          return;
        }

        await set(ref(studentDb, `rooms/${code}/players/${uid}`), {
          name,
          className: cls,
          avatarColor,
          avatarHat,
          score: 0,
          correct: 0,
          answered: 0,
          streak: 0,
          coins: 0,
          rewardTitle: 'Petualang Pemula',
          finished: false,
          online: true,
          joinedAt: Date.now(),
          lastActiveAt: Date.now(),
        });
      } else {
        if (existingPlayer.avatarColor) setAvatarColor(existingPlayer.avatarColor);
        if (existingPlayer.avatarHat) setAvatarHat(existingPlayer.avatarHat);
      }

      setStudentUid(uid);
      setRoomId(code);
      onToast(`Berhasil bergabung ke kelas ${infoData.className}!`);
    } catch (err) {
      console.error(err);
      void exitLandscapeMode();
      const codeErr = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message : '';
      if (
        codeErr === 'auth/admin-restricted-operation' ||
        codeErr === 'auth/operation-not-allowed'
      ) {
        const help =
          'Login anonim siswa belum diaktifkan. Buka Firebase Console > Authentication > Sign-in method > Add new provider > Anonymous > Enable.';
        setJoinError(help);
        onToast('Aktifkan Anonymous Sign-in di Firebase Console terlebih dahulu.');
      } else if (msg.toLowerCase().includes('permission')) {
        const help =
          'Izin database ditolak. Guru perlu mempublikasikan database.rules.json di Firebase Console.';
        setJoinError(help);
        onToast(help);
      } else {
        const friendly = friendlyAuthError(err);
        setJoinError(friendly);
        onToast(friendly);
      }
    } finally {
      setJoining(false);
    }
  }

  async function handleReachStation(qIdx: number) {
    if (!roomId || arrivingRef.current === qIdx) return;
    if (myPlayer?.arrivals?.[String(qIdx)] || localArrivals[qIdx]) {
      setChallengeOpen(true);
      return;
    }

    arrivingRef.current = qIdx;
    try {
      const token = await getStudentFreshIdToken();
      const resp = await fetch('/api/stations/arrive', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ roomId, questionIndex: qIdx }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { arrivedAt?: number };
        const ts = data.arrivedAt || Date.now() + clockOffsetMs;
        setLocalArrivals((prev) => ({ ...prev, [qIdx]: ts }));
      } else {
        setLocalArrivals((prev) => ({
          ...prev,
          [qIdx]: Date.now() + clockOffsetMs,
        }));
      }
    } catch {
      setLocalArrivals((prev) => ({
        ...prev,
        [qIdx]: Date.now() + clockOffsetMs,
      }));
    } finally {
      setChallengeOpen(true);
    }
  }

  async function submitStudentAnswer(
    choice: number | null,
    timeout: boolean,
    qIdx: number
  ) {
    if (
      !roomId ||
      submittedQuestionRef.current === qIdx ||
      submittingRef.current
    ) {
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError(null);
    setSelectedChoice(choice);

    try {
      const token = await getStudentFreshIdToken();
      const resp = await fetch('/api/answers/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          roomId,
          questionIndex: qIdx,
          choice,
          timeout,
        }),
      });

      const data = (await resp.json()) as SubmitAnswerResult & { error?: string };
      if (!resp.ok) {
        if (resp.status === 409) {
          submittedQuestionRef.current = qIdx;
        }
        const errMsg = data.error || 'Gagal mengirim jawaban.';
        setSubmitError(errMsg);
        onToast(errMsg);
        return;
      }
      submittedQuestionRef.current = qIdx;
      setFeedback(data);
    } catch (err) {
      console.error(err);
      const errMsg =
        'Koneksi bermasalah saat mengirim jawaban. Silakan coba lagi.';
      setSubmitError(errMsg);
      onToast(errMsg);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  function handleSyncPosition(pos: PlayerPos3D) {
    if (!roomId || !studentUid) return;
    set(ref(studentDb, `rooms/${roomId}/players/${studentUid}/pos`), pos).catch(
      () => {}
    );
  }

  function handleLobbyColorChange(nextHex: string) {
    setAvatarColor(nextHex);
    if (roomId && studentUid && game?.status === 'waiting') {
      set(
        ref(studentDb, `rooms/${roomId}/players/${studentUid}/avatarColor`),
        nextHex
      ).catch(() => {
        if (!rulesToastShownRef.current) {
          rulesToastShownRef.current = true;
          onToast(
            'Kostum lokal diperbarui. Publikasikan rules terbaru agar teman melihat pergantian karakter di lobi.'
          );
        }
      });
    }
  }

  function handleLobbyHatChange(nextHat: string) {
    setAvatarHat(nextHat);
    if (roomId && studentUid && game?.status === 'waiting') {
      set(
        ref(studentDb, `rooms/${roomId}/players/${studentUid}/avatarHat`),
        nextHat
      ).catch(() => {
        if (!rulesToastShownRef.current) {
          rulesToastShownRef.current = true;
          onToast(
            'Aksesori lokal diperbarui. Publikasikan rules terbaru agar teman melihat pergantian karakter di lobi.'
          );
        }
      });
    }
  }

  function handleLeaveRoom() {
    void exitLandscapeMode();
    setLandscapeModeEnabled(true);
    setDesktopFullscreen(false);
    setRoomId(null);
    setRoomData(null);
    setFeedback(null);
    setCharModalOpen(false);
    seenQuestionRef.current = -1;
    submittedQuestionRef.current = -1;
    autoTimeoutSentRef.current = -1;
    submittingRef.current = false;
    onConnectionChange('Belum terhubung');
    onBackHome();
  }

  // Join Form Screen
  if (!roomId || !roomData) {
    return (
      <section className="max-w-5xl mx-auto py-4 sm:py-6">
        <div className="rounded-3xl border border-[#72e5f2]/25 bg-[#122248]/95 overflow-hidden shadow-2xl grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full bg-[#091431] flex flex-col justify-end">
            <img
              src="/src/assets/images/student_explorer_badge_1796108779715.jpg"
              alt="Perlengkapan penjelajah siswa Petualangan Pythagoras"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#081024] via-[#081024]/45 to-transparent" />
            <div className="relative z-10 p-6 space-y-1.5">
              <div className="text-xs font-bold text-[#72e5f2]">
                Siap Menjelajah Pulau 3D
              </div>
              <h3 className="text-lg font-bold text-white">
                5 Pulau Misi · 20 Pos Soal
              </h3>
              <p className="text-xs text-[#dbe6ff] leading-relaxed">
                Kumpulkan koin di peta, kejar bonus kecepatan, dan raih sertifikat resmi kelas VIII.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10">
            <div className="text-xs font-semibold text-[#72e5f2] tracking-wide mb-1">
              Ruang Siswa Kelas VIII
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2">
              Masuk ke Room Permainan
            </h2>
            <p className="text-sm text-[#b9c8e9] mb-6">
              Tidak perlu membuat akun. Masukkan kode room dari guru beserta nama lengkap dan kelasmu.
            </p>

            {joinError && (
              <div className="mb-5 rounded-xl border border-[#ffd166]/45 bg-[#2a2315]/90 p-3.5 text-xs sm:text-sm text-[#ffe89a]">
                {joinError}
              </div>
            )}

            <form onSubmit={handleJoinRoom} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-[#dbe6ff] mb-1.5">
                  Kode Room (6 Karakter)
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Contoh: A7K9Q2"
                  className="w-full px-4 py-3 rounded-xl bg-[#0c1938] border border-[#9fc2ff]/25 text-white font-mono text-lg tracking-[0.2em] uppercase placeholder-[#7f93bd] focus:outline-none focus:border-[#72e5f2]"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-[#dbe6ff] mb-1.5">
                    Nama Lengkap Siswa
                  </label>
                  <input
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Contoh: Ahmad Rizky"
                    className="w-full px-4 py-3 rounded-xl bg-[#0c1938] border border-[#9fc2ff]/25 text-white placeholder-[#7f93bd] focus:outline-none focus:border-[#72e5f2]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#dbe6ff] mb-1.5">
                    Kelas
                  </label>
                  <input
                    type="text"
                    value={studentClass}
                    onChange={(e) => setStudentClass(e.target.value)}
                    placeholder="Contoh: VIII A"
                    className="w-full px-4 py-3 rounded-xl bg-[#0c1938] border border-[#9fc2ff]/25 text-white placeholder-[#7f93bd] focus:outline-none focus:border-[#72e5f2]"
                    required
                  />
                </div>
              </div>

              <CharacterPicker
                selectedColor={avatarColor}
                selectedHat={avatarHat}
                onChangeColor={setAvatarColor}
                onChangeHat={setAvatarHat}
              />

              <button
                type="submit"
                disabled={joining}
                className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-[#83f0e8] to-[#55b8ff] text-[#102044] font-bold shadow-[0_4px_0_#276ba4] hover:brightness-105 active:translate-y-0.5 transition-all disabled:opacity-50"
              >
                {joining ? 'Menghubungkan...' : 'Gabung & Masuk Pulau 3D'}
              </button>
            </form>
          </div>
        </div>
      </section>
    );
  }

  const totalQ = questions.length || 20;
  const duration = game?.duration || 20;
  const timerPct = Math.max(0, Math.min(100, (remainingSec / duration) * 100));
  const finalGrade = computeFinalGrade(myPlayer?.correct || 0, totalQ);

  const isPortraitViewport = viewport.h > viewport.w;
  const isSmallOrTouchViewport =
    isLikelyMobileDevice() || Math.min(viewport.w, viewport.h) <= 768;
  const cssRotated90 =
    isPlayStageActive &&
    landscapeModeEnabled &&
    isPortraitViewport &&
    isSmallOrTouchViewport;
  const isImmersiveLandscape =
    isPlayStageActive &&
    ((landscapeModeEnabled && isSmallOrTouchViewport) || desktopFullscreen);

  const finishedClassmates = playersList.filter(
    (p) => (p.answered || 0) > currentQIdx
  ).length;
  const totalClassmates = playersList.length || 1;

  return (
    <section className="space-y-5 py-4">
      {isPlayStageActive ? (
        <div
          ref={arenaStageRef}
          className={
            cssRotated90
              ? 'fixed z-50 bg-[#081024] flex flex-col overflow-hidden'
              : isImmersiveLandscape
              ? 'fixed inset-0 z-50 bg-[#081024] flex flex-col overflow-hidden'
              : 'space-y-4'
          }
          style={
            cssRotated90
              ? {
                  top: '50%',
                  left: '50%',
                  width: '100dvh',
                  height: '100vw',
                  transform: 'translate(-50%, -50%) rotate(90deg)',
                }
              : undefined
          }
        >
          {/* Top Bar: Ultra-compact single-row HUD in Landscape Play Mode, full card on Desktop */}
          {isImmersiveLandscape ? (
            <div className="no-print shrink-0 bg-[#14254d] border-b border-[#9fc2ff]/20">
              <div className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="px-2 py-0.5 rounded bg-[#0b1430] border border-[#ffd166]/45 font-mono text-[11px] font-extrabold text-[#ffd166] shrink-0">
                    {roomId}
                  </span>
                  <span className="font-bold text-white truncate max-w-[140px] sm:max-w-[220px]">
                    {myPlayer?.name || studentName}
                  </span>
                  {game?.status === 'waiting' ? (
                    <span className="text-[#72e5f2] font-semibold truncate">
                      Lobi Menunggu · {playersList.length} Siswa
                    </span>
                  ) : (
                    <span className="text-[#72e5f2] font-semibold truncate">
                      Pos {currentQIdx + 1}/{totalQ} ·{' '}
                      {!hasArrivedAtCurrent
                        ? 'Menuju Pos'
                        : feedback
                        ? `Menunggu (${finishedClassmates}/${totalClassmates})`
                        : `${remainingSec} dtk`}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 sm:gap-3 shrink-0 font-mono tabular-nums">
                  {game?.status === 'playing' && (
                    <>
                      <span className="inline-flex items-center gap-1 text-[#ffd166] font-bold">
                        <Trophy className="w-3.5 h-3.5" />
                        {myPlayer?.score || 0}
                      </span>
                      <span className="hidden sm:inline-flex items-center gap-1 text-[#56d6a5] font-bold">
                        <Flame className="w-3.5 h-3.5" />
                        {myPlayer?.streak || 0}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-extrabold ${
                          !hasArrivedAtCurrent
                            ? 'text-[#72e5f2]'
                            : feedback
                            ? 'text-[#56d6a5]'
                            : remainingSec <= 5
                            ? 'text-[#ff8190]'
                            : 'text-[#ffd166]'
                        }`}
                      >
                        <Timer className="w-3.5 h-3.5" />
                        {!hasArrivedAtCurrent
                          ? 'Menuju'
                          : feedback
                          ? `${finishedClassmates}/${totalClassmates}`
                          : `${remainingSec}s`}
                      </span>
                    </>
                  )}

                  {isSmallOrTouchViewport ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (cssRotated90 || landscapeModeEnabled) {
                          setLandscapeModeEnabled(false);
                          void exitLandscapeMode();
                        } else {
                          setLandscapeModeEnabled(true);
                          void enterLandscapeMode(document.documentElement);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-semibold text-[#dbe6ff]"
                      title="Ganti orientasi tampilan"
                    >
                      <RotateCw className="w-3 h-3" />
                      Normal
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setDesktopFullscreen(false);
                        void exitLandscapeMode();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-semibold text-[#dbe6ff]"
                    >
                      <Minimize2 className="w-3 h-3" />
                      Keluar Penuh
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleLeaveRoom}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ff8190]/20 hover:bg-[#ff8190]/30 border border-[#ff8190]/40 text-[11px] font-bold text-[#ffd6dc]"
                  >
                    <LogOut className="w-3 h-3" />
                    Keluar
                  </button>
                </div>
              </div>
              {game?.status === 'playing' && (
                <div className="h-1 w-full bg-white/15 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${
                      !hasArrivedAtCurrent
                        ? 'bg-[#72e5f2]'
                        : feedback
                        ? 'bg-[#56d6a5]'
                        : remainingSec <= 5
                        ? 'bg-[#ff8190]'
                        : 'bg-gradient-to-r from-[#56d6a5] to-[#72e5f2]'
                    }`}
                    style={{
                      width: `${!hasArrivedAtCurrent || feedback ? 100 : timerPct}%`,
                    }}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#9fc2ff]/20 bg-[#14254d]/95 p-4 sm:p-5">
              <div>
                <div className="text-xs font-medium text-[#72e5f2]">
                  Room {roomId} · Guru: {roomData.info.teacherName}
                </div>
                <h2 className="text-xl font-bold text-white mt-0.5">
                  {myPlayer?.name || studentName} · Kelas{' '}
                  {myPlayer?.className || studentClass || roomData.info.className}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isSmallOrTouchViewport && !landscapeModeEnabled ? (
                  <button
                    type="button"
                    onClick={() => {
                      setLandscapeModeEnabled(true);
                      void enterLandscapeMode(document.documentElement);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#72e5f2]/15 hover:bg-[#72e5f2]/25 border border-[#72e5f2]/40 text-xs sm:text-sm font-semibold text-[#72e5f2]"
                  >
                    <RotateCw className="w-4 h-4" />
                    Mode Landscape
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setDesktopFullscreen(true);
                      void enterLandscapeMode(document.documentElement);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#72e5f2]/15 hover:bg-[#72e5f2]/25 border border-[#72e5f2]/40 text-xs sm:text-sm font-semibold text-[#72e5f2]"
                  >
                    <Maximize2 className="w-4 h-4" />
                    Layar Penuh
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLeaveRoom}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs sm:text-sm font-semibold text-white shrink-0"
                >
                  <LogOut className="w-4 h-4" />
                  Keluar Room
                </button>
              </div>
            </div>
          )}

          {/* WAITING LOBBY */}
          {game?.status === 'waiting' && (
            <div className={isImmersiveLandscape ? 'flex-1 min-h-0 flex flex-col' : 'space-y-4'}>
              {!isImmersiveLandscape && (
                <div className="rounded-2xl border border-[#9fc2ff]/20 bg-[#14254d]/95 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="rounded-xl bg-[#0d193b] border border-white/10 p-1.5">
                      <CharacterPreviewSvg
                        color={myPlayer?.avatarColor || avatarColor}
                        hat={myPlayer?.avatarHat || avatarHat}
                        size={56}
                      />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-md bg-[#0b1430] border border-[#ffd166]/45 font-mono text-sm font-extrabold tracking-widest text-[#ffd166]">
                          ROOM {roomId}
                        </span>
                        <span className="text-xs font-semibold text-[#72e5f2]">
                          Waktu/soal: {duration} dtk · {totalQ} Soal Bersama
                        </span>
                      </div>
                      <h3 className="text-lg sm:text-xl font-bold text-white mt-1">
                        Lobi Pulau Menunggu Guru Memulai...
                      </h3>
                      <p className="text-xs text-[#b9c8e9]">
                        Jelajahi pulau bersama teman sekelas! Semua siswa melewati setiap nomor soal bersama-sama, dengan bonus kecepatan bagi yang menjawab lebih cepat.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                    {playersList.map((p) => (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0d193b] border border-white/10 text-xs text-[#dbe6ff]"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
                          style={{
                            backgroundColor: p.avatarColor || AVATAR_COLORS[0].hex,
                          }}
                        />
                        <span>{p.name}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className={isImmersiveLandscape ? 'flex-1 min-h-0 relative' : ''}>
                <PythagorasWorld3D
                  mode="waiting"
                  currentQuestionIndex={0}
                  answeredCount={0}
                  isCurrentAnswered={false}
                  isChallengeOpen={charModalOpen}
                  myUid={studentUid || ''}
                  myName={myPlayer?.name || studentName}
                  myColor={myPlayer?.avatarColor || avatarColor}
                  myHat={myPlayer?.avatarHat || avatarHat}
                  players={playersList}
                  onOpenChallenge={() => setCharModalOpen(true)}
                  onOpenCharacterPicker={() => setCharModalOpen(true)}
                  onCollectExploreCoin={() =>
                    onToast('Koin pemanasan ditemukan! Ayo kumpulkan sambil menunggu.')
                  }
                  onSyncPosition={handleSyncPosition}
                  landscapeFit={isImmersiveLandscape}
                  cssRotated90={cssRotated90}
                />
              </div>

              {charModalOpen && (
                <div
                  className={`${
                    isImmersiveLandscape ? 'absolute' : 'fixed'
                  } inset-0 z-50 bg-[#050a18]/80 flex items-center justify-center p-4 overflow-y-auto`}
                  role="dialog"
                  aria-modal="true"
                >
                  <div className="max-w-md w-full rounded-2xl border border-[#9fc2ff]/30 bg-[#14254d] p-5 shadow-2xl space-y-4 my-auto">
                    <div className="flex items-center justify-between">
                      <h4 className="text-base font-bold text-white">
                        Ubah Karakter Penjelajah
                      </h4>
                      <button
                        type="button"
                        onClick={() => setCharModalOpen(false)}
                        className="p-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white"
                        aria-label="Tutup pilihan karakter"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <CharacterPicker
                      compact
                      selectedColor={avatarColor}
                      selectedHat={avatarHat}
                      onChangeColor={handleLobbyColorChange}
                      onChangeHat={handleLobbyHatChange}
                    />

                    <button
                      type="button"
                      onClick={() => setCharModalOpen(false)}
                      className="w-full py-2.5 rounded-xl bg-[#ffd166] text-[#102044] font-bold text-sm hover:brightness-105"
                    >
                      Selesai & Kembali ke Pulau
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ACTIVE GAMEPLAY */}
          {game?.status === 'playing' && currentQuestion && (
            <div className={isImmersiveLandscape ? 'flex-1 min-h-0 flex flex-col' : 'space-y-4'}>
              {!isImmersiveLandscape && (
                <div className="rounded-2xl border border-[#9fc2ff]/20 bg-[#14254d]/95 p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-[#72e5f2]">
                        {currentQuestion.mission} · Pos Soal {currentQIdx + 1}/{totalQ}
                      </div>
                      <div className="text-xs text-[#b9c8e9] mt-0.5">
                        {!hasArrivedAtCurrent
                          ? 'Berjalanlah ke Pos Soal — waktumu baru mulai saat kamu tiba di Pos.'
                          : feedback
                          ? `Kamu sudah selesai di Pos ini · Menunggu teman (${finishedClassmates}/${totalClassmates} selesai)`
                          : `Waktu pribadimu sedang berjalan · Progres kelas: ${finishedClassmates}/${totalClassmates} selesai`}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-sm font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1.5 text-[#ffd166] font-bold">
                        <Trophy className="w-4 h-4" />
                        Skor: {myPlayer?.score || 0}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[#56d6a5] font-bold">
                        <Flame className="w-4 h-4" />
                        Streak: {myPlayer?.streak || 0}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 font-extrabold text-base ${
                          !hasArrivedAtCurrent
                            ? 'text-[#72e5f2]'
                            : feedback
                            ? 'text-[#56d6a5]'
                            : remainingSec <= 5
                            ? 'text-[#ff8190]'
                            : 'text-[#ffd166]'
                        }`}
                      >
                        <Timer className="w-4 h-4" />
                        {!hasArrivedAtCurrent
                          ? 'Menuju Pos'
                          : feedback
                          ? `${finishedClassmates}/${totalClassmates}`
                          : `${remainingSec} dtk`}
                      </span>
                    </div>
                  </div>

                  <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${
                        !hasArrivedAtCurrent
                          ? 'bg-[#72e5f2]'
                          : feedback
                          ? 'bg-[#56d6a5]'
                          : remainingSec <= 5
                          ? 'bg-[#ff8190]'
                          : 'bg-gradient-to-r from-[#56d6a5] to-[#72e5f2]'
                      }`}
                      style={{
                        width: `${!hasArrivedAtCurrent || feedback ? 100 : timerPct}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* 3D Interactive Island Exploration Stage */}
              <div className={isImmersiveLandscape ? 'flex-1 min-h-0 relative' : ''}>
                <PythagorasWorld3D
                  mode="playing"
                  currentQuestionIndex={currentQIdx}
                  answeredCount={myPlayer?.answered || 0}
                  hasArrivedAtCurrent={hasArrivedAtCurrent}
                  isCurrentAnswered={feedback !== null}
                  isChallengeOpen={challengeOpen}
                  myUid={studentUid || ''}
                  myName={myPlayer?.name || studentName}
                  myColor={myPlayer?.avatarColor || avatarColor}
                  myHat={myPlayer?.avatarHat || avatarHat}
                  players={playersList}
                  onOpenChallenge={() => {
                    if (hasArrivedAtCurrent || feedback !== null) {
                      setChallengeOpen(true);
                    }
                  }}
                  onReachStation={(qIdx) => void handleReachStation(qIdx)}
                  onCollectExploreCoin={() =>
                    onToast('Koin eksplorasi ditemukan! Ayo menuju pos soal.')
                  }
                  onSyncPosition={handleSyncPosition}
                  landscapeFit={isImmersiveLandscape}
                  cssRotated90={cssRotated90}
                />
              </div>

              {/* Question Challenge Modal (opens ONLY after student reaches the station) */}
              {challengeOpen && (hasArrivedAtCurrent || feedback !== null) && (
                <div
                  className={`${
                    isImmersiveLandscape ? 'absolute' : 'fixed'
                  } inset-0 z-50 bg-[#050a18]/80 flex items-center justify-center p-3 sm:p-5 overflow-y-auto`}
                  role="dialog"
                  aria-modal="true"
                >
              <div
                className={`max-w-4xl w-full rounded-2xl border border-[#9fc2ff]/30 bg-[#14254d] shadow-2xl my-auto ${
                  isImmersiveLandscape ? 'p-3.5 sm:p-5 space-y-3' : 'p-5 sm:p-6 space-y-5'
                }`}
              >
                <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-2.5">
                  <div>
                    <div className="text-xs font-semibold text-[#72e5f2]">
                      {currentQuestion.mission} · Pos Soal {currentQIdx + 1}/{totalQ}
                    </div>
                    <div className="text-xs text-[#b9c8e9] font-mono tabular-nums mt-0.5">
                      {feedback
                        ? 'Menunggu teman menyelesaikan pos ini'
                        : `Sisa waktu pribadimu: ${remainingSec} dtk · Peringkat #${myRank || '-'}`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setChallengeOpen(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white shrink-0"
                  >
                    <X className="w-4 h-4" />
                    Tutup & Jelajah
                  </button>
                </div>

                <div
                  className={
                    isImmersiveLandscape
                      ? 'grid grid-cols-12 gap-3.5 items-stretch'
                      : 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch'
                  }
                >
                  <div className={isImmersiveLandscape ? 'col-span-5' : 'lg:col-span-5'}>
                    <GeometryDiagram
                      diagram={currentQuestion.diagram}
                      mission={currentQuestion.mission}
                    />
                  </div>

                  <div
                    className={`${
                      isImmersiveLandscape ? 'col-span-7 space-y-3' : 'lg:col-span-7 space-y-4'
                    } flex flex-col justify-between`}
                  >
                    <div>
                      <p className="text-xs sm:text-sm text-[#b9c8e9] mb-2">
                        {currentQuestion.context}
                      </p>
                      <h3 className="text-lg sm:text-xl font-bold text-white leading-snug">
                        {currentQuestion.q}
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {currentQuestion.a.map((opt, idx) => {
                        const locked = feedback !== null || submitting;
                        const isCorrectOpt = feedback?.correctOption === idx;
                        const isSelected = selectedChoice === idx;

                        let btnClass =
                          'bg-[#0d193b] border-[#9fc2ff]/25 hover:border-[#72e5f2] hover:bg-[#162b5f] text-white';
                        if (feedback) {
                          if (isCorrectOpt) {
                            btnClass =
                              'bg-[#114d3d] border-[#56d6a5] text-[#e6fff5]';
                          } else if (isSelected && !feedback.correct) {
                            btnClass =
                              'bg-[#5a1f32] border-[#ff8190] text-[#ffe8ec]';
                          } else {
                            btnClass =
                              'bg-[#0d193b]/70 border-white/10 text-[#9fb4e0]';
                          }
                        } else if (isSelected) {
                          btnClass = 'bg-[#1a3c78] border-[#72e5f2] text-white';
                        }

                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={locked}
                            onClick={() =>
                              void submitStudentAnswer(idx, false, currentQIdx)
                            }
                            className={`min-h-[52px] px-4 py-3 rounded-xl border text-left font-semibold text-sm sm:text-base transition-colors flex items-center gap-3 disabled:cursor-default ${btnClass}`}
                          >
                            <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center font-mono text-xs font-bold shrink-0">
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span className="flex-1">{opt}</span>
                          </button>
                        );
                      })}
                    </div>

                    {submitError && !feedback && (
                      <div className="rounded-xl border border-[#ff8190]/50 bg-[#451929]/90 p-3.5 text-xs sm:text-sm text-[#ffe8ec]">
                        <b>Jawaban gagal disimpan:</b> {submitError}
                      </div>
                    )}

                    {feedback ? (
                      <div
                        className={`rounded-xl border p-4 text-sm space-y-2 ${
                          feedback.correct
                            ? 'bg-[#0f3b31]/90 border-[#56d6a5]/50 text-[#e6fff5]'
                            : 'bg-[#451929]/90 border-[#ff8190]/50 text-[#ffe8ec]'
                        }`}
                      >
                        <div className="font-bold flex items-center gap-2">
                          {feedback.correct ? (
                            <>
                              <CheckCircle2 className="w-4 h-4 text-[#56d6a5]" />
                              <span>
                                Benar! +{feedback.pointsEarned} poin (Bonus
                                kecepatan +{feedback.speedBonus}) · +
                                {feedback.coinsEarned} koin
                              </span>
                            </>
                          ) : feedback.timeout ? (
                            <>
                              <XCircle className="w-4 h-4 text-[#ff8190]" />
                              <span>
                                Waktu pribadimu habis! Kamu tidak dapat menjawab soal ini lagi. Jawaban benar:{' '}
                                {feedback.correctText}
                              </span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-4 h-4 text-[#ff8190]" />
                              <span>
                                Belum tepat. Jawaban benar:{' '}
                                {feedback.correctText}
                              </span>
                            </>
                          )}
                        </div>
                        <p className="text-xs opacity-90">
                          {feedback.explanation}
                        </p>
                        <p className="text-xs text-[#dbe6ff] font-medium">
                          {(() => {
                            const doneCount = playersList.filter(
                              (p) => (p.answered || 0) > currentQIdx
                            ).length;
                            const totalP = playersList.length || 1;
                            return doneCount < totalP
                              ? `Menunggu temanmu menyelesaikan Pos ${currentQIdx + 1} (${doneCount}/${totalP} siswa selesai) sebelum melanjutkan perjalanan bersama.`
                              : `Semua siswa selesai! Bersiap pindah ke pos berikutnya...`;
                          })()}
                        </p>
                        <button
                          type="button"
                          onClick={() => setChallengeOpen(false)}
                          className="mt-1 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold text-white"
                        >
                          Jelajahi Pulau Sambil Menunggu Teman →
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between text-xs text-[#9fb4e0] pt-1">
                        <span>
                          Pilih salah satu jawaban sebelum waktu pribadimu habis.
                        </span>
                        <span className="font-mono tabular-nums">
                          {myPlayer?.coins || 0} koin
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
        </div>
      ) : null}

      {/* FINISHED & CERTIFICATE SCREEN */}
      {game?.status === 'finished' && (
        <div className="space-y-6">
          <div className="no-print flex items-center justify-between gap-3 rounded-2xl border border-[#9fc2ff]/20 bg-[#14254d]/95 p-4">
            <div className="text-xs font-medium text-[#72e5f2]">
              Room {roomId} · {myPlayer?.name || studentName}
            </div>
            <button
              type="button"
              onClick={handleLeaveRoom}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white"
            >
              <LogOut className="w-4 h-4" />
              Keluar Room
            </button>
          </div>
          <div className="no-print rounded-2xl border border-[#9fc2ff]/20 bg-[#14254d]/95 p-6 sm:p-8 text-center space-y-6">
            <div>
              <div className="w-14 h-14 rounded-2xl bg-[#ffd166]/15 text-[#ffd166] flex items-center justify-center mx-auto mb-3">
                <Award className="w-8 h-8" />
              </div>
              <h3 className="text-2xl sm:text-3xl font-bold text-white">
                Petualangan Selesai!
              </h3>
              <p className="text-sm text-[#b9c8e9] mt-1">
                Skor dan nilaimu sudah tersimpan di rekap nilai guru.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-left">
              <div className="rounded-xl bg-[#0d193b] border border-[#9fc2ff]/15 p-3.5">
                <div className="text-xs text-[#9fb4e0]">Skor Poin</div>
                <div className="text-2xl font-bold font-mono text-[#ffd166] tabular-nums mt-0.5">
                  {myPlayer?.score || 0}
                </div>
              </div>
              <div className="rounded-xl bg-[#0d193b] border border-[#9fc2ff]/15 p-3.5">
                <div className="text-xs text-[#9fb4e0]">Nilai Akhir</div>
                <div className="text-2xl font-bold font-mono text-[#72e5f2] tabular-nums mt-0.5">
                  {finalGrade}/100
                </div>
              </div>
              <div className="rounded-xl bg-[#0d193b] border border-[#9fc2ff]/15 p-3.5">
                <div className="text-xs text-[#9fb4e0]">Jawaban Benar</div>
                <div className="text-2xl font-bold font-mono text-[#56d6a5] tabular-nums mt-0.5">
                  {myPlayer?.correct || 0}/{totalQ}
                </div>
              </div>
              <div className="rounded-xl bg-[#0d193b] border border-[#9fc2ff]/15 p-3.5">
                <div className="text-xs text-[#9fb4e0]">Peringkat Kelas</div>
                <div className="text-2xl font-bold font-mono text-white tabular-nums mt-0.5">
                  #{myRank || '-'}
                </div>
              </div>
              <div className="rounded-xl bg-[#0d193b] border border-[#9fc2ff]/15 p-3.5 col-span-2 sm:col-span-1">
                <div className="text-xs text-[#9fb4e0]">Koin & Gelar</div>
                <div className="text-sm font-bold text-[#ffd166] mt-1 flex items-center gap-1">
                  <Coins className="w-4 h-4 shrink-0" />
                  <span className="font-mono">{myPlayer?.coins || 0}</span>
                </div>
                <div className="text-xs text-[#dbe6ff] truncate">
                  {myPlayer?.rewardTitle || 'Petualang Pemula'}
                </div>
              </div>
            </div>

            {/* Live Final Leaderboard */}
            <div className="text-left space-y-2">
              <h4 className="text-base font-bold text-white">
                Papan Peringkat Kelas {roomData.info.className}
              </h4>
              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-sm text-left border-collapse">
                  <thead className="bg-[#0d193b] text-xs text-[#72e5f2]">
                    <tr>
                      <th className="py-2.5 px-3">Peringkat</th>
                      <th className="py-2.5 px-3">Nama</th>
                      <th className="py-2.5 px-3">Kelas</th>
                      <th className="py-2.5 px-3">Benar</th>
                      <th className="py-2.5 px-3">Skor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {sortedLeaderboard.map((p, idx) => {
                      const isMe = p.id === studentUid;
                      return (
                        <tr
                          key={p.id}
                          className={isMe ? 'bg-[#1d3b75]' : 'hover:bg-white/5'}
                        >
                          <td className="py-2.5 px-3 font-mono font-bold tabular-nums">
                            {idx === 0
                              ? '🥇 1'
                              : idx === 1
                              ? '🥈 2'
                              : idx === 2
                              ? '🥉 3'
                              : idx + 1}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-white">
                            {p.name} {isMe ? '(Kamu)' : ''}
                          </td>
                          <td className="py-2.5 px-3 text-[#b9c8e9]">
                            {p.className}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-[#56d6a5]">
                            {p.correct || 0}/{totalQ}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-[#ffd166] tabular-nums">
                            {p.score || 0}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Printable Certificate */}
          <div className="print-only-certificate rounded-2xl bg-white text-[#182447] border-[8px] border-double border-[#d5a52d] p-6 sm:p-10 max-w-2xl mx-auto text-center shadow-2xl space-y-4">
            <div className="text-xs font-bold tracking-[0.25em] text-[#9b6a13] uppercase">
              Sertifikat Penghargaan Matematika
            </div>
            <h3 className="font-serif text-3xl sm:text-4xl font-bold text-[#9b6a13]">
              Petualangan Pythagoras
            </h3>
            <p className="text-sm text-[#475569]">Diberikan dengan bangga kepada:</p>
            <div className="font-serif text-2xl sm:text-3xl font-bold text-[#0f172a] border-b-2 border-[#c8a355] inline-block px-8 pb-2">
              {myPlayer?.name || studentName}
            </div>
            <p className="text-sm text-[#334155]">
              Siswa Kelas{' '}
              <b>{myPlayer?.className || studentClass || roomData.info.className}</b>{' '}
              atas keberhasilan menyelesaikan tantangan Teorema Pythagoras Kelas VIII
              bersama Guru <b>{roomData.info.teacherName}</b>.
            </p>
            <div className="grid grid-cols-3 gap-3 max-w-md mx-auto py-2 text-xs sm:text-sm">
              <div className="rounded-lg bg-[#fef9ec] border border-[#e7cb7d] p-2.5">
                <div className="text-[#785712]">Skor / Nilai</div>
                <div className="font-bold text-[#182447] font-mono">
                  {myPlayer?.score || 0} ({finalGrade})
                </div>
              </div>
              <div className="rounded-lg bg-[#fef9ec] border border-[#e7cb7d] p-2.5">
                <div className="text-[#785712]">Peringkat</div>
                <div className="font-bold text-[#182447] font-mono">
                  #{myRank || '-'} dari {playersList.length}
                </div>
              </div>
              <div className="rounded-lg bg-[#fef9ec] border border-[#e7cb7d] p-2.5">
                <div className="text-[#785712]">Gelar</div>
                <div className="font-bold text-[#9b6a13]">
                  {myPlayer?.rewardTitle || 'Petualang Pemula'}
                </div>
              </div>
            </div>
            <div className="text-xs text-[#64748b] pt-2">
              Diselesaikan pada{' '}
              {new Date().toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}{' '}
              · Kode Room {roomId}
            </div>
          </div>

          <div className="no-print text-center">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#ffe89a] to-[#ffb938] text-[#102044] font-bold shadow-[0_4px_0_#a96816] hover:brightness-105"
            >
              <Printer className="w-4 h-4" />
              Cetak / Simpan Sertifikat PDF
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
