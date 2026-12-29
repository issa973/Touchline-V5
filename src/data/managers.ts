import type {
  Club,
  FormationId,
  ManagerAttributes,
  ManagerMovementLog,
  ManagerPersonality,
  ManagerPhilosophy,
  ManagerPlaystyleStats,
  ManagerProfile,
  ManagerTrait,
  MindGameActionId,
  PressConference,
  PressOption,
} from '../types/game';

const REAL_MANAGERS: Record<string, string> = {
  arsenal: 'Mikel Arteta',
  mancity: 'Pep Guardiola',
  liverpool: 'Arne Slot',
  chelsea: 'Liam Rosenior',
  manutd: 'Ruben Amorim',
  tottenham: 'Thomas Frank',
  newcastle: 'Eddie Howe',
  astonvilla: 'Unai Emery',
  brighton: 'Fabian Hürzeler',
  westham: 'Graham Potter',
  palace: 'Oliver Glasner',
  fulham: 'Marco Silva',
  brentford: 'Keith Andrews',
  forest: 'Nuno Espírito Santo',
  everton: 'David Moyes',
  bournemouth: 'Andoni Iraola',
  wolves: 'Vítor Pereira',
  leeds: 'Daniel Farke',
  burnley: 'Scott Parker',
  sunderland: 'Régis Le Bris',
  realmadrid: 'Xabi Alonso',
  barcelona: 'Hansi Flick',
  atletico: 'Diego Simeone',
  athletic: 'Ernesto Valverde',
  sociedad: 'Sergio Francisco',
  villarreal: 'Marcelino',
  betis: 'Manuel Pellegrini',
  sevilla: 'Matías Almeyda',
  bayern: 'Vincent Kompany',
  leverkusen: 'Erik ten Hag',
  dortmund: 'Niko Kovač',
  leipzig: 'Ole Werner',
  frankfurt: 'Dino Toppmöller',
  stuttgart: 'Sebastian Hoeneß',
  inter: 'Cristian Chivu',
  milan: 'Massimiliano Allegri',
  juventus: 'Igor Tudor',
  napoli: 'Antonio Conte',
  roma: 'Gian Piero Gasperini',
  atalanta: 'Ivan Jurić',
  lazio: 'Maurizio Sarri',
  fiorentina: 'Stefano Pioli',
  bologna: 'Vincenzo Italiano',
  // Additional real top-flight clubs for 20/20/20/18 leagues
  ipswich: 'Kieran McKenna',
  leicester: 'Martí Cifuentes',
  southampton: 'Will Still',
  girona: 'Míchel',
  celta: 'Claudio Giráldez',
  valencia: 'Carlos Corberán',
  osasuna: 'Alessio Lisci',
  mallorca: 'Jagoba Arrasate',
  getafe: 'José Bordalás',
  espanyol: 'Manolo González',
  rayo: 'Íñigo Pérez',
  alaves: 'Eduardo Coudet',
  leganes: 'Borja Jiménez',
  laspalmas: 'Diego Martínez',
  torino: 'Marco Baroni',
  udinese: 'Kosta Runjaic',
  como: 'Cesc Fàbregas',
  genoa: 'Patrick Vieira',
  parma: 'Carlos Cuesta',
  cagliari: 'Fabio Pisacane',
  verona: 'Paolo Zanetti',
  empoli: 'Roberto D’Aversa',
  lecce: 'Eusebio Di Francesco',
  monza: 'Alessandro Nesta',
  venezia: 'Giovanni Stroppa',
  wolfsburg: 'Paul Simonis',
  freiburg: 'Julian Schuster',
  gladbach: 'Gerardo Seoane',
  hoffenheim: 'Christian Ilzer',
  mainz: 'Bo Henriksen',
  werder: 'Horst Steffen',
  augsburg: 'Sandro Wagner',
  unionberlin: 'Steffen Baumgart',
  union: 'Steffen Baumgart',
  spurs: 'Thomas Frank',
  villa: 'Unai Emery',
  cadiz: 'Gaizka Garitano',
  almeria: 'Rubi',
  granada: 'Fran Escribá',
  stpauli: 'Alexander Blessin',
  heidenheim: 'Frank Schmidt',
  bochum: 'Dieter Hecking',
  kiel: 'Marcel Rapp',
  // Expanded Division 2 clubs (EFL Championship, La Liga 2, 2. Bundesliga, Serie B)
  luton: 'Matt Bloomfield',
  qpr: 'Julien Stéphan',
  millwall: 'Alex Neil',
  swansea: 'Alan Sheehan',
  cardiff: 'Omer Riza',
  bristolcity: 'Gerhard Struber',
  preston: 'Paul Heckingbottom',
  sheffwed: 'Danny Röhl',
  derby: 'John Eustace',
  portsmouth: 'John Mousinho',
  oxford: 'Gary Rowett',
  plymouth: 'Miron Muslić',
  albacete: 'Alberto González',
  burgos: 'Luis Miguel Ramis',
  tenerife: 'Álvaro Cervera',
  huesca: 'Antonio Hidalgo',
  mirandes: 'Alessio Lisci',
  cartagena: 'Guillermo Fernández Romo',
  ferrol: 'Alejandro Menéndez',
  castellon: 'Johan Plat',
  cordoba: 'Iván Ania',
  eldense: 'José Luis Oltra',
  darmstadt: 'Florian Kohfeldt',
  braunschweig: 'Daniel Scherning',
  elversberg: 'Horst Steffen',
  munster: 'Sascha Hildmann',
  regensburg: 'Andreas Patz',
  ulm: 'Thomas Wörle',
  catanzaro: 'Fabio Caserta',
  cosenza: 'Massimiliano Alvini',
  cittadella: 'Alessandro Dal Canto',
  reggiana: 'William Viali',
  sudtirol: 'Fabrizio Castori',
  mantova: 'Davide Possanzini',
  juvestabia: 'Guido Pagliuca',
  carrarese: 'Antonio Calabro',
};

const FALLBACK_FIRST = ['Marco', 'David', 'Carlos', 'Lukas', 'Thomas', 'Antonio', 'Stefan', 'Daniel', 'Pedro', 'Matteo', 'Julian', 'Sergio'];
const FALLBACK_LAST = ['Rossi', 'Navarro', 'Weber', 'Bennett', 'Keller', 'Moreno', 'Conti', 'Bauer', 'Mendes', 'Grant', 'Vidal', 'Ferreira'];

function hashId(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getClubManagerName(clubId: string, clubName?: string): string {
  if (REAL_MANAGERS[clubId]) return REAL_MANAGERS[clubId];
  const h = hashId(clubId + (clubName ?? ''));
  return `${FALLBACK_FIRST[h % FALLBACK_FIRST.length]} ${FALLBACK_LAST[(h >> 5) % FALLBACK_LAST.length]}`;
}

export interface MediaPressureSummary {
  score: number; // 0-100
  label: 'Crisis — Under Fire' | 'Mounting Pressure' | 'Balanced Scrutiny' | 'Full Backing' | 'Media Darlings';
  toneClass: string;
  streakText: string;
  summary: string;
}

export function computeMediaPressure(
  club: Club,
  storedPressure: number | undefined,
  boardConfidence: number,
  fanSupport: number,
): MediaPressureSummary {
  const form = club.form;
  let wins = 0;
  let losses = 0;
  for (const r of form) {
    if (r === 'W') wins++;
    else if (r === 'L') losses++;
  }
  let streakType: 'W' | 'D' | 'L' | null = form.length ? form[form.length - 1] : null;
  let streakCount = 0;
  for (let i = form.length - 1; i >= 0; i--) {
    if (form[i] === streakType) streakCount++;
    else break;
  }

  const base = storedPressure ?? Math.max(12, Math.min(92, 42 + losses * 11 - wins * 8 + (65 - boardConfidence) * 0.4 + (65 - fanSupport) * 0.3));
  const score = Math.round(Math.max(5, Math.min(99, base)));

  const streakText =
    streakCount >= 2
      ? `${streakCount} ${streakType === 'W' ? 'wins' : streakType === 'L' ? 'defeats' : 'draws'} in a row`
      : form.length > 0
        ? `Last ${form.length}: ${wins}W ${form.length - wins - losses}D ${losses}L`
        : 'Season opening week';

  if (score >= 76) {
    return {
      score,
      label: 'Crisis — Under Fire',
      toneClass: 'text-rose-400',
      streakText,
      summary: 'Pundits and supporters are questioning your tactics and leadership. A response on the pitch is urgent.',
    };
  }
  if (score >= 56) {
    return {
      score,
      label: 'Mounting Pressure',
      toneClass: 'text-amber-400',
      streakText,
      summary: 'Journalists are pressing hard for answers after inconsistent displays. Choose your words carefully.',
    };
  }
  if (score >= 34) {
    return {
      score,
      label: 'Balanced Scrutiny',
      toneClass: 'text-sky-300',
      streakText,
      summary: 'Standard weekly spotlight. Mind games and sharp post-match remarks can swing momentum either way.',
    };
  }
  if (score >= 18) {
    return {
      score,
      label: 'Full Backing',
      toneClass: 'text-emerald-400',
      streakText,
      summary: 'Press coverage is warm, fans are singing your name, and the board trusts the project.',
    };
  }
  return {
    score,
    label: 'Media Darlings',
    toneClass: 'text-emerald-300',
    streakText,
    summary: 'Everyone in Europe is talking about your football — rival managers are feeling the heat.',
  };
}

export function getRivalryLabel(tension: number): { label: string; badge: string } {
  if (tension <= -60) return { label: 'Bitter Enemy', badge: 'border-rose-500/45 bg-rose-500/15 text-rose-300' };
  if (tension <= -25) return { label: 'Heated Rivalry', badge: 'border-amber-500/45 bg-amber-500/15 text-amber-300' };
  if (tension < 25) return { label: 'Neutral', badge: 'border-zinc-700 bg-zinc-800/70 text-zinc-300' };
  if (tension < 60) return { label: 'Mutual Respect', badge: 'border-sky-500/40 bg-sky-500/12 text-sky-300' };
  return { label: 'Close Ally', badge: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300' };
}

export interface MindGameDef {
  id: MindGameActionId;
  title: string;
  tagline: string;
  tone: PressOption['tone'];
  buildQuote: (userClub: Club, oppClub: Club, oppManager: string) => string;
  buildOutcome: (userClub: Club, oppClub: Club, oppManager: string) => {
    moraleDelta: number;
    boardDelta: number;
    fanDelta: number;
    pressureDelta: number;
    rivalryDelta: number;
    headline: string;
    rivalReply?: string;
    mediaReaction: string;
  };
}

export const MIND_GAME_ACTIONS: MindGameDef[] = [
  {
    id: 'dig-rival',
    title: 'Fire Verbal Dig at Manager',
    tagline: 'Sparks fiery rivalry · big fan hype',
    tone: 'Mind Games',
    buildQuote: (user, opp, mgr) =>
      `${mgr} talks a big game, yet ${opp.name} look rattled whenever someone presses them. We aren't intimidated.`,
    buildOutcome: (user, opp, mgr) => ({
      moraleDelta: 4,
      boardDelta: -1,
      fanDelta: 7,
      pressureDelta: 6,
      rivalryDelta: -26,
      headline: `Touchline war of words! ${user.name} boss takes aim at ${mgr}`,
      rivalReply: `${mgr} snapped back: "Let them enjoy the microphones today. Our players do their talking at ${opp.stadiumName}."`,
      mediaReaction: `The back pages exploded over the dig at ${mgr}. Fans loved the edge, raising stakes massively before kickoff.`,
    }),
  },
  {
    id: 'question-tactics',
    title: 'Question Their Tactics & Spending',
    tagline: 'Subtle mind games · media buzz',
    tone: 'Assertive',
    buildQuote: (_user, opp, mgr) =>
      `With the resources at ${opp.name}, ${mgr} should be playing braver football instead of relying on safe moments.`,
    buildOutcome: (user, opp, mgr) => ({
      moraleDelta: 2,
      boardDelta: 2,
      fanDelta: 4,
      pressureDelta: 3,
      rivalryDelta: -18,
      headline: `${user.name} questions ${opp.name}'s tactical ambition`,
      rivalReply: `${mgr} replied wryly: "I don't take coaching lessons from the opposition dugout. Worry about your own back line."`,
      mediaReaction: `Pundits spent all evening debating ${opp.name}'s identity while praising your confidence.`,
    }),
  },
  {
    id: 'guarantee-win',
    title: 'Guarantee Statement Result',
    tagline: 'High risk · electric dressing room',
    tone: 'Confident',
    buildQuote: (_user, opp) =>
      `I look my squad in the eye every morning — we are going out to beat ${opp.name}, no excuses.`,
    buildOutcome: (user, opp, mgr) => ({
      moraleDelta: 6,
      boardDelta: 2,
      fanDelta: 8,
      pressureDelta: 10,
      rivalryDelta: -14,
      headline: `${user.name} manager vows victory over ${opp.name}`,
      rivalReply: `${mgr} smiled: "I'll pin that headline inside our dressing room wall before kickoff."`,
      mediaReaction: `Bold promise energized supporters — but media pressure jumped sharply if results don't follow.`,
    }),
  },
  {
    id: 'praise-rival',
    title: 'Praise Manager & Play It Cool',
    tagline: 'Builds respect · lowers scrutiny',
    tone: 'Diplomatic',
    buildQuote: (_user, opp, mgr) =>
      `Full respect to ${mgr} and ${opp.name}. They are superbly coached, so we must stay humble and disciplined.`,
    buildOutcome: (_user, opp, mgr) => ({
      moraleDelta: 1,
      boardDelta: 3,
      fanDelta: 1,
      pressureDelta: -6,
      rivalryDelta: 18,
      headline: `Mutual respect between dugouts ahead of ${opp.name} clash`,
      rivalReply: `${mgr} responded warmly: "That means a lot. Their staff are doing very smart work — it'll be a great contest."`,
      mediaReaction: `Calm, dignified press tone lowered the temperature and earned quiet approval from the boardroom.`,
    }),
  },
  {
    id: 'defend-squad',
    title: 'Shield Squad & Deflect Heat',
    tagline: 'Calms media crisis · lifts morale',
    tone: 'Protective',
    buildQuote: (user) =>
      `Aim every headline at me, not these players. ${user.name}'s squad fights for the badge every session.`,
    buildOutcome: () => ({
      moraleDelta: 7,
      boardDelta: -1,
      fanDelta: 3,
      pressureDelta: -8,
      rivalryDelta: 0,
      headline: `Manager steps into line of fire to protect dressing room`,
      rivalReply: undefined,
      mediaReaction: `The dressing room responded strongly to the loyalty. Several journalists toned down individual criticism.`,
    }),
  },
];

export function buildDetailedPressConference(params: {
  season: number;
  week: number;
  userClub: Club;
  oppClub: Club;
  lastResult: { userGoals: number; oppGoals: number; oppName: string } | null;
  mediaPressure: number;
  injuredName?: string;
  breakoutName?: string;
}): PressConference {
  const { season, week, userClub, oppClub, lastResult, mediaPressure, injuredName, breakoutName } = params;
  const oppManager = getClubManagerName(oppClub.id, oppClub.name);
  const recentLosses = userClub.form.slice(-3).filter((r) => r === 'L').length;
  const recentWins = userClub.form.slice(-3).filter((r) => r === 'W').length;

  const journalists = [
    { name: 'David Kowal', outlet: 'The Touchline Herald' },
    { name: 'Claire Thornton', outlet: 'Weekend Football Weekly' },
    { name: 'Samuel Boateng', outlet: 'Continental Press' },
    { name: 'Sofia Lind', outlet: 'Monday Night Tactical' },
    { name: 'Liam Gallagher-Jones', outlet: 'European Sports Desk' },
  ];
  const j = journalists[(week + season * 3) % journalists.length];

  // Crisis interrogation when on a losing streak / heavy media heat
  if (recentLosses >= 2 || mediaPressure >= 72) {
    return {
      id: `pc-s${season}-w${week}`,
      week,
      season,
      stage: 'crisis',
      opponentClubId: oppClub.id,
      opponentManager: oppManager,
      contextLabel: `Crisis Briefing · ${recentLosses >= 2 ? `${recentLosses} defeats in last 3` : 'Heavy Media Heat'}`,
      journalist: j.name,
      outlet: j.outlet,
      question: `Supporters are restless and critics say ${userClub.name} look fragile. Facing ${oppManager}'s ${oppClub.name} next, are you feeling the pressure on your job?`,
      answered: false,
      options: [
        {
          id: 'defiant',
          tone: 'Defiant',
          label: `Pressure is part of football. I know this squad will turn it around — starting against ${oppClub.name}.`,
          moraleDelta: 5,
          boardDelta: 3,
          fanDelta: 4,
          pressureDelta: -6,
          rivalryDelta: -10,
          mediaReaction: `Your defiance bought breathing room and drew cheers from loyal supporters awaiting the ${oppClub.name} test.`,
          rivalReply: `${oppManager}: "When managers talk about turning corners, they usually need points first."`,
        },
        {
          id: 'demanding',
          tone: 'Demanding',
          label: `Standards have slipped and nobody is guaranteed a shirt. Everyone owes the fans a reaction this week.`,
          moraleDelta: -3,
          boardDelta: 6,
          fanDelta: 5,
          pressureDelta: -4,
          mediaReaction: `The board applauded the accountability, though a few senior players looked stung by the blunt tone.`,
        },
        {
          id: 'protective',
          tone: 'Protective',
          label: `Blame me, not the players. We are sticking together on the training pitch and tuning out the noise.`,
          moraleDelta: 7,
          boardDelta: -2,
          fanDelta: 1,
          pressureDelta: -2,
          mediaReaction: `A classic shield-the-squad stance steadied the dressing room, though pundits remained sceptical.`,
        },
        {
          id: 'mind-games',
          tone: 'Mind Games',
          label: `Maybe ask ${oppManager} why ${oppClub.name} struggled when teams stopped sitting deep against them.`,
          moraleDelta: 3,
          boardDelta: 0,
          fanDelta: 6,
          pressureDelta: 4,
          rivalryDelta: -24,
          mediaReaction: `Classic deflection! You shifted headlines straight off your form and onto ${oppManager}.`,
          rivalReply: `${oppManager}: "Deflecting won't save their defense this weekend. We'll be ready."`,
        },
      ],
    };
  }

  // Hot streak / title talk
  if (recentWins >= 3 || (lastResult && lastResult.userGoals >= lastResult.oppGoals + 3)) {
    return {
      id: `pc-s${season}-w${week}`,
      week,
      season,
      stage: 'title-race',
      opponentClubId: oppClub.id,
      opponentManager: oppManager,
      contextLabel: `Momentum Briefing · In Red-Hot Form`,
      journalist: j.name,
      outlet: j.outlet,
      question: `Everyone is raving about ${userClub.name}'s winning rhythm${breakoutName ? ` and ${breakoutName}'s breakout spark` : ''}. Can ${oppManager}'s ${oppClub.name} slow you down?`,
      answered: false,
      options: [
        {
          id: 'confident',
          tone: 'Confident',
          label: `Right now we fear nobody in this division. If ${oppClub.name} want points, they'll have to suffer for them.`,
          moraleDelta: 5,
          boardDelta: 3,
          fanDelta: 7,
          pressureDelta: 4,
          rivalryDelta: -16,
          mediaReaction: `Electric headline! Supporters roared with pride while pundits tipped you as the team to beat.`,
          rivalReply: `${oppManager}: "Confidence fades fast when the whistle blows. Let's see how they handle our tempo."`,
        },
        {
          id: 'measured',
          tone: 'Measured',
          label: `One match at a time. Momentum disappears the second you get arrogant — ${oppClub.name} are dangerous.`,
          moraleDelta: 2,
          boardDelta: 5,
          fanDelta: 2,
          pressureDelta: -5,
          rivalryDelta: 12,
          mediaReaction: `Cool-headed leadership earned rave reviews from former pros and calmed title hype.`,
          rivalReply: `${oppManager}: "Smart words — they clearly do their homework."`,
        },
        {
          id: 'mind-games',
          tone: 'Mind Games',
          label: `All the pressure is on ${oppManager}. We've got nothing to lose and everything to prove.`,
          moraleDelta: 3,
          boardDelta: 2,
          fanDelta: 5,
          pressureDelta: -3,
          rivalryDelta: -20,
          mediaReaction: `Clever framing turned the spotlight directly onto ${oppClub.name}'s dugout.`,
          rivalReply: `${oppManager}: "Oh please — look at the table and stop pretending they're underdogs."`,
        },
        {
          id: 'protective',
          tone: 'Protective',
          label: `Credit goes completely to the players and training staff. Keep your feet on the floor and keep working.`,
          moraleDelta: 6,
          boardDelta: 4,
          fanDelta: 3,
          pressureDelta: -4,
          mediaReaction: `The dressing room beamed at the humility — team spirit hit a new high.`,
        },
      ],
    };
  }

  // Standard Pre-Match / Rivalry Briefing
  return {
    id: `pc-s${season}-w${week}`,
    week,
    season,
    stage: 'pre-match',
    opponentClubId: oppClub.id,
    opponentManager: oppManager,
    contextLabel: `Pre-Match Press Conference · vs ${oppClub.name}`,
    journalist: j.name,
    outlet: j.outlet,
    question: `${oppManager} has ${oppClub.name} well drilled${injuredName ? `, and you're dealing with ${injuredName}'s fitness concern` : ''}. What message are you sending ahead of kickoff?`,
    answered: false,
    options: [
      {
        id: 'mind-games',
        tone: 'Mind Games',
        label: `${oppManager}'s teams always complain about tight games. We plan to make them very uncomfortable.`,
        moraleDelta: 3,
        boardDelta: 0,
        fanDelta: 6,
        pressureDelta: 4,
        rivalryDelta: -22,
        mediaReaction: `Spice added! Pre-match coverage immediately turned into a grudge match between both dugouts.`,
        rivalReply: `${oppManager}: "If they want a physical battle, they're welcome to try."`,
      },
      {
        id: 'diplomatic',
        tone: 'Diplomatic',
        label: `I admire what ${oppManager} has built at ${oppClub.name}. It'll be a fascinating tactical chess match.`,
        moraleDelta: 1,
        boardDelta: 3,
        fanDelta: 1,
        pressureDelta: -4,
        rivalryDelta: 14,
        mediaReaction: `Respectful exchanges drew praise for class ahead of a key fixture.`,
        rivalReply: `${oppManager}: "Always a pleasure competing against well-coached sides."`,
      },
      {
        id: 'assertive',
        tone: 'Assertive',
        label: `We focus on our principles: press bravely, control transitions, and impose our identity from minute one.`,
        moraleDelta: 4,
        boardDelta: 4,
        fanDelta: 4,
        pressureDelta: 1,
        mediaReaction: `Clear tactical conviction resonated with both fans and analysts.`,
      },
      {
        id: 'protective',
        tone: 'Protective',
        label: `No excuses about fitness or schedules — every member of this squad is trusted to step up.`,
        moraleDelta: 6,
        boardDelta: 2,
        fanDelta: 2,
        pressureDelta: -2,
        mediaReaction: `Bench and fringe players smiled hearing the manager's backing.`,
      },
    ],
  };
}

export function buildPostMatchPressConference(params: {
  season: number;
  week: number;
  userClub: Club;
  oppClub: Club;
  userGoals: number;
  oppGoals: number;
  motmName?: string;
  fixtureId: string;
}): PressConference {
  const { season, week, userClub, oppClub, userGoals, oppGoals, motmName, fixtureId } = params;
  const oppManager = getClubManagerName(oppClub.id, oppClub.name);
  const diff = userGoals - oppGoals;
  const resultTag =
    diff >= 3
      ? `Post-Match · Dominant ${userGoals}–${oppGoals} Win`
      : diff > 0
        ? `Post-Match · ${userGoals}–${oppGoals} Victory`
        : diff === 0
          ? `Post-Match · ${userGoals}–${oppGoals} Draw`
          : diff <= -3
            ? `Post-Match · Heavy ${userGoals}–${oppGoals} Defeat`
            : `Post-Match · ${userGoals}–${oppGoals} Defeat`;

  const journalists = [
    { name: 'Rachel Hughes', outlet: 'Touchline Live Post-Match' },
    { name: 'Marcus Reid', outlet: 'The Final Whistle' },
    { name: 'Elena Conti', outlet: 'EuroPitch Radio' },
    { name: 'Tomasz Nowak', outlet: 'Matchday Telegraph' },
  ];
  const j = journalists[(week + season) % journalists.length];

  if (diff > 0) {
    return {
      id: `pc-post-${fixtureId}`,
      week,
      season,
      stage: 'post-match',
      opponentClubId: oppClub.id,
      opponentManager: oppManager,
      contextLabel: resultTag,
      journalist: j.name,
      outlet: j.outlet,
      question: `${userClub.name} took all three points (${userGoals}–${oppGoals}) against ${oppManager}'s ${oppClub.name}${motmName ? ` with ${motmName} named Player of the Match` : ''}. What made the difference today?`,
      answered: false,
      options: [
        {
          id: 'praise-squad',
          tone: 'Protective',
          label: `The players executed the game plan with heart and discipline${motmName ? ` — ${motmName} was immense` : ''}. Full credit to the squad.`,
          moraleDelta: 5,
          boardDelta: 3,
          fanDelta: 4,
          pressureDelta: -6,
          mediaReaction: `A gracious reaction kept dressing-room morale soaring after the win over ${oppClub.name}.`,
        },
        {
          id: 'bold-statement',
          tone: 'Confident',
          label: `We controlled the game and deserved even more goals. This team is showing real championship grit.`,
          moraleDelta: 3,
          boardDelta: 2,
          fanDelta: 6,
          pressureDelta: -3,
          rivalryDelta: -10,
          mediaReaction: `Supporters loved the swagger as headlines praised ${userClub.name}'s statement victory.`,
          rivalReply: `${oppManager}: "They got the result today, fair enough — let's see where both clubs finish in May."`,
        },
        {
          id: 'stay-humble',
          tone: 'Measured',
          label: `Three big points, nothing more. We enjoy it tonight and switch focus immediately to next week's test.`,
          moraleDelta: 1,
          boardDelta: 5,
          fanDelta: 2,
          pressureDelta: -5,
          rivalryDelta: 8,
          mediaReaction: `The board applauded your calm focus and grounded mentality.`,
          rivalReply: `${oppManager}: "Credit to them — well-coached side, tight margins."`,
        },
        {
          id: 'cheeky-dig',
          tone: 'Mind Games',
          label: `I think ${oppManager} underestimated our tempo. Hopefully they're watching the highlights on the coach home.`,
          moraleDelta: 2,
          boardDelta: -1,
          fanDelta: 7,
          pressureDelta: 3,
          rivalryDelta: -22,
          mediaReaction: `Instant viral clip! Fans roared at the post-match dig aimed straight at ${oppManager}.`,
          rivalReply: `${oppManager}: "Classless remark. Remind me to pin that quote on our dressing room wall."`,
        },
      ],
    };
  }

  if (diff === 0) {
    return {
      id: `pc-post-${fixtureId}`,
      week,
      season,
      stage: 'post-match',
      opponentClubId: oppClub.id,
      opponentManager: oppManager,
      contextLabel: resultTag,
      journalist: j.name,
      outlet: j.outlet,
      question: `Honors even (${userGoals}–${oppGoals}) against ${oppClub.name}. Do you view this as a point gained or two points dropped?`,
      answered: false,
      options: [
        {
          id: 'accept-point',
          tone: 'Measured',
          label: `It was a fiercely contested match. Against a side like ${oppClub.name}, a hard-earned point keeps us moving.`,
          moraleDelta: 1,
          boardDelta: 2,
          fanDelta: 0,
          pressureDelta: -2,
          rivalryDelta: 6,
          mediaReaction: `Balanced assessment eased scrutiny after the stalemate.`,
          rivalReply: `${oppManager}: "Fair result on balance. Both sides worked tirelessly."`,
        },
        {
          id: 'two-dropped',
          tone: 'Demanding',
          label: `Honestly, two points dropped. We created enough chances to put ${oppClub.name} away and must be more clinical.`,
          moraleDelta: -2,
          boardDelta: 4,
          fanDelta: 4,
          pressureDelta: 1,
          mediaReaction: `High standards earned nods from demanding supporters and analysts.`,
        },
        {
          id: 'back-players',
          tone: 'Protective',
          label: `Effort was spot on from minute one to ninety. The goals will come if we keep playing with this courage.`,
          moraleDelta: 4,
          boardDelta: 0,
          fanDelta: 2,
          pressureDelta: -3,
          mediaReaction: `Players felt backed heading into training next week.`,
        },
        {
          id: 'criticize-style',
          tone: 'Mind Games',
          label: `${oppManager} came solely to waste time and park the bus. Hard to play football when one team refuses to attack.`,
          moraleDelta: 2,
          boardDelta: -1,
          fanDelta: 5,
          pressureDelta: 3,
          rivalryDelta: -18,
          mediaReaction: `Feisty post-match comments put the spotlight squarely on ${oppManager}'s tactics.`,
          rivalReply: `${oppManager}: "If they had the quality to break us down, they would have. Stop moaning."`,
        },
      ],
    };
  }

  return {
    id: `pc-post-${fixtureId}`,
    week,
    season,
    stage: 'post-match',
    opponentClubId: oppClub.id,
    opponentManager: oppManager,
    contextLabel: resultTag,
    journalist: j.name,
    outlet: j.outlet,
    question: `Tough ${userGoals}–${oppGoals} defeat against ${oppManager}'s ${oppClub.name}. What went wrong out there and how do you bounce back?`,
    answered: false,
    options: [
      {
        id: 'take-blame',
        tone: 'Protective',
        label: `That defeat is on me — my tactical setup fell short. The players gave everything and we'll respond together.`,
        moraleDelta: 5,
        boardDelta: -2,
        fanDelta: 2,
        pressureDelta: -3,
        mediaReaction: `Honesty calmed the squad and earned quiet respect for shielding the dressing room.`,
      },
      {
        id: 'demand-reaction',
        tone: 'Demanding',
        label: `Not good enough for this badge. We switched off in key moments and standards must sharpen immediately in training.`,
        moraleDelta: -3,
        boardDelta: 4,
        fanDelta: 4,
        pressureDelta: -2,
        mediaReaction: `Supporters appreciated the accountability while players got a clear wake-up call.`,
      },
      {
        id: 'defiant-comeback',
        tone: 'Defiant',
        label: `One bad day changes nothing. Judge us at the end of the season — this group knows how to fight back.`,
        moraleDelta: 2,
        boardDelta: 1,
        fanDelta: 3,
        pressureDelta: 2,
        rivalryDelta: -8,
        mediaReaction: `A defiant stance sparked debate in the studio, keeping expectations high for next week.`,
        rivalReply: `${oppManager}: "We'll see. They looked shaken once we pressed their back line."`,
      },
      {
        id: 'credit-opponent',
        tone: 'Diplomatic',
        label: `Credit to ${oppManager} and ${oppClub.name} — they punished our mistakes ruthlessly. We learn and move on.`,
        moraleDelta: 0,
        boardDelta: 2,
        fanDelta: -1,
        pressureDelta: -4,
        rivalryDelta: 14,
        mediaReaction: `Classy words earned goodwill from neutrals, though some fans wanted more fire.`,
        rivalReply: `${oppManager}: "Respect to them — always a tough fixture and they'll bounce back."`,
      },
    ],
  };
}

export function buildSeasonEndMediaReaction(params: {
  type: 'champion' | 'promoted' | 'european' | 'mid-table' | 'relegated' | 'sacked';
  clubName: string;
  leagueName: string;
  finalPosition: number;
  points: number;
  season: number;
  trophiesWon: string[];
}): { headline: string; mediaQuote: string; boardReaction: string; fanReaction: string } {
  const { type, clubName, leagueName, finalPosition, points, trophiesWon } = params;
  if (type === 'champion') {
    return {
      headline: `CHAMPIONS! ${clubName} conquer ${leagueName} with ${points} points!`,
      mediaQuote: `"History written! From opening whistle to trophy lift, ${clubName} proved the undisputed class of ${leagueName}${trophiesWon.length > 1 ? `, completing a memorable trophy haul (${trophiesWon.join(', ')})` : ''}."`,
      boardReaction: `Boardroom euphoria — full backing, record commercial interest, and an expanded budget await next season.`,
      fanReaction: `City streets erupt in green-and-gold celebrations! Supporters chant your name long into the night.`,
    };
  }
  if (type === 'promoted') {
    return {
      headline: `PROMOTED! ${clubName} earn top-flight football!`,
      mediaQuote: `"A dream campaign realized! Finishing #${finalPosition} on ${points} points sends ${clubName} surging up the pyramid."`,
      boardReaction: `The board hailed the promotion project as a landmark achievement and promised top-flight investment.`,
      fanReaction: `Pitch invasion scenes and tears of joy — the fans believe a golden era is beginning.`,
    };
  }
  if (type === 'european') {
    return {
      headline: `European nights await! ${clubName} secure #${finalPosition} finish`,
      mediaQuote: `"${clubName} delivered consistency and tactical edge to claim a coveted European qualification spot with ${points} points."`,
      boardReaction: `Strong satisfaction from the directors as continental football boosts revenue and club prestige.`,
      fanReaction: `Supporters are already planning away trips across Europe next campaign!`,
    };
  }
  if (type === 'relegated') {
    return {
      headline: `HEARTBREAK: ${clubName} relegated from ${leagueName}`,
      mediaQuote: `"A bitter blow. Finishing #${finalPosition} with ${points} points condemns ${clubName} to the drop after a turbulent season."`,
      boardReaction: `Directors demand urgent answers, financial tightening, and a clear rebuild strategy.`,
      fanReaction: `Supporters are devastated and furious — protests echo outside the stadium after the final whistle.`,
    };
  }
  if (type === 'sacked') {
    return {
      headline: `BREAKING: ${clubName} part ways with manager`,
      mediaQuote: `"Following sustained poor results and missed targets at #${finalPosition}, the board acted decisively to relieve the manager of duty."`,
      boardReaction: `Club statement: "We thank the manager for their efforts, but results fell short of our minimum standards."`,
      fanReaction: `A divided fanbase reflects on what went wrong — while lower-league chairmen watch your next move.`,
    };
  }
  return {
    headline: `${clubName} wrap up ${leagueName} in #${finalPosition} place`,
    mediaQuote: `"A solid #${finalPosition} campaign (${points} points) gives ${clubName} a foundation to push higher next season."`,
    boardReaction: `The board notes steady progress and expects sharper ambition in the upcoming transfer window.`,
    fanReaction: `Respectable finish — fans want exciting signings and a cup run next year.`,
  };
}

// ---------- RICH MANAGER PROFILES (FORMATION, PHILOSOPHY, TRAITS, PERSONALITY) ----------

const FORMATIONS_POOL: FormationId[] = ['4-3-3', '4-2-3-1', '4-4-2', '3-4-2-1', '3-5-2', '4-1-4-1', '5-3-2'];
const PHILOSOPHIES: ManagerPhilosophy[] = [
  'Gegenpress', 'Tiki-Taka', 'Counter-Attack', 'Pragmatic Block', 'Total Attack', 'Youth Development', 'Direct & Physical',
];
const TRAITS_POOL: ManagerTrait[] = [
  'Plays Youth', 'Signs Youth', 'Signs Established Stars', 'Tactical Tinkerer',
  'High-Intensity Pressing', 'Cup Specialist', 'Bargain Hunter', 'Possession Obsessive',
  'Media Friendly', 'Strict Disciplinarian',
];
const PERSONALITIES: ManagerPersonality[] = ['Charismatic', 'Pragmatic', 'Perfectionist', 'Fiery', 'Analytical', 'Mentor'];

const KNOWN_MANAGER_PROFILES: Record<string, Partial<ManagerProfile>> = {
  arsenal: { favoredFormation: '4-3-3', philosophy: 'Tiki-Taka', traits: ['Tactical Tinkerer', 'Possession Obsessive', 'Plays Youth'], personality: 'Perfectionist', age: 44, nationality: 'Spain' },
  mancity: { favoredFormation: '4-2-3-1', philosophy: 'Tiki-Taka', traits: ['Possession Obsessive', 'Tactical Tinkerer', 'Signs Established Stars'], personality: 'Perfectionist', age: 55, nationality: 'Spain' },
  liverpool: { favoredFormation: '4-2-3-1', philosophy: 'Gegenpress', traits: ['High-Intensity Pressing', 'Tactical Tinkerer', 'Media Friendly'], personality: 'Analytical', age: 47, nationality: 'Netherlands' },
  chelsea: { favoredFormation: '4-2-3-1', philosophy: 'Youth Development', traits: ['Plays Youth', 'Signs Youth', 'Possession Obsessive'], personality: 'Mentor', age: 41, nationality: 'England' },
  manutd: { favoredFormation: '3-4-2-1', philosophy: 'Gegenpress', traits: ['High-Intensity Pressing', 'Strict Disciplinarian', 'Plays Youth'], personality: 'Charismatic', age: 41, nationality: 'Portugal' },
  brighton: { favoredFormation: '4-2-3-1', philosophy: 'Youth Development', traits: ['Plays Youth', 'Signs Youth', 'Bargain Hunter'], personality: 'Analytical', age: 33, nationality: 'Germany' },
  realmadrid: { favoredFormation: '4-3-3', philosophy: 'Total Attack', traits: ['Signs Established Stars', 'Cup Specialist', 'Tactical Tinkerer'], personality: 'Charismatic', age: 44, nationality: 'Spain' },
  barcelona: { favoredFormation: '4-2-3-1', philosophy: 'Gegenpress', traits: ['High-Intensity Pressing', 'Plays Youth', 'Possession Obsessive'], personality: 'Perfectionist', age: 61, nationality: 'Germany' },
  atletico: { favoredFormation: '4-4-2', philosophy: 'Pragmatic Block', traits: ['Strict Disciplinarian', 'Cup Specialist', 'Signs Established Stars'], personality: 'Fiery', age: 56, nationality: 'Argentina' },
  bayern: { favoredFormation: '4-2-3-1', philosophy: 'Total Attack', traits: ['Possession Obsessive', 'Signs Established Stars', 'High-Intensity Pressing'], personality: 'Charismatic', age: 40, nationality: 'Belgium' },
  dortmund: { favoredFormation: '4-2-3-1', philosophy: 'Gegenpress', traits: ['Signs Youth', 'High-Intensity Pressing', 'Strict Disciplinarian'], personality: 'Fiery', age: 54, nationality: 'Croatia' },
  inter: { favoredFormation: '3-5-2', philosophy: 'Counter-Attack', traits: ['Tactical Tinkerer', 'Cup Specialist', 'Signs Established Stars'], personality: 'Analytical', age: 45, nationality: 'Romania' },
  milan: { favoredFormation: '4-3-3', philosophy: 'Pragmatic Block', traits: ['Strict Disciplinarian', 'Signs Established Stars', 'Cup Specialist'], personality: 'Pragmatic', age: 59, nationality: 'Italy' },
  napoli: { favoredFormation: '3-5-2', philosophy: 'Pragmatic Block', traits: ['Strict Disciplinarian', 'Signs Established Stars', 'High-Intensity Pressing'], personality: 'Fiery', age: 57, nationality: 'Italy' },
  roma: { favoredFormation: '3-4-2-1', philosophy: 'Gegenpress', traits: ['High-Intensity Pressing', 'Plays Youth', 'Tactical Tinkerer'], personality: 'Fiery', age: 68, nationality: 'Italy' },
  astonvilla: { favoredFormation: '4-2-3-1', philosophy: 'Counter-Attack', traits: ['Cup Specialist', 'Tactical Tinkerer', 'Strict Disciplinarian'], personality: 'Perfectionist', age: 54, nationality: 'Spain' },
  newcastle: { favoredFormation: '4-3-3', philosophy: 'Gegenpress', traits: ['High-Intensity Pressing', 'Media Friendly', 'Signs Established Stars'], personality: 'Mentor', age: 48, nationality: 'England' },
  tottenham: { favoredFormation: '4-2-3-1', philosophy: 'Pragmatic Block', traits: ['Bargain Hunter', 'Tactical Tinkerer', 'Media Friendly'], personality: 'Pragmatic', age: 52, nationality: 'Denmark' },
  psg: { favoredFormation: '4-3-3', philosophy: 'Tiki-Taka', traits: ['Possession Obsessive', 'Plays Youth', 'Tactical Tinkerer'], personality: 'Fiery', age: 56, nationality: 'Spain' },
};

const COUNTRY_NAT: Record<string, string> = {
  ENG: 'England',
  ESP: 'Spain',
  GER: 'Germany',
  ITA: 'Italy',
};

const FREE_AGENT_MANAGER_NAMES = [
  'Zinedine Zidane', 'Jürgen Klopp', 'Thomas Tuchel', 'Mauricio Pochettino',
  'Roberto De Zerbi', 'Thiago Motta', 'Julen Lopetegui', 'Marco Rose',
  'Sergio Conceição', 'Graham Potter', 'Rafa Benítez', 'Ralph Hasenhüttl',
  'Niko Kovač', 'Luciano Spalletti', 'Patrick Vieira', 'Steven Gerrard',
  'Frank Lampard', 'Michael Carrick', 'Liam Manning', 'Kieran McKenna',
];

function validPersonality(p: string | undefined, fallback: ManagerPersonality): ManagerPersonality {
  return PERSONALITIES.includes(p as ManagerPersonality) ? (p as ManagerPersonality) : fallback;
}

export function buildManagerProfileForClub(club: Club, overrideName?: string): ManagerProfile {
  const h = hashId(club.id + club.name);
  const name = overrideName ?? getClubManagerName(club.id, club.name);
  const known = KNOWN_MANAGER_PROFILES[club.id];
  const traits: ManagerTrait[] = known?.traits && known.traits.length > 0
    ? known.traits.slice(0, 3)
    : (() => {
        const list: ManagerTrait[] = [];
        const t1 = TRAITS_POOL[h % TRAITS_POOL.length];
        const t2 = TRAITS_POOL[(h >> 3) % TRAITS_POOL.length];
        const t3 = TRAITS_POOL[(h >> 6) % TRAITS_POOL.length];
        list.push(t1);
        if (!list.includes(t2)) list.push(t2);
        if (!list.includes(t3) && club.reputation >= 66) list.push(t3);
        return list;
      })();

  return {
    id: `mgr-${club.id}`,
    name,
    clubId: club.id,
    nationality: known?.nationality ?? COUNTRY_NAT[club.country ?? 'ENG'] ?? 'England',
    age: known?.age ?? 36 + (h % 28),
    reputation: Math.max(40, Math.min(96, club.reputation + ((h % 7) - 3))),
    favoredFormation: known?.favoredFormation ?? FORMATIONS_POOL[h % FORMATIONS_POOL.length],
    philosophy: known?.philosophy ?? PHILOSOPHIES[(h >> 2) % PHILOSOPHIES.length],
    traits,
    personality: validPersonality(known?.personality, PERSONALITIES[(h >> 4) % PERSONALITIES.length]),
    seasonsAtClub: 1 + (h % 4),
    trophiesWon: club.reputation >= 84 ? 3 + (h % 14) : club.reputation >= 72 ? h % 5 : 0,
  };
}

function clampAttr(v: number): number {
  return Math.max(30, Math.min(99, Math.round(v)));
}

export function createDefaultManagerPlaystyleStats(): ManagerPlaystyleStats {
  return {
    matchesPlayed: 0,
    matchesWon: 0,
    matchesDrawn: 0,
    matchesLost: 0,
    goalsScored: 0,
    goalsConceded: 0,
    cleanSheets: 0,
    highPressMatches: 0,
    possessionMatches: 0,
    counterMatches: 0,
    directMatches: 0,
    wingPlayMatches: 0,
    youthStarts: 0,
    totalStarts: 0,
    youthPromoted: 0,
    youngSignings: 0,
    starSignings: 0,
    bargainSignings: 0,
    tacticalChanges: 0,
    cupWins: 0,
    cupFinals: 0,
    pressWarmAnswers: 0,
    pressFieryAnswers: 0,
    pepTalksPassionate: 0,
    pepTalksStrict: 0,
  };
}

/** Deterministic authentic attributes for AI managers derived from reputation, philosophy, and traits. */
export function buildManagerAttributes(
  reputation: number,
  philosophy: ManagerPhilosophy,
  traits: ManagerTrait[],
  seedStr = 'mgr',
): ManagerAttributes {
  const h = hashId(seedStr);
  const jitter = (shift: number) => ((h >> shift) % 7) - 3;
  const base = Math.max(42, Math.min(90, reputation - 4));
  return {
    attacking: clampAttr(
      base + jitter(0) + (philosophy === 'Total Attack' ? 11 : philosophy === 'Gegenpress' || philosophy === 'Tiki-Taka' ? 7 : philosophy === 'Pragmatic Block' ? -5 : 2),
    ),
    defending: clampAttr(
      base + jitter(3) + (philosophy === 'Pragmatic Block' ? 12 : philosophy === 'Counter-Attack' ? 8 : philosophy === 'Total Attack' ? -6 : 1),
    ),
    tactical: clampAttr(
      base + jitter(6) + (traits.includes('Tactical Tinkerer') ? 10 : 0) + (philosophy === 'Tiki-Taka' ? 6 : 2),
    ),
    youthDev: clampAttr(
      base + jitter(9) + (philosophy === 'Youth Development' ? 14 : 0) + (traits.includes('Plays Youth') ? 8 : 0) + (traits.includes('Signs Youth') ? 5 : 0),
    ),
    manManagement: clampAttr(
      base + jitter(12) + (traits.includes('Media Friendly') ? 8 : 0) + (traits.includes('Strict Disciplinarian') ? 3 : 0),
    ),
    negotiation: clampAttr(
      base + jitter(15) + (traits.includes('Bargain Hunter') ? 11 : 0) + (traits.includes('Signs Established Stars') ? 6 : 0),
    ),
    scouting: clampAttr(
      base + jitter(18) + (traits.includes('Signs Youth') ? 9 : 0) + (traits.includes('Bargain Hunter') ? 7 : 0),
    ),
    discipline: clampAttr(
      base + jitter(21) + (traits.includes('Strict Disciplinarian') ? 14 : 0) + (traits.includes('High-Intensity Pressing') ? 6 : 0),
    ),
  };
}

/**
 * Dynamically inspects how the user actually plays the game and computes:
 * - their evolving Manager Attributes
 * - their earned Manager Traits (with human-readable reasons!)
 * - their emergent Philosophy & Personality
 */
export function computeUserManagerIdentity(
  stats: ManagerPlaystyleStats | undefined,
  reputation: number,
  trophiesWon: number,
  fallbackMentality?: string,
): {
  attributes: ManagerAttributes;
  traits: ManagerTrait[];
  traitReasons: Record<string, string>;
  philosophy: ManagerPhilosophy;
  personality: ManagerPersonality;
} {
  const s = stats ?? createDefaultManagerPlaystyleStats();
  const played = Math.max(1, s.matchesPlayed);
  const youthRatio = s.totalStarts > 0 ? s.youthStarts / s.totalStarts : 0;
  const winRate = s.matchesPlayed > 0 ? s.matchesWon / played : 0.45;
  const gpg = s.matchesPlayed > 0 ? s.goalsScored / played : 1.4;
  const ga = s.matchesPlayed > 0 ? s.goalsConceded / played : 1.2;
  const csRate = s.matchesPlayed > 0 ? s.cleanSheets / played : 0.25;

  const traits: ManagerTrait[] = [];
  const traitReasons: Record<string, string> = {};
  const addTrait = (t: ManagerTrait, reason: string) => {
    if (!traits.includes(t) && traits.length < 4) {
      traits.push(t);
      traitReasons[t] = reason;
    }
  };

  if (s.highPressMatches >= 3 && s.highPressMatches / played >= 0.4) {
    addTrait('High-Intensity Pressing', `Used high-press / Gegenpress in ${s.highPressMatches} matches`);
  }
  if (s.possessionMatches >= 3 && s.possessionMatches / played >= 0.4) {
    addTrait('Possession Obsessive', `Played possession / Tiki-Taka in ${s.possessionMatches} matches`);
  }
  if (youthRatio >= 0.16 && s.matchesPlayed >= 2) {
    addTrait('Plays Youth', `Gave U21 players ${Math.round(youthRatio * 100)}% of starting XI spots`);
  } else if (s.youthPromoted >= 2) {
    addTrait('Plays Youth', `Promoted ${s.youthPromoted} academy prospects to the first team`);
  }
  if (s.youngSignings >= 2) {
    addTrait('Signs Youth', `Recruited ${s.youngSignings} prospects aged 22 or younger`);
  }
  if (s.starSignings >= 2) {
    addTrait('Signs Established Stars', `Signed ${s.starSignings} high-profile players (80+ OVR)`);
  }
  if (s.bargainSignings >= 2) {
    addTrait('Bargain Hunter', `Pulled off ${s.bargainSignings} free-agent or value signings`);
  }
  if (s.cupWins >= 1 || s.cupFinals >= 2 || trophiesWon >= 2) {
    addTrait('Cup Specialist', `${s.cupWins} cup win${s.cupWins === 1 ? '' : 's'} & ${s.cupFinals} final appearance${s.cupFinals === 1 ? '' : 's'}`);
  }
  if (s.tacticalChanges >= 4) {
    addTrait('Tactical Tinkerer', `Adapted shape/style ${s.tacticalChanges} times during your career`);
  }
  if (s.pressWarmAnswers >= 3 && s.pressWarmAnswers > s.pressFieryAnswers) {
    addTrait('Media Friendly', `Composed & supportive tone in ${s.pressWarmAnswers} press briefings`);
  }
  if (s.pepTalksStrict + s.pressFieryAnswers >= 4) {
    addTrait('Strict Disciplinarian', `Demanding leadership across ${s.pepTalksStrict + s.pressFieryAnswers} speeches & briefings`);
  }

  // Ensure new careers have a sensible starting badge while learning real habits
  if (traits.length === 0) {
    addTrait('Tactical Tinkerer', 'Still forging your signature managerial identity on the touchline');
  }

  // Derive emergent Philosophy from dominant style played
  const styleBuckets: Array<{ id: ManagerPhilosophy; val: number }> = [
    { id: 'Gegenpress', val: s.highPressMatches },
    { id: 'Tiki-Taka', val: s.possessionMatches },
    { id: 'Counter-Attack', val: s.counterMatches },
    { id: 'Direct & Physical', val: s.directMatches },
    { id: 'Youth Development', val: Math.round(youthRatio * played * 0.85) + s.youthPromoted },
    { id: 'Total Attack', val: gpg >= 2.3 && s.matchesPlayed >= 4 ? Math.round(played * 0.8) : 0 },
    { id: 'Pragmatic Block', val: csRate >= 0.45 && s.matchesPlayed >= 4 && s.possessionMatches < s.counterMatches + s.directMatches + 1 ? Math.round(played * 0.8) : 0 },
  ];
  styleBuckets.sort((a, b) => b.val - a.val);
  const philosophy: ManagerPhilosophy =
    styleBuckets[0].val >= 2 ? styleBuckets[0].id : mentalityToPhilosophy(fallbackMentality);

  // Derive Personality from press/pep-talk behavior
  let personality: ManagerPersonality = 'Pragmatic';
  if (s.pressWarmAnswers >= 4 && s.pepTalksPassionate >= 3) personality = 'Charismatic';
  else if (s.pressFieryAnswers >= 3 || s.pepTalksStrict >= 3) personality = 'Fiery';
  else if (s.youthPromoted >= 2 || youthRatio >= 0.2) personality = 'Mentor';
  else if (s.tacticalChanges >= 5) personality = 'Analytical';
  else if (winRate >= 0.68 && s.matchesPlayed >= 6) personality = 'Perfectionist';

  // Compute live evolving Manager Attributes (grow with reputation & actual gameplay habits!)
  const base = Math.max(40, Math.min(84, 34 + reputation * 0.56));
  const attributes: ManagerAttributes = {
    attacking: clampAttr(base + (gpg - 1.3) * 14 + s.matchesWon * 0.2),
    defending: clampAttr(base + (1.35 - ga) * 14 + csRate * 12),
    tactical: clampAttr(base + Math.min(14, s.tacticalChanges * 1.3) + winRate * 8 + trophiesWon * 2.5),
    youthDev: clampAttr(base + Math.min(16, s.youthPromoted * 4 + youthRatio * 28 + s.youngSignings * 2)),
    manManagement: clampAttr(base + Math.min(15, (s.pressWarmAnswers + s.pepTalksPassionate) * 1.8) + winRate * 6),
    negotiation: clampAttr(base + Math.min(15, s.bargainSignings * 3.5 + s.starSignings * 2.5)),
    scouting: clampAttr(base + Math.min(15, s.youngSignings * 3 + s.bargainSignings * 2.5)),
    discipline: clampAttr(base + Math.min(16, (s.pepTalksStrict + s.pressFieryAnswers) * 2.2) + (s.highPressMatches > 2 ? 4 : 0)),
  };

  return { attributes, traits, traitReasons, philosophy, personality };
}

export interface ManagerTraitProgressItem {
  trait: ManagerTrait;
  unlocked: boolean;
  progressPct: number; // 0-100
  currentLabel: string;
  thresholdLabel: string;
  triggerHint: string;
}

/** Exposes exact progress toward every recognized manager playstyle trait matching computeUserManagerIdentity. */
export function getManagerTraitProgress(
  stats: ManagerPlaystyleStats | undefined,
  trophiesWon: number,
): ManagerTraitProgressItem[] {
  const s = stats ?? createDefaultManagerPlaystyleStats();
  const played = Math.max(1, s.matchesPlayed);
  const youthRatio = s.totalStarts > 0 ? s.youthStarts / s.totalStarts : 0;
  const highPressRatio = s.matchesPlayed > 0 ? s.highPressMatches / played : 0;
  const possessionRatio = s.matchesPlayed > 0 ? s.possessionMatches / played : 0;
  const strictTotal = s.pepTalksStrict + s.pressFieryAnswers;

  const pct = (v: number, target: number) => Math.max(0, Math.min(100, Math.round((v / target) * 100)));

  return [
    {
      trait: 'High-Intensity Pressing',
      unlocked: s.highPressMatches >= 3 && highPressRatio >= 0.4,
      progressPct: s.highPressMatches >= 3 && highPressRatio >= 0.4
        ? 100
        : Math.min(pct(s.highPressMatches, 3), s.matchesPlayed >= 3 ? pct(highPressRatio, 0.4) : 100),
      currentLabel: `${s.highPressMatches} matches (${Math.round(highPressRatio * 100)}%)`,
      thresholdLabel: '3+ matches & ≥40% high-press',
      triggerHint: 'Play Gegenpress / high-press tactics consistently.',
    },
    {
      trait: 'Possession Obsessive',
      unlocked: s.possessionMatches >= 3 && possessionRatio >= 0.4,
      progressPct: s.possessionMatches >= 3 && possessionRatio >= 0.4
        ? 100
        : Math.min(pct(s.possessionMatches, 3), s.matchesPlayed >= 3 ? pct(possessionRatio, 0.4) : 100),
      currentLabel: `${s.possessionMatches} matches (${Math.round(possessionRatio * 100)}%)`,
      thresholdLabel: '3+ matches & ≥40% possession',
      triggerHint: 'Deploy Tiki-Taka / possession-heavy setups.',
    },
    {
      trait: 'Plays Youth',
      unlocked: (youthRatio >= 0.16 && s.matchesPlayed >= 2) || s.youthPromoted >= 2,
      progressPct: (youthRatio >= 0.16 && s.matchesPlayed >= 2) || s.youthPromoted >= 2
        ? 100
        : Math.max(s.matchesPlayed >= 2 ? pct(youthRatio, 0.16) : 0, pct(s.youthPromoted, 2)),
      currentLabel: `${Math.round(youthRatio * 100)}% U21 starts · ${s.youthPromoted} promoted`,
      thresholdLabel: '≥16% U21 starts (2+ games) or 2 promotions',
      triggerHint: 'Start U21 players or promote academy prospects.',
    },
    {
      trait: 'Signs Youth',
      unlocked: s.youngSignings >= 2,
      progressPct: pct(s.youngSignings, 2),
      currentLabel: `${s.youngSignings} U22 signings`,
      thresholdLabel: '2+ signings aged ≤22',
      triggerHint: 'Invest in young prospects in the transfer market.',
    },
    {
      trait: 'Signs Established Stars',
      unlocked: s.starSignings >= 2,
      progressPct: pct(s.starSignings, 2),
      currentLabel: `${s.starSignings} star signings`,
      thresholdLabel: '2+ signings rated 80+ OVR',
      triggerHint: 'Bring in marquee first-team players.',
    },
    {
      trait: 'Bargain Hunter',
      unlocked: s.bargainSignings >= 2,
      progressPct: pct(s.bargainSignings, 2),
      currentLabel: `${s.bargainSignings} value deals`,
      thresholdLabel: '2+ free-agent or bargain signings',
      triggerHint: 'Exploit Bosman deals and undervalued targets.',
    },
    {
      trait: 'Cup Specialist',
      unlocked: s.cupWins >= 1 || s.cupFinals >= 2 || trophiesWon >= 2,
      progressPct: s.cupWins >= 1 || s.cupFinals >= 2 || trophiesWon >= 2
        ? 100
        : Math.max(pct(s.cupFinals, 2), pct(trophiesWon, 2)),
      currentLabel: `${s.cupWins} cup wins · ${s.cupFinals} finals · ${trophiesWon} trophies`,
      thresholdLabel: '1 cup win, 2 finals, or 2+ trophies',
      triggerHint: 'Go deep in domestic cups and European knockouts.',
    },
    {
      trait: 'Tactical Tinkerer',
      unlocked: s.tacticalChanges >= 4,
      progressPct: pct(s.tacticalChanges, 4),
      currentLabel: `${s.tacticalChanges} tactical changes`,
      thresholdLabel: '4+ formation/style adjustments',
      triggerHint: 'Adapt formation, mentality, or pressing between games.',
    },
    {
      trait: 'Media Friendly',
      unlocked: s.pressWarmAnswers >= 3 && s.pressWarmAnswers > s.pressFieryAnswers,
      progressPct: s.pressWarmAnswers >= 3 && s.pressWarmAnswers > s.pressFieryAnswers
        ? 100
        : pct(s.pressWarmAnswers, 3),
      currentLabel: `${s.pressWarmAnswers} warm vs ${s.pressFieryAnswers} fiery`,
      thresholdLabel: '3+ warm answers & more than fiery',
      triggerHint: 'Keep a calm, supportive tone in press conferences.',
    },
    {
      trait: 'Strict Disciplinarian',
      unlocked: strictTotal >= 4,
      progressPct: pct(strictTotal, 4),
      currentLabel: `${strictTotal} demanding talks`,
      thresholdLabel: '4+ strict pep talks / fiery briefings',
      triggerHint: 'Use demanding team talks and sharp media replies.',
    },
  ];
}

export interface UserManagerContext {
  userClubId: string;
  managerName: string;
  nationality?: string;
  reputation?: number;
  formation?: FormationId;
  trophiesWon?: number;
  seasonsAtClub?: number;
  mentality?: string;
  playstyleStats?: ManagerPlaystyleStats;
}

function mentalityToPhilosophy(mentality?: string): ManagerPhilosophy {
  if (mentality === 'Attacking') return 'Total Attack';
  if (mentality === 'Positive') return 'Gegenpress';
  if (mentality === 'Cautious') return 'Counter-Attack';
  if (mentality === 'Defensive') return 'Pragmatic Block';
  return 'Tiki-Taka';
}

export function buildUserManagerProfile(
  club: Club,
  ctx: UserManagerContext,
): ManagerProfile {
  const rep = ctx.reputation ?? Math.max(45, club.reputation);
  const trophies = ctx.trophiesWon ?? 0;
  const identity = computeUserManagerIdentity(ctx.playstyleStats, rep, trophies, ctx.mentality);
  return {
    id: 'mgr-user',
    name: ctx.managerName,
    clubId: club.id,
    nationality: ctx.nationality ?? 'England',
    age: 38,
    reputation: rep,
    favoredFormation: ctx.formation ?? '4-2-3-1',
    philosophy: identity.philosophy,
    traits: identity.traits,
    personality: identity.personality,
    attributes: identity.attributes,
    seasonsAtClub: ctx.seasonsAtClub ?? 1,
    trophiesWon: trophies,
    isUser: true,
  };
}

export function buildInitialManagers(
  clubs: Club[],
  userClubId: string,
  userCtx?: Omit<UserManagerContext, 'userClubId'>,
): ManagerProfile[] {
  const userClub = clubs.find((c) => c.id === userClubId);
  const list: ManagerProfile[] = clubs
    .filter((c) => c.id !== userClubId)
    .map((c) => {
      const m = buildManagerProfileForClub(c);
      return { ...m, attributes: buildManagerAttributes(m.reputation, m.philosophy, m.traits, m.id) };
    });

  // Track the user manager explicitly so awards, overviews, and job moves always reflect them
  if (userClub && userCtx?.managerName) {
    list.push(
      buildUserManagerProfile(userClub, {
        userClubId,
        ...userCtx,
      }),
    );
  }

  // Add a pool of realistic unemployed managers for AI hiring carousel
  FREE_AGENT_MANAGER_NAMES.forEach((name, idx) => {
    const h = hashId(name + idx);
    const philosophy = PHILOSOPHIES[(h >> 2) % PHILOSOPHIES.length];
    const traits = [TRAITS_POOL[h % TRAITS_POOL.length], TRAITS_POOL[(h >> 3) % TRAITS_POOL.length]].filter((v, i, a) => a.indexOf(v) === i);
    const reputation = 64 + (h % 28);
    list.push({
      id: `mgr-free-${idx + 1}`,
      name,
      clubId: null,
      nationality: ['France', 'Germany', 'Spain', 'Italy', 'England', 'Portugal', 'Argentina'][h % 7],
      age: 40 + (h % 22),
      reputation,
      favoredFormation: FORMATIONS_POOL[h % FORMATIONS_POOL.length],
      philosophy,
      traits,
      personality: PERSONALITIES[(h >> 4) % PERSONALITIES.length],
      attributes: buildManagerAttributes(reputation, philosophy, traits, name),
      seasonsAtClub: 0,
      trophiesWon: h % 8,
    });
  });
  return list;
}

export function getClubManagerProfile(
  club: Club,
  managers?: ManagerProfile[],
  userCtx?: UserManagerContext,
): ManagerProfile {
  if (userCtx && club.id === userCtx.userClubId) {
    const existingUser = managers?.find((m) => m.isUser || m.id === 'mgr-user');
    return buildUserManagerProfile(club, {
      ...userCtx,
      seasonsAtClub: userCtx.seasonsAtClub ?? existingUser?.seasonsAtClub ?? 1,
      trophiesWon: userCtx.trophiesWon ?? existingUser?.trophiesWon ?? 0,
    });
  }
  const found = managers?.find((m) => m.clubId === club.id && !m.isUser && m.id !== 'mgr-user');
  if (found) {
    return found.attributes
      ? found
      : { ...found, attributes: buildManagerAttributes(found.reputation, found.philosophy, found.traits, found.id) };
  }
  const built = buildManagerProfileForClub(club);
  return { ...built, attributes: buildManagerAttributes(built.reputation, built.philosophy, built.traits, built.id) };
}

/** Simulates AI club sackings, resignations, and managerial hires across seasons/mid-season. */
export function simulateAiManagerMovements(params: {
  clubs: Club[];
  managers: ManagerProfile[];
  userClubId: string;
  season: number;
  week: number;
  maxMoves?: number;
}): { managers: ManagerProfile[]; movements: ManagerMovementLog[] } {
  const { clubs, userClubId, season, week, maxMoves = 4 } = params;
  const nextManagers = params.managers.map((m) => ({ ...m, traits: [...m.traits] }));
  const movements: ManagerMovementLog[] = [];

  // Identify underperforming AI clubs relative to their reputation/strength
  const candidates = clubs
    .filter((c) => c.id !== userClubId && !c.isGuestEuroClub && c.played >= 6)
    .map((c) => {
      const ppg = c.points / Math.max(1, c.played);
      const expectedPpg = 0.7 + (c.strength - 55) * 0.042;
      const deficit = expectedPpg - ppg;
      return { club: c, deficit };
    })
    .filter((x) => x.deficit > 0.35)
    .sort((a, b) => b.deficit - a.deficit)
    .slice(0, maxMoves);

  for (const { club } of candidates) {
    const outgoing = nextManagers.find((m) => m.clubId === club.id && !m.isUser && m.id !== 'mgr-user');
    const freePool = nextManagers
      .filter((m) => m.clubId === null && m.id !== outgoing?.id && !m.isUser && m.id !== 'mgr-user')
      .sort((a, b) => Math.abs(a.reputation - club.reputation) - Math.abs(b.reputation - club.reputation));
    const incoming = freePool[Math.floor(Math.random() * Math.min(3, Math.max(1, freePool.length)))];
    if (!incoming) continue;

    if (outgoing) {
      outgoing.clubId = null;
      outgoing.seasonsAtClub = 0;
    }
    incoming.clubId = club.id;
    incoming.seasonsAtClub = 1;

    movements.push({
      id: `mv-s${season}-w${week}-${club.id}`,
      season,
      week,
      clubId: club.id,
      clubName: club.name,
      outManager: outgoing?.name,
      inManager: incoming.name,
      reason: 'Sacked',
    });
  }

  return { managers: nextManagers, movements };
}

/** Rich dynamic press conference generator reacting to live streaks, injuries, title races, transfers, cups, and deadline day. */
export function buildDynamicStoryPressConference(params: {
  season: number;
  week: number;
  userClub: Club;
  oppClub: Club;
  leagueRank: number;
  totalTeams: number;
  recentForm: ('W' | 'D' | 'L')[];
  injuredCount: number;
  topScorerName?: string;
  breakoutName?: string;
  recentSigningName?: string;
  deadlineDay?: boolean;
}): PressConference {
  const {
    season, week, userClub, oppClub, leagueRank, totalTeams,
    recentForm, injuredCount, topScorerName, breakoutName, recentSigningName, deadlineDay,
  } = params;
  const oppMgr = getClubManagerName(oppClub.id, oppClub.name);
  const wins = recentForm.filter((r) => r === 'W').length;
  const losses = recentForm.filter((r) => r === 'L').length;
  const journalists = [
    { name: 'David Ornstein', outlet: 'European Football Report' },
    { name: 'Rachel Hughes', outlet: 'Touchline Live' },
    { name: 'Fabrizio Romano', outlet: 'Here We Go Briefing' },
    { name: 'Helena Lindholm', outlet: 'Continental Tactics' },
    { name: 'Marcus Reid', outlet: 'The Final Whistle' },
    { name: 'Elena Conti', outlet: 'EuroPitch Radio' },
  ];
  const j = journalists[(season * 7 + week * 3) % journalists.length];

  type Template = { contextLabel: string; stage: PressConference['stage']; question: string; options: PressOption[] };
  const templates: Template[] = [];

  if (deadlineDay) {
    templates.push({
      contextLabel: 'Transfer Deadline Day',
      stage: 'pre-match',
      question: `The transfer clock is ticking down! Fans are refreshing their feeds — is ${userClub.name} expecting any late deadline-day drama before the window slams shut?`,
      options: [
        { id: 'dd-calm', tone: 'Measured', label: 'We trust our planning and never panic-buy on deadline day.', moraleDelta: 3, boardDelta: 4, fanDelta: 0, pressureDelta: -3, mediaReaction: 'Supporters respected the calm discipline while the board backed your restraint.' },
        { id: 'dd-tease', tone: 'Assertive', label: 'Stay tuned — if the right opportunity appears, our board will act fast.', moraleDelta: 1, boardDelta: 0, fanDelta: 6, pressureDelta: 4, mediaReaction: 'Social media exploded with late-night transfer speculation!' },
        { id: 'dd-back', tone: 'Protective', label: 'Our best signing is the group already inside this dressing room.', moraleDelta: 6, boardDelta: 2, fanDelta: 2, pressureDelta: -2, mediaReaction: 'Current starters beamed with confidence heading into the weekend.' },
      ],
    });
  }
  if (losses >= 3) {
    templates.push({
      contextLabel: 'Crisis Briefing',
      stage: 'crisis',
      question: `${losses} defeats in your last ${recentForm.length} games have intensified scrutiny ahead of facing ${oppClub.name}. Are you feeling the heat from the boardroom?`,
      options: [
        { id: 'cr-def', tone: 'Defiant', label: 'Judge the project over a season, not a rough fortnight. We will turn this corner.', moraleDelta: 4, boardDelta: 1, fanDelta: 3, pressureDelta: -2, mediaReaction: 'A defiant stand steadied nerves in the dressing room.' },
        { id: 'cr-acc', tone: 'Demanding', label: 'We have fallen short of standards. Players know shirts are up for grabs against ' + oppClub.name + '.', moraleDelta: -2, boardDelta: 5, fanDelta: 4, pressureDelta: -4, mediaReaction: 'Directors applauded the honesty as competition for places heated up.' },
        { id: 'cr-shield', tone: 'Protective', label: 'I take full responsibility. Back the players — they are giving everything for this badge.', moraleDelta: 6, boardDelta: -2, fanDelta: 2, pressureDelta: -3, mediaReaction: 'The dressing room rallied fiercely around your leadership.' },
      ],
    });
  }
  if (wins >= 4) {
    templates.push({
      contextLabel: 'Winning Streak',
      stage: 'title-race',
      question: `Four-plus wins on the bounce! Pundits are tipping ${userClub.name} as the team nobody wants to face right now. How do you keep feet on the ground before ${oppClub.name}?`,
      options: [
        { id: 'ws-humble', tone: 'Measured', label: 'Momentum is fragile. Respect ' + oppClub.name + ', keep standards ruthless, and earn the next three points.', moraleDelta: 2, boardDelta: 5, fanDelta: 2, pressureDelta: -4, mediaReaction: 'Analysts praised your relentless focus amid soaring hype.' },
        { id: 'ws-bold', tone: 'Confident', label: 'When we hit our rhythm, nobody in this league can live with our tempo.', moraleDelta: 5, boardDelta: 1, fanDelta: 7, pressureDelta: 2, rivalryDelta: -14, mediaReaction: 'Fans roared as rival bosses bristled at the swagger.', rivalReply: `${oppMgr}: "Bold talk. Let's see how loud they are after 90 minutes."` },
        { id: 'ws-mind', tone: 'Mind Games', label: `${oppMgr}'s side looks nervous on tape. If we start fast, they'll crack early.`, moraleDelta: 2, boardDelta: -1, fanDelta: 5, pressureDelta: 3, rivalryDelta: -22, mediaReaction: 'A classic touchline needle lit up the pre-match headlines.', rivalReply: `${oppMgr}: "Stick to coaching your own team — we'll do our talking on the grass."` },
      ],
    });
  }
  if (leagueRank <= 2 && week >= 12) {
    templates.push({
      contextLabel: 'Title Race Spotlight',
      stage: 'title-race',
      question: `Sitting #${leagueRank} at this stage of the campaign — is ${userClub.name} officially in the title race now?`,
      options: [
        { id: 'tr-yes', tone: 'Assertive', label: 'Yes — we want silverware and we will fight for top spot until the final whistle of the season.', moraleDelta: 5, boardDelta: 3, fanDelta: 7, pressureDelta: 3, mediaReaction: 'Electric ambition electrified the stadium ahead of the run-in.' },
        { id: 'tr-calm', tone: 'Measured', label: 'Ask me again with five games left. Right now we only focus on ' + oppClub.name + '.', moraleDelta: 2, boardDelta: 4, fanDelta: 1, pressureDelta: -4, mediaReaction: 'Classic experienced management lowered external pressure.' },
        { id: 'tr-prot', tone: 'Protective', label: 'The big spenders carry the pressure. We are enjoying the journey together.', moraleDelta: 4, boardDelta: 0, fanDelta: 3, pressureDelta: -5, mediaReaction: 'Underdog framing took the spotlight off your younger stars.' },
      ],
    });
  }
  if (leagueRank >= totalTeams - 3 && week >= 10) {
    templates.push({
      contextLabel: 'Survival Battle',
      stage: 'crisis',
      question: `Sitting in the bottom four (#${leagueRank}), every fixture feels like a cup final. What is your message to anxious supporters before facing ${oppClub.name}?`,
      options: [
        { id: 'rel-fight', tone: 'Defiant', label: 'We fight for every tackle, every aerial duel, every point. Nobody relegates this club without a war.', moraleDelta: 5, boardDelta: 2, fanDelta: 6, pressureDelta: -2, mediaReaction: 'Supporters applauded the fighting spirit ahead of a crucial clash.' },
        { id: 'rel-calm', tone: 'Measured', label: 'Panic never saved a team. One result flips the table and our performances are improving.', moraleDelta: 3, boardDelta: 3, fanDelta: 1, pressureDelta: -4, mediaReaction: 'A level head helped calm nerves across the club.' },
        { id: 'rel-demand', tone: 'Demanding', label: 'Individual errors are costing us dearly. Senior players must step up and lead right now.', moraleDelta: -2, boardDelta: 4, fanDelta: 3, pressureDelta: 1, mediaReaction: 'Hard truths echoed inside the training complex.' },
      ],
    });
  }
  if (injuredCount >= 2) {
    templates.push({
      contextLabel: 'Injury List Concerns',
      stage: 'pre-match',
      question: `With ${injuredCount} squad members currently on the treatment table, do you have enough depth to cope against ${oppClub.name}?`,
      options: [
        { id: 'inj-next', tone: 'Protective', label: 'Injuries are opportunities for hungry squad players and academy talent to seize their moment.', moraleDelta: 5, boardDelta: 2, fanDelta: 4, pressureDelta: -3, mediaReaction: 'Rotation players and youth prospects felt a huge surge in confidence.' },
        { id: 'inj-med', tone: 'Measured', label: 'Our medical staff are working around the clock. We adjust training load and stay smart.', moraleDelta: 2, boardDelta: 3, fanDelta: 0, pressureDelta: -2, mediaReaction: 'Calm professionalism reassured worried fans.' },
        { id: 'inj-excuse', tone: 'Demanding', label: 'No excuses — whoever pulls on the shirt must match our intensity for 90 minutes.', moraleDelta: 0, boardDelta: 4, fanDelta: 3, pressureDelta: 0, mediaReaction: 'Standards remained sky-high despite the selection headache.' },
      ],
    });
  }
  if (breakoutName) {
    templates.push({
      contextLabel: 'Breakout Wonderkid',
      stage: 'pre-match',
      question: `${breakoutName} has been sensational lately and scouts from across Europe are watching closely. Is he ready to be the centerpiece of your team?`,
      options: [
        { id: 'brk-back', tone: 'Protective', label: `${breakoutName} is a special talent, and we will protect his development while letting him express himself.`, moraleDelta: 5, boardDelta: 2, fanDelta: 5, pressureDelta: -2, mediaReaction: `${breakoutName} beamed with pride at the manager's trust.` },
        { id: 'brk-not-sale', tone: 'Assertive', label: `Other clubs can keep watching — ${breakoutName} is going nowhere. He is the future of ${userClub.name}.`, moraleDelta: 4, boardDelta: 4, fanDelta: 7, pressureDelta: 1, mediaReaction: 'Supporters erupted in cheers at the firm hands-off warning!' },
        { id: 'brk-ground', tone: 'Measured', label: `Let's keep him humble. One great run is just the beginning of a long career.`, moraleDelta: 1, boardDelta: 3, fanDelta: 1, pressureDelta: -3, mediaReaction: 'Experienced heads admired your balanced approach to young hype.' },
      ],
    });
  }
  if (recentSigningName) {
    templates.push({
      contextLabel: 'New Signing Watch',
      stage: 'pre-match',
      question: `All eyes are on new arrival ${recentSigningName} ahead of the ${oppClub.name} match. Will supporters see him play a major role immediately?`,
      options: [
        { id: 'sig-yes', tone: 'Confident', label: `He trained sharply all week and brings the exact quality we lacked. Expect immediate impact.`, moraleDelta: 4, boardDelta: 3, fanDelta: 6, pressureDelta: 1, mediaReaction: 'Anticipation soared around the stadium for the new signing.' },
        { id: 'sig-adapt', tone: 'Measured', label: `We ease him into the system properly so he thrives for years, not just one afternoon.`, moraleDelta: 2, boardDelta: 3, fanDelta: 1, pressureDelta: -2, mediaReaction: 'Pundits praised the patient integration plan.' },
        { id: 'sig-comp', tone: 'Demanding', label: `Nobody gets handed a shirt by price tag here — he earns it on the pitch like everyone else.`, moraleDelta: 2, boardDelta: 4, fanDelta: 3, pressureDelta: -1, mediaReaction: 'Squad veterans loved the fairness message.' },
      ],
    });
  }
  if (topScorerName) {
    templates.push({
      contextLabel: 'Tactical & Form Spotlight',
      stage: 'pre-match',
      question: `${topScorerName} leads your scoring chart, but ${oppMgr} hinted they have a specific plan to shut him down. How do you counter that?`,
      options: [
        { id: 'ts-team', tone: 'Measured', label: `If they double-mark ${topScorerName}, that creates space for our runners elsewhere. Football is a collective game.`, moraleDelta: 4, boardDelta: 4, fanDelta: 3, pressureDelta: -2, mediaReaction: 'Tactical analysts applauded the composure and tactical clarity.' },
        { id: 'ts-fire', tone: 'Confident', label: `Every team tries to stop him. Almost none of them succeed.`, moraleDelta: 3, boardDelta: 1, fanDelta: 6, pressureDelta: 2, rivalryDelta: -10, mediaReaction: 'Fans loved the backing for their talisman!', rivalReply: `${oppMgr}: "Confidence is fine — let's see how he handles our centre-backs."` },
        { id: 'ts-dig', tone: 'Mind Games', label: `Nice of ${oppMgr} to share their game plan publicly. Makes our film session even shorter.`, moraleDelta: 2, boardDelta: -1, fanDelta: 6, pressureDelta: 3, rivalryDelta: -18, mediaReaction: 'A sharp quip went straight onto the evening sports bulletins.', rivalReply: `${oppMgr}: "Smart-aleck comment. We'll see who laughs at full time."` },
      ],
    });
  }

  // Always have fresh general tactical/atmosphere templates so briefings never feel recycled
  templates.push(
    {
      contextLabel: `Pre-Match · vs ${oppClub.name}`,
      stage: 'pre-match',
      question: `${oppClub.name} bring a tricky tactical setup this weekend. Will you stick strictly to your philosophy or adapt specifically to stop ${oppMgr}?`,
      options: [
        { id: 'gen-identity', tone: 'Assertive', label: `We play our football and force ${oppClub.name} to react to us.`, moraleDelta: 4, boardDelta: 2, fanDelta: 5, pressureDelta: 1, mediaReaction: 'Supporters love hearing the club commit to bold identity.' },
        { id: 'gen-adapt', tone: 'Measured', label: `We respect their threats and tweak fine details without losing who we are.`, moraleDelta: 2, boardDelta: 5, fanDelta: 2, pressureDelta: -3, mediaReaction: 'Balanced, pragmatic prep impressed the boardroom.' },
        { id: 'gen-respect', tone: 'Diplomatic', label: `${oppMgr} is a top coach who gets the maximum from his squad. We'll need our very best.`, moraleDelta: 1, boardDelta: 2, fanDelta: 0, pressureDelta: -2, rivalryDelta: 12, mediaReaction: 'Mutual respect softened tensions ahead of kickoff.', rivalReply: `${oppMgr}: "Kind words — always enjoy testing ourselves against well-drilled teams."` },
      ],
    },
    {
      contextLabel: 'Dressing Room Spirit',
      stage: 'pre-match',
      question: `Sources say training sessions at ${userClub.name} have been fiercely competitive this week. Is that healthy edge helping or creating friction?`,
      options: [
        { id: 'dr-love', tone: 'Confident', label: `I love seeing players fight for their places. That intensity wins matches in stoppage time.`, moraleDelta: 4, boardDelta: 3, fanDelta: 5, pressureDelta: -2, mediaReaction: 'Positive buzz echoed through the supporter forums.' },
        { id: 'dr-unity', tone: 'Protective', label: `This squad is united like a family. Everyone pushes each other with total respect.`, moraleDelta: 6, boardDelta: 2, fanDelta: 2, pressureDelta: -4, mediaReaction: 'Team spirit shone clearly in the press room.' },
        { id: 'dr-warn', tone: 'Demanding', label: `Competition is non-negotiable. If someone wants an easy week, this isn't the club for them.`, moraleDelta: -1, boardDelta: 5, fanDelta: 4, pressureDelta: 0, mediaReaction: 'A stern standard-setter earned admiration from demanding fans.' },
      ],
    },
  );

  const chosen = templates[(season * 5 + week * 7 + oppClub.name.length) % templates.length];
  return {
    id: `pc-dyn-s${season}-w${week}-${oppClub.id}`,
    week,
    season,
    stage: chosen.stage,
    opponentClubId: oppClub.id,
    opponentManager: oppMgr,
    contextLabel: chosen.contextLabel,
    journalist: j.name,
    outlet: j.outlet,
    question: chosen.question,
    options: chosen.options,
    answered: false,
  };
}


