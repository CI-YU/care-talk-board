/**
 * Content for the board: card colours (fluorescent stock), need cards,
 * pain levels, body regions and default phrases.
 */

/** Fluorescent card stock. Each colour carries one meaning across the app. */
export type Stock = 'yellow' | 'pink' | 'green' | 'orange' | 'white';

export interface Category {
  id: string;
  label: string;
  stock: Stock;
}

export const CATEGORIES: Category[] = [
  { id: 'greet', label: '問候', stock: 'white' },
  { id: 'need', label: '需求', stock: 'yellow' },
  { id: 'body', label: '身體', stock: 'pink' },
  { id: 'food', label: '飲食', stock: 'green' },
  { id: 'meds', label: '用藥', stock: 'green' },
  { id: 'calm', label: '安撫', stock: 'orange' },
];

export const categoryById = (id: string) =>
  CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];

export interface NeedCard {
  id: string;
  text: string;
  /** What is read aloud and logged; defaults to text. */
  say?: string;
  icon: string;
  stock: Stock;
}

/** Elder-facing need cards (我想要). Ordered by how often they come up on a visit. */
export const NEEDS: NeedCard[] = [
  { id: 'water', text: '喝水', say: '我想喝水', icon: 'glass-water', stock: 'yellow' },
  { id: 'toilet', text: '上廁所', say: '我想上廁所', icon: 'toilet', stock: 'pink' },
  { id: 'eat', text: '吃飯', say: '我想吃東西', icon: 'utensils', stock: 'green' },
  { id: 'lie', text: '想躺下', say: '我想躺下來', icon: 'bed', stock: 'pink' },
  { id: 'cold', text: '好冷', say: '我覺得好冷', icon: 'snowflake', stock: 'yellow' },
  { id: 'hot', text: '好熱', say: '我覺得好熱', icon: 'thermometer-sun', stock: 'yellow' },
  { id: 'sleep', text: '想睡覺', say: '我累了，想睡覺', icon: 'moon', stock: 'pink' },
  { id: 'family', text: '找家人', say: '我想找家人', icon: 'users', stock: 'orange' },
  { id: 'unwell', text: '不舒服', say: '我身體不舒服', icon: 'frown', stock: 'pink' },
  { id: 'clean', text: '要清潔', say: '我需要清潔、換衣服', icon: 'shirt', stock: 'yellow' },
  { id: 'walk', text: '想走走', say: '我想起來走一走', icon: 'footprints', stock: 'green' },
  { id: 'phone', text: '打電話', say: '我想打電話', icon: 'phone', stock: 'orange' },
  { id: 'noisy', text: '太吵了', say: '這裡太吵了', icon: 'volume-x', stock: 'orange' },
  { id: 'cantsee', text: '看不清楚', say: '我看不清楚', icon: 'eye-off', stock: 'orange' },
];

/** Quick answers on the 是不是 screen, below the two big cards. */
export const QUICK_ANSWERS: NeedCard[] = [
  { id: 'dunno', text: '不知道', say: '我不知道', icon: 'circle-help', stock: 'white' },
  { id: 'wait', text: '等一下', say: '請等我一下', icon: 'clock', stock: 'white' },
  { id: 'again', text: '再說一次', say: '請再說一次', icon: 'rotate-ccw', stock: 'white' },
];

export interface PainLevel {
  score: number;
  label: string;
  /** Face mouth curve, -1 (deep frown) to 1 (smile). */
  mood: number;
  color: string;
}

/** Six faces, paired scores 0–10. Colours walk from green to red. */
export const PAIN_FACES: PainLevel[] = [
  { score: 0, label: '不痛', mood: 1, color: '#7CF27C' },
  { score: 2, label: '有一點痛', mood: 0.55, color: '#C6F26B' },
  { score: 4, label: '有點痛', mood: 0.1, color: '#FFE600' },
  { score: 6, label: '很痛', mood: -0.35, color: '#FF9F2E' },
  { score: 8, label: '非常痛', mood: -0.7, color: '#FF6FAE' },
  { score: 10, label: '痛到受不了', mood: -1, color: '#FF4D5E' },
];

export const painLabel = (score: number) => {
  const face = [...PAIN_FACES].reverse().find((f) => score >= f.score) ?? PAIN_FACES[0];
  return face.label;
};

export interface Phrase {
  id: string;
  text: string;
  cat: string;
  icon: string;
  custom?: boolean;
}

/** Default phrase library. The first nine come from the original 長輩溝通大字板. */
export const DEFAULT_PHRASES: Phrase[] = [
  { id: 'p1', text: '您好！我是來關心您的', cat: 'greet', icon: 'hand' },
  { id: 'p2', text: '請問現在哪裡不舒服？', cat: 'body', icon: 'stethoscope' },
  { id: 'p3', text: '記得按時吃藥喔', cat: 'meds', icon: 'pill' },
  { id: 'p4', text: '先喝口水休息一下', cat: 'food', icon: 'glass-water' },
  { id: 'p5', text: '慢慢說，我看得懂', cat: 'calm', icon: 'heart-handshake' },
  { id: 'p6', text: '沒問題，交給我處理', cat: 'calm', icon: 'check' },
  { id: 'p7', text: '需要幫忙請跟我說', cat: 'calm', icon: 'hand-heart' },
  { id: 'p8', text: '請問今天吃飽了嗎？', cat: 'food', icon: 'utensils' },
  { id: 'p9', text: '等一下我們一起量血壓', cat: 'body', icon: 'heart' },
  { id: 'p10', text: '今天早上有吃藥嗎？', cat: 'meds', icon: 'pill' },
  { id: 'p11', text: '晚上睡得好嗎？', cat: 'body', icon: 'moon' },
  { id: 'p12', text: '有沒有跌倒或撞到？', cat: 'body', icon: 'person-standing' },
  { id: 'p13', text: '大小便都正常嗎？', cat: 'body', icon: 'toilet' },
  { id: 'p14', text: '請用手指給我看哪裡痛', cat: 'body', icon: 'hand' },
  { id: 'p15', text: '您可以按下面的「是」或「不是」回答我', cat: 'greet', icon: 'message-circle-question' },
  { id: 'p16', text: '我下次再來看您，請保重', cat: 'greet', icon: 'house' },
];

export interface BodyRegion {
  id: string;
  label: string;
  side: 'front' | 'back';
}
