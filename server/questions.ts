export type DiagramType =
  | 'triangle'
  | 'tent'
  | 'tree_rope'
  | 'bridge_ditch'
  | 'ladder'
  | 'ramp'
  | 'zipline'
  | 'tunnel'
  | 'cave_light'
  | 'roof'
  | 'field'
  | 'compass'
  | 'park'
  | 'kite'
  | 'pole'
  | 'square'
  | 'cliff_treasure';

export interface DiagramSpec {
  type: DiagramType;
  labelA: string;
  labelB: string;
  labelC: string;
  caption: string;
}

export interface ServerQuestion {
  index: number;
  mission: string;
  context: string;
  q: string;
  a: [string, string, string, string];
  c: number;
  ex: string;
  diagram: DiagramSpec;
}

export interface PublicQuestion {
  index: number;
  mission: string;
  context: string;
  q: string;
  a: [string, string, string, string];
  diagram: DiagramSpec;
}

export const QUESTIONS: ServerQuestion[] = [
  {
    index: 0,
    mission: 'Misi 1: Hutan Segitiga',
    context:
      'Di perkemahan Hutan Segitiga, Dika mendirikan tiang tenda berdiri tegak lurus tepat terhadap permukaan tanah yang rata.',
    q: 'Besar sudut yang terbentuk antara tiang tenda dan permukaan tanah adalah ....',
    a: ['45°', '60°', '90°', '180°'],
    c: 2,
    ex: 'Garis tegak (tiang tenda) dan garis datar (tanah) membentuk sudut siku-siku sebesar 90°.',
    diagram: {
      type: 'tent',
      labelA: 'Tiang tenda',
      labelB: 'Alas tanah',
      labelC: 'Tali tenda',
      caption: 'Tiang tenda berdiri tegak lurus membentuk sudut siku-siku di pojok alas.',
    },
  },
  {
    index: 1,
    mission: 'Misi 1: Hutan Segitiga',
    context:
      'Untuk menjaga tenda dari angin hutan, Sinta mengikat tali pengaman dari puncak tiang pohon ke patok di tanah tepat di hadapan sudut 90°.',
    q: 'Dalam segitiga siku-siku, tali pengaman yang berada di hadapan sudut 90° disebut ....',
    a: ['Sisi alas', 'Sisi miring (hipotenusa)', 'Tinggi tiang', 'Garis bagi'],
    c: 1,
    ex: 'Sisi terpanjang yang berada di hadapan sudut siku-siku (90°) disebut sisi miring atau hipotenusa.',
    diagram: {
      type: 'tree_rope',
      labelA: 'Batang pohon',
      labelB: 'Jarak patok',
      labelC: 'Tali ? (depan 90°)',
      caption: 'Tali miring menghubungkan puncak batang pohon dan patok tanah.',
    },
  },
  {
    index: 2,
    mission: 'Misi 1: Hutan Segitiga',
    context:
      'Penjaga pos hutan memasang papan nama kayu pada dinding pos jaga yang berdiri tegak lurus di atas lantai kayu.',
    q: 'Pertemuan antara dinding tegak pos jaga dan lantai datar membentuk sudut ....',
    a: ['Lancip', 'Tumpul', 'Siku-siku', 'Refleks'],
    c: 2,
    ex: 'Dinding vertikal dan lantai horizontal saling tegak lurus sehingga membentuk sudut siku-siku (90°).',
    diagram: {
      type: 'ladder',
      labelA: 'Dinding pos',
      labelB: 'Lantai kayu',
      labelC: 'Penyangga miring',
      caption: 'Sudut di pojok dinding dan lantai menjadi acuan pemasangan penyangga.',
    },
  },
  {
    index: 3,
    mission: 'Misi 1: Hutan Segitiga',
    context:
      'Raka ingin merakit rangka penyangga papan petunjuk hutan yang benar-benar siku-siku agar kokoh berdiri di pos rimba.',
    q: 'Pasangan panjang tiga batang kayu yang dapat membentuk segitiga siku-siku adalah ....',
    a: ['2 m, 3 m, 4 m', '3 m, 4 m, 5 m', '4 m, 5 m, 6 m', '5 m, 6 m, 7 m'],
    c: 1,
    ex: '3² + 4² = 9 + 16 = 25 = 5², sehingga ukuran 3 m, 4 m, dan 5 m memenuhi Teorema Pythagoras.',
    diagram: {
      type: 'triangle',
      labelA: 'Kayu a',
      labelB: 'Kayu b',
      labelC: 'Penyangga c',
      caption: 'Segitiga siku-siku harus memenuhi aturan a² + b² = c².',
    },
  },
  {
    index: 4,
    mission: 'Misi 2: Jembatan Tangga',
    context:
      'Petugas pelabuhan pulau memasang papan landai (ramp) dari tanah ke dermaga yang tingginya 3 m dan jarak ujung bawah papan ke dinding dermaga 4 m.',
    q: 'Panjang papan landai miring yang dibutuhkan petugas adalah ....',
    a: ['5 m', '6 m', '7 m', '8 m'],
    c: 0,
    ex: 'c = √(3² + 4²) = √(9 + 16) = √25 = 5 m.',
    diagram: {
      type: 'ramp',
      labelA: '3 m',
      labelB: '4 m',
      labelC: 'Papan ? m',
      caption: 'Papan landai miring menghubungkan permukaan tanah dengan atas dermaga.',
    },
  },
  {
    index: 5,
    mission: 'Misi 2: Jembatan Tangga',
    context:
      'Pak Anton menyandarkan tangga bambu sepanjang 13 m pada menara pengawas buah. Jarak kaki tangga ke dinding menara adalah 5 m.',
    q: 'Ketinggian dinding menara yang berhasil dicapai oleh ujung atas tangga adalah ....',
    a: ['8 m', '10 m', '12 m', '18 m'],
    c: 2,
    ex: 'Tinggi = √(13² − 5²) = √(169 − 25) = √144 = 12 m.',
    diagram: {
      type: 'ladder',
      labelA: 'Tinggi ? m',
      labelB: '5 m',
      labelC: '13 m',
      caption: 'Tangga sepanjang 13 m berperan sebagai sisi miring segitiga siku-siku.',
    },
  },
  {
    index: 6,
    mission: 'Misi 2: Jembatan Tangga',
    context:
      'Untuk menyeberangi tebing parit sedalam 5 m dengan lebar mendatar 12 m, tim petualang memasang jembatan papan miring lurus dari tepi atas ke dasar seberang.',
    q: 'Panjang jembatan papan miring yang menghubungkan kedua titik tersebut adalah ....',
    a: ['13 m', '15 m', '17 m', '7 m'],
    c: 0,
    ex: '√(5² + 12²) = √(25 + 144) = √169 = 13 m.',
    diagram: {
      type: 'bridge_ditch',
      labelA: '5 m',
      labelB: '12 m',
      labelC: 'Jembatan ? m',
      caption: 'Jembatan miring melintasi beda ketinggian 5 m dan jarak datar 12 m.',
    },
  },
  {
    index: 7,
    mission: 'Misi 2: Jembatan Tangga',
    context:
      'Di arena tali luncur pulau, tali baja dibentangkan dari menara kayu setinggi 6 m menuju patok penahan di tanah sejauh 8 m dari kaki menara.',
    q: 'Panjang bentangan tali baja luncur yang dibutuhkan adalah ....',
    a: ['10 m', '12 m', '14 m', '16 m'],
    c: 0,
    ex: '√(6² + 8²) = √(36 + 64) = √100 = 10 m.',
    diagram: {
      type: 'zipline',
      labelA: '6 m',
      labelB: '8 m',
      labelC: 'Tali ? m',
      caption: 'Menara kayu berdiri tegak lurus di atas bidang tanah datar.',
    },
  },
  {
    index: 8,
    mission: 'Misi 3: Gua Rumus',
    context:
      'Di gerbang Gua Kristal Rumus, terdapat ukiran batu kuno yang membandingkan kuadrat kedua sisi siku-siku (a, b) dengan kuadrat sisi miringnya (c).',
    q: 'Persamaan Teorema Pythagoras yang harus dipilih untuk membuka pintu gua adalah ....',
    a: ['a + b = c', 'a² + b² = c²', 'a² − b² = c²', 'a × b = c'],
    c: 1,
    ex: 'Jumlah kuadrat panjang kedua sisi siku-siku selalu sama dengan kuadrat sisi miring: a² + b² = c².',
    diagram: {
      type: 'triangle',
      labelA: 'Sisi a',
      labelB: 'Sisi b',
      labelC: 'Sisi miring c',
      caption: 'Prasasti gua menunjukkan hubungan persegi pada sisi a, b, dan c.',
    },
  },
  {
    index: 9,
    mission: 'Misi 3: Gua Rumus',
    context:
      'Penjelajah menggali jalur lorong miring di dalam gua yang turun secara vertikal sedalam 5 m dan bergerak mendatar sejauh 12 m.',
    q: 'Panjang jalur lorong miring yang telah digali oleh penjelajah adalah ....',
    a: ['13 m', '15 m', '17 m', '10 m'],
    c: 0,
    ex: 'c = √(5² + 12²) = √(25 + 144) = √169 = 13 m.',
    diagram: {
      type: 'tunnel',
      labelA: '5 m',
      labelB: '12 m',
      labelC: 'Lorong ? m',
      caption: 'Kedalaman vertikal dan jarak mendatar membentuk sudut 90°.',
    },
  },
  {
    index: 10,
    mission: 'Misi 3: Gua Rumus',
    context:
      'Lampu sorot di bibir langit-langit gua setinggi 6 m menembakkan cahaya miring sepanjang 10 m tepat ke kristal di lantai gua.',
    q: 'Jarak mendatar dari dinding tegak gua ke kristal tersebut adalah ....',
    a: ['4 m', '6 m', '8 m', '12 m'],
    c: 2,
    ex: 'b = √(10² − 6²) = √(100 − 36) = √64 = 8 m.',
    diagram: {
      type: 'cave_light',
      labelA: '6 m',
      labelB: 'Jarak ? m',
      labelC: 'Sinar 10 m',
      caption: 'Sinar lampu sepanjang 10 m menjadi sisi miring pada segitiga gua.',
    },
  },
  {
    index: 11,
    mission: 'Misi 3: Gua Rumus',
    context:
      'Kabel listrik sepanjang 17 m ditarik lurus dari lampu utama di langit-langit gua menuju generator di lantai yang berjarak 8 m dari dinding gua.',
    q: 'Ketinggian langit-langit gua tempat lampu dipasang adalah ....',
    a: ['9 m', '12 m', '15 m', '16 m'],
    c: 2,
    ex: '√(17² − 8²) = √(289 − 64) = √225 = 15 m.',
    diagram: {
      type: 'cave_light',
      labelA: 'Tinggi ? m',
      labelB: '8 m',
      labelC: 'Kabel 17 m',
      caption: 'Kabel sepanjang 17 m menghubungkan langit-langit ke generator lantai.',
    },
  },
  {
    index: 12,
    mission: 'Misi 4: Desa Kontekstual',
    context:
      'Pak Budi merancang rangka atap rumah desa berbentuk segitiga sama kaki dengan tinggi bubungan 3 m dan setengah lebar rumah 4 m.',
    q: 'Panjang kasau sisi miring atap rumah yang dibuat Pak Budi adalah ....',
    a: ['5 m', '6 m', '7 m', '8 m'],
    c: 0,
    ex: '√(4² + 3²) = √(16 + 9) = √25 = 5 m.',
    diagram: {
      type: 'roof',
      labelA: '3 m',
      labelB: '4 m',
      labelC: 'Atap ? m',
      caption: 'Tiang tinggi atap membagi atap simetris menjadi dua segitiga siku-siku.',
    },
  },
  {
    index: 13,
    mission: 'Misi 4: Desa Kontekstual',
    context:
      'Saat pemanasan olahraga, siswa berlari menyilang dari satu pojok ke pojok berseberangan lapangan desa berukuran 9 m × 12 m.',
    q: 'Jarak lintasan lari diagonal yang ditempuh siswa tersebut adalah ....',
    a: ['13 m', '15 m', '18 m', '21 m'],
    c: 1,
    ex: '√(9² + 12²) = √(81 + 144) = √225 = 15 m.',
    diagram: {
      type: 'field',
      labelA: '9 m',
      labelB: '12 m',
      labelC: 'Diagonal ? m',
      caption: 'Lintasan lari diagonal membagi lapangan persegi panjang menjadi dua segitiga siku-siku.',
    },
  },
  {
    index: 14,
    mission: 'Misi 4: Desa Kontekstual',
    context:
      'Nadia berjalan kaki dari balai desa sejauh 6 km ke arah Timur, lalu berbelok tegak lurus sejauh 8 km ke arah Utara menuju sekolah.',
    q: 'Jarak lurus terdekat dari balai desa ke sekolah Nadia adalah ....',
    a: ['10 km', '12 km', '14 km', '16 km'],
    c: 0,
    ex: '√(6² + 8²) = √(36 + 64) = √100 = 10 km.',
    diagram: {
      type: 'compass',
      labelA: '8 km (Utara)',
      labelB: '6 km (Timur)',
      labelC: 'Jarak ? km',
      caption: 'Arah Timur dan Utara saling tegak lurus membentuk sudut 90°.',
    },
  },
  {
    index: 15,
    mission: 'Misi 4: Desa Kontekstual',
    context:
      'Sebuah taman bunga desa berbentuk persegi panjang memiliki jalan setapak diagonal sepanjang 25 m dengan lebar taman 7 m.',
    q: 'Panjang sisi taman bunga tersebut adalah ....',
    a: ['18 m', '20 m', '24 m', '32 m'],
    c: 2,
    ex: '√(25² − 7²) = √(625 − 49) = √576 = 24 m.',
    diagram: {
      type: 'park',
      labelA: '7 m',
      labelB: 'Panjang ? m',
      labelC: 'Jalan 25 m',
      caption: 'Jalan setapak diagonal taman menjadi sisi miring segitiga siku-siku.',
    },
  },
  {
    index: 16,
    mission: 'Misi 5: Istana Harta Karun',
    context:
      'Di halaman Istana Harta Karun, Bagas menerbangkan layang-layang dengan panjang benang tegang 15 m. Jarak anak ke titik di tanah tepat di bawah layang-layang adalah 9 m.',
    q: 'Ketinggian layang-layang Bagas dari permukaan tanah adalah ....',
    a: ['10 m', '12 m', '14 m', '24 m'],
    c: 1,
    ex: 'Tinggi = √(15² − 9²) = √(225 − 81) = √144 = 12 m.',
    diagram: {
      type: 'kite',
      labelA: 'Tinggi ? m',
      labelB: '9 m',
      labelC: 'Benang 15 m',
      caption: 'Benang layang-layang yang tegang membentuk sisi miring 15 m.',
    },
  },
  {
    index: 17,
    mission: 'Misi 5: Istana Harta Karun',
    context:
      'Kabel penahan tiang bendera istana yang tingginya 12 m ditambatkan ke patok di halaman sejauh 5 m dari pangkal tiang.',
    q: 'Panjang kabel penahan tiang bendera yang terpasang adalah ....',
    a: ['13 m', '15 m', '17 m', '7 m'],
    c: 0,
    ex: '√(12² + 5²) = √(144 + 25) = √169 = 13 m.',
    diagram: {
      type: 'pole',
      labelA: '12 m',
      labelB: '5 m',
      labelC: 'Kabel ? m',
      caption: 'Tiang bendera istana berdiri tegak lurus terhadap halaman.',
    },
  },
  {
    index: 18,
    mission: 'Misi 5: Istana Harta Karun',
    context:
      'Pengrajin istana memotong ubin marmer berbentuk persegi bersisi 10 cm tepat sepanjang garis diagonalnya untuk membuat hiasan lantai.',
    q: 'Panjang garis potong diagonal ubin persegi tersebut adalah ....',
    a: ['10√2 cm', '20 cm', '5√2 cm', '100 cm'],
    c: 0,
    ex: '√(10² + 10²) = √200 = √(100 × 2) = 10√2 cm.',
    diagram: {
      type: 'square',
      labelA: '10 cm',
      labelB: '10 cm',
      labelC: 'Diagonal ?',
      caption: 'Diagonal membagi ubin persegi menjadi dua segitiga siku-siku sama kaki.',
    },
  },
  {
    index: 19,
    mission: 'Misi 5: Istana Harta Karun',
    context:
      'Tantangan terakhir menuju peti harta karun! Jembatan gantung miring sepanjang 26 m membentang dari puncak tebing istana ke batu sungai sejauh 10 m mendatar dari kaki tebing.',
    q: 'Tinggi tebing istana menuju peti harta karun adalah ....',
    a: ['16 m', '20 m', '24 m', '25 m'],
    c: 2,
    ex: '√(26² − 10²) = √(676 − 100) = √576 = 24 m.',
    diagram: {
      type: 'cliff_treasure',
      labelA: 'Tebing ? m',
      labelB: '10 m',
      labelC: 'Jembatan 26 m',
      caption: 'Tebing tegak dan sungai mendatar membentuk sudut 90° di kaki tebing.',
    },
  },
];

export const TOTAL_QUESTIONS = QUESTIONS.length;

export const PUBLIC_QUESTIONS: PublicQuestion[] = QUESTIONS.map((item) => ({
  index: item.index,
  mission: item.mission,
  context: item.context,
  q: item.q,
  a: item.a,
  diagram: item.diagram,
}));
