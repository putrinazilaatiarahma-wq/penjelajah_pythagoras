import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileSpreadsheet,
  History,
  Link2,
  LogOut,
  Play,
  Plus,
  SkipForward,
  Square,
  Trash2,
  Trophy,
  Users,
  XCircle,
  Clock,
  Eye,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  db,
  friendlyAuthError,
  getFreshIdToken,
  loginTeacherAccount,
  logoutAccount,
  ref,
  get,
  set,
  onValue,
  off,
  registerTeacherAccount,
  update,
} from '../lib/firebaseClient';
import {
  computeFinalGrade,
  exportRoomCSV,
  exportRoomExcel,
  sortPlayers,
} from '../lib/exportUtils';
import type {
  AnswerRecord,
  OwnerAnswerKey,
  PlayerRecord,
  PublicQuestion,
  RoomSnapshot,
  TeacherRoomSummary,
} from '../types/game';

interface TeacherDashboardProps {
  user: User | null;
  questions: PublicQuestion[];
  adminSdkConfigured: boolean | null;
  clockOffsetMs?: number;
  onRefreshHealth?: () => void;
  onToast: (msg: string) => void;
  onConnectionChange: (status: string) => void;
}

type AuthMode = 'login' | 'register';
type RoomFilter = 'all' | 'waiting' | 'playing' | 'finished';
type RoomTab = 'players' | 'leaderboard' | 'answers' | 'recap';

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function formatDate(ts?: number): string {
  if (!ts) return '-';
  return new Date(ts).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const DATABASE_RULES_TEMPLATE = `{
  "rules": {
    ".read": false,
    ".write": false,
    "teachers": {
      "$uid": {
        ".read": "auth != null && auth.uid === $uid",
        ".write": "auth != null && auth.uid === $uid && auth.token.firebase.sign_in_provider !== 'anonymous'",
        "rooms": {
          "$roomId": {
            ".validate": "newData.hasChildren(['className', 'teacherName', 'status', 'createdAt'])"
          }
        }
      }
    },
    "rooms": {
      "$roomId": {
        ".read": "auth != null && data.child('info/teacherUid').val() === auth.uid",
        ".write": "auth != null && auth.token.firebase.sign_in_provider !== 'anonymous' && ((!data.exists() && newData.child('info/teacherUid').val() === auth.uid && newData.hasChildren(['info', 'game'])) || (data.exists() && data.child('info/teacherUid').val() === auth.uid && !newData.exists()))",
        "info": {
          ".read": "auth != null",
          ".write": "auth != null && auth.token.firebase.sign_in_provider !== 'anonymous' && ((!data.exists() && newData.child('teacherUid').val() === auth.uid) || (data.exists() && data.child('teacherUid').val() === auth.uid))",
          ".validate": "newData.hasChildren(['className', 'teacherName', 'teacherUid', 'createdAt'])"
        },
        "game": {
          ".read": "auth != null",
          ".write": "auth != null && auth.token.firebase.sign_in_provider !== 'anonymous' && root.child('rooms').child($roomId).child('info/teacherUid').val() === auth.uid"
        },
        "players": {
          ".read": "auth != null",
          "$playerId": {
            ".write": "auth != null && ((auth.uid === $playerId && !data.exists() && root.child('rooms').child($roomId).child('game/status').val() === 'waiting' && newData.child('score').val() === 0 && newData.child('correct').val() === 0 && newData.child('answered').val() === 0 && newData.child('finished').val() === false && newData.child('name').isString() && newData.child('className').isString()) || root.child('rooms').child($roomId).child('info/teacherUid').val() === auth.uid)",
            "online": {
              ".write": "auth != null && auth.uid === $playerId && root.child('rooms').child($roomId).child('players').child($playerId).exists()"
            },
            "lastActiveAt": {
              ".write": "auth != null && auth.uid === $playerId && root.child('rooms').child($roomId).child('players').child($playerId).exists()"
            },
            "pos": {
              ".write": "auth != null && auth.uid === $playerId && root.child('rooms').child($roomId).child('players').child($playerId).exists()"
            },
            "avatarColor": {
              ".write": "auth != null && auth.uid === $playerId && root.child('rooms').child($roomId).child('players').child($playerId).exists() && root.child('rooms').child($roomId).child('game/status').val() === 'waiting' && newData.isString()"
            },
            "avatarHat": {
              ".write": "auth != null && auth.uid === $playerId && root.child('rooms').child($roomId).child('players').child($playerId).exists() && root.child('rooms').child($roomId).child('game/status').val() === 'waiting' && newData.isString()"
            },
            "arrivals": {
              "$qIdx": {
                ".write": "auth != null && auth.uid === $playerId && !data.exists() && root.child('rooms').child($roomId).child('players').child($playerId).exists() && newData.isNumber()"
              }
            }
          }
        },
        "answers": {
          ".read": "auth != null && root.child('rooms').child($roomId).child('info/teacherUid').val() === auth.uid",
          "$playerId": {
            ".read": "auth != null && (auth.uid === $playerId || root.child('rooms').child($roomId).child('info/teacherUid').val() === auth.uid)",
            ".write": false
          }
        }
      }
    }
  }
}`;

function loadCachedRooms(uid: string): TeacherRoomSummary[] {
  try {
    const raw = localStorage.getItem(`pythagoras_teacher_rooms_${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as TeacherRoomSummary[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCachedRooms(uid: string, rooms: TeacherRoomSummary[]) {
  try {
    localStorage.setItem(
      `pythagoras_teacher_rooms_${uid}`,
      JSON.stringify(rooms)
    );
  } catch {
    // ignore storage quota issues
  }
}

export function TeacherDashboard({
  user,
  questions,
  adminSdkConfigured,
  onRefreshHealth,
  onToast,
  onConnectionChange,
}: TeacherDashboardProps) {
  const isTeacher = Boolean(user && !user.isAnonymous);

  // Auth form states
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [teacherNameInput, setTeacherNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Create room form
  const [classNameInput, setClassNameInput] = useState('');
  const [durationInput, setDurationInput] = useState<number>(30);
  const [waitingDurationEdit, setWaitingDurationEdit] = useState<number>(30);
  const [autoAdvanceAllAnswered, setAutoAdvanceAllAnswered] =
    useState<boolean>(true);
  const [creatingRoom, setCreatingRoom] = useState(false);

  // Teacher's own rooms list (isolated under teachers/{uid}/rooms)
  const [myRooms, setMyRooms] = useState<TeacherRoomSummary[]>([]);
  const [roomFilter, setRoomFilter] = useState<RoomFilter>('all');
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);

  // Active room real-time state
  const [roomData, setRoomData] = useState<RoomSnapshot | null>(null);
  const [activeTab, setActiveTab] = useState<RoomTab>('players');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [ownerKeys, setOwnerKeys] = useState<OwnerAnswerKey[]>([]);
  const [actionBusy, setActionBusy] = useState(false);
  const [rulesAlert, setRulesAlert] = useState<
    'none' | 'teachers_only' | 'rooms_blocked'
  >('none');
  const [confirmDialog, setConfirmDialog] = useState<{
    type: 'end' | 'delete';
    roomId: string;
    className: string;
  } | null>(null);

  const advanceGuardRef = useRef<number>(-1);
  const allAnsweredTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Subscribe to this teacher's personal room index
  useEffect(() => {
    if (!isTeacher || !user) {
      setMyRooms([]);
      setSelectedRoomId(null);
      setRoomData(null);
      setRulesAlert('none');
      return;
    }

    const roomsListRef = ref(db, `teachers/${user.uid}/rooms`);
    const unsub = onValue(
      roomsListRef,
      (snap) => {
        setRulesAlert((prev) => (prev === 'teachers_only' ? 'none' : prev));
        const val = snap.val() as Record<
          string,
          Omit<TeacherRoomSummary, 'roomId'>
        > | null;
        if (!val) {
          const cached = loadCachedRooms(user.uid);
          setMyRooms(cached);
          return;
        }
        const list = Object.entries(val)
          .map(([roomId, item]) => ({
            roomId,
            ...item,
          }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setMyRooms(list);
        saveCachedRooms(user.uid, list);
      },
      () => {
        // Fallback ke daftar room lokal jika rules teachers/ belum dipublikasikan
        setRulesAlert((prev) => (prev === 'none' ? 'teachers_only' : prev));
        setMyRooms(loadCachedRooms(user.uid));
      }
    );

    return () => {
      off(roomsListRef);
      unsub();
    };
  }, [isTeacher, user]);

  // Fetch owner answer keys securely from backend once logged in
  useEffect(() => {
    if (!isTeacher || !selectedRoomId) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await getFreshIdToken();
        const resp = await fetch('/api/teacher/room-action', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ action: 'answer_keys', roomId: selectedRoomId }),
        });
        if (!resp.ok) return;
        const data = (await resp.json()) as { keys?: OwnerAnswerKey[] };
        if (!cancelled && data.keys) {
          setOwnerKeys(data.keys);
        }
      } catch {
        // Non-blocking; answer keys only needed in inspector
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isTeacher, selectedRoomId]);

  // Subscribe to selected room real-time data
  useEffect(() => {
    if (!isTeacher || !selectedRoomId) {
      setRoomData(null);
      return;
    }

    const roomRef = ref(db, `rooms/${selectedRoomId}`);
    const unsub = onValue(
      roomRef,
      (snap) => {
        if (!snap.exists()) {
          setRoomData(null);
          return;
        }
        const val = snap.val() as RoomSnapshot;
        setRoomData(val);
        onConnectionChange('Terhubung ke Room ' + selectedRoomId);
      },
      () => {
        setRulesAlert('rooms_blocked');
        onToast('Akses ke room ditolak oleh Firebase Rules.');
      }
    );

    return () => {
      if (allAnsweredTimerRef.current) clearTimeout(allAnsweredTimerRef.current);
      advanceGuardRef.current = -1;
      off(roomRef);
      unsub();
    };
  }, [isTeacher, selectedRoomId, onConnectionChange, onToast]);

  // Sync editable duration input with active room's current duration
  useEffect(() => {
    const dur =
      roomData?.game?.duration || roomData?.info?.durationPerQuestion || 30;
    setWaitingDurationEdit(dur);
  }, [
    selectedRoomId,
    roomData?.game?.duration,
    roomData?.info?.durationPerQuestion,
  ]);

  const playersList = useMemo<PlayerRecord[]>(() => {
    const raw = roomData?.players || {};
    return Object.entries(raw).map(([id, p]) => ({ ...p, id }));
  }, [roomData?.players]);

  // Synchronous all-finished advance: waits for the last student to arrive at the Pos and finish (or time out personally)
  useEffect(() => {
    if (!isTeacher || !selectedRoomId || !roomData?.game) {
      return;
    }
    const game = roomData.game;
    if (game.status !== 'playing') {
      if (allAnsweredTimerRef.current) clearTimeout(allAnsweredTimerRef.current);
      advanceGuardRef.current = -1;
      return;
    }

    if (!autoAdvanceAllAnswered || playersList.length === 0) {
      return;
    }

    const idx = game.questionIndex;
    if (idx < 0 || idx >= (questions.length || 20)) return;
    if (advanceGuardRef.current === idx) return;

    const allAnswered = playersList.every((p) => (p.answered || 0) > idx);
    if (!allAnswered) return;

    if (allAnsweredTimerRef.current) clearTimeout(allAnsweredTimerRef.current);
    allAnsweredTimerRef.current = setTimeout(() => {
      if (advanceGuardRef.current !== idx) {
        advanceGuardRef.current = idx;
        void callTeacherRoomAction('next', selectedRoomId, idx);
      }
    }, 1200);

    return () => {
      if (allAnsweredTimerRef.current) clearTimeout(allAnsweredTimerRef.current);
    };
  }, [
    autoAdvanceAllAnswered,
    isTeacher,
    selectedRoomId,
    roomData?.game,
    playersList,
    questions.length,
  ]);

  const sortedLeaderboard = useMemo(() => sortPlayers(playersList), [playersList]);

  useEffect(() => {
    if (sortedLeaderboard.length > 0 && (!selectedStudentId || !roomData?.players?.[selectedStudentId])) {
      setSelectedStudentId(sortedLeaderboard[0].id);
    }
  }, [sortedLeaderboard, selectedStudentId, roomData?.players]);

  // Keep teacher's room index playerCount in sync when waiting/playing
  useEffect(() => {
    if (!isTeacher || !user || !selectedRoomId || !roomData?.info) return;
    if (roomData.info.teacherUid !== user.uid) return;
    const currentCount = playersList.length;
    const summary = myRooms.find((r) => r.roomId === selectedRoomId);
    if (summary && summary.playerCount !== currentCount) {
      update(ref(db, `teachers/${user.uid}/rooms/${selectedRoomId}`), {
        playerCount: currentCount,
      }).catch(() => {});
    }
  }, [isTeacher, user, selectedRoomId, roomData?.info, playersList.length, myRooms]);

  const filteredRooms = useMemo(() => {
    if (roomFilter === 'all') return myRooms;
    return myRooms.filter((r) => r.status === roomFilter);
  }, [myRooms, roomFilter]);

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (authBusy) return;
    const email = emailInput.trim();
    const password = passwordInput;
    const name = teacherNameInput.trim();

    if (authMode === 'register' && !name) {
      onToast('Masukkan nama lengkap guru.');
      return;
    }
    if (!email || password.length < 6) {
      onToast('Masukkan email yang valid dan password minimal 6 karakter.');
      return;
    }

    setAuthBusy(true);
    try {
      if (authMode === 'register') {
        await registerTeacherAccount(name, email, password);
        onToast('Akun guru berhasil didaftarkan.');
      } else {
        await loginTeacherAccount(email, password);
        onToast('Berhasil masuk ke dashboard guru.');
      }
      setPasswordInput('');
    } catch (err) {
      onToast(friendlyAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  }

  async function checkRoomExistsSafe(code: string): Promise<boolean> {
    try {
      const snap = await get(ref(db, `rooms/${code}/info`));
      return snap.exists();
    } catch {
      try {
        const snap = await get(ref(db, `rooms/${code}`));
        return snap.exists();
      } catch {
        return false;
      }
    }
  }

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!user || user.isAnonymous || creatingRoom) return;
    const cls = classNameInput.trim();
    if (!cls) {
      onToast('Masukkan nama kelas terlebih dahulu (misal: VIII A).');
      return;
    }

    setCreatingRoom(true);
    try {
      let code = generateRoomCode();
      let attempts = 0;
      while (attempts < 5 && (await checkRoomExistsSafe(code))) {
        code = generateRoomCode();
        attempts += 1;
      }

      const teacherName = user.displayName || user.email || 'Guru';
      const now = Date.now();

      await set(ref(db, `rooms/${code}`), {
        info: {
          className: cls,
          teacherName,
          teacherUid: user.uid,
          createdAt: now,
        },
        game: {
          status: 'waiting',
          questionIndex: -1,
          questionStartedAt: 0,
          duration: durationInput,
        },
      });

      const summaryItem: TeacherRoomSummary = {
        roomId: code,
        className: cls,
        teacherName,
        status: 'waiting',
        createdAt: now,
        playerCount: 0,
        durationPerQuestion: durationInput,
      };

      const nextCached = [
        summaryItem,
        ...loadCachedRooms(user.uid).filter((r) => r.roomId !== code),
      ];
      saveCachedRooms(user.uid, nextCached);
      setMyRooms(nextCached);

      try {
        await set(ref(db, `teachers/${user.uid}/rooms/${code}`), {
          className: cls,
          teacherName,
          status: 'waiting',
          createdAt: now,
          playerCount: 0,
          durationPerQuestion: durationInput,
        });
        setRulesAlert('none');
      } catch {
        setRulesAlert('teachers_only');
      }

      setClassNameInput('');
      setSelectedRoomId(code);
      setActiveTab('players');
      onToast(`Room ${code} untuk kelas ${cls} berhasil dibuat.`);
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('permission')) {
        setRulesAlert('rooms_blocked');
        onToast(
          'Izin Firebase ditolak. Publikasikan database.rules.json di Firebase Console.'
        );
      } else {
        onToast('Gagal membuat room. Pastikan Firebase Rules & koneksi aktif.');
      }
    } finally {
      setCreatingRoom(false);
    }
  }

  async function callTeacherRoomAction(
    action: 'start' | 'next' | 'end' | 'delete' | 'update_duration',
    roomId: string,
    expectedIndex?: number,
    duration?: number
  ) {
    setActionBusy(true);
    try {
      const token = await getFreshIdToken();
      const resp = await fetch('/api/teacher/room-action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action, roomId, expectedIndex, duration }),
      });
      const data = (await resp.json()) as {
        error?: string;
        deleted?: boolean;
        duration?: number;
      };
      if (!resp.ok) {
        onToast(data.error || 'Gagal menjalankan aksi room.');
        return;
      }

      if (action === 'start') onToast('Permainan dimulai!');
      if (action === 'update_duration') {
        const appliedDur = data.duration || duration || waitingDurationEdit;
        onToast(`Waktu per soal diubah menjadi ${appliedDur} detik.`);
        if (user) {
          const updated = loadCachedRooms(user.uid).map((r) =>
            r.roomId === roomId ? { ...r, durationPerQuestion: appliedDur } : r
          );
          saveCachedRooms(user.uid, updated);
          setMyRooms(updated);
        }
      }
      if (action === 'end') onToast('Permainan diakhiri dan nilai difinalisasi.');
      if (action === 'delete') {
        onToast(`Room ${roomId} berhasil dihapus.`);
        if (user) {
          const remaining = loadCachedRooms(user.uid).filter(
            (r) => r.roomId !== roomId
          );
          saveCachedRooms(user.uid, remaining);
          setMyRooms(remaining);
        }
        if (selectedRoomId === roomId) {
          setSelectedRoomId(null);
          setRoomData(null);
        }
      }
    } catch (err) {
      console.error(err);
      onToast('Terjadi gangguan jaringan saat menghubungi server.');
    } finally {
      setActionBusy(false);
      setConfirmDialog(null);
    }
  }

  function copyRoomCode(code: string) {
    navigator.clipboard
      ?.writeText(code)
      .then(() => onToast(`Kode room ${code} disalin.`))
      .catch(() => onToast(`Kode room: ${code}`));
  }

  function copyJoinLink(code: string) {
    const url = `${window.location.origin}/?room=${code}`;
    navigator.clipboard
      ?.writeText(url)
      .then(() => onToast('Tautan gabung siswa disalin.'))
      .catch(() => onToast(url));
  }

  // Render Teacher Login / Register Screen
  if (!isTeacher) {
    return (
      <section className="max-w-5xl mx-auto py-4 sm:py-6">
        <div className="rounded-3xl border border-[#ffd166]/25 bg-[#122248]/95 overflow-hidden shadow-2xl grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full bg-[#091431] flex flex-col justify-end">
            <img
              src="/src/assets/images/teacher_command_deck_1796108780241.jpg"
              alt="Meja komando guru Petualangan Pythagoras"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#081024] via-[#081024]/45 to-transparent" />
            <div className="relative z-10 p-6 space-y-1.5">
              <div className="text-xs font-bold text-[#ffd166]">
                Ruang Kerja Pribadi Guru
              </div>
              <h3 className="text-lg font-bold text-white">
                Kelola Room, Pantau Progres, Ekspor Nilai
              </h3>
              <p className="text-xs text-[#dbe6ff] leading-relaxed">
                Setiap akun guru memiliki data kelas, daftar peserta, dan riwayat nilai yang terpisah aman.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10">
            <div className="text-xs font-semibold text-[#72e5f2] tracking-wide mb-1">
              Portal Akun Guru
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2">
              {authMode === 'login' ? 'Masuk ke Dashboard Guru' : 'Daftar Akun Guru Baru'}
            </h2>
            <p className="text-sm text-[#b9c8e9] mb-6">
              Setiap guru memiliki ruang kerja pribadi. Room, daftar siswa, dan rekap nilai terpisah aman antar-guru.
            </p>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0c1938] border border-[#9fc2ff]/15 mb-6">
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  authMode === 'login'
                    ? 'bg-[#ffd166] text-[#102044]'
                    : 'text-[#b9c8e9] hover:text-white'
                }`}
              >
                Masuk Guru
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('register')}
                className={`py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  authMode === 'register'
                    ? 'bg-[#ffd166] text-[#102044]'
                    : 'text-[#b9c8e9] hover:text-white'
                }`}
              >
                Daftar Akun Baru
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authMode === 'register' && (
                <div>
                  <label className="block text-sm font-semibold text-[#dbe6ff] mb-1.5">
                    Nama Lengkap Guru
                  </label>
                  <input
                    type="text"
                    value={teacherNameInput}
                    onChange={(e) => setTeacherNameInput(e.target.value)}
                    placeholder="Contoh: Ibu Putri, S.Pd."
                    className="w-full px-4 py-3 rounded-xl bg-[#0c1938] border border-[#9fc2ff]/25 text-white placeholder-[#7f93bd] focus:outline-none focus:border-[#72e5f2]"
                    required
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-[#dbe6ff] mb-1.5">
                  Email Guru
                </label>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="nama@sekolah.sch.id"
                  autoComplete="username"
                  className="w-full px-4 py-3 rounded-xl bg-[#0c1938] border border-[#9fc2ff]/25 text-white placeholder-[#7f93bd] focus:outline-none focus:border-[#72e5f2]"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#dbe6ff] mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                  className="w-full px-4 py-3 rounded-xl bg-[#0c1938] border border-[#9fc2ff]/25 text-white placeholder-[#7f93bd] focus:outline-none focus:border-[#72e5f2]"
                  required
                  minLength={6}
                />
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-[#ffe89a] to-[#ffb938] text-[#102044] font-bold shadow-[0_4px_0_#a96816] hover:brightness-105 active:translate-y-0.5 transition-all disabled:opacity-50"
              >
                {authBusy
                  ? 'Memproses...'
                  : authMode === 'login'
                  ? 'Masuk ke Dashboard'
                  : 'Buat Akun Guru'}
              </button>
            </form>
          </div>
        </div>
      </section>
    );
  }

  const totalQ = questions.length || 20;
  const gameStatus = roomData?.game?.status || 'waiting';
  const currentQuestionIdx = roomData?.game?.questionIndex ?? -1;
  const answeredCurrentCount =
    gameStatus === 'playing' && currentQuestionIdx >= 0
      ? playersList.filter((p) => (p.answered || 0) > currentQuestionIdx).length
      : 0;

  const avgGrade = playersList.length
    ? Math.round(
        playersList.reduce(
          (acc, p) => acc + computeFinalGrade(p.correct || 0, totalQ),
          0
        ) / playersList.length
      )
    : 0;
  const highestScore = playersList.length
    ? Math.max(...playersList.map((p) => p.score || 0))
    : 0;
  const passedCount = playersList.filter(
    (p) => computeFinalGrade(p.correct || 0, totalQ) >= 75
  ).length;

  const selectedStudent = sortedLeaderboard.find(
    (p) => p.id === selectedStudentId
  );
  const selectedStudentAnswers =
    (selectedStudentId && roomData?.answers?.[selectedStudentId]) || {};

  return (
    <section className="space-y-6 py-4">
      {/* Teacher Profile & Account Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-[#9fc2ff]/20 bg-[#14254d]/95 p-5">
        <div>
          <div className="text-xs font-semibold text-[#72e5f2] mb-1">
            Dashboard Pribadi Guru
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            {user?.displayName || 'Guru Matematika'}
          </h2>
          <p className="text-xs text-[#b9c8e9] mt-0.5">
            {user?.email} · {myRooms.length} room tersimpan ·{' '}
            {adminSdkConfigured === true
              ? 'Validasi skor Admin SDK aktif'
              : adminSdkConfigured === null
                ? 'Memeriksa status backend...'
                : 'Mode preview (atur Service Account untuk rules ketat)'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            logoutAccount()
              .then(() => {
                onToast('Anda telah keluar dari akun guru.');
                onConnectionChange('Belum terhubung');
              })
              .catch((e) => onToast(friendlyAuthError(e)));
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="w-4 h-4" />
          Keluar Akun
        </button>
      </div>

      {/* Admin SDK Missing Banner */}
      {adminSdkConfigured === false && (
        <div className="rounded-2xl border border-[#ff8190]/45 bg-[#361622]/90 p-5 space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#ff8190] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-bold text-[#ffd6dc]">
                  Kredensial Backend (FIREBASE_SERVICE_ACCOUNT_JSON) Belum Diatur
                </h3>
                <p className="text-xs sm:text-sm text-[#f7c5cd] leading-relaxed">
                  Karena <b>database.rules.json</b> memblokir penulisan skor langsung dari browser siswa, backend server memerlukan secret <b>FIREBASE_SERVICE_ACCOUNT_JSON</b> agar jawaban siswa dapat dinilai dan terekam ke Firebase. Unduh JSON dari <i>Firebase Console &gt; Project settings &gt; Service accounts &gt; Generate new private key</i>, lalu masukkan ke <b>Settings &gt; Secrets</b> pada environment server.
                </p>
              </div>
            </div>
            {onRefreshHealth && (
              <button
                type="button"
                onClick={() => {
                  onRefreshHealth();
                  onToast('Memeriksa ulang status backend server...');
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#ff8190]/20 hover:bg-[#ff8190]/30 border border-[#ff8190]/40 text-xs font-bold text-[#ffd6dc] whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Cek Ulang Status
              </button>
            )}
          </div>
        </div>
      )}

      {/* Firebase Rules Notice when RTDB blocks teachers/ or rooms/ */}
      {rulesAlert !== 'none' && (
        <div className="rounded-2xl border border-[#ffd166]/45 bg-[#2a2315]/90 p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#ffd166] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-bold text-[#ffe89a]">
                  {rulesAlert === 'rooms_blocked'
                    ? 'Izin Firebase Realtime Database Belum Dipublikasikan'
                    : 'Sinkronisasi Riwayat Antar-Perangkat Memerlukan Update Rules'}
                </h3>
                <p className="text-xs sm:text-sm text-[#f3e6c2]">
                  {rulesAlert === 'rooms_blocked'
                    ? 'Firebase menolak penulisan ke Realtime Database (Permission denied). Salin isi aturan di bawah, lalu buka Firebase Console > Build > Realtime Database > Rules dan klik Publish.'
                    : 'Room berhasil dibuat dan disimpan sementara di browser ini, namun path teachers/ belum diizinkan di Firebase Console Rules. Publikasikan database.rules.json agar riwayat guru tersinkron di semua perangkat.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard
                  ?.writeText(DATABASE_RULES_TEMPLATE)
                  .then(() =>
                    onToast(
                      'Isi database.rules.json disalin! Tempel di Firebase Console > Realtime Database > Rules.'
                    )
                  )
                  .catch(() => onToast('Buka file database.rules.json di proyek Anda.'));
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#ffd166] text-[#102044] text-xs sm:text-sm font-bold shrink-0 hover:brightness-105"
            >
              <ClipboardCopy className="w-4 h-4" />
              Salin Rules Firebase
            </button>
          </div>
        </div>
      )}

      {/* Main Split: Room List/Create (Left) + Active Room Control (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar: Create Room + Room History */}
        <div className="lg:col-span-4 space-y-5">
          <form
            onSubmit={handleCreateRoom}
            className="rounded-2xl border border-[#9fc2ff]/20 bg-[#14254d]/95 p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#ffd166]" />
              Buat Room Kelas Baru
            </h3>
            <div>
              <label className="block text-xs font-semibold text-[#b9c8e9] mb-1.5">
                Nama Kelas
              </label>
              <input
                type="text"
                value={classNameInput}
                onChange={(e) => setClassNameInput(e.target.value)}
                placeholder="Contoh: VIII A"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0c1938] border border-[#9fc2ff]/25 text-sm text-white placeholder-[#7f93bd] focus:outline-none focus:border-[#72e5f2]"
                required
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#b9c8e9]">
                Waktu per Soal (10–300 detik)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[15, 20, 30, 45, 60, 90, 120].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setDurationInput(sec)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-colors ${
                      durationInput === sec
                        ? 'bg-[#ffd166] text-[#102044]'
                        : 'bg-[#0c1938] text-[#dbe6ff] border border-[#9fc2ff]/20 hover:border-[#72e5f2]'
                    }`}
                  >
                    {sec}d
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={10}
                  max={300}
                  value={durationInput}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    setDurationInput(
                      Number.isFinite(n) ? Math.max(10, Math.min(300, n)) : 30
                    );
                  }}
                  className="w-24 px-3 py-2 rounded-xl bg-[#0c1938] border border-[#9fc2ff]/25 text-sm font-mono text-white focus:outline-none focus:border-[#72e5f2]"
                />
                <span className="text-xs text-[#9fb4e0]">
                  detik/soal · bisa diubah lagi saat siswa menunggu
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={creatingRoom}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#ffe89a] to-[#ffb938] text-[#102044] text-sm font-bold shadow-[0_3px_0_#a96816] hover:brightness-105 disabled:opacity-50"
            >
              {creatingRoom ? 'Membuat Room...' : 'Buat Room Kelas'}
            </button>
          </form>

          {/* Rooms & Game History */}
          <div className="rounded-2xl border border-[#9fc2ff]/20 bg-[#14254d]/95 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <History className="w-4 h-4 text-[#72e5f2]" />
                Room & Riwayat
              </h3>
              <span className="text-xs font-mono text-[#b9c8e9] tabular-nums">
                {filteredRooms.length} room
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#0c1938] border border-[#9fc2ff]/15 text-xs">
              {(
                [
                  ['all', 'Semua'],
                  ['waiting', 'Tunggu'],
                  ['playing', 'Aktif'],
                  ['finished', 'Selesai'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRoomFilter(key)}
                  className={`py-1.5 px-1 rounded-lg font-medium transition-colors whitespace-nowrap ${
                    roomFilter === key
                      ? 'bg-[#1f3b73] text-white'
                      : 'text-[#9fb4e0] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {filteredRooms.length === 0 ? (
              <p className="text-xs text-[#9fb4e0] py-4 text-center">
                Belum ada room pada kategori ini. Buat room baru di atas.
              </p>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {filteredRooms.map((rm) => {
                  const active = selectedRoomId === rm.roomId;
                  const statusLabel =
                    rm.status === 'playing'
                      ? 'Berlangsung'
                      : rm.status === 'finished'
                      ? 'Selesai'
                      : 'Menunggu';
                  const statusColor =
                    rm.status === 'playing'
                      ? 'text-[#72e5f2]'
                      : rm.status === 'finished'
                      ? 'text-[#56d6a5]'
                      : 'text-[#ffd166]';

                  return (
                    <div
                      key={rm.roomId}
                      className={`rounded-xl border p-3 transition-colors ${
                        active
                          ? 'bg-[#1d366d] border-[#72e5f2]/60'
                          : 'bg-[#0d193b] border-[#9fc2ff]/15 hover:border-[#9fc2ff]/35'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedRoomId(rm.roomId)}
                          className="text-left flex-1 min-w-0"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-sm text-[#ffd166] tracking-wider">
                              {rm.roomId}
                            </span>
                            <span className="text-sm font-semibold text-white truncate">
                              {rm.className}
                            </span>
                          </div>
                          <div className="text-xs text-[#9fb4e0] mt-1 flex items-center gap-1.5 flex-wrap">
                            <span className={statusColor}>{statusLabel}</span>
                            <span>·</span>
                            <span className="tabular-nums">
                              {rm.playerCount || 0} siswa
                            </span>
                            <span>·</span>
                            <span>{formatDate(rm.createdAt)}</span>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDialog({
                              type: 'delete',
                              roomId: rm.roomId,
                              className: rm.className,
                            })
                          }
                          title="Hapus Room"
                          aria-label={`Hapus room ${rm.roomId}`}
                          className="p-2 rounded-lg text-[#ff8190] hover:bg-[#ff8190]/15 transition-colors shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Workspace: Selected Room Controls & Live Analytics */}
        <div className="lg:col-span-8 space-y-5">
          {!selectedRoomId || !roomData ? (
            <div className="rounded-2xl border border-[#9fc2ff]/20 bg-[#14254d]/95 p-8 sm:p-12 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#1e3870] text-[#ffd166] flex items-center justify-center mx-auto mb-4">
                <Trophy className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">
                Pilih atau Buat Room Kelas
              </h3>
              <p className="text-sm text-[#b9c8e9] max-w-md mx-auto">
                Buat room baru untuk kelas yang akan bertanding hari ini, atau pilih salah satu riwayat room di sebelah kiri untuk melihat leaderboard, jawaban siswa, dan ekspor nilai.
              </p>
            </div>
          ) : (
            <>
              {/* Active Room Header & Controls */}
              <div className="rounded-2xl border border-[#9fc2ff]/20 bg-[#14254d]/95 p-5 sm:p-6 space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-medium text-[#72e5f2]">
                      Room Aktif · {roomData.info.teacherName}
                    </div>
                    <h3 className="text-2xl font-bold text-white mt-0.5">
                      Kelas {roomData.info.className}
                    </h3>
                    <p className="text-xs text-[#b9c8e9] mt-1">
                      Durasi {roomData.info.durationPerQuestion || roomData.game?.duration || 20} detik/soal ·{' '}
                      {gameStatus === 'waiting'
                        ? 'Bagikan kode kepada siswa untuk bergabung'
                        : gameStatus === 'playing'
                        ? 'Permainan berjalan sinkron dan real-time'
                        : 'Permainan selesai — semua nilai tercatat'}
                    </p>
                  </div>

                  <div className="flex flex-col sm:items-end gap-2">
                    <div className="px-4 py-2 rounded-xl bg-[#0b1430] border border-[#ffd166]/35 text-center">
                      <div className="text-[11px] text-[#9fb4e0]">KODE ROOM</div>
                      <div className="font-mono text-2xl sm:text-3xl font-extrabold tracking-[0.22em] text-[#ffd166]">
                        {selectedRoomId}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyRoomCode(selectedRoomId)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
                      >
                        <ClipboardCopy className="w-3.5 h-3.5" />
                        Salin Kode
                      </button>
                      <button
                        type="button"
                        onClick={() => copyJoinLink(selectedRoomId)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-[#72e5f2]"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        Salin Tautan
                      </button>
                    </div>
                  </div>
                </div>

                {/* Room Metrics Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-[#0d193b] border border-[#9fc2ff]/15 p-3">
                    <div className="text-xs text-[#9fb4e0]">Siswa Bergabung</div>
                    <div className="text-xl font-bold text-[#ffd166] font-mono tabular-nums mt-0.5">
                      {playersList.length}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0d193b] border border-[#9fc2ff]/15 p-3">
                    <div className="text-xs text-[#9fb4e0]">Status</div>
                    <div className="text-base font-bold text-white mt-1">
                      {gameStatus === 'waiting'
                        ? 'Menunggu'
                        : gameStatus === 'playing'
                        ? 'Berlangsung'
                        : 'Selesai'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0d193b] border border-[#9fc2ff]/15 p-3">
                    <div className="text-xs text-[#9fb4e0]">Progres Soal</div>
                    <div className="text-xl font-bold text-[#72e5f2] font-mono tabular-nums mt-0.5">
                      {gameStatus === 'waiting'
                        ? `0/${totalQ}`
                        : gameStatus === 'finished'
                        ? `${totalQ}/${totalQ}`
                        : `${currentQuestionIdx + 1}/${totalQ}`}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0d193b] border border-[#9fc2ff]/15 p-3">
                    <div className="text-xs text-[#9fb4e0]">Sudah Menjawab</div>
                    <div className="text-xl font-bold text-[#56d6a5] font-mono tabular-nums mt-0.5">
                      {gameStatus === 'playing'
                        ? `${answeredCurrentCount}/${playersList.length}`
                        : gameStatus === 'finished'
                        ? `${playersList.length}/${playersList.length}`
                        : '-'}
                    </div>
                  </div>
                </div>

                {/* Flexible Duration Control While Waiting */}
                {gameStatus === 'waiting' && (
                  <div className="rounded-xl bg-[#0d193b] border border-[#72e5f2]/25 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-bold text-[#72e5f2]">
                        Sesuaikan Durasi Soal untuk Anak-anak
                      </div>
                      <p className="text-xs text-[#9fb4e0]">
                        Waktu berjalan pribadi saat siswa tiba di Pos Soal; soal berpindah bersama setelah seluruh siswa selesai.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {[20, 30, 45, 60, 90].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setWaitingDurationEdit(sec)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold ${
                            waitingDurationEdit === sec
                              ? 'bg-[#72e5f2] text-[#102044]'
                              : 'bg-[#14254d] text-[#dbe6ff] border border-white/15'
                          }`}
                        >
                          {sec}d
                        </button>
                      ))}
                      <input
                        type="number"
                        min={10}
                        max={300}
                        value={waitingDurationEdit}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          setWaitingDurationEdit(
                            Number.isFinite(n)
                              ? Math.max(10, Math.min(300, n))
                              : 30
                          );
                        }}
                        className="w-20 px-2.5 py-1.5 rounded-lg bg-[#14254d] border border-[#9fc2ff]/30 text-xs font-mono text-white"
                      />
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() =>
                          void callTeacherRoomAction(
                            'update_duration',
                            selectedRoomId,
                            undefined,
                            waitingDurationEdit
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#ffd166] text-[#102044] text-xs font-bold hover:brightness-105 disabled:opacity-50"
                      >
                        Simpan Waktu
                      </button>
                    </div>
                  </div>
                )}

                {gameStatus === 'playing' && (
                  <label className="flex items-center gap-2.5 text-xs text-[#dbe6ff] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoAdvanceAllAnswered}
                      onChange={(e) => setAutoAdvanceAllAnswered(e.target.checked)}
                      className="w-4 h-4 rounded accent-[#56d6a5]"
                    />
                    <span>
                      Otomatis lanjut bersama setelah semua siswa selesai di Pos saat ini ({answeredCurrentCount}/{playersList.length})
                    </span>
                  </label>
                )}

                {/* Game Action Bar */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {gameStatus === 'waiting' && (
                    <button
                      type="button"
                      disabled={playersList.length === 0 || actionBusy}
                      onClick={() =>
                        void callTeacherRoomAction('start', selectedRoomId)
                      }
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#ffe89a] to-[#ffb938] text-[#102044] text-sm font-bold shadow-[0_3px_0_#a96816] disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <Play className="w-4 h-4" />
                      Mulai Permainan
                    </button>
                  )}

                  {gameStatus === 'playing' && (
                    <>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() =>
                          void callTeacherRoomAction(
                            'next',
                            selectedRoomId,
                            currentQuestionIdx
                          )
                        }
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#83f0e8] to-[#55b8ff] text-[#102044] text-sm font-bold shadow-[0_3px_0_#276ba4] disabled:opacity-50"
                      >
                        <SkipForward className="w-4 h-4" />
                        {currentQuestionIdx + 1 < totalQ
                          ? 'Lanjut Soal Berikutnya'
                          : 'Selesaikan Soal Terakhir'}
                      </button>

                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() =>
                          setConfirmDialog({
                            type: 'end',
                            roomId: selectedRoomId,
                            className: roomData.info.className,
                          })
                        }
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#a83450] hover:bg-[#be3c5b] text-white text-sm font-semibold disabled:opacity-50"
                      >
                        <Square className="w-4 h-4" />
                        Akhiri Permainan
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      setConfirmDialog({
                        type: 'delete',
                        roomId: selectedRoomId,
                        className: roomData.info.className,
                      })
                    }
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-[#ff8190]/20 text-[#ff9aa6] border border-white/10 text-sm font-semibold ml-auto"
                  >
                    <Trash2 className="w-4 h-4" />
                    Hapus Room
                  </button>
                </div>
              </div>

              {/* Workspace Tabs */}
              <div className="rounded-2xl border border-[#9fc2ff]/20 bg-[#14254d]/95 p-5 space-y-5">
                <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#0c1938] border border-[#9fc2ff]/15">
                  {(
                    [
                      ['players', 'Peserta & Progres', Users],
                      ['leaderboard', 'Leaderboard', Trophy],
                      ['answers', 'Jawaban Siswa', Eye],
                      ['recap', 'Rekap & Ekspor', FileSpreadsheet],
                    ] as const
                  ).map(([id, label, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveTab(id)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                        activeTab === id
                          ? 'bg-[#ffd166] text-[#102044]'
                          : 'text-[#b9c8e9] hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {label}
                    </button>
                  ))}
                </div>

                {/* Tab 1: Players & Progress */}
                {activeTab === 'players' && (
                  <div className="space-y-3">
                    {playersList.length === 0 ? (
                      <p className="text-sm text-[#9fb4e0] py-6 text-center">
                        Belum ada siswa bergabung. Bagikan kode{' '}
                        <span className="font-mono font-bold text-[#ffd166]">
                          {selectedRoomId}
                        </span>{' '}
                        kepada siswa Anda.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {sortedLeaderboard.map((p) => {
                          const pct = Math.round(((p.answered || 0) / totalQ) * 100);
                          const hasFinishedPos =
                            gameStatus === 'playing' &&
                            currentQuestionIdx >= 0 &&
                            (p.answered || 0) > currentQuestionIdx;
                          const hasArrivedPos =
                            gameStatus === 'playing' &&
                            currentQuestionIdx >= 0 &&
                            Boolean(p.arrivals?.[String(currentQuestionIdx)]);
                          return (
                            <div
                              key={p.id}
                              className="rounded-xl bg-[#0d193b] border border-[#9fc2ff]/15 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span
                                    className="w-3 h-3 rounded-full border border-white/50 shrink-0"
                                    style={{
                                      backgroundColor:
                                        p.avatarColor || '#38bdf8',
                                    }}
                                  />
                                  <span className="font-bold text-white truncate">
                                    {p.name}
                                  </span>
                                  <span className="text-xs text-[#72e5f2]">
                                    Kelas {p.className || roomData.info.className}
                                  </span>
                                  <span className="text-xs text-[#9fb4e0]">
                                    · {p.online === false ? 'Terputus' : 'Aktif'}
                                  </span>
                                  {gameStatus === 'playing' && currentQuestionIdx >= 0 && (
                                    <span
                                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                        hasFinishedPos
                                          ? 'bg-[#56d6a5]/15 text-[#56d6a5] border-[#56d6a5]/35'
                                          : hasArrivedPos
                                          ? 'bg-[#ffd166]/15 text-[#ffd166] border-[#ffd166]/35'
                                          : 'bg-[#72e5f2]/15 text-[#72e5f2] border-[#72e5f2]/35'
                                      }`}
                                    >
                                      {hasFinishedPos
                                        ? 'Selesai di Pos'
                                        : hasArrivedPos
                                        ? 'Di Pos (Mengerjakan)'
                                        : 'Menuju Pos'}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-3 mt-2">
                                  <div className="flex-1 max-w-[200px] h-2 rounded-full bg-white/10 overflow-hidden">
                                    <div
                                      className="h-full bg-gradient-to-r from-[#56d6a5] to-[#72e5f2]"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                  <span className="text-xs font-mono text-[#b9c8e9] tabular-nums">
                                    {p.answered || 0}/{totalQ} soal
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-center gap-4 shrink-0 text-sm">
                                <div className="text-right">
                                  <div className="text-xs text-[#9fb4e0]">Skor</div>
                                  <div className="font-mono font-bold text-[#ffd166] tabular-nums">
                                    {p.score || 0}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedStudentId(p.id);
                                    setActiveTab('answers');
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
                                >
                                  Lihat Jawaban
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Tab 2: Live Leaderboard */}
                {activeTab === 'leaderboard' && (
                  <div>
                    {sortedLeaderboard.length === 0 ? (
                      <p className="text-sm text-[#9fb4e0] py-6 text-center">
                        Peringkat akan tampil setelah siswa bergabung.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left border-collapse min-w-[560px]">
                          <thead>
                            <tr className="border-b border-white/15 text-xs text-[#72e5f2]">
                              <th className="py-3 px-3">Peringkat</th>
                              <th className="py-3 px-3">Nama Siswa</th>
                              <th className="py-3 px-3">Kelas</th>
                              <th className="py-3 px-3">Skor</th>
                              <th className="py-3 px-3">Benar</th>
                              <th className="py-3 px-3">Nilai</th>
                              <th className="py-3 px-3">Penghargaan</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/10">
                            {sortedLeaderboard.map((p, idx) => (
                              <tr key={p.id} className="hover:bg-white/5">
                                <td className="py-3 px-3 font-mono font-bold tabular-nums">
                                  {idx === 0
                                    ? '🥇 1'
                                    : idx === 1
                                    ? '🥈 2'
                                    : idx === 2
                                    ? '🥉 3'
                                    : idx + 1}
                                </td>
                                <td className="py-3 px-3 font-semibold text-white">
                                  {p.name}
                                </td>
                                <td className="py-3 px-3 text-[#b9c8e9]">
                                  {p.className || roomData.info.className}
                                </td>
                                <td className="py-3 px-3 font-mono font-bold text-[#ffd166] tabular-nums">
                                  {p.score || 0}
                                </td>
                                <td className="py-3 px-3 font-mono tabular-nums text-[#56d6a5]">
                                  {p.correct || 0}/{totalQ}
                                </td>
                                <td className="py-3 px-3 font-mono font-bold tabular-nums">
                                  {computeFinalGrade(p.correct || 0, totalQ)}
                                </td>
                                <td className="py-3 px-3 text-xs text-[#dbe6ff]">
                                  {p.rewardTitle || 'Petualang Pemula'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* Tab 3: Individual Student Answer Inspector */}
                {activeTab === 'answers' && (
                  <div className="space-y-4">
                    {sortedLeaderboard.length === 0 ? (
                      <p className="text-sm text-[#9fb4e0] py-6 text-center">
                        Belum ada siswa di room ini.
                      </p>
                    ) : (
                      <>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <label className="text-sm font-semibold text-[#dbe6ff]">
                            Pilih Siswa untuk Melihat Detail Jawaban:
                          </label>
                          <select
                            value={selectedStudentId || ''}
                            onChange={(e) => setSelectedStudentId(e.target.value)}
                            className="px-3.5 py-2 rounded-xl bg-[#0c1938] border border-[#9fc2ff]/25 text-sm text-white focus:outline-none focus:border-[#72e5f2]"
                          >
                            {sortedLeaderboard.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} ({p.className || roomData.info.className}) — Skor{' '}
                                {p.score || 0}
                              </option>
                            ))}
                          </select>
                        </div>

                        {selectedStudent && (
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left border-collapse min-w-[600px]">
                              <thead>
                                <tr className="border-b border-white/15 text-xs text-[#72e5f2]">
                                  <th className="py-2.5 px-3">No</th>
                                  <th className="py-2.5 px-3">Pertanyaan</th>
                                  <th className="py-2.5 px-3">Jawaban Siswa</th>
                                  <th className="py-2.5 px-3">Kunci</th>
                                  <th className="py-2.5 px-3">Status</th>
                                  <th className="py-2.5 px-3">Poin</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-white/10">
                                {questions.map((q) => {
                                  const ans = selectedStudentAnswers[String(q.index)];
                                  const ownerKey = ownerKeys.find(
                                    (k) => k.index === q.index
                                  );
                                  const keyText =
                                    ans?.correctText ||
                                    (ownerKey ? ownerKey.a[ownerKey.c] : '-');
                                  return (
                                    <tr key={q.index} className="hover:bg-white/5">
                                      <td className="py-2.5 px-3 font-mono tabular-nums text-[#9fb4e0]">
                                        {q.index + 1}
                                      </td>
                                      <td className="py-2.5 px-3 text-white max-w-[260px]">
                                        <div className="line-clamp-2 text-xs sm:text-sm">
                                          {q.q}
                                        </div>
                                      </td>
                                      <td className="py-2.5 px-3 text-xs sm:text-sm text-[#dbe6ff]">
                                        {ans ? ans.choiceText : 'Belum dijawab'}
                                      </td>
                                      <td className="py-2.5 px-3 text-xs sm:text-sm text-[#72e5f2]">
                                        {keyText}
                                      </td>
                                      <td className="py-2.5 px-3 text-xs font-semibold whitespace-nowrap">
                                        {!ans ? (
                                          <span className="text-[#9fb4e0]">Menunggu</span>
                                        ) : ans.timeout ? (
                                          <span className="inline-flex items-center gap-1 text-[#ffd166]">
                                            <Clock className="w-3.5 h-3.5" />
                                            Waktu Habis
                                          </span>
                                        ) : ans.correct ? (
                                          <span className="inline-flex items-center gap-1 text-[#56d6a5]">
                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                            Benar
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center gap-1 text-[#ff8190]">
                                            <XCircle className="w-3.5 h-3.5" />
                                            Salah
                                          </span>
                                        )}
                                      </td>
                                      <td className="py-2.5 px-3 font-mono font-bold text-[#ffd166] tabular-nums">
                                        {ans ? `+${ans.pointsEarned}` : '0'}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* Tab 4: Recap & Export Excel / CSV */}
                {activeTab === 'recap' && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="rounded-xl bg-[#0d193b] border border-[#9fc2ff]/15 p-4">
                        <div className="text-xs text-[#9fb4e0]">Rata-rata Nilai (0–100)</div>
                        <div className="text-2xl font-bold font-mono text-[#72e5f2] tabular-nums mt-1">
                          {avgGrade}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#0d193b] border border-[#9fc2ff]/15 p-4">
                        <div className="text-xs text-[#9fb4e0]">Skor Poin Tertinggi</div>
                        <div className="text-2xl font-bold font-mono text-[#ffd166] tabular-nums mt-1">
                          {highestScore}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#0d193b] border border-[#9fc2ff]/15 p-4">
                        <div className="text-xs text-[#9fb4e0]">Siswa Tuntas (≥ 75)</div>
                        <div className="text-2xl font-bold font-mono text-[#56d6a5] tabular-nums mt-1">
                          {passedCount}/{playersList.length}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          exportRoomExcel(
                            selectedRoomId,
                            roomData.info.className,
                            roomData.info.teacherName,
                            playersList,
                            roomData.answers || {},
                            questions
                          );
                          onToast('File Excel (.xlsx) berhasil diunduh.');
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#56d6a5] to-[#2eb88a] text-[#09221a] text-sm font-bold"
                      >
                        <FileSpreadsheet className="w-4 h-4" />
                        Unduh Rekap Excel (.xlsx)
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          exportRoomCSV(
                            selectedRoomId,
                            roomData.info.className,
                            playersList,
                            totalQ
                          );
                          onToast('File CSV (.csv) berhasil diunduh.');
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-semibold text-white"
                      >
                        <Download className="w-4 h-4" />
                        Unduh Rekap CSV
                      </button>
                    </div>

                    <p className="text-xs text-[#9fb4e9]">
                      File Excel (.xlsx) berisi 2 sheet: <b>Rekap Nilai</b> (peringkat, skor, nilai 0–100, penghargaan) dan <b>Detail Jawaban</b> (status jawaban tiap siswa untuk seluruh 20 soal).
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmDialog && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-md w-full rounded-2xl border border-[#9fc2ff]/25 bg-[#14254d] p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-bold text-white">
              {confirmDialog.type === 'delete'
                ? 'Hapus Room Permainan?'
                : 'Akhiri Permainan Sekarang?'}
            </h3>
            <p className="text-sm text-[#b9c8e9]">
              {confirmDialog.type === 'delete'
                ? `Room ${confirmDialog.roomId} (${confirmDialog.className}) beserta seluruh data siswa dan jawaban di dalamnya akan dihapus permanen.`
                : `Permainan di room ${confirmDialog.roomId} (${confirmDialog.className}) akan dihentikan sekarang, dan semua siswa langsung masuk ke halaman hasil & sertifikat.`}
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-semibold text-white"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() =>
                  void callTeacherRoomAction(
                    confirmDialog.type,
                    confirmDialog.roomId
                  )
                }
                className="px-4 py-2 rounded-xl bg-[#a83450] hover:bg-[#c03b5b] text-sm font-bold text-white"
              >
                {actionBusy
                  ? 'Memproses...'
                  : confirmDialog.type === 'delete'
                  ? 'Ya, Hapus Room'
                  : 'Ya, Akhiri'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
