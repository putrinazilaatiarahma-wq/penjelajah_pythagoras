import * as XLSX from 'xlsx';
import type { AnswerRecord, PlayerRecord, PublicQuestion } from '../types/game';

export function sortPlayers(players: PlayerRecord[]): PlayerRecord[] {
  return [...players].sort(
    (a, b) =>
      (b.score || 0) - (a.score || 0) ||
      (b.correct || 0) - (a.correct || 0) ||
      (a.name || '').localeCompare(b.name || '', 'id')
  );
}

export function computeFinalGrade(correct: number, totalQuestions = 20): number {
  return Math.round((Math.max(0, correct) / Math.max(1, totalQuestions)) * 100);
}

export function exportRoomExcel(
  roomId: string,
  className: string,
  teacherName: string,
  players: PlayerRecord[],
  answersByPlayer: Record<string, Record<string, AnswerRecord>>,
  questions: PublicQuestion[]
) {
  const sorted = sortPlayers(players);
  const totalQ = questions.length || 20;

  const summaryRows = sorted.map((p, idx) => {
    const grade = computeFinalGrade(p.correct || 0, totalQ);
    const wrong = Math.max(0, (p.answered || 0) - (p.correct || 0));
    return {
      Peringkat: idx + 1,
      'Nama Siswa': p.name,
      Kelas: p.className || className,
      'Skor Poin': p.score || 0,
      'Nilai Akhir (0-100)': grade,
      'Jawaban Benar': p.correct || 0,
      'Jawaban Salah/Kosong': wrong,
      'Total Terjawab': `${p.answered || 0}/${totalQ}`,
      'Koin Petualangan': p.coins || 0,
      Penghargaan: p.rewardTitle || 'Petualang Pemula',
      Status: p.finished ? 'Selesai' : 'Berlangsung',
    };
  });

  const detailRows = sorted.map((p, idx) => {
    const row: Record<string, string | number> = {
      Peringkat: idx + 1,
      'Nama Siswa': p.name,
      Kelas: p.className || className,
      'Nilai (0-100)': computeFinalGrade(p.correct || 0, totalQ),
    };
    const pAnswers = answersByPlayer[p.id] || {};
    for (let i = 0; i < totalQ; i++) {
      const ans = pAnswers[String(i)];
      if (!ans) {
        row[`Soal ${i + 1}`] = '-';
      } else if (ans.timeout) {
        row[`Soal ${i + 1}`] = 'Habis Waktu (0)';
      } else {
        row[`Soal ${i + 1}`] = ans.correct
          ? `Benar: ${ans.choiceText} (+${ans.pointsEarned})`
          : `Salah: ${ans.choiceText} (Kunci: ${ans.correctText})`;
      }
    }
    return row;
  });

  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.json_to_sheet(
    summaryRows.length
      ? summaryRows
      : [{ Info: `Belum ada data siswa di room ${roomId} (${className} - ${teacherName})` }]
  );
  const wsDetails = XLSX.utils.json_to_sheet(
    detailRows.length
      ? detailRows
      : [{ Info: 'Belum ada jawaban siswa.' }]
  );

  XLSX.utils.book_append_sheet(wb, wsSummary, 'Rekap Nilai');
  XLSX.utils.book_append_sheet(wb, wsDetails, 'Detail Jawaban');

  const safeClass = className.replace(/[^a-zA-Z0-9_-]+/g, '-');
  XLSX.writeFile(wb, `rekap-pythagoras-${safeClass}-${roomId}.xlsx`);
}

export function exportRoomCSV(
  roomId: string,
  className: string,
  players: PlayerRecord[],
  totalQuestions = 20
) {
  const sorted = sortPlayers(players);
  const headers = [
    'Peringkat',
    'Nama Siswa',
    'Kelas',
    'Skor Poin',
    'Nilai Akhir (0-100)',
    'Jawaban Benar',
    'Total Dijawab',
    'Koin',
    'Penghargaan',
    'Status',
  ];

  const rows = sorted.map((p, i) => [
    i + 1,
    p.name,
    p.className || className,
    p.score || 0,
    computeFinalGrade(p.correct || 0, totalQuestions),
    p.correct || 0,
    `${p.answered || 0}/${totalQuestions}`,
    p.coins || 0,
    p.rewardTitle || 'Petualang Pemula',
    p.finished ? 'Selesai' : 'Berlangsung',
  ]);

  const csvContent = [headers, ...rows]
    .map((r) =>
      r.map((val) => `"${String(val ?? '').replace(/"/g, '""')}"`).join(',')
    )
    .join('\r\n');

  const blob = new Blob(['\ufeff' + csvContent], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeClass = className.replace(/[^a-zA-Z0-9_-]+/g, '-');
  a.href = url;
  a.download = `rekap-pythagoras-${safeClass}-${roomId}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
