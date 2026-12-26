// Іспанія, Німеччина, Італія, Франція сезону 2026/27: вищі ліги, другі дивізіони та нижчі клуби для кубків.
// Рядок: [id, назва, абревіатура, сила 1..100, основний колір, другий колір, коротка назва?]
import type { League, Team, Zone } from '../domain/types';

type Row = [string, string, string, number, string, string, string?];

const R = '#c8102e';
const W = '#ffffff';
const B = '#0b4ea2';
const N = '#132257';
const S = '#6cabdd';
const Y = '#ffcd00';
const K = '#111111';
const O = '#f47a20';
const G = '#0f7a3d';
const C = '#7a263a';
const P = '#5b2a86';

const ES1: Row[] = [
  ['real-madrid', 'Реал Мадрид', 'РМА', 90, W, '#febe10'],
  ['barcelona', 'Барселона', 'БАР', 90, '#a50044', '#004d98'],
  ['atletico', 'Атлетіко', 'АТМ', 84, R, W],
  ['villarreal', 'Вільярреал', 'ВІЛ', 79, Y, '#005187'],
  ['athletic', 'Атлетік Більбао', 'АТБ', 79, R, W, 'Атлетік'],
  ['betis', 'Реал Бетіс', 'БЕТ', 78, G, W, 'Бетіс'],
  ['real-sociedad', 'Реал Сосьєдад', 'РСО', 76, B, W, 'Сосьєдад'],
  ['celta', 'Сельта', 'СЕЛ', 74, S, W],
  ['sevilla', 'Севілья', 'СЕВ', 73, W, R],
  ['valencia', 'Валенсія', 'ВАЛ', 73, W, K],
  ['osasuna', 'Осасуна', 'ОСА', 72, C, N],
  ['rayo', 'Райо Вальєкано', 'РАЙ', 72, W, R, 'Райо'],
  ['getafe', 'Хетафе', 'ХЕТ', 71, B, W],
  ['espanyol', 'Еспаньйол', 'ЕСП', 71, B, W],
  ['alaves', 'Алавес', 'АЛА', 69, B, W],
  ['levante', 'Леванте', 'ЛЕВ', 67, C, B],
  ['elche', 'Ельче', 'ЕЛЬ', 67, W, G],
  ['deportivo', 'Депортіво', 'ДЕП', 68, B, W],
  ['racing-santander', 'Расінг Сантандер', 'РАС', 66, G, W, 'Расінг'],
  ['malaga', 'Малага', 'МАЛ', 65, S, W],
];

const ES2: Row[] = [
  ['girona', 'Жирона', 'ЖИР', 68, R, W],
  ['mallorca', 'Мальорка', 'МЛЬ', 67, R, K],
  ['oviedo', 'Ов’єдо', 'ОВЄ', 64, B, W],
  ['las-palmas', 'Лас-Пальмас', 'ЛПА', 61, Y, B],
  ['leganes', 'Леганес', 'ЛЕГ', 59, W, B],
  ['valladolid', 'Вальядолід', 'ВЛД', 58, P, W],
  ['granada', 'Гранада', 'ГРА', 57, R, W],
  ['almeria', 'Альмерія', 'АЛМ', 60, R, W],
  ['sporting-gijon', 'Спортінг Хіхон', 'СПХ', 55, R, W, 'Спортінг'],
  ['eibar', 'Ейбар', 'ЕЙБ', 54, C, B],
  ['cadiz', 'Кадіс', 'КАД', 54, Y, B],
  ['castellon', 'Кастельйон', 'КАС', 54, K, W],
  ['cordoba', 'Кордова', 'КРД', 52, G, W],
  ['albacete', 'Альбасете', 'АЛБ', 50, W, K],
  ['burgos', 'Бургос', 'БУР', 51, W, K],
  ['andorra', 'Андорра', 'АНД', 49, B, Y],
  ['ceuta', 'Сеута', 'СЕУ', 45, W, K],
  ['eldense', 'Ельденсе', 'ЕЛД', 45, R, B],
  ['tenerife', 'Тенерифе', 'ТЕН', 50, W, B],
  ['sabadell', 'Сабадель', 'САБ', 44, B, W],
  ['celta-fortuna', 'Сельта Фортуна', 'СЕФ', 45, S, W],
  ['sociedad-b', 'Реал Сосьєдад Б', 'РСБ', 45, B, W, 'Сосьєдад Б'],
];

const ES3: Row[] = [
  ['zaragoza', 'Сарагоса', 'САР', 49, W, B],
  ['huesca', 'Уеска', 'УЕС', 45, B, R],
  ['mirandes', 'Мірандес', 'МІР', 44, R, K],
  ['cultural-leonesa', 'Культураль Леонеса', 'КУЛ', 42, W, R, 'Леонеса'],
  ['racing-ferrol', 'Расінг Ферроль', 'ФЕР', 40, G, W, 'Ферроль'],
  ['cartagena', 'Картахена', 'КАР', 39, K, W],
  ['ponferradina', 'Понферрадіна', 'ПОН', 38, B, W],
  ['murcia', 'Реал Мурсія', 'МУР', 37, R, W, 'Мурсія'],
  ['gimnastic', 'Хімнастік', 'ХІМ', 38, R, W],
  ['lugo', 'Луго', 'ЛУГ', 34, R, W],
  ['hercules', 'Еркулес', 'ЕРК', 35, B, W],
  ['ibiza', 'Ібіса', 'ІБІ', 36, S, W],
  ['algeciras', 'Альхесірас', 'АЛХ', 32, R, W],
  ['marbella', 'Марбелья', 'МАР', 29, W, B],
  ['barakaldo', 'Баракальдо', 'БРК', 30, Y, K],
  ['unionistas', 'Уніоністас', 'УНІ', 29, W, K],
  ['merida', 'Мерида', 'МЕР', 28, W, K],
  ['arenas', 'Аренас', 'АРЕ', 25, K, R],
  ['tarazona', 'Тарасона', 'ТАР', 26, R, K],
  ['antequera', 'Антекера', 'АНТ', 30, G, W],
];

const DE1: Row[] = [
  ['bayern', 'Баварія', 'БАВ', 91, '#dc052d', W],
  ['dortmund', 'Боруссія Дортмунд', 'БОД', 83, '#fde100', K, 'Боруссія Д'],
  ['leverkusen', 'Баєр Леверкузен', 'БАЄ', 82, R, K, 'Баєр'],
  ['leipzig', 'РБ Лейпциг', 'РБЛ', 81, W, R],
  ['stuttgart', 'Штутгарт', 'ШТУ', 79, W, R],
  ['frankfurt', 'Айнтрахт Франкфурт', 'АЙН', 76, K, W, 'Айнтрахт'],
  ['freiburg', 'Фрайбург', 'ФРА', 74, R, K],
  ['hoffenheim', 'Гоффенгайм', 'ГОФ', 75, B, W],
  ['gladbach', 'Боруссія Менхенгладбах', 'БОМ', 71, W, G, 'Боруссія М'],
  ['mainz', 'Майнц', 'МАЙ', 72, R, W],
  ['werder', 'Вердер', 'ВЕР', 70, G, W],
  ['augsburg', 'Аугсбург', 'АУГ', 69, W, R],
  ['union-berlin', 'Уніон Берлін', 'УНБ', 70, R, Y, 'Уніон'],
  ['koln', 'Кельн', 'КЕЛ', 69, W, R],
  ['hamburg', 'Гамбург', 'ГАМ', 69, W, B],
  ['schalke', 'Шальке', 'ШАЛ', 67, B, W],
  ['elversberg', 'Ельферсберг', 'ЕЛВ', 62, K, W],
  ['paderborn', 'Падерборн', 'ПАД', 62, B, K],
];

const DE2: Row[] = [
  ['wolfsburg', 'Вольфсбург', 'ВОБ', 69, '#65b32e', W],
  ['st-pauli', 'Санкт-Паулі', 'СПА', 66, C, W],
  ['heidenheim', 'Гайденгайм', 'ГАЙ', 64, R, B],
  ['hertha', 'Герта', 'ГЕР', 61, B, W],
  ['hannover', 'Ганновер 96', 'ГАН', 59, R, K, 'Ганновер'],
  ['kaiserslautern', 'Кайзерслаутерн', 'КАЙ', 56, R, W],
  ['darmstadt', 'Дармштадт', 'ДАР', 56, B, W],
  ['nurnberg', 'Нюрнберг', 'НЮР', 54, C, W],
  ['karlsruhe', 'Карлсруе', 'КСР', 53, B, W],
  ['bochum', 'Бохум', 'БОХ', 57, B, W],
  ['kiel', 'Гольштайн Кіль', 'КІЛ', 55, B, R, 'Кіль'],
  ['magdeburg', 'Магдебург', 'МАГ', 52, B, W],
  ['furth', 'Гройтер Фюрт', 'ФЮР', 51, W, G, 'Фюрт'],
  ['braunschweig', 'Айнтрахт Брауншвейг', 'БРА', 49, Y, B, 'Брауншвейг'],
  ['bielefeld', 'Армінія Білефельд', 'АРБ', 53, B, K, 'Армінія'],
  ['dynamo-dresden', 'Динамо Дрезден', 'ДРЕ', 50, Y, K, 'Дрезден'],
  ['cottbus', 'Енергі Котбус', 'КОТ', 47, R, W, 'Котбус'],
  ['osnabruck', 'Оснабрюк', 'ОСН', 46, P, W],
];

const DE3: Row[] = [
  ['fortuna-dusseldorf', 'Фортуна Дюссельдорф', 'ФОД', 50, R, W, 'Фортуна'],
  ['munster', 'Пройсен Мюнстер', 'МЮН', 43, G, W, 'Мюнстер'],
  ['munich-1860', 'Мюнхен 1860', '186', 42, S, W],
  ['rw-essen', 'Рот-Вайс Ессен', 'ЕСС', 40, R, W, 'Ессен'],
  ['saarbrucken', 'Саарбрюккен', 'СААР', 40, B, K],
  ['rostock', 'Ганза Росток', 'РОС', 42, B, W, 'Росток'],
  ['regensburg', 'Ян Регенсбург', 'РЕГ', 39, W, R, 'Регенсбург'],
  ['mannheim', 'Вальдгоф Мангайм', 'МАН', 36, B, K, 'Вальдгоф'],
  ['viktoria-koln', 'Вікторія Кельн', 'ВІК', 36, W, R, 'Вікторія'],
  ['wiesbaden', 'Веен Вісбаден', 'ВІС', 37, R, K, 'Вісбаден'],
  ['ingolstadt', 'Інгольштадт', 'ІНГ', 36, K, R],
  ['aue', 'Ерцгебірге Ауе', 'АУЕ', 34, P, W, 'Ауе'],
  ['duisburg', 'Дуйсбург', 'ДУЙ', 39, B, W],
  ['aachen', 'Алеманія Аахен', 'ААХ', 36, Y, K, 'Аахен'],
  ['ulm', 'Ульм', 'УЛЬ', 35, K, W],
  ['verl', 'Ферль', 'ФЕР', 35, K, W],
  ['sandhausen', 'Зандгаузен', 'ЗАН', 29, K, W],
  ['offenbach', 'Кікерс Оффенбах', 'ОФФ', 27, R, W, 'Оффенбах'],
  ['lok-leipzig', 'Локомотив Лейпциг', 'ЛОК', 28, B, Y, 'Локомотив'],
  ['chemnitz', 'Хемніцер', 'ХЕМ', 26, S, W],
  ['jena', 'Карл Цейсс Єна', 'ЄНА', 27, B, Y, 'Єна'],
  ['erfurt', 'Рот-Вайс Ерфурт', 'ЕРФ', 27, R, W, 'Ерфурт'],
  ['bfc-dynamo', 'БФК Динамо', 'БФК', 24, C, W],
  ['wurzburg', 'Вюрцбург Кікерс', 'ВЮР', 25, R, W, 'Вюрцбург'],
  ['stuttgart-kickers', 'Штутгарт Кікерс', 'ШТК', 25, B, W, 'Кікерс Шт.'],
  ['unterhaching', 'Унтергахінг', 'УНТ', 26, R, B],
  ['lubeck', 'Фенікс Любек', 'ЛЮБ', 20, G, W, 'Любек'],
  ['greifswald', 'Грайфсвальд', 'ГРФ', 22, B, W],
];

const IT1: Row[] = [
  ['inter', 'Інтер', 'ІНТ', 88, '#0068a8', K],
  ['napoli', 'Наполі', 'НАП', 84, '#12a0d7', W],
  ['milan', 'Мілан', 'МІЛ', 82, R, K],
  ['juventus', 'Ювентус', 'ЮВЕ', 82, W, K],
  ['roma', 'Рома', 'РОМ', 80, '#8e1f2f', '#f0bc42'],
  ['atalanta', 'Аталанта', 'АТА', 79, B, K],
  ['como', 'Комо', 'КОМ', 78, B, W],
  ['lazio', 'Лаціо', 'ЛАЦ', 76, '#87d8f7', W],
  ['bologna', 'Болонья', 'БОЛ', 76, '#1a2f48', R],
  ['fiorentina', 'Фіорентіна', 'ФІО', 75, '#482e92', W],
  ['torino', 'Торіно', 'ТОР', 71, C, W],
  ['udinese', 'Удінезе', 'УДІ', 70, K, W],
  ['genoa', 'Дженоа', 'ДЖЕ', 70, '#a6192e', N],
  ['sassuolo', 'Сассуоло', 'САС', 70, G, K],
  ['parma', 'Парма', 'ПАР', 68, Y, B],
  ['cagliari', 'Кальярі', 'КАЛ', 68, '#a6192e', N],
  ['lecce', 'Лечче', 'ЛЕЧ', 66, Y, R],
  ['monza', 'Монца', 'МОН', 65, R, W],
  ['venezia', 'Венеція', 'ВЕН', 65, O, G],
  ['frosinone', 'Фрозіноне', 'ФРО', 63, Y, B],
];

const IT2: Row[] = [
  ['cremonese', 'Кремонезе', 'КРЕ', 62, '#a6192e', '#8a8d8f'],
  ['verona', 'Верона', 'ВЕР', 61, '#003399', Y],
  ['pisa', 'Піза', 'ПІЗ', 60, K, B],
  ['palermo', 'Палермо', 'ПАЛ', 61, '#f4a6c1', K],
  ['sampdoria', 'Сампдорія', 'САМ', 55, B, W],
  ['empoli', 'Емполі', 'ЕМП', 56, B, W],
  ['cesena', 'Чезена', 'ЧЕЗ', 52, W, K],
  ['catanzaro', 'Катандзаро', 'КАТ', 52, Y, R],
  ['modena', 'Модена', 'МОД', 53, Y, B],
  ['padova', 'Падова', 'ПАД', 48, W, R],
  ['juve-stabia', 'Юве Стабія', 'ЮСТ', 47, Y, B],
  ['avellino', 'Авелліно', 'АВЕ', 47, G, W],
  ['carrarese', 'Каррарезе', 'КАР', 45, B, Y],
  ['mantova', 'Мантова', 'МАН', 46, R, W],
  ['sudtirol', 'Зюдтіроль', 'ЗЮД', 46, W, R],
  ['entella', 'Віртус Ентелла', 'ЕНТ', 43, S, W, 'Ентелла'],
  ['arezzo', 'Ареццо', 'АРЦ', 43, C, W],
  ['ascoli', 'Асколі', 'АСК', 44, W, K],
  ['benevento', 'Беневенто', 'БЕН', 46, Y, R],
  ['vicenza', 'Віченца', 'ВІЧ', 46, R, W],
];

const IT3: Row[] = [
  ['bari', 'Барі', 'БАР', 46, W, R],
  ['spezia', 'Спеція', 'СПЕ', 46, W, K],
  ['salernitana', 'Салернітана', 'САЛ', 43, C, W],
  ['pescara', 'Пескара', 'ПЕС', 42, S, W],
];

const FR1: Row[] = [
  ['psg', 'Парі Сен-Жермен', 'ПСЖ', 91, '#004170', '#da291c', 'ПСЖ'],
  ['marseille', 'Марсель', 'МАР', 79, W, S],
  ['monaco', 'Монако', 'МОН', 79, R, W],
  ['lille', 'Лілль', 'ЛІЛ', 77, R, N],
  ['lyon', 'Ліон', 'ЛІО', 77, W, B],
  ['lens', 'Ланс', 'ЛАН', 78, Y, R],
  ['nice', 'Ніцца', 'НІЦ', 72, R, K],
  ['rennes', 'Ренн', 'РЕН', 75, R, K],
  ['strasbourg', 'Страсбур', 'СТР', 75, B, W],
  ['brest', 'Брест', 'БРЕ', 70, R, W],
  ['toulouse', 'Тулуза', 'ТУЛ', 70, P, W],
  ['paris-fc', 'Париж', 'ПФК', 70, N, S],
  ['auxerre', 'Осер', 'ОСЕ', 66, W, B],
  ['angers', 'Анже', 'АНЖ', 65, K, W],
  ['lorient', 'Лор’ян', 'ЛОР', 67, O, K],
  ['le-havre', 'Гавр', 'ГАВ', 65, S, N],
  ['troyes', 'Труа', 'ТРУ', 63, B, W],
  ['le-mans', 'Ле-Ман', 'ЛЕМ', 60, R, Y],
];

const FR2: Row[] = [
  ['nantes', 'Нант', 'НАН', 63, Y, G],
  ['metz', 'Мец', 'МЕЦ', 60, C, W],
  ['saint-etienne', 'Сент-Етьєн', 'СЕТ', 62, G, W],
  ['montpellier', 'Монпельє', 'МПЛ', 57, N, O],
  ['reims', 'Реймс', 'РЕЙ', 59, R, W],
  ['red-star', 'Ред Стар', 'РЕД', 50, G, W],
  ['guingamp', 'Генгам', 'ГЕН', 50, R, K],
  ['dunkerque', 'Дюнкерк', 'ДЮН', 49, B, W],
  ['annecy', 'Аннесі', 'АНН', 47, R, W],
  ['laval', 'Лаваль', 'ЛАВ', 46, O, K],
  ['grenoble', 'Гренобль', 'ГРЕ', 46, B, W],
  ['pau', 'По', 'ПО', 45, Y, B],
  ['rodez', 'Родез', 'РОД', 49, R, Y],
  ['clermont', 'Клермон', 'КЛЕ', 46, R, B],
  ['nancy', 'Нансі', 'НСІ', 45, W, R],
  ['boulogne', 'Булонь', 'БУЛ', 42, R, K],
  ['sochaux', 'Сошо', 'СОШ', 45, Y, B],
  ['dijon', 'Діжон', 'ДІЖ', 43, R, W],
];

const FR3: Row[] = [
  ['bastia', 'Бастія', 'БАС', 43, B, W],
  ['amiens', 'Ам’єн', 'АМЄ', 41, W, K],
  ['caen', 'Кан', 'КАН', 40, B, R],
  ['ajaccio', 'Аяччо', 'АЯЧ', 36, R, W],
  ['valenciennes', 'Валансьєн', 'ВАС', 34, R, W],
  ['orleans', 'Орлеан', 'ОРЛ', 33, Y, R],
  ['chateauroux', 'Шатору', 'ШАТ', 30, R, B],
  ['versailles', 'Версаль', 'ВРС', 33, B, W],
  ['concarneau', 'Конкарно', 'КОН', 30, B, R],
  ['rouen', 'Руан', 'РУА', 34, R, W],
  ['niort', 'Ньйор', 'НЬО', 27, B, W],
  ['quevilly', 'Кевії Руан', 'КЕВ', 31, Y, K, 'Кевії'],
  ['cholet', 'Шоле', 'ШОЛ', 26, R, W],
  ['bourg', 'Бург-Перонна', 'БУП', 28, B, W, 'Бург'],
  ['villefranche', 'Вільфранш', 'ВФР', 27, B, W],
  ['bergerac', 'Бержерак', 'БЕР', 20, P, W],
  ['les-herbiers', 'Лез-Ербʼє', 'ЛЕЗ', 19, R, K],
  ['chambly', 'Шамблі', 'ШАМ', 19, B, W],
  ['granville', 'Гранвіль', 'ГРВ', 18, B, W],
  ['sete', 'Сет', 'СЕТ', 18, G, W],
];

const DIVISIONS: Record<string, [country: string, rows: Row[]]> = {
  es1: ['spain', ES1],
  es2: ['spain', ES2],
  es3: ['spain', ES3],
  de1: ['germany', DE1],
  de2: ['germany', DE2],
  de3: ['germany', DE3],
  it1: ['italy', IT1],
  it2: ['italy', IT2],
  it3: ['italy', IT3],
  fr1: ['france', FR1],
  fr2: ['france', FR2],
  fr3: ['france', FR3],
};

export const europeTeams: Team[] = Object.entries(DIVISIONS).flatMap(([division, [country, rows]]) =>
  rows.map(([id, name, code, strength, primary, secondary, short]) => ({
    id,
    name,
    short,
    code: code.slice(0, 3),
    strength,
    colors: [primary, secondary] as [string, string],
    country,
    division,
  })),
);

const zone = (id: Zone['id'], from: number, to: number, label: string): Zone => ({ id, from, to, label });
const EUROPE = [zone('europe', 5, 5, 'Ліга Європи'), zone('conference', 6, 6, 'Ліга конференцій')];
const TOP_FOUR = zone('champions', 1, 4, 'Ліга чемпіонів');
const PLAYOFF_18 = [zone('playoff', 16, 16, 'Перехідні матчі'), zone('relegation', 17, 18, 'Виліт')];

const league = (id: string, name: string, country: string, rows: Row[], tiebreak: League['tiebreak'], zones: Zone[]): League => ({
  id,
  name,
  country,
  startYear: 2026,
  teamIds: rows.map((r) => r[0]),
  tiebreak,
  zones,
});

export const europeLeagues: League[] = [
  league('esp-laliga', 'Ла Ліга', 'Іспанія', ES1, 'h2h', [TOP_FOUR, ...EUROPE, zone('relegation', 18, 20, 'Виліт')]),
  league('ger-bundesliga', 'Бундесліга', 'Німеччина', DE1, 'goals', [TOP_FOUR, ...EUROPE, ...PLAYOFF_18]),
  league('ita-seriea', 'Серія А', 'Італія', IT1, 'h2h', [TOP_FOUR, ...EUROPE, zone('relegation', 18, 20, 'Виліт')]),
  league('fra-ligue1', 'Ліга 1', 'Франція', FR1, 'goals', [
    zone('champions', 1, 3, 'Ліга чемпіонів'),
    zone('qualification', 4, 4, 'Кваліфікація ЛЧ'),
    ...EUROPE,
    ...PLAYOFF_18,
  ]),
];
