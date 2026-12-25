// Англійські клуби сезону 2026/27: АПЛ, Чемпіоншип, Ліга 1, Ліга 2 та клуби поза лігами (для Кубка).
// Рядок: [id, назва, абревіатура, сила 1..100, основний колір, другий колір, коротка назва?]
import type { Team } from '../../domain/types';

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

const PREMIER: Row[] = [
  ['arsenal', 'Арсенал', 'АРС', 90, R, W],
  ['man-city', 'Манчестер Сіті', 'МСІ', 89, S, W, 'Ман Сіті'],
  ['liverpool', 'Ліверпуль', 'ЛІВ', 87, R, '#00b2a9'],
  ['chelsea', 'Челсі', 'ЧЕЛ', 83, '#034694', W],
  ['man-united', 'Манчестер Юнайтед', 'МЮН', 82, R, K, 'Ман Юнайтед'],
  ['aston-villa', 'Астон Вілла', 'АСТ', 81, C, S],
  ['newcastle', 'Ньюкасл', 'НЬЮ', 80, K, W],
  ['tottenham', 'Тоттенгем', 'ТОТ', 79, W, N],
  ['brighton', 'Брайтон', 'БРА', 77, B, W],
  ['bournemouth', 'Борнмут', 'БОР', 76, R, K],
  ['nottingham', 'Ноттінгем Форест', 'НОТ', 75, R, W, 'Ноттм Форест'],
  ['crystal-palace', 'Крістал Пелас', 'КРП', 75, '#1b458f', R],
  ['brentford', 'Брентфорд', 'БРЕ', 74, R, W],
  ['everton', 'Евертон', 'ЕВЕ', 74, B, W],
  ['fulham', 'Фулгем', 'ФУЛ', 73, W, K],
  ['leeds', 'Лідс', 'ЛІД', 72, W, '#1d428a'],
  ['sunderland', 'Сандерленд', 'САН', 72, R, W],
  ['coventry', 'Ковентрі', 'КОВ', 68, S, N],
  ['ipswich', 'Іпсвіч', 'ІПС', 68, B, W],
  ['hull', 'Галл Сіті', 'ГАЛ', 65, O, K],
];

const CHAMPIONSHIP: Row[] = [
  ['west-ham', 'Вест Гем', 'ВГЕ', 70, C, S],
  ['wolves', 'Вулвергемптон', 'ВУЛ', 68, '#fdb913', K, 'Вулвз'],
  ['burnley', 'Бернлі', 'БЕР', 66, C, S],
  ['southampton', 'Саутгемптон', 'САУ', 66, R, W, 'Саутгемптон'],
  ['middlesbrough', 'Мідлсбро', 'МІД', 65, R, W],
  ['sheffield-united', 'Шеффілд Юнайтед', 'ШЮН', 64, R, K, 'Шеффілд Юн.'],
  ['norwich', 'Норвіч', 'НОР', 62, Y, G],
  ['millwall', 'Міллволл', 'МІЛ', 62, '#001d5e', W],
  ['wrexham', 'Рексем', 'РЕК', 61, R, W],
  ['birmingham', 'Бірмінгем', 'БІР', 61, '#0000ff', W],
  ['bristol-city', 'Бристоль Сіті', 'БРС', 59, R, W],
  ['watford', 'Вотфорд', 'ВОТ', 59, Y, K],
  ['stoke', 'Сток Сіті', 'СТК', 59, R, W],
  ['swansea', 'Свонсі', 'СВО', 58, W, K],
  ['west-brom', 'Вест Бромвіч', 'ВБА', 58, N, W, 'Вест Бром'],
  ['derby', 'Дербі', 'ДЕР', 58, W, K],
  ['blackburn', 'Блекберн', 'БЛБ', 58, B, W],
  ['qpr', 'КПР', 'КПР', 57, B, W],
  ['preston', 'Престон', 'ПРЕ', 56, W, N],
  ['portsmouth', 'Портсмут', 'ПОР', 56, B, W],
  ['charlton', 'Чарльтон', 'ЧАР', 55, R, W],
  ['cardiff', 'Кардіфф', 'КАР', 55, '#0070b5', W],
  ['bolton', 'Болтон', 'БОЛ', 54, W, N],
  ['lincoln', 'Лінкольн', 'ЛІН', 54, R, W],
];

const LEAGUE_ONE: Row[] = [
  ['leicester', 'Лестер', 'ЛЕС', 58, '#003090', W],
  ['oxford', 'Оксфорд Юнайтед', 'ОКС', 52, Y, N, 'Оксфорд'],
  ['sheffield-wednesday', 'Шеффілд Венсдей', 'ШВД', 50, B, W, 'Шеффілд Вен.'],
  ['luton', 'Лутон', 'ЛУТ', 52, O, N],
  ['plymouth', 'Плімут', 'ПЛІ', 49, G, W],
  ['huddersfield', 'Гаддерсфілд', 'ГАД', 50, B, W],
  ['reading', 'Редінг', 'РЕД', 47, B, W],
  ['stockport', 'Стокпорт', 'СТП', 50, B, W],
  ['bradford', 'Бредфорд', 'БРД', 49, C, Y],
  ['blackpool', 'Блекпул', 'БЛП', 46, O, W],
  ['barnsley', 'Барнслі', 'БАР', 46, R, W],
  ['wigan', 'Віган', 'ВІГ', 45, B, W],
  ['wycombe', 'Віком', 'ВІК', 47, '#5ab1e0', N],
  ['peterborough', 'Пітерборо', 'ПІТ', 45, B, W],
  ['stevenage', 'Стівенідж', 'СТІ', 46, W, R],
  ['leyton-orient', 'Лейтон Орієнт', 'ЛЕЙ', 44, R, W],
  ['doncaster', 'Донкастер', 'ДОН', 43, R, W],
  ['mk-dons', 'МК Донс', 'МКД', 44, W, K],
  ['notts-county', 'Ноттс Каунті', 'НКА', 44, K, W],
  ['cambridge', 'Кембридж', 'КЕМ', 43, Y, K],
  ['bromley', 'Бромлі', 'БРМ', 42, W, K],
  ['mansfield', 'Менсфілд', 'МЕН', 43, Y, B],
  ['wimbledon', 'Вімблдон', 'ВІМ', 42, B, Y],
  ['burton', 'Бертон', 'БЕТ', 40, Y, K],
];

const LEAGUE_TWO: Row[] = [
  ['rotherham', 'Ротергем', 'РОТ', 40, R, W],
  ['port-vale', 'Порт Вейл', 'ПВЕ', 39, W, K],
  ['exeter', 'Ексетер', 'ЕКС', 40, R, W],
  ['northampton', 'Нортгемптон', 'НРГ', 38, C, W],
  ['chesterfield', 'Честерфілд', 'ЧСФ', 39, B, W],
  ['salford', 'Салфорд', 'САЛ', 39, R, W],
  ['swindon', 'Свіндон', 'СВІ', 37, R, W],
  ['walsall', 'Волсолл', 'ВОЛ', 37, R, K],
  ['barnet', 'Барнет', 'БРН', 35, O, K],
  ['grimsby', 'Грімсбі', 'ГРІ', 37, K, W],
  ['colchester', 'Колчестер', 'КОЛ', 35, B, W],
  ['gillingham', 'Джиллінгем', 'ДЖИ', 35, B, W],
  ['bristol-rovers', 'Бристоль Роверс', 'БРВ', 35, B, W, 'Бристоль Р.'],
  ['oldham', 'Олдем', 'ОЛД', 35, B, W],
  ['shrewsbury', 'Шрусбері', 'ШРУ', 33, B, Y],
  ['crewe', 'Кру', 'КРУ', 35, R, W],
  ['fleetwood', 'Флітвуд', 'ФЛІ', 34, R, W],
  ['tranmere', 'Транмер', 'ТРА', 32, W, B],
  ['accrington', 'Аккрінгтон', 'АКР', 31, R, W],
  ['cheltenham', 'Челтнем', 'ЧЕТ', 32, R, K],
  ['crawley', 'Кроулі', 'КРО', 31, R, W],
  ['newport', 'Ньюпорт', 'НПТ', 30, Y, K],
  ['york', 'Йорк Сіті', 'ЙОР', 34, R, N],
  ['rochdale', 'Рочдейл', 'РОЧ', 32, B, K],
];

const NON_LEAGUE: Row[] = [
  ['carlisle', 'Карлайл', 'КАЛ', 31, B, W],
  ['harrogate', 'Гаррогейт', 'ГАР', 28, Y, K],
  ['barrow', 'Барроу', 'БРУ', 28, B, W],
  ['morecambe', 'Моркам', 'МОР', 24, R, W],
  ['forest-green', 'Форест Грін', 'ФГР', 29, '#7ac142', K],
  ['boreham-wood', 'Борем Вуд', 'БВУ', 26, W, K],
  ['halifax', 'Галіфакс', 'ГФК', 25, B, W],
  ['scunthorpe', 'Сканторп', 'СКА', 26, C, S],
  ['southend', 'Саутенд', 'СТД', 26, N, W],
  ['hartlepool', 'Гартлпул', 'ГРТ', 24, B, W],
  ['aldershot', 'Олдершот', 'ОДШ', 22, R, B],
  ['altrincham', 'Олтрінчем', 'ОЛТ', 22, R, W],
  ['boston', 'Бостон Юнайтед', 'БОС', 22, Y, K, 'Бостон'],
  ['eastleigh', 'Істлі', 'ІСТ', 21, B, W],
  ['gateshead', 'Гейтсгед', 'ГЕЙ', 21, W, K],
  ['solihull', 'Соліхалл Мурс', 'СОЛ', 23, Y, B, 'Соліхалл'],
  ['sutton', 'Саттон Юнайтед', 'САТ', 22, Y, '#7a3b00', 'Саттон'],
  ['tamworth', 'Темворт', 'ТЕМ', 20, R, W],
  ['wealdstone', 'Вілдстоун', 'ВІЛ', 19, B, W],
  ['woking', 'Вокінг', 'ВОК', 21, R, W],
  ['yeovil', 'Йовіл', 'ЙОВ', 22, G, W],
  ['kidderminster', 'Кіддермінстер', 'КІД', 21, R, W, 'Кіддер.'],
  ['chester', 'Честер', 'ЧЕС', 19, B, W],
  ['torquay', 'Торкі', 'ТОР', 19, Y, B],
  ['maidstone', 'Мейдстоун', 'МЕЙ', 19, Y, K],
  ['braintree', 'Брейнтрі', 'БРЙ', 17, O, B],
  ['truro', 'Труро Сіті', 'ТРУ', 17, R, K],
  ['brackley', 'Бреклі', 'БРК', 18, R, W],
  ['hereford', 'Герефорд', 'ГЕР', 19, W, K],
  ['fylde', 'Файлд', 'ФАЙ', 20, W, B],
  ['maidenhead', 'Мейденгед', 'МДГ', 18, K, W],
  ['dagenham', 'Дагенгем', 'ДАГ', 19, R, B],
  ['ebbsfleet', 'Еббсфліт', 'ЕББ', 18, R, W],
  ['oxford-city', 'Оксфорд Сіті', 'ОСІ', 15, B, W, 'Оксфорд С.'],
  ['chelmsford', 'Челмсфорд', 'ЧМС', 16, C, W],
  ['worthing', 'Вортінг', 'ВОР', 17, R, W],
  ['hornchurch', 'Горнчерч', 'ГОР', 15, R, W],
  ['farnborough', 'Фарнборо', 'ФАР', 15, Y, B],
  ['slough', 'Слау Таун', 'СЛА', 14, Y, P],
  ['chorley', 'Чорлі', 'ЧОР', 17, K, W],
];

const DIVISIONS = { pl: PREMIER, ch: CHAMPIONSHIP, l1: LEAGUE_ONE, l2: LEAGUE_TWO, nl: NON_LEAGUE };

export type EnglishDivision = keyof typeof DIVISIONS;

export const englandTeams: Team[] = Object.entries(DIVISIONS).flatMap(([division, rows]) =>
  rows.map(([id, name, code, strength, primary, secondary, short]) => ({
    id,
    name,
    short,
    code,
    strength,
    colors: [primary, secondary] as [string, string],
    country: 'england',
    division,
  })),
);
