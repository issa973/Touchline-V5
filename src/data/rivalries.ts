export type DerbyIntensity = 'Historic' | 'Fierce' | 'Regional';

export interface ClubDerby {
  id: string;
  clubs: [string, string];
  name: string;
  intensity: DerbyIntensity;
  /** Extra stadium occupancy ratio added for derby fixtures (e.g., 0.08 = +8%). */
  occupancyBoost: number;
  /** Multiplier on match foul/card tension. */
  foulMult: number;
  /** Short flavor line for Matchday / Dashboard previews. */
  tagline: string;
}

/**
 * Curated database of authentic domestic & European club rivalries.
 * Every club ID matches the canonical definitions in `src/data/leagues.ts`.
 */
export const CLUB_DERBIES: ClubDerby[] = [
  // England
  { id: 'north-london', clubs: ['arsenal', 'spurs'], name: 'North London Derby', intensity: 'Historic', occupancyBoost: 0.12, foulMult: 1.24, tagline: 'Bragging rights across N5 and N17 hang in the balance.' },
  { id: 'northwest-eng', clubs: ['liverpool', 'manutd'], name: 'North-West Derby', intensity: 'Historic', occupancyBoost: 0.12, foulMult: 1.22, tagline: 'England’s fiercest trophy-laden rivalry reignites.' },
  { id: 'manchester', clubs: ['mancity', 'manutd'], name: 'Manchester Derby', intensity: 'Historic', occupancyBoost: 0.11, foulMult: 1.2, tagline: 'Blue vs Red for supremacy in Manchester.' },
  { id: 'merseyside', clubs: ['liverpool', 'everton'], name: 'Merseyside Derby', intensity: 'Fierce', occupancyBoost: 0.11, foulMult: 1.28, tagline: 'The friendly derby that rarely stays calm on the pitch.' },
  { id: 'west-london-c', clubs: ['chelsea', 'fulham'], name: 'West London Derby', intensity: 'Regional', occupancyBoost: 0.08, foulMult: 1.12, tagline: 'Neighbours clash on the banks of the Thames.' },
  { id: 'chelsea-arsenal', clubs: ['chelsea', 'arsenal'], name: 'London Heavyweight Clash', intensity: 'Fierce', occupancyBoost: 0.1, foulMult: 1.18, tagline: 'Capital giants collide with European stakes.' },
  { id: 'chelsea-spurs', clubs: ['chelsea', 'spurs'], name: 'London Derby', intensity: 'Fierce', occupancyBoost: 0.1, foulMult: 1.25, tagline: 'Electric atmosphere whenever Blues meet Spurs.' },
  { id: 'tyne-wear', clubs: ['newcastle', 'sunderland'], name: 'Tyne-Wear Derby', intensity: 'Historic', occupancyBoost: 0.12, foulMult: 1.28, tagline: 'Passionate North-East rivalry fueled by pride.' },
  { id: 'steel-city', clubs: ['sheffutd', 'sheffwed'], name: 'Steel City Derby', intensity: 'Fierce', occupancyBoost: 0.11, foulMult: 1.24, tagline: 'Blades vs Owls in a thunderous Sheffield showdown.' },
  { id: 'south-coast', clubs: ['southampton', 'portsmouth'], name: 'South Coast Derby', intensity: 'Fierce', occupancyBoost: 0.1, foulMult: 1.22, tagline: 'Intense coastal rivalry across Hampshire.' },
  { id: 'east-anglia', clubs: ['norwich', 'ipswich'], name: 'East Anglian Derby', intensity: 'Fierce', occupancyBoost: 0.1, foulMult: 1.2, tagline: 'Old Farm bragging rights on the line.' },
  { id: 'south-wales', clubs: ['swansea', 'cardiff'], name: 'South Wales Derby', intensity: 'Fierce', occupancyBoost: 0.11, foulMult: 1.26, tagline: 'Welsh pride divides Swansea and Cardiff.' },
  { id: 'm23', clubs: ['palace', 'brighton'], name: 'M23 Derby', intensity: 'Regional', occupancyBoost: 0.08, foulMult: 1.16, tagline: 'A modern Premier League grudge match.' },
  { id: 'east-london', clubs: ['westham', 'millwall'], name: 'Dockers Derby', intensity: 'Fierce', occupancyBoost: 0.1, foulMult: 1.26, tagline: 'One of English football’s most intense meetings.' },
  { id: 'lancashire', clubs: ['burnley', 'blackburn'], name: 'East Lancashire Derby', intensity: 'Regional', occupancyBoost: 0.09, foulMult: 1.18, tagline: 'Long-standing Lancashire pride at stake.' },
  { id: 'manutd-leeds', clubs: ['manutd', 'leeds'], name: 'Roses Rivalry', intensity: 'Historic', occupancyBoost: 0.11, foulMult: 1.24, tagline: 'Lancashire vs Yorkshire erupts once more.' },

  // Spain
  { id: 'el-clasico', clubs: ['realmadrid', 'barcelona'], name: 'El Clásico', intensity: 'Historic', occupancyBoost: 0.14, foulMult: 1.26, tagline: 'The biggest club fixture on the planet.' },
  { id: 'madrid-derby', clubs: ['realmadrid', 'atletico'], name: 'El Derbi Madrileño', intensity: 'Historic', occupancyBoost: 0.12, foulMult: 1.24, tagline: 'The Spanish capital splits right down the middle.' },
  { id: 'barcelona-derby', clubs: ['barcelona', 'espanyol'], name: 'Derbi Barceloní', intensity: 'Fierce', occupancyBoost: 0.1, foulMult: 1.22, tagline: 'Catalan tension boils over every time they meet.' },
  { id: 'seville-derby', clubs: ['sevilla', 'betis'], name: 'El Gran Derbi', intensity: 'Historic', occupancyBoost: 0.13, foulMult: 1.3, tagline: 'Seville stops still for football’s loudest night.' },
  { id: 'basque-derby', clubs: ['athletic', 'sociedad'], name: 'Basque Derby', intensity: 'Fierce', occupancyBoost: 0.11, foulMult: 1.18, tagline: 'Proud Basque neighbours battle for regional honours.' },
  { id: 'valencia-derby', clubs: ['valencia', 'levante'], name: 'Derbi de Valencia', intensity: 'Regional', occupancyBoost: 0.08, foulMult: 1.15, tagline: 'Turia river pride on the line.' },

  // Germany
  { id: 'der-klassiker', clubs: ['bayern', 'dortmund'], name: 'Der Klassiker', intensity: 'Historic', occupancyBoost: 0.13, foulMult: 1.2, tagline: 'Bundesliga titans clash under the brightest lights.' },
  { id: 'revierderby', clubs: ['dortmund', 'schalke'], name: 'Revierderby', intensity: 'Historic', occupancyBoost: 0.13, foulMult: 1.28, tagline: 'The Ruhr valley’s ultimate battle for pride.' },
  { id: 'nordderby', clubs: ['werder', 'hsv'], name: 'Nordderby', intensity: 'Fierce', occupancyBoost: 0.11, foulMult: 1.22, tagline: 'Northern Germany’s classic grudge fixture.' },
  { id: 'berlin-derby', clubs: ['union', 'hertha'], name: 'Berliner Stadtderby', intensity: 'Fierce', occupancyBoost: 0.11, foulMult: 1.22, tagline: 'East vs West in the German capital.' },
  { id: 'frankfurt-mainz', clubs: ['frankfurt', 'mainz'], name: 'Rhein-Main Derby', intensity: 'Regional', occupancyBoost: 0.08, foulMult: 1.14, tagline: 'Tight regional battle along the Rhine-Main.' },

  // Italy
  { id: 'milan-derby', clubs: ['inter', 'milan'], name: 'Derby della Madonnina', intensity: 'Historic', occupancyBoost: 0.13, foulMult: 1.24, tagline: 'San Siro splits black-and-blue vs red-and-black.' },
  { id: 'derby-italia', clubs: ['juventus', 'inter'], name: "Derby d'Italia", intensity: 'Historic', occupancyBoost: 0.12, foulMult: 1.24, tagline: 'Old Lady vs Nerazzurri in Serie A’s defining duel.' },
  { id: 'rome-derby', clubs: ['roma', 'lazio'], name: 'Derby della Capitale', intensity: 'Historic', occupancyBoost: 0.13, foulMult: 1.32, tagline: 'The Eternal City ignites with unmatched passion.' },
  { id: 'turin-derby', clubs: ['juventus', 'torino'], name: 'Derby della Mole', intensity: 'Fierce', occupancyBoost: 0.1, foulMult: 1.24, tagline: 'Turin pride runs deep between Juve and Toro.' },
  { id: 'genoa-derby', clubs: ['genoa', 'sampdoria'], name: 'Derby della Lanterna', intensity: 'Fierce', occupancyBoost: 0.11, foulMult: 1.24, tagline: 'One of Europe’s most atmospheric stadium nights.' },
  { id: 'sun-derby', clubs: ['napoli', 'roma'], name: 'Derby del Sole', intensity: 'Fierce', occupancyBoost: 0.1, foulMult: 1.2, tagline: 'Central vs Southern Italy under fierce pressure.' },

  // France
  { id: 'le-classique', clubs: ['psg', 'marseille'], name: 'Le Classique', intensity: 'Historic', occupancyBoost: 0.14, foulMult: 1.32, tagline: 'Paris vs Marseille — French football’s fiercest showdown.' },
  { id: 'derby-du-rhone', clubs: ['lyon', 'saintetienne'], name: 'Derby du Rhône', intensity: 'Historic', occupancyBoost: 0.13, foulMult: 1.3, tagline: 'Pure Rhône-Alpes animosity between Lyon and Les Verts.' },
  { id: 'derby-du-nord', clubs: ['lille', 'lens'], name: 'Derby du Nord', intensity: 'Fierce', occupancyBoost: 0.12, foulMult: 1.26, tagline: 'Northern France erupts when Les Dogues face Les Sang et Or.' },
  { id: 'choc-des-olympiques', clubs: ['marseille', 'lyon'], name: 'Choc des Olympiques', intensity: 'Fierce', occupancyBoost: 0.11, foulMult: 1.24, tagline: 'Heavyweight sparks fly whenever OM meets OL.' },
  { id: 'derby-azur', clubs: ['nice', 'monaco'], name: 'Derby de la Côte d’Azur', intensity: 'Regional', occupancyBoost: 0.09, foulMult: 1.18, tagline: 'Riviera supremacy on the line along the Mediterranean.' },

  // Portugal
  { id: 'o-classico', clubs: ['benfica', 'porto'], name: 'O Clássico', intensity: 'Historic', occupancyBoost: 0.14, foulMult: 1.32, tagline: 'Lisbon vs Porto in Portugal’s defining title battle.' },
  { id: 'derby-lisboa', clubs: ['benfica', 'sporting'], name: 'Derby de Lisboa', intensity: 'Historic', occupancyBoost: 0.13, foulMult: 1.28, tagline: 'Eagles vs Lions divide the Portuguese capital.' },
  { id: 'sporting-porto', clubs: ['sporting', 'porto'], name: 'Clássico dos Grandes', intensity: 'Fierce', occupancyBoost: 0.11, foulMult: 1.24, tagline: 'Title stakes always run high between Sporting and Porto.' },
  { id: 'derbi-minho', clubs: ['braga', 'vitoria'], name: 'Dérbi do Minho', intensity: 'Fierce', occupancyBoost: 0.11, foulMult: 1.26, tagline: 'Northern pride burns fiercely between Braga and Guimarães.' },

  // Netherlands
  { id: 'de-klassieker', clubs: ['ajax', 'feyenoord'], name: 'De Klassieker', intensity: 'Historic', occupancyBoost: 0.14, foulMult: 1.3, tagline: 'Amsterdam vs Rotterdam in Dutch football’s ultimate rivalry.' },
  { id: 'de-topper', clubs: ['ajax', 'psv'], name: 'De Topper', intensity: 'Historic', occupancyBoost: 0.12, foulMult: 1.22, tagline: 'Modern Eredivisie giants collide for the Dutch crown.' },
  { id: 'psv-feyenoord', clubs: ['psv', 'feyenoord'], name: 'Kraker', intensity: 'Fierce', occupancyBoost: 0.11, foulMult: 1.2, tagline: 'Eindhoven and Rotterdam clash with title implications.' },
  { id: 'rotterdam-derby', clubs: ['feyenoord', 'sparta'], name: 'Rotterdamse Derby', intensity: 'Regional', occupancyBoost: 0.08, foulMult: 1.15, tagline: 'Bragging rights across Rotterdam on matchday.' },
];

/** Returns the historic derby metadata between two clubs, if one exists. */
export function getClubDerby(clubA?: string | null, clubB?: string | null): ClubDerby | null {
  if (!clubA || !clubB || clubA === clubB) return null;
  return (
    CLUB_DERBIES.find(
      (d) =>
        (d.clubs[0] === clubA && d.clubs[1] === clubB) ||
        (d.clubs[0] === clubB && d.clubs[1] === clubA),
    ) ?? null
  );
}

/** Returns all curated rivals for a given club ID. */
export function getClubRivalIds(clubId?: string | null): string[] {
  if (!clubId) return [];
  const rivals: string[] = [];
  for (const d of CLUB_DERBIES) {
    if (d.clubs[0] === clubId) rivals.push(d.clubs[1]);
    else if (d.clubs[1] === clubId) rivals.push(d.clubs[0]);
  }
  return rivals;
}
