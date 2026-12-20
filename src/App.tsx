import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Gamepad2,
  GraduationCap,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { subscribeAuth } from './lib/firebaseClient';
import { TeacherDashboard } from './components/TeacherDashboard';
import { StudentArena } from './components/StudentArena';
import { triggerHtmlDownload } from './lib/downloadHtml';
import { PythagorasSandbox } from './components/PythagorasSandbox';
import type { AppSection, PublicQuestion } from './types/game';

const HERO_ART_PATH = '/src/assets/images/hero_pythagoras_islands_1796108779425.jpg';
const STUDENT_ART_PATH = '/src/assets/images/student_explorer_badge_1796108779715.jpg';
const TEACHER_ART_PATH = '/src/assets/images/teacher_command_deck_1796108780241.jpg';

const MISSIONS = [
  {
    number: '01',
    range: 'Soal 1–4',
    title: 'Hutan Segitiga',
    accent: 'text-[#56d6a5]',
    border: 'border-[#56d6a5]/25',
    desc: 'Mengenal sudut siku-siku 90°, sisi miring (hipotenusa), dan tripel Pythagoras dasar.',
  },
  {
    number: '02',
    range: 'Soal 5–8',
    title: 'Jembatan Tangga',
    accent: 'text-[#ffd166]',
    border: 'border-[#ffd166]/25',
    desc: 'Menghitung panjang tangga, kemiringan ramp, dan tinggi dinding secara akurat.',
  },
  {
    number: '03',
    range: 'Soal 9–12',
    title: 'Gua Rumus',
    accent: 'text-[#72e5f2]',
    border: 'border-[#72e5f2]/25',
    desc: 'Menguasai rumus a² + b² = c² untuk mencari sisi miring maupun sisi siku-siku.',
  },
  {
    number: '04',
    range: 'Soal 13–16',
    title: 'Desa Kontekstual',
    accent: 'text-[#60a5fa]',
    border: 'border-[#60a5fa]/25',
    desc: 'Menyelesaikan masalah atap rumah, diagonal lapangan, dan jarak arah mata angin.',
  },
  {
    number: '05',
    range: 'Soal 17–20',
    title: 'Istana Harta Karun',
    accent: 'text-[#ffb938]',
    border: 'border-[#ffb938]/30',
    desc: 'Tantangan akhir tiang kabel, diagonal persegi, dan tripel Pythagoras tingkat lanjut.',
  },
];

export default function App() {
  const [section, setSection] = useState<AppSection>('home');
  const [user, setUser] = useState<User | null>(null);
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);
  const [adminSdkConfigured, setAdminSdkConfigured] = useState<boolean | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [connectionText, setConnectionText] = useState('Siap terhubung');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [initialRoomCode, setInitialRoomCode] = useState('');

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [studentImgFailed, setStudentImgFailed] = useState(false);
  const [teacherImgFailed, setTeacherImgFailed] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 3200);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam && /^[A-Za-z0-9]{6}$/.test(roomParam.trim())) {
      setInitialRoomCode(roomParam.trim().toUpperCase());
      setSection('student');
    }
  }, []);

  useEffect(() => {
    const unsub = subscribeAuth((u) => {
      setUser(u);
      if (u && !u.isAnonymous) {
        setConnectionText(`Guru: ${u.displayName || u.email}`);
      } else if (u && u.isAnonymous) {
        setConnectionText('Sesi Siswa Aktif');
      } else {
        setConnectionText('Siap terhubung');
      }
    });
    return () => unsub();
  }, []);

  const refreshServerHealth = useCallback(async () => {
    try {
      const hResp = await fetch('/api/health', { cache: 'no-store' });
      if (hResp.ok) {
        const hData = (await hResp.json()) as {
          adminSdkConfigured?: boolean;
          serverNow?: number;
        };
        setAdminSdkConfigured(Boolean(hData.adminSdkConfigured));
        if (typeof hData.serverNow === 'number') {
          setClockOffsetMs(hData.serverNow - Date.now());
        }
      }
    } catch (err) {
      console.error('Gagal memeriksa status server:', err);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [qResp, hResp] = await Promise.all([
          fetch('/api/questions', { cache: 'no-store' }),
          fetch('/api/health', { cache: 'no-store' }),
        ]);
        if (qResp.ok) {
          const qData = (await qResp.json()) as {
            questions?: PublicQuestion[];
            serverNow?: number;
          };
          if (!cancelled && qData.questions) {
            setQuestions(qData.questions);
          }
          if (!cancelled && typeof qData.serverNow === 'number') {
            setClockOffsetMs(qData.serverNow - Date.now());
          }
        }
        if (hResp.ok) {
          const hData = (await hResp.json()) as {
            adminSdkConfigured?: boolean;
            serverNow?: number;
          };
          if (!cancelled) {
            setAdminSdkConfigured(Boolean(hData.adminSdkConfigured));
            if (typeof hData.serverNow === 'number') {
              setClockOffsetMs(hData.serverNow - Date.now());
            }
          }
        }
      } catch (err) {
        console.error('Gagal memuat soal dari server:', err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (section === 'teacher') {
      void refreshServerHealth();
    }
  }, [section, refreshServerHealth]);

  useEffect(() => {
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshServerHealth();
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [refreshServerHealth]);

  const isTeacherSignedIn = Boolean(user && !user.isAnonymous);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Clean 3-Zone Top Navigation Bar */}
      <header className="no-print border-b border-white/10 bg-[#081024]/90 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setSection('home')}
            className="text-base sm:text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 flex items-center gap-2.5"
          >
            <Compass className="w-5 h-5 text-[#ffd166] shrink-0" />
            <span>Petualangan Pythagoras</span>
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#b9c8e9]">
            <button
              type="button"
              onClick={() => setSection('home')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                section === 'home'
                  ? 'text-white font-semibold border-[#ffd166]'
                  : 'border-transparent hover:text-white'
              }`}
            >
              Beranda
            </button>
            <button
              type="button"
              onClick={() => setSection('student')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                section === 'student'
                  ? 'text-white font-semibold border-[#72e5f2]'
                  : 'border-transparent hover:text-white'
              }`}
            >
              Masuk Siswa
            </button>
            <button
              type="button"
              onClick={() => setSection('teacher')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                section === 'teacher'
                  ? 'text-white font-semibold border-[#ffd166]'
                  : 'border-transparent hover:text-white'
              }`}
            >
              Dashboard Guru
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() =>
                setSection(section === 'teacher' ? 'student' : 'teacher')
              }
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#ffe89a] to-[#ffb938] text-[#102044] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 hover:brightness-105 shadow-[0_3px_0_#a96816] active:translate-y-0.5 transition-all"
            >
              {section === 'teacher'
                ? 'Ruang Siswa'
                : isTeacherSignedIn
                ? 'Dashboard Guru'
                : 'Portal Guru'}
            </button>
          </div>
        </div>

        {/* Compact Mobile Quick Nav */}
        <div className="md:hidden border-t border-white/10 px-4 py-2 flex items-center justify-around text-xs font-medium text-[#b9c8e9]">
          <button
            type="button"
            onClick={() => setSection('home')}
            className={`whitespace-nowrap ${section === 'home' ? 'text-[#ffd166] font-bold' : ''}`}
          >
            Beranda
          </button>
          <button
            type="button"
            onClick={() => setSection('student')}
            className={`whitespace-nowrap ${section === 'student' ? 'text-[#72e5f2] font-bold' : ''}`}
          >
            Masuk Siswa
          </button>
          <button
            type="button"
            onClick={() => setSection('teacher')}
            className={`whitespace-nowrap ${section === 'teacher' ? 'text-[#ffd166] font-bold' : ''}`}
          >
            Dashboard Guru
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {section === 'home' && (
          <div className="space-y-12">
            {/* Hero Showcase Split */}
            <section className="rounded-3xl border border-[#9fc2ff]/20 bg-[#0e1b3d]/90 blueprint-grid-bg overflow-hidden shadow-2xl">
              <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                {/* Left Copy & Primary Action */}
                <div className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-between space-y-8">
                  <div className="space-y-5">
                    <div className="text-xs font-bold tracking-[0.16em] uppercase text-[#72e5f2]">
                      Matematika Kelas VIII SMP · Multiplayer Real-Time
                    </div>

                    <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.08] [text-wrap:balance]">
                      Jelajahi Pulau 3D &amp; Taklukkan Teorema Pythagoras
                    </h1>

                    <p className="text-base text-[#c5d3ef] leading-relaxed max-w-xl">
                      Siswa berjalan dan melompat melintasi 5 pulau melayang untuk menjawab tantangan segitiga siku-siku secara langsung, sementara setiap guru mengelola kelas, leaderboard, dan rekap nilai Excel dari dashboard pribadinya.
                    </p>
                  </div>

                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={() => setSection('student')}
                        className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#83f0e8] to-[#55b8ff] text-[#0c1b3b] font-extrabold text-sm sm:text-base shadow-[0_4px_0_#24679e] hover:brightness-105 active:translate-y-0.5 transition-all whitespace-nowrap shrink-0"
                      >
                        <Gamepad2 className="w-5 h-5" />
                        Mulai Petualangan Siswa
                      </button>

                      <button
                        type="button"
                        onClick={() => setSection('teacher')}
                        className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/15 text-white font-semibold text-sm sm:text-base transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>
                          {isTeacherSignedIn ? 'Buka Dashboard Guru' : 'Portal Guru'}
                        </span>
                        <ArrowRight className="w-4 h-4 text-[#ffd166]" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[#9fb4e0] pt-1">
                      <span>5 Pulau 3D Interaktif</span>
                      <span aria-hidden="true">·</span>
                      <span>20 Tantangan Bertahap</span>
                      <span aria-hidden="true">·</span>
                      <span>Sertifikat Otomatis PDF</span>
                    </div>
                  </div>
                </div>

                {/* Right Bespoke 16:9 Key Art */}
                <div className="lg:col-span-6 relative min-h-[260px] sm:min-h-[340px] lg:min-h-full bg-[#091431]">
                  {!heroImgFailed ? (
                    <img
                      src={HERO_ART_PATH}
                      alt="Ilustrasi 5 pulau melayang Petualangan Pythagoras dengan jembatan kayu dan penjelajah"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover block"
                    />
                  ) : (
                    <div className="w-full h-full min-h-[300px] bg-gradient-to-br from-[#17336b] via-[#102450] to-[#08122b] flex flex-col items-center justify-center p-8 text-center">
                      <Compass className="w-16 h-16 text-[#ffd166] mb-3" />
                      <div className="text-lg font-bold text-white">
                        Dunia Petualangan Pythagoras 3D
                      </div>
                      <p className="text-xs text-[#b9c8e9] mt-1">
                        Hutan Segitiga · Jembatan Tangga · Gua Rumus · Desa · Istana
                      </p>
                    </div>
                  )}

                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#081024]/90 via-[#081024]/15 to-transparent lg:bg-gradient-to-r lg:from-[#0e1b3d]/55 lg:via-transparent lg:to-transparent" />

                  <div className="absolute bottom-4 left-4 right-4 sm:bottom-6 sm:left-6 sm:right-6 flex items-end justify-between gap-4">
                    <div className="text-xs sm:text-sm text-[#f4f7ff]">
                      <div className="font-bold text-[#ffd166]">
                        Eksplorasi Dunia 3D Gaya Roblox
                      </div>
                      <div className="text-xs text-[#dbe6ff]">
                        Dukung kontrol WASD / Spasi di laptop maupun joystick sentuh di HP
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Primary Entry Cards: Student & Multi-Teacher */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
              {/* Student Card */}
              <div className="rounded-2xl border border-[#72e5f2]/25 bg-[#122248]/95 overflow-hidden flex flex-col justify-between shadow-xl">
                <div>
                  <div className="relative h-52 sm:h-56 bg-[#0a1634] overflow-hidden">
                    {!studentImgFailed ? (
                      <img
                        src={STUDENT_ART_PATH}
                        alt="Perlengkapan penjelajah siswa dengan kompas emas dan kristal segitiga siku-siku"
                        referrerPolicy="no-referrer"
                        onError={() => setStudentImgFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#123c69] to-[#0a1938] flex items-center justify-center">
                        <GraduationCap className="w-14 h-14 text-[#72e5f2]" />
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#122248] via-[#122248]/20 to-transparent" />
                  </div>

                  <div className="p-6 sm:p-7 space-y-3">
                    <div className="text-xs font-semibold text-[#72e5f2]">
                      Tanpa Daftar Akun · Cukup Kode Room
                    </div>
                    <h2 className="text-2xl font-bold text-white">
                      Masuk sebagai Siswa
                    </h2>
                    <p className="text-sm text-[#b9c8e9] leading-relaxed">
                      Masukkan 6 karakter kode room dari gurumu, isi nama dan kelas, lalu jelajahi pulau 3D untuk menaklukkan 20 pos soal Teorema Pythagoras.
                    </p>
                    <ul className="text-xs sm:text-sm text-[#dbe6ff] space-y-1.5 pt-1">
                      <li>· Jelajah dunia 3D sambil melihat avatar teman sekelas</li>
                      <li>· Diagram segitiga jelas, poin kecepatan, streak, dan koin</li>
                      <li>· Peringkat kelas langsung dan sertifikat siap cetak PDF</li>
                    </ul>
                  </div>
                </div>

                <div className="px-6 sm:px-7 pb-6 sm:pb-7">
                  <button
                    type="button"
                    onClick={() => setSection('student')}
                    className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-[#83f0e8] to-[#55b8ff] text-[#102044] font-bold shadow-[0_4px_0_#276ba4] hover:brightness-105 active:translate-y-0.5 transition-all"
                  >
                    Gabung Room Sekarang
                  </button>
                </div>
              </div>

              {/* Teacher Card */}
              <div className="rounded-2xl border border-[#ffd166]/25 bg-[#122248]/95 overflow-hidden flex flex-col justify-between shadow-xl">
                <div>
                  <div className="relative h-52 sm:h-56 bg-[#0a1634] overflow-hidden">
                    {!teacherImgFailed ? (
                      <img
                        src={TEACHER_ART_PATH}
                        alt="Meja komando guru dengan hologram segitiga siku-siku dan piala penghargaan"
                        referrerPolicy="no-referrer"
                        onError={() => setTeacherImgFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#2a2748] to-[#0a1938] flex items-center justify-center">
                        <Users className="w-14 h-14 text-[#ffd166]" />
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#122248] via-[#122248]/20 to-transparent" />
                  </div>

                  <div className="p-6 sm:p-7 space-y-3">
                    <div className="text-xs font-semibold text-[#ffd166]">
                      Isolasi Data Multi-Guru Aman
                    </div>
                    <h2 className="text-2xl font-bold text-white">
                      Dashboard Multi-Guru
                    </h2>
                    <p className="text-sm text-[#b9c8e9] leading-relaxed">
                      Setiap guru mendaftar dengan email pribadi, membuat beberapa room kelas sekaligus, memantau progres siswa langsung, dan mengunduh rekap nilai.
                    </p>
                    <ul className="text-xs sm:text-sm text-[#dbe6ff] space-y-1.5 pt-1">
                      <li>· Data kelas, peserta, dan nilai terpisah per akun guru</li>
                      <li>· Validasi jawaban &amp; skor otomatis di server backend</li>
                      <li>· Riwayat permainan, detail jawaban, &amp; ekspor Excel/CSV</li>
                    </ul>
                  </div>
                </div>

                <div className="px-6 sm:px-7 pb-6 sm:pb-7">
                  <button
                    type="button"
                    onClick={() => setSection('teacher')}
                    className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-[#ffe89a] to-[#ffb938] text-[#102044] font-bold shadow-[0_4px_0_#a96816] hover:brightness-105 active:translate-y-0.5 transition-all"
                  >
                    {isTeacherSignedIn
                      ? 'Buka Dashboard Guru Saya'
                      : 'Masuk / Daftar Akun Guru'}
                  </button>
                </div>
              </div>
            </section>

            {/* Interactive Pythagoras Mini Simulator */}
            <PythagorasSandbox />

            {/* 5 Missions Expedition Trail */}
            <section className="rounded-2xl border border-[#9fc2ff]/20 bg-[#122248]/95 p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-[#72e5f2] mb-1">
                    Rute Pulau Petualangan
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-[#ffd166]" />
                    5 Misi Materi Teorema Pythagoras
                  </h2>
                </div>
                <span className="text-xs text-[#9fb4e0]">
                  20 Pos Soal Pilihan Ganda · Kelas VIII SMP
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {MISSIONS.map((m) => (
                  <div
                    key={m.number}
                    className={`rounded-xl bg-[#0c1736] border ${m.border} p-4 flex flex-col justify-between space-y-3`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className={`font-bold ${m.accent}`}>
                          Pulau {m.number}
                        </span>
                        <span className="text-[#8fa4d1]">{m.range}</span>
                      </div>
                      <h3 className="text-base font-bold text-white">{m.title}</h3>
                      <p className="text-xs text-[#b9c8e9] leading-relaxed">
                        {m.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Trust & Security Strip */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
              <div className="rounded-xl border border-white/10 bg-[#0e1b3d] p-4 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#56d6a5] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">Penilaian Backend Aman</div>
                  <p className="text-xs text-[#b9c8e9] mt-0.5">
                    Kunci jawaban dan perhitungan skor diproses di server, bukan di browser siswa.
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#0e1b3d] p-4 flex items-start gap-3">
                <Users className="w-5 h-5 text-[#72e5f2] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">Isolasi Data Multi-Guru</div>
                  <p className="text-xs text-[#b9c8e9] mt-0.5">
                    Banyak guru bisa mengajar serentak tanpa room atau nilai tercampur.
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#0e1b3d] p-4 flex items-start gap-3">
                <Trophy className="w-5 h-5 text-[#ffd166] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">Rekap Excel &amp; Sertifikat</div>
                  <p className="text-xs text-[#b9c8e9] mt-0.5">
                    Unduh rekap kelas format .xlsx/.csv dan cetak sertifikat penghargaan siswa.
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}

        {section === 'teacher' && (
          <TeacherDashboard
            user={user}
            questions={questions}
            adminSdkConfigured={adminSdkConfigured}
            clockOffsetMs={clockOffsetMs}
            onRefreshHealth={refreshServerHealth}
            onToast={showToast}
            onConnectionChange={setConnectionText}
          />
        )}

        {section === 'student' && (
          <StudentArena
            questions={questions}
            initialRoomCode={initialRoomCode}
            clockOffsetMs={clockOffsetMs}
            onToast={showToast}
            onConnectionChange={setConnectionText}
            onBackHome={() => setSection('home')}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="no-print border-t border-white/10 py-5 px-4 text-center text-xs text-[#8fa4d1]">
        <span>Petualangan Pythagoras Multiplayer</span>
        <span className="mx-2" aria-hidden="true">
          ·
        </span>
        <span>Matematika Kelas VIII SMP</span>
        <span className="mx-2" aria-hidden="true">
          ·
        </span>
        <span>{connectionText}</span>
        <span className="mx-2" aria-hidden="true">
          ·
        </span>
        <button
          type="button"
          onClick={() => void triggerHtmlDownload('bundle', showToast)}
          className="text-[#72e5f2] hover:underline font-semibold"
        >
          Unduh HTML
        </button>
      </footer>

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl bg-white text-[#102044] font-bold text-sm shadow-2xl border border-[#9fc2ff]/40 max-w-[90vw] text-center"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
