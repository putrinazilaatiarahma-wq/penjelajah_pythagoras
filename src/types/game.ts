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

export interface PublicQuestion {
  index: number;
  mission: string;
  context: string;
  q: string;
  a: [string, string, string, string];
  diagram: DiagramSpec;
}

export interface OwnerAnswerKey {
  index: number;
  mission: string;
  q: string;
  a: [string, string, string, string];
  c: number;
  ex: string;
}

export interface RoomInfo {
  roomId?: string;
  className: string;
  teacherName: string;
  teacherUid: string;
  createdAt: number;
  durationPerQuestion?: number;
}

export interface GameState {
  status: 'waiting' | 'playing' | 'finished';
  questionIndex: number;
  questionStartedAt: number;
  duration: number;
  finishedAt?: number;
}

export interface PlayerPos3D {
  x: number;
  y: number;
  z: number;
  ry?: number;
  zone?: string;
}

export interface PlayerRecord {
  id: string;
  name: string;
  className: string;
  score: number;
  correct: number;
  answered: number;
  streak: number;
  coins: number;
  rewardTitle: string;
  finished: boolean;
  online?: boolean;
  joinedAt: number;
  lastActiveAt?: number;
  pos?: PlayerPos3D;
  avatarColor?: string;
  avatarHat?: string;
  arrivals?: Record<string, number>;
}

export interface AnswerRecord {
  choice: number;
  choiceText: string;
  correct: boolean;
  correctOption: number;
  correctText: string;
  pointsEarned: number;
  speedBonus: number;
  timeSpentMs: number;
  timeout: boolean;
  answeredAt: number;
}

export interface RoomSnapshot {
  info: RoomInfo;
  game: GameState;
  players?: Record<string, Omit<PlayerRecord, 'id'>>;
  answers?: Record<string, Record<string, AnswerRecord>>;
}

export interface TeacherRoomSummary {
  roomId: string;
  className: string;
  teacherName: string;
  status: 'waiting' | 'playing' | 'finished';
  createdAt: number;
  startedAt?: number;
  finishedAt?: number;
  playerCount: number;
  durationPerQuestion: number;
}

export interface SubmitAnswerResult {
  ok: boolean;
  questionIndex: number;
  correct: boolean;
  timeout: boolean;
  correctOption: number;
  correctText: string;
  explanation: string;
  pointsEarned: number;
  speedBonus: number;
  coinsEarned: number;
  totalScore: number;
  totalCorrect: number;
  answered: number;
  streak: number;
  coins: number;
  rewardTitle: string;
}

export type AppSection = 'home' | 'teacher' | 'student';
