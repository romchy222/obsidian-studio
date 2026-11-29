import type { ExerciseDef, FoodItem, MuscleGroup, ResourceType } from './types';

export const MUSCLE_GROUPS: Record<MuscleGroup, { label: string; color: string }> = {
  chest: { label: 'Грудь', color: '#fb7185' },
  back: { label: 'Спина', color: '#60a5fa' },
  legs: { label: 'Ноги', color: '#34d399' },
  shoulders: { label: 'Плечи', color: '#fbbf24' },
  arms: { label: 'Руки', color: '#c084fc' },
  core: { label: 'Кор', color: '#22d3ee' },
  full: { label: 'Всё тело', color: '#fb923c' },
};

/** 46 Built-in Exercises (b01..b46 per spec) */
export const BUILTIN_EXERCISES: ExerciseDef[] = [
  { code: 'b01', name: 'Жим штанги лёжа', group: 'chest', kind: 'w' },
  { code: 'b02', name: 'Жим гантелей на наклонной', group: 'chest', kind: 'w' },
  { code: 'b03', name: 'Отжимания на брусьях', group: 'chest', kind: 'b' },
  { code: 'b04', name: 'Отжимания от пола', group: 'chest', kind: 'b' },
  { code: 'b05', name: 'Сведение в кроссовере', group: 'chest', kind: 'w' },
  { code: 'b06', name: 'Разведение гантелей лёжа', group: 'chest', kind: 'w' },
  { code: 'b07', name: 'Жим в тренажёре сидя', group: 'chest', kind: 'w' },
  { code: 'b08', name: 'Подтягивания широким хватом', group: 'back', kind: 'b' },
  { code: 'b09', name: 'Тяга штанги в наклоне', group: 'back', kind: 'w' },
  { code: 'b10', name: 'Тяга верхнего блока', group: 'back', kind: 'w' },
  { code: 'b11', name: 'Тяга горизонтального блока', group: 'back', kind: 'w' },
  { code: 'b12', name: 'Тяга гантели одной рукой', group: 'back', kind: 'w' },
  { code: 'b13', name: 'Становая тяга классическая', group: 'back', kind: 'w' },
  { code: 'b14', name: 'Гиперэкстензия', group: 'back', kind: 'b' },
  { code: 'b15', name: 'Пуловер в блоке', group: 'back', kind: 'w' },
  { code: 'b16', name: 'Приседания со штангой', group: 'legs', kind: 'w' },
  { code: 'b17', name: 'Румынская тяга', group: 'legs', kind: 'w' },
  { code: 'b18', name: 'Жим ногами в платформе', group: 'legs', kind: 'w' },
  { code: 'b19', name: 'Выпады с гантелями', group: 'legs', kind: 'w' },
  { code: 'b20', name: 'Болгарские сплит-приседания', group: 'legs', kind: 'w' },
  { code: 'b21', name: 'Разгибание ног сидя', group: 'legs', kind: 'w' },
  { code: 'b22', name: 'Сгибание ног лёжа', group: 'legs', kind: 'w' },
  { code: 'b23', name: 'Подъём на носки стоя', group: 'legs', kind: 'w' },
  { code: 'b24', name: 'Ягодичный мост со штангой', group: 'legs', kind: 'w' },
  { code: 'b25', name: 'Жим штанги стоя (армейский)', group: 'shoulders', kind: 'w' },
  { code: 'b26', name: 'Жим гантелей сидя', group: 'shoulders', kind: 'w' },
  { code: 'b27', name: 'Махи гантелями в стороны', group: 'shoulders', kind: 'w' },
  { code: 'b28', name: 'Тяга к лицу (Face Pull)', group: 'shoulders', kind: 'w' },
  { code: 'b29', name: 'Обратная бабочка', group: 'shoulders', kind: 'w' },
  { code: 'b30', name: 'Шраги с гантелями', group: 'shoulders', kind: 'w' },
  { code: 'b31', name: 'Подъём штанги на бицепс', group: 'arms', kind: 'w' },
  { code: 'b32', name: 'Молотки с гантелями', group: 'arms', kind: 'w' },
  { code: 'b33', name: 'Подтягивания обратным хватом', group: 'arms', kind: 'b' },
  { code: 'b34', name: 'Французский жим', group: 'arms', kind: 'w' },
  { code: 'b35', name: 'Разгибание на трицепс в блоке', group: 'arms', kind: 'w' },
  { code: 'b36', name: 'Сгибания на скамье Скотта', group: 'arms', kind: 'w' },
  { code: 'b37', name: 'Сгибания запястий со штангой', group: 'arms', kind: 'w' },
  { code: 'b38', name: 'Планка классическая', group: 'core', kind: 't' },
  { code: 'b39', name: 'Боковая планка', group: 'core', kind: 't' },
  { code: 'b40', name: 'Подъём ног в висе', group: 'core', kind: 'b' },
  { code: 'b41', name: 'Скручивания на полу', group: 'core', kind: 'b' },
  { code: 'b42', name: 'Ролик для пресса', group: 'core', kind: 'b' },
  { code: 'b43', name: 'Бёрпи', group: 'full', kind: 'b' },
  { code: 'b44', name: 'Махи гирей', group: 'full', kind: 'w' },
  { code: 'b45', name: 'Бег (кардио)', group: 'full', kind: 't' },
  { code: 'b46', name: 'Гребля на тренажёре', group: 'full', kind: 't' },
];

/** Common Foods Catalog (per 100g, reference values with micronutrients) */
export const BUILTIN_FOODS: FoodItem[] = [
  { code: 'f01', name: 'Куриная грудка (филе)', kcal: 113, p: 23.6, f: 1.9, c: 0.4, fiber: 0, potassium: 256, iron: 0.7, vitB12: 0.3 },
  { code: 'f02', name: 'Индейка (филе)', kcal: 115, p: 21.6, f: 2.5, c: 0, fiber: 0, potassium: 290, iron: 1.1, vitB12: 0.4 },
  { code: 'f03', name: 'Говядина постная', kcal: 158, p: 22.2, f: 7.1, c: 0, fiber: 0, potassium: 330, iron: 2.6, vitB12: 2.4 },
  { code: 'f04', name: 'Лосось / Сёмга', kcal: 208, p: 20.0, f: 13.4, c: 0, fiber: 0, potassium: 363, vitD: 11, vitB12: 3.2 },
  { code: 'f05', name: 'Тунец в собственном соку', kcal: 96, p: 22.0, f: 0.8, c: 0, fiber: 0, sodium: 320, vitD: 1.7, vitB12: 2.2 },
  { code: 'f06', name: 'Яйцо куриное', kcal: 155, p: 12.6, f: 10.6, c: 1.1, fiber: 0, calcium: 56, iron: 1.8, vitD: 2.0, vitB12: 1.1 },
  { code: 'f07', name: 'Творог 5%', kcal: 121, p: 17.2, f: 5.0, c: 1.8, fiber: 0, calcium: 164, vitB12: 1.0 },
  { code: 'f08', name: 'Греческий йогурт 2%', kcal: 73, p: 10.0, f: 2.0, c: 3.8, fiber: 0, calcium: 115, vitB12: 0.7 },
  { code: 'f09', name: 'Сыр твёрдый (Российский)', kcal: 360, p: 23.2, f: 29.5, c: 0, fiber: 0, calcium: 880, sodium: 620 },
  { code: 'f10', name: 'Молоко 2.5%', kcal: 52, p: 2.9, f: 2.5, c: 4.7, fiber: 0, calcium: 120, vitB12: 0.4 },
  { code: 'f11', name: 'Овсяные хлопья (сухие)', kcal: 366, p: 12.3, f: 6.2, c: 61.8, fiber: 10.1, magnesium: 138, iron: 4.2 },
  { code: 'f12', name: 'Гречка (сухая)', kcal: 343, p: 12.6, f: 3.3, c: 62.1, fiber: 10.0, magnesium: 231, iron: 6.7 },
  { code: 'f13', name: 'Гречка отварная', kcal: 110, p: 4.2, f: 1.1, c: 21.3, fiber: 2.7, magnesium: 65, iron: 1.8 },
  { code: 'f14', name: 'Рис белый (отварной)', kcal: 130, p: 2.7, f: 0.3, c: 28.2, fiber: 0.4, potassium: 35 },
  { code: 'f15', name: 'Рис бурый (сухой)', kcal: 362, p: 7.5, f: 2.7, c: 76.2, fiber: 3.5, magnesium: 143 },
  { code: 'f16', name: 'Макароны из твёрдых сортов (сухие)', kcal: 350, p: 13.0, f: 1.5, c: 71.0, fiber: 3.2, iron: 1.6 },
  { code: 'f17', name: 'Картофель отварной', kcal: 82, p: 2.0, f: 0.4, c: 16.7, fiber: 1.8, potassium: 420, vitC: 12 },
  { code: 'f18', name: 'Хлеб цельнозерновой', kcal: 247, p: 10.0, f: 3.4, c: 43.0, fiber: 6.8, magnesium: 75 },
  { code: 'f19', name: 'Чечевица (сухая)', kcal: 352, p: 24.6, f: 1.1, c: 60.0, fiber: 10.7, iron: 6.5, potassium: 677 },
  { code: 'f20', name: 'Банан', kcal: 89, p: 1.1, f: 0.3, c: 22.8, fiber: 2.6, potassium: 358, vitC: 8.7 },
  { code: 'f21', name: 'Яблоко', kcal: 52, p: 0.3, f: 0.2, c: 13.8, fiber: 2.4, potassium: 107, vitC: 4.6 },
  { code: 'f22', name: 'Ягоды (черника/малина)', kcal: 55, p: 0.9, f: 0.4, c: 12.0, fiber: 3.8, vitC: 18 },
  { code: 'f23', name: 'Авокадо', kcal: 160, p: 2.0, f: 14.7, c: 8.5, fiber: 6.7, potassium: 485, magnesium: 29 },
  { code: 'f24', name: 'Брокколи', kcal: 34, p: 2.8, f: 0.4, c: 6.6, fiber: 2.6, vitC: 89, calcium: 47 },
  { code: 'f25', name: 'Огурец свежий', kcal: 15, p: 0.7, f: 0.1, c: 3.6, fiber: 0.5, potassium: 147 },
  { code: 'f26', name: 'Помидор свежий', kcal: 18, p: 0.9, f: 0.2, c: 3.9, fiber: 1.2, potassium: 237, vitC: 14 },
  { code: 'f27', name: 'Шпинат свежий', kcal: 23, p: 2.9, f: 0.4, c: 3.6, fiber: 2.2, iron: 2.7, magnesium: 79, vitC: 28 },
  { code: 'f28', name: 'Масло оливковое', kcal: 884, p: 0, f: 99.8, c: 0, fiber: 0 },
  { code: 'f29', name: 'Миндаль', kcal: 579, p: 21.2, f: 49.9, c: 21.6, fiber: 12.5, magnesium: 270, calcium: 269 },
  { code: 'f30', name: 'Грецкий орех', kcal: 654, p: 15.2, f: 65.2, c: 13.7, fiber: 6.7, magnesium: 158 },
  { code: 'f31', name: 'Сывороточный протеин (Whey)', kcal: 390, p: 78.0, f: 5.5, c: 7.0, fiber: 0, calcium: 400 },
  { code: 'f32', name: 'Тёмный шоколад 70%', kcal: 598, p: 7.8, f: 42.6, c: 45.9, fiber: 10.9, magnesium: 228, iron: 11.9 },
];

/** Reflection Questions Library (40 prompts across Aurelius, Machiavelli, Jung, System) */
export const REFLECTION_LIBRARY: Array<{ source: string; text: string }> = [
  { source: 'Аврелий', text: 'Что сегодня было полностью в моей власти, а на что я напрасно тратил нервы?' },
  { source: 'Аврелий', text: 'Где сегодня эго или обида помешали увидеть факты беспристрастно?' },
  { source: 'Аврелий', text: 'Какое препятствие дня можно превратить в топливо для роста?' },
  { source: 'Аврелий', text: 'Если бы этот день повторился 1000 раз, какую одну деталь я бы улучшил?' },
  { source: 'Аврелий', text: 'Кому я сегодня реально помог без ожидания награды?' },
  { source: 'Макиавелли', text: 'Какие 20% действий сегодня дали 80% реального рычага?' },
  { source: 'Макиавелли', text: 'Где я положился на удачу вместо того, чтобы подготовить запасной план?' },
  { source: 'Макиавелли', text: 'Какие скрытые интересы и мотивы людей проявились сегодня?' },
  { source: 'Макиавелли', text: 'От какого слабого решения пора отказаться немедленно?' },
  { source: 'Юнг', text: 'Что сегодня вызвало сильное раздражение — и что это отражает во мне самом?' },
  { source: 'Юнг', text: 'Какую неприятную задачу я откладывал, маскируя страх под занятость?' },
  { source: 'Юнг', text: 'Где я действовал из подлинных ценностей, а где — ради одобрения?' },
  { source: 'Юнг', text: 'Какой повторяющийся сценарий я заметил в своём поведении?' },
  { source: 'Система', text: 'Какая привычка сегодня сработала как фундамент всего дня?' },
  { source: 'Система', text: 'Что отняло больше всего энергии, но не приблизило к годовой цели?' },
  { source: 'Система', text: 'Какое одно системное улучшение упростит завтрашний день?' },
];

export const WHO5_QUESTIONS = [
  'Я чувствовал(а) себя бодро и в хорошем настроении',
  'Я чувствовал(а) себя спокойно и расслабленно',
  'Я чувствовал(а) себя активно и энергично',
  'Я просыпался(лась) с ощущением свежести и отдыха',
  'Моя повседневная жизнь была наполнена интересными делами',
];

export const SWLS_QUESTIONS = [
  'В большинстве аспектов моя жизнь близка к идеалу',
  'Условия моей жизни превосходны',
  'Я полностью удовлетворён(а) своей жизнью',
  'Я уже получил(а) главные вещи, которых хотел(а) в жизни',
  'Если бы можно было прожить жизнь заново, я бы почти ничего не менял(а)',
];

/** Resource Evaluation Criteria (per spec) */
export function getResourceCriteria(type: ResourceType, subType?: string): string[] {
  const base = [
    'Если бы время вернулось, выбрали бы вы это снова? (×2)',
    'Порекомендовали бы вы это?',
  ];
  if (type === 'book' && subType === 'fiction') {
    return [...base, 'Сюжет', 'Персонажи', 'Язык и стиль', 'Отклик'];
  }
  if (type === 'book') {
    return [...base, 'Новизна', 'Применимость', 'Аргументация', 'Ясность'];
  }
  if (type === 'movie') {
    const arr = [...base, 'Сценарий', 'Игра и режиссура', 'Изображение и звук', 'Отклик'];
    if (subType === 'series') arr.push('Ровность качества от серии к серии');
    return arr;
  }
  if (type === 'video') {
    return [...base, 'Плотность', 'Достоверность', 'Подача', 'Применимость'];
  }
  return [...base, 'Новизна', 'Достоверность', 'Ясность и краткость', 'Применимость и актуальность'];
}

export function computeResourceRating(scores: Array<number | null>): number | null {
  if (!scores.length) return null;
  let weightedSum = 0;
  let weightTotal = 0;
  scores.forEach((val, idx) => {
    if (val === null || val === undefined) return;
    const w = idx === 0 ? 2 : 1;
    weightedSum += val * w;
    weightTotal += w;
  });
  if (weightTotal === 0) return null;
  return +(weightedSum / weightTotal).toFixed(1);
}
