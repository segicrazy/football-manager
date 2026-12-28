// Португалія, Нідерланди, Бельгія, Туреччина, Чехія сезону 2026/27 та українська Перша ліга.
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

const PT1: Row[] = [
  ['porto', 'Порту', 'ПОР', 84, B, W],
  ['sporting', 'Спортінг', 'СПО', 84, G, W],
  ['benfica', 'Бенфіка', 'БЕН', 83, R, W],
  ['braga', 'Брага', 'БРГ', 76, R, W],
  ['vitoria-guimaraes', 'Віторія Гімарайнш', 'ВІГ', 68, W, K, 'Віторія'],
  ['famalicao', 'Фамалікан', 'ФАМ', 66, B, W],
  ['gil-vicente', 'Жіл Вісенте', 'ЖІЛ', 63, R, B],
  ['moreirense', 'Морейренсе', 'МОР', 60, G, W],
  ['estoril', 'Ешторіл', 'ЕШТ', 60, Y, B],
  ['rio-ave', 'Ріу Аве', 'РІА', 59, G, W],
  ['santa-clara', 'Санта-Клара', 'СКЛ', 60, R, W],
  ['arouca', 'Арока', 'АРО', 58, Y, B],
  ['casa-pia', 'Каза Піа', 'КПА', 57, K, W],
  ['estrela', 'Ештрела Амадора', 'ЕАМ', 56, R, G, 'Ештрела'],
  ['nacional', 'Насьонал', 'НАС', 56, K, W],
  ['alverca', 'Алверка', 'АЛВ', 55, R, B],
  ['maritimo', 'Марітіму', 'МРТ', 57, G, R],
  ['academico-viseu', 'Академіку Візеу', 'АКВ', 52, K, W, 'Академіку'],
];

const PT2: Row[] = [
  ['tondela', 'Тондела', 'ТОН', 51, G, Y],
  ['avs', 'АВС', 'АВС', 50, R, W],
  ['torreense', 'Торреенсе', 'ТРЕ', 52, B, R],
  ['chaves', 'Шавеш', 'ШАВ', 50, B, R],
  ['farense', 'Фаренсе', 'ФАР', 49, W, K],
  ['vizela', 'Візела', 'ВІЗ', 48, B, W],
  ['portimonense', 'Портімоненсе', 'ПМН', 48, K, W],
  ['uniao-leiria', 'Уніан Лейрія', 'УЛЕ', 47, R, W, 'Лейрія'],
  ['academica', 'Академіка', 'АКА', 46, K, W],
  ['leixoes', 'Лейшойнш', 'ЛЕЙ', 45, R, W],
  ['penafiel', 'Пенафіел', 'ПЕН', 45, R, K],
  ['feirense', 'Фейренсе', 'ФЕЙ', 44, B, W],
  ['felgueiras', 'Фелгейраш', 'ФЕЛ', 42, B, R],
  ['lourosa', 'Лузітанія Лороза', 'ЛУЗ', 41, Y, B, 'Лороза'],
  ['amarante', 'Амаранте', 'АМА', 38, W, K],
  ['benfica-b', 'Бенфіка Б', 'БЕБ', 48, R, W],
  ['porto-b', 'Порту Б', 'ПОБ', 46, B, W],
  ['sporting-b', 'Спортінг Б', 'СПБ', 46, G, W],
];

const NE1: Row[] = [
  ['psv', 'ПСВ', 'ПСВ', 83, R, W],
  ['feyenoord', 'Феєнорд', 'ФЕЄ', 80, R, W],
  ['ajax', 'Аякс', 'АЯК', 78, W, R],
  ['az', 'АЗ Алкмар', 'АЗА', 75, R, W, 'АЗ'],
  ['twente', 'Твенте', 'ТВЕ', 72, R, W],
  ['utrecht', 'Утрехт', 'УТР', 70, R, W],
  ['nec', 'НЕК', 'НЕК', 67, R, G],
  ['heerenveen', 'Геренвен', 'ГЕР', 63, B, W],
  ['go-ahead', 'Гоу Егед Іглз', 'ГАЕ', 62, R, Y, 'Гоу Егед'],
  ['groningen', 'Гронінген', 'ГРО', 62, G, W],
  ['sparta-rotterdam', 'Спарта Роттердам', 'СПР', 60, R, W, 'Спарта'],
  ['fortuna-sittard', 'Фортуна Сіттард', 'ФОС', 57, Y, G, 'Фортуна С.'],
  ['pec-zwolle', 'ПЕК Зволле', 'ЗВО', 56, B, W, 'Зволле'],
  ['excelsior', 'Ексельсіор', 'ЕКС', 54, R, K],
  ['telstar', 'Телстар', 'ТЕЛ', 52, W, K],
  ['ado-den-haag', 'АДО Ден Гаг', 'АДО', 55, G, Y, 'АДО'],
  ['cambuur', 'Камбюр', 'КАМ', 54, Y, B],
  ['willem-ii', 'Віллем II', 'ВІЛ', 53, R, B],
];

const NE2: Row[] = [
  ['heracles', 'Гераклес', 'ГРК', 52, K, W],
  ['nac-breda', 'НАК Бреда', 'НАК', 52, Y, K, 'НАК'],
  ['volendam', 'Волендам', 'ВОЛ', 50, O, K],
  ['almere', 'Алмере Сіті', 'АЛМ', 48, R, K, 'Алмере'],
  ['rkc', 'РКК Валвейк', 'РКК', 47, Y, B, 'Валвейк'],
  ['de-graafschap', 'Де Графсхап', 'ДГР', 45, B, W],
  ['vitesse', 'Вітесс', 'ВІТ', 44, Y, K],
  ['roda', 'Рода', 'РОД', 44, Y, K],
  ['emmen', 'Еммен', 'ЕМН', 43, R, W],
  ['dordrecht', 'Дордрехт', 'ДОР', 43, R, W],
  ['den-bosch', 'Ден Босх', 'ДБО', 41, B, W],
  ['vvv-venlo', 'ВВВ Венло', 'ВВВ', 40, Y, K],
  ['helmond', 'Гелмонд Спорт', 'ГЕЛ', 39, R, K, 'Гелмонд'],
  ['mvv', 'МВВ Маастрихт', 'МВВ', 37, R, W, 'МВВ'],
  ['fc-eindhoven', 'Ейндговен', 'ЕЙН', 39, B, W],
  ['top-oss', 'ТОП Осс', 'ТОП', 35, R, W],
  ['jong-ajax', 'Йонг Аякс', 'ЙАЯ', 46, W, R],
  ['jong-az', 'Йонг АЗ', 'ЙАЗ', 42, R, W],
  ['jong-psv', 'Йонг ПСВ', 'ЙПС', 42, R, W],
  ['jong-utrecht', 'Йонг Утрехт', 'ЙУТ', 36, R, W],
];

const BE1: Row[] = [
  ['club-brugge', 'Брюгге', 'БРЮ', 78, B, K],
  ['union-sg', 'Юніон Сен-Жілуаз', 'ЮСЖ', 76, Y, B, 'Юніон'],
  ['anderlecht', 'Андерлехт', 'АНД', 72, P, W],
  ['genk', 'Генк', 'ГЕН', 72, B, W],
  ['gent', 'Гент', 'ГНТ', 69, B, W],
  ['antwerp', 'Антверпен', 'АНТ', 68, R, W],
  ['standard', 'Стандард', 'СТД', 65, R, W],
  ['sint-truiden', 'Сінт-Трюйден', 'СТР', 64, Y, B],
  ['mechelen', 'Мехелен', 'МЕХ', 63, Y, R],
  ['charleroi', 'Шарлеруа', 'ШАР', 63, K, W],
  ['westerlo', 'Вестерло', 'ВЕС', 61, Y, B],
  ['cercle-brugge', 'Серкль Брюгге', 'СЕР', 60, G, K, 'Серкль'],
  ['oh-leuven', 'Ауд-Геверле Левен', 'ЛЕВ', 59, W, R, 'Левен'],
  ['zulte-waregem', 'Зюлте-Варегем', 'ЗЮЛ', 57, R, G, 'Зюлте'],
  ['la-louviere', 'Ла-Лув’єр', 'ЛУВ', 56, G, W],
  ['beveren', 'Беверен', 'БЕВ', 52, Y, P],
  ['kortrijk', 'Кортрейк', 'КОР', 52, R, W],
  ['lommel', 'Ломмел', 'ЛОМ', 51, G, W],
];

const BE2: Row[] = [
  ['dender', 'Дендер', 'ДЕН', 48, B, W],
  ['beerschot', 'Беєрсхот', 'БЕР', 47, P, W],
  ['eupen', 'Ейпен', 'ЕЙП', 45, K, W],
  ['lierse', 'Лірсе', 'ЛІР', 42, Y, K],
  ['lokeren', 'Локерен', 'ЛОК', 42, W, K],
  ['patro-eisden', 'Патро Ейсден', 'ПАТ', 43, P, W],
  ['rfc-liege', 'РФК Льєж', 'ЛЬЄ', 39, R, B, 'Льєж'],
  ['seraing', 'Серен', 'СРН', 36, R, K],
  ['francs-borains', 'Фран Боран', 'ФРБ', 35, G, W],
  ['virton', 'Віртон', 'ВРТ', 34, G, W],
  ['hasselt', 'Гасселт', 'ГАС', 36, G, W],
  ['club-nxt', 'Клаб NXT', 'NXT', 38, B, K],
  ['jong-genk', 'Йонг Генк', 'ЙГН', 36, B, W],
  ['jong-gent', 'Йонг Гент', 'ЙГТ', 34, B, W],
  ['rsca-futures', 'Андерлехт Ф’ючерс', 'РСФ', 37, P, W, 'Ф’ючерс'],
];

const TR1: Row[] = [
  ['galatasaray', 'Галатасарай', 'ГАЛ', 82, R, Y],
  ['fenerbahce', 'Фенербахче', 'ФЕН', 80, Y, N],
  ['besiktas', 'Бешикташ', 'БЕШ', 75, K, W],
  ['trabzonspor', 'Трабзонспор', 'ТРА', 73, C, S],
  ['basaksehir', 'Башакшехір', 'БАШ', 66, O, N],
  ['samsunspor', 'Самсунспор', 'САМ', 64, R, W],
  ['goztepe', 'Гезтепе', 'ГЕЗ', 62, Y, R],
  ['konyaspor', 'Коньяспор', 'КОН', 58, G, W],
  ['rizespor', 'Різеспор', 'РІЗ', 58, G, B],
  ['kasimpasa', 'Касимпаша', 'КАС', 56, N, W],
  ['alanyaspor', 'Аланьяспор', 'АЛА', 57, O, G],
  ['gaziantep', 'Газіантеп', 'ГАЗ', 57, R, K],
  ['kocaelispor', 'Коджаеліспор', 'КОД', 56, G, K, 'Коджаелі'],
  ['genclerbirligi', 'Генчлербірлігі', 'ГНЧ', 54, R, K, 'Генчлер'],
  ['eyupspor', 'Еюпспор', 'ЕЮП', 55, P, Y],
  ['erzurumspor', 'Ерзурумспор', 'ЕРЗ', 51, B, W, 'Ерзурум'],
  ['amedspor', 'Амедспор', 'АМД', 52, G, R],
  ['corum', 'Чорум', 'ЧОР', 50, R, K],
];

const TR2: Row[] = [
  ['antalyaspor', 'Антальяспор', 'АНТ', 52, R, W],
  ['kayserispor', 'Кайсеріспор', 'КАЙ', 51, Y, R],
  ['karagumruk', 'Фатіх Карагюмрюк', 'КРГ', 49, R, K, 'Карагюмрюк'],
  ['bodrum', 'Бодрум', 'БОД', 47, G, W],
  ['sivasspor', 'Сівасспор', 'СІВ', 46, R, W],
  ['bursaspor', 'Бурсаспор', 'БУР', 45, G, W],
  ['bandirmaspor', 'Бандирмаспор', 'БАН', 43, C, W],
  ['erokspor', 'Есенлер Ерокспор', 'ЕРО', 44, G, Y, 'Ерокспор'],
  ['istanbulspor', 'Істанбулспор', 'ІСТ', 41, Y, K],
  ['pendikspor', 'Пендікспор', 'ПДК', 42, R, W],
  ['keciorengucu', 'Кечіоренгюджю', 'КЕЧ', 41, P, W, 'Кечіорен'],
  ['boluspor', 'Болуспор', 'БОЛ', 40, R, W],
  ['umraniyespor', 'Умраніє', 'УМР', 39, R, W],
  ['manisa', 'Маніса', 'МАН', 40, K, W],
  ['sariyer', 'Сарийєр', 'СРЙ', 38, B, W],
  ['igdir', 'Игдир', 'ИГД', 40, G, W],
  ['vanspor', 'Ванспор', 'ВАН', 37, R, K],
  ['batman', 'Батман Петролспор', 'БАТ', 34, R, W, 'Батман'],
  ['mardin', 'Мардін 1969', 'МРД', 33, R, B, 'Мардін'],
  ['muglaspor', 'Мугласпор', 'МУГ', 33, G, W],
];

const CZ1: Row[] = [
  ['slavia-praha', 'Славія Прага', 'СЛП', 78, R, W, 'Славія'],
  ['sparta-praha', 'Спарта Прага', 'СПП', 76, C, W, 'Спарта'],
  ['viktoria-plzen', 'Вікторія Пльзень', 'ПЛЗ', 73, R, B, 'Вікторія'],
  ['banik-ostrava', 'Банік Острава', 'БАН', 62, B, W, 'Банік'],
  ['jablonec', 'Яблонець', 'ЯБЛ', 61, G, W],
  ['sigma-olomouc', 'Сігма Оломоуц', 'СІГ', 60, B, W, 'Сігма'],
  ['slovan-liberec', 'Слован Ліберець', 'ЛІБ', 61, B, W, 'Слован'],
  ['hradec-kralove', 'Градець-Кралове', 'ГРК', 58, K, W, 'Градець'],
  ['bohemians', 'Богеміанс 1905', 'БОГ', 54, G, W, 'Богеміанс'],
  ['mlada-boleslav', 'Млада Болеслав', 'МЛБ', 54, B, W, 'Болеслав'],
  ['teplice', 'Тепліце', 'ТЕП', 52, Y, B],
  ['slovacko', 'Словацко', 'СЛВ', 53, B, W],
  ['pardubice', 'Пардубіце', 'ПАР', 50, R, W],
  ['zlin', 'Злін', 'ЗЛН', 49, Y, B],
  ['zbrojovka', 'Зброєвка Брно', 'БРН', 50, R, W, 'Зброєвка'],
  ['artis-brno', 'Артіс Брно', 'АРТ', 47, P, W, 'Артіс'],
];

const CZ2: Row[] = [
  ['karvina', 'Карвіна', 'КРВ', 50, G, W],
  ['dukla', 'Дукла Прага', 'ДУК', 48, C, Y, 'Дукла'],
  ['opava', 'Опава', 'ОПА', 40, Y, B],
  ['vysocina-jihlava', 'Височина Їглава', 'ЇГЛ', 42, R, W, 'Їглава'],
  ['taborsko', 'Таборсько', 'ТАБ', 41, R, B],
  ['pribram', 'Пршибрам', 'ПРШ', 38, R, W],
  ['viktoria-zizkov', 'Вікторія Жижков', 'ЖИЖ', 38, R, W, 'Жижков'],
  ['prostejov', 'Простейов', 'ПРО', 35, B, W],
  ['vlasim', 'Влашим', 'ВЛА', 34, B, Y],
  ['usti', 'Усті-над-Лабем', 'УСТ', 36, B, W, 'Усті'],
  ['kromeriz', 'Кромержиж', 'КРО', 34, G, W],
  ['ceska-lipa', 'Арсенал Чеська Липа', 'ЛИП', 32, R, W, 'Чеська Липа'],
  ['kladno', 'Кладно', 'КЛД', 31, B, W],
  ['trinec', 'Тршинець', 'ТРШ', 33, R, W],
  ['banik-ostrava-b', 'Банік Острава Б', 'ББ', 36, B, W, 'Банік Б'],
  ['slavia-praha-b', 'Славія Прага Б', 'СПБ', 40, R, W, 'Славія Б'],
];

const UK2: Row[] = [
  ['oleksandriya', 'Олександрія', 'ОЛЕ', 54, Y, G],
  ['sc-poltava', 'СК Полтава', 'ПОЛ', 46, G, W, 'Полтава'],
  ['metalist', 'Металіст Харків', 'МЕТ', 45, Y, B, 'Металіст'],
  ['inhulets', 'Інгулець', 'ІНГ', 46, Y, R],
  ['ahrobiznes', 'Агробізнес', 'АГР', 43, G, W],
  ['nyva-ternopil', 'Нива Тернопіль', 'НИВ', 40, G, Y, 'Нива'],
  ['prykarpattia', 'Прикарпаття', 'ПРК', 41, R, W],
  ['viktoriia-sumy', 'Вікторія Суми', 'ВІС', 39, Y, B, 'Вікторія'],
  ['probiy', 'Пробій', 'ПРБ', 38, R, K],
  ['chernihiv', 'Чернігів', 'ЧРН', 34, Y, K],
  ['feniks-mariupol', 'Фенікс-Маріуполь', 'ФНМ', 35, R, W, 'Фенікс'],
  ['kulykiv', 'Куликів-Білка', 'КУЛ', 33, B, Y, 'Куликів'],
  ['lokomotyv-kyiv', 'Локомотив Київ', 'ЛОК', 34, G, W, 'Локомотив'],
  ['kolos-2', 'Колос-2', 'КЛ2', 32, K, W],
  ['polissya-2', 'Полісся-2', 'ПЛ2', 33, G, Y],
];

/** Дублі та молодіжні команди: у вищий дивізіон не підвищуються й у кубках не грають. */
const RESERVES = new Set([
  'benfica-b', 'porto-b', 'sporting-b', 'jong-ajax', 'jong-az', 'jong-psv', 'jong-utrecht',
  'club-nxt', 'jong-genk', 'jong-gent', 'rsca-futures', 'banik-ostrava-b', 'slavia-praha-b', 'kolos-2', 'polissya-2',
]);

const DIVISIONS: Record<string, [country: string, rows: Row[]]> = {
  pt1: ['portugal', PT1],
  pt2: ['portugal', PT2],
  ne1: ['netherlands', NE1],
  ne2: ['netherlands', NE2],
  be1: ['belgium', BE1],
  be2: ['belgium', BE2],
  tr1: ['turkey', TR1],
  tr2: ['turkey', TR2],
  cz1: ['czechia', CZ1],
  cz2: ['czechia', CZ2],
  uk2: ['ukraine', UK2],
};

export const europe2Teams: Team[] = Object.entries(DIVISIONS).flatMap(([division, [country, rows]]) =>
  rows.map(([id, name, code, strength, primary, secondary, short]) => ({
    id,
    name,
    short,
    code: code.slice(0, 3),
    strength,
    colors: [primary, secondary] as [string, string],
    country,
    division,
    ...(RESERVES.has(id) && { reserve: true }),
  })),
);

const zone = (id: Zone['id'], from: number, to: number, label: string): Zone => ({ id, from, to, label });
const playoff = (from: number, to = from) => zone('playoff', from, to, 'Перехідні матчі');
const relegation = (from: number, to: number) => zone('relegation', from, to, 'Виліт');
const champions = (to: number) => zone('champions', 1, to, 'Ліга чемпіонів');
const qualification = (at: number) => zone('qualification', at, at, 'Кваліфікація ЛЧ');
const europe = (at: number) => zone('europe', at, at, 'Ліга Європи');
const conference = (at: number) => zone('conference', at, at, 'Ліга конференцій');

const league = (id: string, name: string, country: string, rows: Row[], tiebreak: League['tiebreak'], zones: Zone[]): League => ({
  id,
  name,
  country,
  startYear: 2026,
  teamIds: rows.map((r) => r[0]),
  tiebreak,
  zones,
});

export const europe2Leagues: League[] = [
  league('por-primeira', 'Прімейра-ліга', 'Португалія', PT1, 'h2h', [
    champions(2), qualification(3), europe(4), conference(5), playoff(16), relegation(17, 18),
  ]),
  league('ned-eredivisie', 'Ередивізі', 'Нідерланди', NE1, 'goals', [
    champions(1), qualification(2), europe(3), conference(4), playoff(16), relegation(17, 18),
  ]),
  league('bel-pro', 'Про-ліга', 'Бельгія', BE1, 'goals', [
    champions(1), qualification(2), europe(3), conference(4), relegation(17, 18),
  ]),
  league('tur-super', 'Суперліга', 'Туреччина', TR1, 'h2h', [
    champions(1), qualification(2), europe(3), conference(4), relegation(16, 18),
  ]),
  league('cze-first', 'Перша ліга Чехії', 'Чехія', CZ1, 'h2h', [
    champions(1), qualification(2), europe(3), conference(4), playoff(14, 15), relegation(16, 16),
  ]),
];
