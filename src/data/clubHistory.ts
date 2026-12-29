import type { Club, ClubHistory, ClubLegendEntry, ClubReputationTier, Position } from '../types/game';

export function getReputationTier(reputation: number): ClubReputationTier {
  if (reputation >= 84) return 'Worldwide';
  if (reputation >= 72) return 'Continental';
  if (reputation >= 58) return 'National';
  return 'Local';
}

export function getReputationTierColor(tier: ClubReputationTier): string {
  switch (tier) {
    case 'Worldwide':
      return 'border-amber-400/50 bg-amber-500/15 text-amber-300';
    case 'Continental':
      return 'border-sky-400/50 bg-sky-500/15 text-sky-300';
    case 'National':
      return 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300';
    default:
      return 'border-zinc-600/60 bg-zinc-800/70 text-zinc-300';
  }
}

export const CLUB_HISTORY_REGISTRY: Record<string, ClubHistory> = {
  arsenal: {
    founded: 1886,
    trophiesCount: 49,
    majorHonours: ['13x League Title', '14x FA Cup', '2x League Cup', '1x Cup Winners Cup'],
    legends: [
      { name: 'Thierry Henry', status: 'Legend', era: '1999–2007', role: 'All-time Top Scorer' },
      { name: 'Dennis Bergkamp', status: 'Legend', era: '1995–2006', role: 'Invincibles Icon' },
      { name: 'Tony Adams', status: 'Legend', era: '1983–2002', role: 'Mr. Arsenal' },
      { name: 'Patrick Vieira', status: 'Icon', era: '1996–2005', role: 'Midfield Captain' },
    ],
  },
  mancity: {
    founded: 1880,
    trophiesCount: 36,
    majorHonours: ['10x League Title', '7x FA Cup', '8x League Cup', '1x Champions League'],
    legends: [
      { name: 'Sergio Agüero', status: 'Legend', era: '2011–2021', role: '93:20 All-time Scorer' },
      { name: 'Kevin De Bruyne', status: 'Legend', era: '2015–2025', role: 'Generational Playmaker' },
      { name: 'David Silva', status: 'Legend', era: '2010–2020', role: 'El Mago' },
      { name: 'Vincent Kompany', status: 'Icon', era: '2008–2019', role: 'Treble-Era Captain' },
    ],
  },
  liverpool: {
    founded: 1892,
    trophiesCount: 68,
    majorHonours: ['19x League Title', '6x Champions League', '8x FA Cup', '10x League Cup'],
    legends: [
      { name: 'Kenny Dalglish', status: 'Legend', era: '1977–1990', role: 'King Kenny' },
      { name: 'Steven Gerrard', status: 'Legend', era: '1998–2015', role: 'Istanbul Captain' },
      { name: 'Ian Rush', status: 'Legend', era: '1980–1996', role: 'All-time Top Scorer' },
      { name: 'Mohamed Salah', status: 'Icon', era: '2017–Present', role: 'Egyptian King' },
    ],
  },
  chelsea: {
    founded: 1905,
    trophiesCount: 34,
    majorHonours: ['6x League Title', '2x Champions League', '8x FA Cup', '2x Europa League'],
    legends: [
      { name: 'Frank Lampard', status: 'Legend', era: '2001–2014', role: 'All-time Top Scorer' },
      { name: 'Didier Drogba', status: 'Legend', era: '2004–2012', role: 'Munich Final Hero' },
      { name: 'John Terry', status: 'Legend', era: '1998–2017', role: 'Captain, Leader, Legend' },
      { name: 'Eden Hazard', status: 'Icon', era: '2012–2019', role: 'Premier League Icon' },
    ],
  },
  manutd: {
    founded: 1878,
    trophiesCount: 68,
    majorHonours: ['20x League Title', '3x Champions League', '13x FA Cup', '6x League Cup'],
    legends: [
      { name: 'Sir Bobby Charlton', status: 'Legend', era: '1956–1973', role: 'World Cup & European Legend' },
      { name: 'Wayne Rooney', status: 'Legend', era: '2004–2017', role: 'All-time Top Scorer' },
      { name: 'Eric Cantona', status: 'Icon', era: '1992–1997', role: 'King Eric' },
      { name: 'Ryan Giggs', status: 'Icon', era: '1990–2014', role: 'Record Appearance Holder' },
    ],
  },
  tottenham: {
    founded: 1882,
    trophiesCount: 26,
    majorHonours: ['2x League Title', '8x FA Cup', '4x League Cup', '2x UEFA Cup'],
    legends: [
      { name: 'Jimmy Greaves', status: 'Legend', era: '1961–1970', role: 'Club Goal Record' },
      { name: 'Harry Kane', status: 'Legend', era: '2009–2023', role: 'Modern Record Scorer' },
      { name: 'Glenn Hoddle', status: 'Icon', era: '1975–1987', role: 'Midfield Maestro' },
    ],
  },
  brighton: {
    founded: 1901,
    trophiesCount: 4,
    majorHonours: ['1x Charity Shield', '3x Lower-Tier Titles', '1x FA Cup Final'],
    legends: [
      { name: 'Peter Ward', status: 'Legend', era: '1975–1980', role: 'Cult Goalscorer' },
      { name: 'Lewis Dunk', status: 'Legend', era: '2010–Present', role: 'Premier League Captain' },
      { name: 'Glenn Murray', status: 'Icon', era: '2008–2020', role: 'Promotion Hero' },
    ],
  },
  realmadrid: {
    founded: 1902,
    trophiesCount: 105,
    majorHonours: ['36x La Liga', '15x Champions League', '20x Copa del Rey'],
    legends: [
      { name: 'Alfredo Di Stéfano', status: 'Legend', era: '1953–1964', role: '5x European Cup Icon' },
      { name: 'Cristiano Ronaldo', status: 'Legend', era: '2009–2018', role: 'All-time Top Scorer' },
      { name: 'Raúl González', status: 'Legend', era: '1994–2010', role: 'Captain Icon' },
      { name: 'Luka Modrić', status: 'Icon', era: '2012–Present', role: 'Ballon d\'Or Maestro' },
    ],
  },
  barcelona: {
    founded: 1899,
    trophiesCount: 99,
    majorHonours: ['27x La Liga', '5x Champions League', '31x Copa del Rey'],
    legends: [
      { name: 'Lionel Messi', status: 'Legend', era: '2004–2021', role: 'All-time Greatest' },
      { name: 'Johan Cruyff', status: 'Legend', era: '1973–1978', role: 'Club Identity Architect' },
      { name: 'Xavi Hernández', status: 'Legend', era: '1998–2015', role: 'Tiki-Taka General' },
      { name: 'Andrés Iniesta', status: 'Icon', era: '2002–2018', role: 'Big-Game Genius' },
    ],
  },
  atletico: {
    founded: 1903,
    trophiesCount: 33,
    majorHonours: ['11x La Liga', '10x Copa del Rey', '3x Europa League'],
    legends: [
      { name: 'Luis Aragonés', status: 'Legend', era: '1964–1974', role: 'Club Symbol' },
      { name: 'Diego Godín', status: 'Icon', era: '2010–2019', role: 'Title-Winning Wall' },
      { name: 'Antoine Griezmann', status: 'Icon', era: '2014–Present', role: 'All-time Top Scorer' },
    ],
  },
  bayern: {
    founded: 1900,
    trophiesCount: 84,
    majorHonours: ['33x Bundesliga', '6x Champions League', '20x DFB-Pokal'],
    legends: [
      { name: 'Franz Beckenbauer', status: 'Legend', era: '1964–1977', role: 'Der Kaiser' },
      { name: 'Gerd Müller', status: 'Legend', era: '1964–1979', role: 'Der Bomber' },
      { name: 'Thomas Müller', status: 'Icon', era: '2008–2025', role: 'Raumdeuter Record Holder' },
    ],
  },
  dortmund: {
    founded: 1909,
    trophiesCount: 22,
    majorHonours: ['8x Bundesliga', '1x Champions League', '5x DFB-Pokal'],
    legends: [
      { name: 'Michael Zorc', status: 'Legend', era: '1981–1998', role: 'Record Appearances' },
      { name: 'Marco Reus', status: 'Icon', era: '2012–2024', role: 'Yellow Wall Favorite' },
    ],
  },
  inter: {
    founded: 1908,
    trophiesCount: 46,
    majorHonours: ['20x Serie A', '3x Champions League', '9x Coppa Italia'],
    legends: [
      { name: 'Giuseppe Meazza', status: 'Legend', era: '1927–1947', role: 'Stadium Namesake' },
      { name: 'Javier Zanetti', status: 'Legend', era: '1995–2014', role: 'Eternal Captain' },
      { name: 'Ronaldo Nazário', status: 'Icon', era: '1997–2002', role: 'Il Fenomeno' },
    ],
  },
  milan: {
    founded: 1899,
    trophiesCount: 50,
    majorHonours: ['19x Serie A', '7x Champions League', '5x Coppa Italia'],
    legends: [
      { name: 'Paolo Maldini', status: 'Legend', era: '1985–2009', role: 'Il Capitano' },
      { name: 'Marco van Basten', status: 'Legend', era: '1987–1995', role: '3x Ballon d\'Or' },
      { name: 'Franco Baresi', status: 'Legend', era: '1977–1997', role: 'Defensive Master' },
    ],
  },
  juventus: {
    founded: 1897,
    trophiesCount: 70,
    majorHonours: ['36x Serie A', '2x Champions League', '15x Coppa Italia'],
    legends: [
      { name: 'Alessandro Del Piero', status: 'Legend', era: '1993–2012', role: 'All-time Top Scorer' },
      { name: 'Gianluigi Buffon', status: 'Legend', era: '2001–2021', role: 'Iconic Goalkeeper' },
      { name: 'Michel Platini', status: 'Icon', era: '1982–1987', role: '3x Ballon d\'Or' },
    ],
  },
  napoli: {
    founded: 1926,
    trophiesCount: 12,
    majorHonours: ['3x Serie A', '6x Coppa Italia', '1x UEFA Cup'],
    legends: [
      { name: 'Diego Maradona', status: 'Legend', era: '1984–1991', role: 'Eternal Icon' },
      { name: 'Marek Hamšík', status: 'Icon', era: '2007–2019', role: 'Modern Captain' },
    ],
  },
  psg: {
    founded: 1970,
    trophiesCount: 51,
    majorHonours: ['12x Ligue 1', '15x Coupe de France', '1x Cup Winners Cup'],
    legends: [
      { name: 'Zlatan Ibrahimović', status: 'Legend', era: '2012–2016', role: 'Dominant Striker' },
      { name: 'Kylian Mbappé', status: 'Legend', era: '2017–2024', role: 'All-time Top Scorer' },
      { name: 'Ronaldinho', status: 'Icon', era: '2001–2003', role: 'Parc des Princes Magician' },
    ],
  },
  benfica: {
    founded: 1904,
    trophiesCount: 86,
    majorHonours: ['38x Primeira Liga', '2x European Cup', '26x Taça de Portugal'],
    legends: [
      { name: 'Eusébio', status: 'Legend', era: '1960–1975', role: 'The Black Panther' },
      { name: 'Rui Costa', status: 'Icon', era: '1991–2008', role: 'O Maestro' },
    ],
  },
  porto: {
    founded: 1893,
    trophiesCount: 84,
    majorHonours: ['30x Primeira Liga', '2x Champions League', '2x Europa League'],
    legends: [
      { name: 'Deco', status: 'Legend', era: '1999–2004', role: 'UCL Winner' },
      { name: 'Vítor Baía', status: 'Icon', era: '1989–2007', role: 'Legendary Keeper' },
    ],
  },
  ajax: {
    founded: 1900,
    trophiesCount: 73,
    majorHonours: ['36x Eredivisie', '4x Champions League', '20x KNVB Cup'],
    legends: [
      { name: 'Johan Cruyff', status: 'Legend', era: '1964–1983', role: 'Total Football Pioneer' },
      { name: 'Marco van Basten', status: 'Icon', era: '1981–1987', role: 'Academy Icon' },
    ],
  },
  marseille: {
    founded: 1899,
    trophiesCount: 27,
    majorHonours: ['9x Ligue 1', '10x Coupe de France', '1x Champions League'],
    legends: [
      { name: 'Jean-Pierre Papin', status: 'Legend', era: '1986–1992', role: "Ballon d'Or Striker" },
      { name: 'Didier Drogba', status: 'Icon', era: '2003–2004', role: 'Vélodrome Favourite' },
    ],
  },
  lyon: {
    founded: 1950,
    trophiesCount: 22,
    majorHonours: ['7x Ligue 1', '5x Coupe de France', '8x Trophée des Champions'],
    legends: [
      { name: 'Juninho Pernambucano', status: 'Legend', era: '2001–2009', role: 'Free-Kick Maestro' },
      { name: 'Karim Benzema', status: 'Icon', era: '2004–2009', role: 'Academy Graduate' },
    ],
  },
  sporting: {
    founded: 1906,
    trophiesCount: 56,
    majorHonours: ['20x Primeira Liga', '17x Taça de Portugal', '1x Cup Winners Cup'],
    legends: [
      { name: 'Cristiano Ronaldo', status: 'Legend', era: '2002–2003', role: 'Academia Icon' },
      { name: 'Fernando Peyroteo', status: 'Legend', era: '1937–1949', role: 'Five Violins Scorer' },
    ],
  },
  psv: {
    founded: 1913,
    trophiesCount: 52,
    majorHonours: ['25x Eredivisie', '11x KNVB Cup', '1x European Cup'],
    legends: [
      { name: 'Ruud Gullit', status: 'Legend', era: '1985–1987', role: 'Iconic Captain' },
      { name: 'Ronaldo Nazário', status: 'Icon', era: '1994–1996', role: 'Eindhoven Phenomenon' },
    ],
  },
  feyenoord: {
    founded: 1908,
    trophiesCount: 36,
    majorHonours: ['16x Eredivisie', '14x KNVB Cup', '1x European Cup'],
    legends: [
      { name: 'Willem van Hanegem', status: 'Legend', era: '1968–1983', role: 'De Kromme' },
      { name: 'Robin van Persie', status: 'Icon', era: '2001–2019', role: 'De Kuip Favourite' },
    ],
  },
};

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getClubHistory(club: Club, dynamicLegends: ClubLegendEntry[] = []): ClubHistory {
  const base = CLUB_HISTORY_REGISTRY[club.id];
  if (base) {
    return {
      ...base,
      legends: [
        ...dynamicLegends,
        ...base.legends.filter((l) => !dynamicLegends.some((d) => d.name === l.name)),
      ],
    };
  }
  const h = hashStr(club.id);
  const founded = 1875 + (h % 55);
  const isTop = (club.leagueId ?? 'eng-1').endsWith('-1');
  const trophiesCount = isTop ? 2 + (h % 14) : h % 6;
  const honours: string[] = [];
  if (trophiesCount >= 8) honours.push(`${Math.max(1, Math.floor(trophiesCount / 4))}x Top-Flight Honour`);
  if (trophiesCount >= 3) honours.push(`${Math.max(1, Math.floor(trophiesCount / 3))}x Domestic Cup`);
  if (trophiesCount >= 1) honours.push(`${Math.max(1, trophiesCount % 4 + 1)}x Lower-Tier Title`);
  if (honours.length === 0) honours.push('Regional Cup Finalist');

  const generatedLegends: ClubLegendEntry[] = [
    ...dynamicLegends,
    {
      name: `${club.shortName} Record Skipper`,
      status: 'Legend',
      era: `${founded + 60}–${founded + 74}`,
      role: 'Club Appearance Leader',
    },
    {
      name: `${club.city} Cult Hero`,
      status: 'Icon',
      era: `${founded + 92}–${founded + 101}`,
      role: 'Promotion & Cup Icon',
    },
  ];

  return {
    founded,
    trophiesCount,
    majorHonours: honours,
    legends: generatedLegends,
  };
}

export interface GuestEuroClubDef {
  club: Omit<Club, 'played' | 'won' | 'drawn' | 'lost' | 'goalsFor' | 'goalsAgainst' | 'points' | 'form'>;
  stars: Array<{ name: string; pos: Position; ovr: number; pot?: number; age: number; nat: string }>;
}

/** Major European clubs outside the 7 playable leagues included for authentic Champions / Europa / Conference League draws. */
export const GUEST_EURO_CLUBS: GuestEuroClubDef[] = [
  {
    club: {
      id: 'celtic', name: 'Celtic FC', shortName: 'CEL', country: 'ENG',
      primaryColor: '#018749', secondaryColor: '#FFFFFF', city: 'Glasgow',
      reputation: 76, strength: 74, budget: 24, wageBudget: 680,
      stadiumName: 'Celtic Park', stadiumCapacity: 60411, isGuestEuroClub: true,
    },
    stars: [
      { name: 'Callum McGregor', pos: 'DM', ovr: 78, age: 33, nat: 'Scotland' },
      { name: 'Daizen Maeda', pos: 'LW', ovr: 78, age: 28, nat: 'Japan' },
    ],
  },
  {
    club: {
      id: 'galatasaray', name: 'Galatasaray', shortName: 'GAL', country: 'ITA',
      primaryColor: '#A90432', secondaryColor: '#FDB912', city: 'Istanbul',
      reputation: 78, strength: 77, budget: 35, wageBudget: 960,
      stadiumName: 'RAMS Park', stadiumCapacity: 52280, isGuestEuroClub: true,
    },
    stars: [
      { name: 'Victor Osimhen', pos: 'ST', ovr: 87, pot: 89, age: 27, nat: 'Nigeria' },
      { name: 'Lucas Torreira', pos: 'DM', ovr: 81, age: 30, nat: 'Uruguay' },
      { name: 'Barış Alper Yılmaz', pos: 'RW', ovr: 79, pot: 84, age: 26, nat: 'Turkey' },
    ],
  },
  {
    club: {
      id: 'clubbrugge', name: 'Club Brugge', shortName: 'CLB', country: 'GER',
      primaryColor: '#0056A3', secondaryColor: '#111111', city: 'Bruges',
      reputation: 74, strength: 74, budget: 22, wageBudget: 590,
      stadiumName: 'Jan Breydel Stadium', stadiumCapacity: 29062, isGuestEuroClub: true,
    },
    stars: [
      { name: 'Ardon Jashari', pos: 'DM', ovr: 78, pot: 86, age: 24, nat: 'Switzerland' },
      { name: 'Maxim De Cuyper', pos: 'LB', ovr: 79, pot: 85, age: 25, nat: 'Belgium' },
    ],
  },
  {
    club: {
      id: 'salzburg', name: 'RB Salzburg', shortName: 'RBS', country: 'GER',
      primaryColor: '#DD0741', secondaryColor: '#FFFFFF', city: 'Salzburg',
      reputation: 73, strength: 73, budget: 26, wageBudget: 560,
      stadiumName: 'Red Bull Arena', stadiumCapacity: 30188, isGuestEuroClub: true,
    },
    stars: [
      { name: 'Oscar Gloukh', pos: 'AM', ovr: 79, pot: 88, age: 22, nat: 'Israel' },
    ],
  },
];
