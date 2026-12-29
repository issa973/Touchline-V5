import { DEFAULT_INDIVIDUAL_INSTRUCTIONS, DEFAULT_TACTICAL_SLIDERS, FORMATIONS } from './formations';
import {
  ALL_EUROPEAN_CLUBS,
  EUROPE_KEY_STARS,
  LEAGUES,
  MANAGER_TIERS,
  getCountryNationality,
  getCountryRegion,
} from './leagues';
import { buildDefaultScoutsByReputation, buildDefaultTrainingState } from './training';
import { buildDefaultSponsors, buildDynamicSponsorOffers, buildSeasonCups, buildWindowOpenAlert, getClubWeeklyWageK, isClubInCompetition } from './competitions';
import { GUEST_EURO_CLUBS, getClubHistory, getReputationTier } from './clubHistory';
import { buildInitialManagers, getClubManagerName } from './managers';
import { generateScoutMarket, generateStaffMarket } from './staff';
import { CLASSIC_LEGENDS } from './legends';
import { getEligibleTraitsForPosition, pickPersonalityForSeed } from './traits';
import { buildClubMap, getPlayerScoutingRegion } from '../utils/scouting';
import type {
  BoardObjective,
  Club,
  ClubDelegation,
  DashboardWidgetConfig,
  FacilityKey,
  FacilityLevel,
  Fixture,
  GameState,
  LeagueId,
  ManagerAppearance,
  ManagerTier,
  NewsItem,
  Player,
  PlayerAttributes,
  PlayerRole,
  PlayerTrait,
  Position,
  PressConference,
  Scout,
  ScoutRegion,
  TacticsConfig,
} from '../types/game';

export const SELECTABLE_CLUB_IDS = ['arsenal', 'mancity', 'liverpool', 'brighton'];

export const CLUB_PROFILES: Record<string, { label: string; difficulty: string; summary: string }> = {
  arsenal: {
    label: 'Arsenal',
    difficulty: 'Title Contender',
    summary: 'Prime title contenders at the Emirates with Saliba, Rice, Ødegaard, Saka, and a surging Hale End academy.',
  },
  mancity: {
    label: 'Manchester City',
    difficulty: 'Superclub',
    summary: 'Deep tactical juggernaut led by Haaland, Rodri, Foden, and Gvardiol with €95M to spend.',
  },
  liverpool: {
    label: 'Liverpool',
    difficulty: 'Balanced Contender',
    summary: 'Relentless attacking unit at Anfield spearheaded by Salah, Van Dijk, Mac Allister, and Gravenberch.',
  },
  brighton: {
    label: 'Brighton & Hove Albion',
    difficulty: 'Developer Project',
    summary: 'Smart recruitment and elite young talent at the Amex. Develop Mitoma, Baleba, and João Pedro to crash the top four.',
  },
};

const FIRST_NAMES_BY_REGION: Record<ScoutRegion, string[]> = {
  'UK & Ireland': [
    'Callum', 'Declan', 'Finley', 'Kieran', 'Owen', 'Mason', 'Toby', 'Liam',
    'Harry', 'Ben', 'Charlie', 'Jack', 'Alfie', 'Rory', 'Ewan', 'Niall',
    'Sam', 'Noah', 'Jamie', 'Harvey', 'Connor', 'Reece', 'Dylan', 'Ethan',
    'Oliver', 'George', 'Arthur', 'Lewis', 'Archie', 'Cameron', 'Fraser', 'Sean',
    'Cian', 'Oisin', 'Rhys', 'Gareth', 'Aiden', 'Lucas', 'Elliot', 'Nathan',
    'Josh', 'Kyle', 'Jordan', 'Aaron', 'Adam', 'Ryan', 'Logan', 'Isaac',
    'Theo', 'Morgan', 'Kian', 'Conor', 'Patrick', 'Ronan', 'Scott', 'Craig',
  ],
  'Mainland Europe': [
    'Lukas', 'Matteo', 'Hugo', 'Soren', 'Kilian', 'Rafael', 'Mikkel', 'Dario',
    'Stefan', 'Julien', 'Lorenzo', 'Tomas', 'Piotr', 'Jan', 'Florian', 'Enzo',
    'Niko', 'Marc', 'Sander', 'Gael', 'Filip', 'Jonas', 'Tiago', 'Nico',
    'Emil', 'Mads', 'Kasper', 'Erik', 'Oskar', 'Henrik', 'Marek', 'Jakub',
    'Kacper', 'Dawid', 'Luka', 'Marko', 'Ivan', 'Matej', 'Dries', 'Wout',
    'Thibaut', 'Arne', 'Bram', 'Daan', 'Sven', 'Leon', 'Felix', 'Maxim',
    'Antoine', 'Bastien', 'Romain', 'Simone', 'Federico', 'Davide', 'Diego', 'Sergio',
  ],
  'South America & World': [
    'Thiago', 'Mateo', 'Valentín', 'Caio', 'Diego', 'Gabriel', 'Santi', 'Ramiro',
    'Kenji', 'Facundo', 'Nicolas', 'Bruno', 'Pedro', 'Lucas', 'Daichi', 'João',
    'Hiroto', 'Julian', 'Carlos', 'Luis', 'Felipe', 'Rafael', 'Matias', 'Enrique',
    'Lautaro', 'Agustin', 'Tomas', 'Joaquin', 'Ignacio', 'Martin', 'Federico', 'Emiliano',
    'Vinicius', 'Murilo', 'Gustavo', 'Henrique', 'Danilo', 'Renan', 'Yuri', 'Caua',
    'Haruto', 'Riku', 'Ren', 'Takumi', 'Kaito', 'Min-jun', 'Ji-hoon', 'Hyun-woo',
    'Tyler', 'Christian', 'Weston', 'Gio', 'Santiago', 'Andres', 'Cesar', 'Alphonso',
  ],
  Africa: [
    'Youssef', 'Kwame', 'Amadou', 'Tariq', 'Ibrahim', 'Samuel', 'Victor', 'Hakim',
    'Sadio', 'Kofi', 'Moussa', 'Achraf', 'Ismail', 'Chidozie', 'Ousmane', 'Lamine',
    'Bilal', 'Cheikh', 'Pape', 'Azzedine', 'Wilfried', 'Tarek', 'Boulaye', 'Naby',
    'Kelechi', 'Ademola', 'Taiwo', 'Mohammed', 'Sofyan', 'Nayef', 'Walid', 'Karim',
    'Idrissa', 'Kalidou', 'Abdou', 'Andre', 'Jordan', 'Inaki', 'Eric', 'Karl',
    'Bryan', 'Vincent', 'Omar', 'Mostafa', 'Kader', 'Franck', 'Sekou', 'Yves',
    'Riyad', 'Ismael', 'Said', 'Yacine', 'Hamari', 'Chancel', 'Cedric', 'Hannibal',
  ],
};

const LAST_NAMES_BY_REGION: Record<ScoutRegion, string[]> = {
  'UK & Ireland': [
    'Hargreaves', 'Whitaker', 'Gallagher', 'Maddox', 'Bennett', 'Kerr', 'Rowe', 'Fletcher',
    'Dawson', 'Byrne', 'McBride', 'Barton', 'Aldridge', 'Cowan', 'Bramwell', 'Shepherd',
    'Nolan', 'Vickers', 'Gould', 'Hutton', 'Mercer', 'Sutton', 'Chambers', 'Hughes',
    'Davies', 'Evans', 'Roberts', 'Taylor', 'Wright', 'Walker', 'Edwards', 'Turner',
    'Collins', 'Stewart', 'Murphy', 'Kelly', 'Brennan', 'Doyle', 'Quinn', 'Reilly',
    'Campbell', 'Robertson', 'Thomson', 'Fraser', 'Morrison', 'Reid', 'Murray', 'Sinclair',
    'Barker', 'Hawkins', 'Payne', 'Burton', 'Dixon', 'Pearson', 'Holmes', 'Kemp',
  ],
  'Mainland Europe': [
    'Lindholm', 'Conti', 'Moreau', 'Bauer', 'Kowalski', 'Varga', 'Delgado', 'Serrano',
    'Ferreira', 'Vermeer', 'Bianchi', 'Novak', 'Keller', 'Richter', 'Dubois', 'Peeters',
    'Hald', 'Brunner', 'Lombardi', 'Navarro', 'Olsen', 'Petrov', 'Gomez', 'Costa',
    'Nowak', 'Wisniewski', 'Wojcik', 'Kaminski', 'Lewandowski', 'Zielinski', 'Dabrowski', 'Mazur',
    'Kovacic', 'Modric', 'Perisic', 'Brozovic', 'Lovren', 'Janssens', 'Maes', 'Jacobs',
    'Willems', 'Mertens', 'Hansen', 'Jensen', 'Nielsen', 'Larsen', 'Solberg', 'Berg',
    'Andersson', 'Johansson', 'Karlsson', 'Nilsson', 'Hoffmann', 'Wagner', 'Esposito', 'Ricci',
  ],
  'South America & World': [
    'Alvarez', 'Ribeiro', 'Caceres', 'Mendes', 'Benitez', 'Salazar', 'Tanaka', 'Bastos',
    'Montoya', 'Paredes', 'Nunes', 'Ledesma', 'Sato', 'Cardoso', 'Herrera', 'Dominguez',
    'Moura', 'Ríos', 'Fernandez', 'Silva', 'Ortega', 'Suzuki', 'Kim', 'Castillo',
    'Acosta', 'Romero', 'Sosa', 'Medina', 'Vargas', 'Rojas', 'Aguirre', 'Cabrera',
    'Souza', 'Oliveira', 'Santos', 'Pereira', 'Carvalho', 'Teixeira', 'Gomes', 'Rocha',
    'Watanabe', 'Takahashi', 'Ito', 'Kobayashi', 'Yamamoto', 'Nakamura', 'Park', 'Lee',
    'Choi', 'Jung', 'Kang', 'Pulisic', 'Adams', 'McKennie', 'Lozano', 'Jimenez',
  ],
  Africa: [
    'Okafor', 'Diallo', 'Mensah', 'Toure', 'Koulibaly', 'Fofana', 'Bamba', 'Sarr',
    'Traore', 'Ndiaye', 'Kone', 'Adebayo', 'Chukwueze', 'Bennacer', 'Ziyech', 'Camara',
    'Diagne', 'Gueye', 'Kudus', 'Semenyo', 'Mendy', 'Keita', 'Eze', 'Ndidi',
    'Osimhen', 'Lookman', 'Iwobi', 'Ndoye', 'Hakimi', 'Mazraoui', 'Aguerd', 'Amrabat',
    'En-Nesyri', 'El Khannouss', 'Cisse', 'Niang', 'Diop', 'Mane', 'Kouyate', 'Partey',
    'Ayew', 'Amartey', 'Salisu', 'Onana', 'Anguissa', 'Mbeumo', 'Aboubakar', 'Salah',
    'Marmoush', 'Elneny', 'Hegazi', 'Aurier', 'Haller', 'Sangare', 'Mahrez', 'Aouar',
  ],
};

const NATIONALITIES_BY_REGION: Record<ScoutRegion, string[]> = {
  'UK & Ireland': ['England', 'Scotland', 'Ireland', 'Wales'],
  'Mainland Europe': ['Germany', 'Spain', 'France', 'Italy', 'Portugal', 'Netherlands', 'Denmark', 'Poland', 'Croatia', 'Belgium', 'Norway', 'Sweden'],
  'South America & World': ['Brazil', 'Argentina', 'Uruguay', 'Colombia', 'Chile', 'Ecuador', 'Paraguay', 'Japan', 'South Korea', 'USA', 'Mexico', 'Canada'],
  Africa: ['Nigeria', 'Morocco', 'Senegal', 'Ghana', 'Cameroon', 'Egypt', 'Ivory Coast', 'Algeria', 'Mali', 'DR Congo', 'Tunisia', 'Guinea'],
};

const FIRST_NAMES_BY_NAT: Record<string, string[]> = {
  England: [
    'Callum', 'Declan', 'Finley', 'Owen', 'Mason', 'Toby', 'Harry', 'Ben',
    'Charlie', 'Jack', 'Alfie', 'Sam', 'Noah', 'Jamie', 'Harvey', 'Reece',
    'Dylan', 'Ethan', 'Oliver', 'George', 'Arthur', 'Archie', 'Elliot', 'Nathan',
    'Josh', 'Kyle', 'Jordan', 'Aaron', 'Adam', 'Ryan', 'Isaac', 'Theo',
    'Jude', 'Cole', 'Levi', 'Max', 'Zach', 'Luke', 'Joe', 'Matthew',
  ],
  Scotland: [
    'Callum', 'Kieran', 'Rory', 'Ewan', 'Fraser', 'Lewis', 'Cameron', 'Scott',
    'Craig', 'Ross', 'Grant', 'Stuart', 'Alistair', 'Iain', 'Angus', 'Lachlan',
    'Findlay', 'Gregor', 'Jamie', 'Duncan', 'Hamish', 'Malcolm', 'Gavin', 'Blair',
    'Murray', 'Ryan', 'Connor', 'Nathan', 'Kyle', 'Liam', 'Owen', 'Declan',
  ],
  Ireland: [
    'Cian', 'Oisin', 'Sean', 'Niall', 'Conor', 'Ronan', 'Patrick', 'Aiden',
    'Kian', 'Darragh', 'Eoin', 'Ciaran', 'Tadhg', 'Fionn', 'Rian', 'Lorcan',
    'Cormac', 'Declan', 'Liam', 'Brendan', 'Shane', 'Kevin', 'Mark', 'Daire',
    'Senan', 'Colm', 'Callum', 'Oran', 'Cathal', 'Tiernan', 'Seamus', 'Finn',
  ],
  Wales: [
    'Rhys', 'Gareth', 'Morgan', 'Owen', 'Dylan', 'Gethin', 'Ioan', 'Iwan',
    'Osian', 'Jac', 'Gruff', 'Bryn', 'Aled', 'Gavin', 'Lloyd', 'Harri',
    'Callum', 'Tomos', 'Cian', 'Dafydd', 'Steffan', 'Huws', 'Elis', 'Cai',
    'Lewys', 'Aaron', 'Ben', 'Dan', 'Sam', 'Joe', 'Nathan', 'Max',
  ],
  Spain: [
    'Pablo', 'Alejandro', 'Álvaro', 'Diego', 'Sergio', 'Hugo', 'Adrián', 'Lucas',
    'Daniel', 'Iker', 'Marcos', 'David', 'Mario', 'Javier', 'Carlos', 'Gavi',
    'Marc', 'Pau', 'Ferran', 'Unai', 'Mikel', 'Yeremy', 'Aitor', 'Asier',
    'Raúl', 'Iván', 'Rubén', 'Óscar', 'Héctor', 'Jorge', 'Nicolás', 'Enrique',
    'Mateo', 'Martín', 'Rodrigo', 'Gonzalo', 'Guillermo', 'César', 'Brais', 'Pedri',
  ],
  Germany: [
    'Lukas', 'Jonas', 'Leon', 'Felix', 'Maximilian', 'Paul', 'Tim', 'Julian',
    'Florian', 'Niklas', 'Jan', 'Stefan', 'Erik', 'Nico', 'Moritz', 'Bastian',
    'Philipp', 'Joshua', 'Kai', 'Timo', 'Serge', 'Marco', 'Robin', 'Marcel',
    'David', 'Fabian', 'Tobias', 'Simon', 'Benjamin', 'Mats', 'Antonio', 'Kilian',
    'Dennis', 'Kevin', 'Pascal', 'Sven', 'Hendrik', 'Nils', 'Tarek', 'Lennart',
  ],
  Italy: [
    'Matteo', 'Lorenzo', 'Alessandro', 'Federico', 'Davide', 'Simone', 'Andrea', 'Luca',
    'Marco', 'Francesco', 'Niccolò', 'Giacomo', 'Riccardo', 'Tommaso', 'Edoardo', 'Filippo',
    'Stefano', 'Gabriele', 'Daniele', 'Gianluca', 'Leonardo', 'Mattia', 'Samuele', 'Pietro',
    'Manuel', 'Giorgio', 'Antonio', 'Fabio', 'Cristian', 'Roberto', 'Enrico', 'Nicola',
    'Valerio', 'Mirko', 'Alessio', 'Dario', 'Claudio', 'Emanuele', 'Michele', 'Sandro',
  ],
  France: [
    'Antoine', 'Théo', 'Lucas', 'Mathis', 'Baptiste', 'Clément', 'Maxence', 'Jules',
    'Romain', 'Adrien', 'Bastien', 'Enzo', 'Noah', 'Axel', 'Florian', 'Kilian',
    'Sacha', 'Valentin', 'Julien', 'Yanis', 'Malo', 'Evan', 'Gabin', 'Titouan',
    'Hugo', 'Léo', 'Raphaël', 'Louis', 'Nathan', 'Gabriel', 'Ethan', 'Nolan',
    'Rayan', 'Ilan', 'Mathéo', 'Mael', 'Warren', 'Moussa', 'Bradley', 'Aurélien',
  ],
  Portugal: [
    'Tiago', 'Diogo', 'Gonçalo', 'Rafael', 'João', 'Tomás', 'Duarte', 'Afonso',
    'Bernardo', 'Rodrigo', 'Martim', 'Pedro', 'Vasco', 'Nuno', 'Rúben', 'Miguel',
    'Henrique', 'Fábio', 'André', 'Francisco', 'Mateus', 'Simão', 'Lourenço', 'Guilherme',
    'Vítor', 'Sérgio', 'Ricardo', 'Bruno', 'Renato', 'Daniel', 'Carlos', 'Hugo',
    'Leandro', 'Samuel', 'Gabriel', 'David', 'Dinis', 'Vicente', 'Flávio', 'Hélder',
  ],
  Netherlands: [
    'Daan', 'Sem', 'Bram', 'Sander', 'Joris', 'Teun', 'Mees', 'Thijs',
    'Lars', 'Stijn', 'Jesse', 'Niels', 'Ruben', 'Mats', 'Sven', 'Bart',
    'Wouter', 'Tijmen', 'Koos', 'Gijs', 'Maarten', 'Pieter', 'Bas', 'Floris',
    'Luuk', 'Ties', 'Finn', 'Milan', 'Noah', 'Julian', 'Jurriën', 'Tijjani',
    'Xavi', 'Ryan', 'Cody', 'Steven', 'Micky', 'Joey', 'Jerdy', 'Wout',
  ],
  Poland: [
    'Tomas', 'Piotr', 'Jakub', 'Kacper', 'Marek', 'Dawid', 'Mateusz', 'Michał',
    'Kamil', 'Bartosz', 'Szymon', 'Filip', 'Patryk', 'Łukasz', 'Wojciech', 'Paweł',
    'Karol', 'Adam', 'Maciej', 'Sebastian', 'Grzegorz', 'Krzysztof', 'Rafał', 'Jan',
    'Wiktor', 'Oskar', 'Dominik', 'Arkadiusz', 'Przemysław', 'Marcin', 'Daniel', 'Adrian',
    'Kuba', 'Igor', 'Mikołaj', 'Hubert', 'Błażej', 'Stanisław', 'Jacek', 'Dariusz',
  ],
  Belgium: [
    'Dries', 'Wout', 'Thibaut', 'Arne', 'Arthur', 'Youri', 'Leandro', 'Loïs',
    'Amadou', 'Charles', 'Romelu', 'Jeremy', 'Kevin', 'Jan', 'Axel', 'Thomas',
    'Simon', 'Timothy', 'Hans', 'Maxim', 'Orel', 'Aster', 'Zeno', 'Koni',
    'Senne', 'Matteo', 'Lucas', 'Julien', 'Noah', 'Louis', 'Jules', 'Victor',
  ],
  Denmark: [
    'Mikkel', 'Kasper', 'Mads', 'Rasmus', 'Christian', 'Andreas', 'Jonas', 'Simon',
    'Viktor', 'Frederik', 'Emil', 'Joakim', 'Jesper', 'Anders', 'Mathias', 'Oliver',
    'Lucas', 'Magnus', 'Alexander', 'Tobias', 'Nicolai', 'Morten', 'Lukas', 'Patrick',
    'Soren', 'Henrik', 'Daniel', 'Martin', 'Jacob', 'Noah', 'Oscar', 'William',
  ],
  Norway: [
    'Erik', 'Sander', 'Martin', 'Erling', 'Kristian', 'Henrik', 'Marius', 'Jonas',
    'Tobias', 'Andreas', 'Mathias', 'Oliver', 'Magnus', 'Kasper', 'Fredrik', 'Håkon',
    'Torbjørn', 'Eirik', 'Niklas', 'Vegard', 'Sondre', 'Morten', 'Anders', 'Stian',
    'Jakob', 'Emil', 'Filip', 'Isak', 'Oscar', 'Odin', 'Leo', 'Simen',
  ],
  Sweden: [
    'Oskar', 'Viktor', 'Alexander', 'Emil', 'Lukas', 'Hugo', 'William', 'Liam',
    'Noah', 'Oliver', 'Elias', 'Lucas', 'Adam', 'Erik', 'Anton', 'Filip',
    'Ludvig', 'Gustav', 'Axel', 'Rasmus', 'Simon', 'Sebastian', 'Marcus', 'Johan',
    'Anders', 'Fredrik', 'Henrik', 'Niklas', 'Pontus', 'Dejan', 'Isak', 'Jesper',
  ],
  Croatia: [
    'Luka', 'Marko', 'Ivan', 'Matej', 'Josip', 'Ante', 'Filip', 'Nikola',
    'Domagoj', 'Mario', 'Bruno', 'Lovro', 'Borna', 'Marin', 'Petar', 'Stjepan',
    'Tomislav', 'Dario', 'Mislav', 'Kristijan', 'Andrej', 'Martin', 'Karlo', 'Tin',
    'Roko', 'Jakov', 'David', 'Leon', 'Toni', 'Fran', 'Duje', 'Vedran',
  ],
  Brazil: [
    'Thiago', 'Caio', 'Gabriel', 'Bruno', 'Pedro', 'Lucas', 'Rafael', 'Felipe',
    'Vinicius', 'Murilo', 'Gustavo', 'Henrique', 'Danilo', 'Renan', 'Yuri', 'Cauã',
    'Mateus', 'Guilherme', 'Arthur', 'Bernardo', 'Enzo', 'João', 'Leonardo', 'Rodrigo',
    'Diego', 'Marcelo', 'Fabio', 'Carlos', 'André', 'Igor', 'Vitor', 'Breno',
    'Samuel', 'Ruan', 'Davi', 'Luan', 'Kauan', 'Natan', 'Renato', 'Everton',
  ],
  Argentina: [
    'Mateo', 'Valentín', 'Diego', 'Santi', 'Ramiro', 'Facundo', 'Nicolás', 'Julián',
    'Carlos', 'Matías', 'Lautaro', 'Agustín', 'Tomás', 'Joaquín', 'Ignacio', 'Martín',
    'Federico', 'Emiliano', 'Enzo', 'Alexis', 'Rodrigo', 'Cristian', 'Leandro', 'Ezequiel',
    'Nahuel', 'Gonzalo', 'Franco', 'Thiago', 'Benjamín', 'Bautista', 'Geronimo', 'Lucas',
  ],
  Uruguay: [
    'Federico', 'Darwin', 'Ronald', 'José', 'Rodrigo', 'Manuel', 'Matías', 'Facundo',
    'Maximiliano', 'Diego', 'Luis', 'Edinson', 'Nicolás', 'Lucas', 'Agustín', 'Joaquín',
    'Guillermo', 'Sebastián', 'Bruno', 'Santiago', 'Nahitan', 'Giorgian', 'Brian', 'Emiliano',
  ],
  Colombia: [
    'Luis', 'James', 'Mateus', 'Jefferson', 'Daniel', 'Carlos', 'Juan', 'Davinson',
    'Jhon', 'Richard', 'Jorge', 'Yaser', 'Rafael', 'Santiago', 'Camilo', 'Kevin',
    'Miguel', 'Andrés', 'Sebastián', 'Cristian', 'Diego', 'Wilmar', 'Duván', 'Johan',
  ],
  Japan: [
    'Kenji', 'Daichi', 'Hiroto', 'Haruto', 'Riku', 'Ren', 'Takumi', 'Kaito',
    'Takefusa', 'Kaoru', 'Wataru', 'Ritsu', 'Ao', 'Junya', 'Ko', 'Yuki',
    'Sota', 'Minato', 'Yuto', 'Shota', 'Kosei', 'Ryota', 'Keito', 'Daiki',
    'Sho', 'Tatsuya', 'Takahiro', 'Yusuke', 'Kazuki', 'Naoki', 'Satoshi', 'Hidemasa',
  ],
  'South Korea': [
    'Min-jun', 'Ji-hoon', 'Hyun-woo', 'Heung-min', 'Kang-in', 'Min-jae', 'Jae-sung', 'In-beom',
    'Hee-chan', 'Young-woo', 'Seung-ho', 'Jun-ho', 'Dong-hyun', 'Tae-hwan', 'Sung-yong', 'Ji-sung',
    'Woo-yeong', 'Hyeon-gyu', 'Gue-sung', 'Jin-su', 'Moon-hwan', 'Yu-min', 'Kyung-won', 'Seung-gyu',
  ],
  USA: [
    'Tyler', 'Christian', 'Weston', 'Gio', 'Timothy', 'Yunus', 'Antonee', 'Chris',
    'Folarin', 'Ricardo', 'Matt', 'Brendan', 'Sergiño', 'Joe', 'Mark', 'Malik',
    'Cameron', 'Josh', 'Caleb', 'Aidan', 'Jordan', 'Cole', 'Evan', 'Mason',
  ],
  Mexico: [
    'Santiago', 'Andrés', 'César', 'Edson', 'Hirving', 'Raúl', 'Orbelín', 'Luis',
    'Carlos', 'Jorge', 'Jesús', 'Johan', 'Guillermo', 'Erick', 'Alexis', 'Diego',
    'Roberto', 'Uriel', 'Marcel', 'Israel', 'Julián', 'Henry', 'Mateo', 'Sebastián',
  ],
  Nigeria: [
    'Victor', 'Chidozie', 'Kelechi', 'Ademola', 'Taiwo', 'Samuel', 'Wilfred', 'Alex',
    'Frank', 'Calvin', 'Ola', 'Semi', 'Bright', 'Terem', 'Tolu', 'Umar',
    'Raphael', 'Moses', 'Chidera', 'Emeka', 'Ikenna', 'Kelechukwu', 'Nonso', 'Sadiq',
    'Tosin', 'Seyi', 'Adebayo', 'Oluwatobi', 'Damilola', 'Femi', 'Jide', 'Chibuike',
  ],
  Morocco: [
    'Youssef', 'Hakim', 'Achraf', 'Tariq', 'Bilal', 'Azzedine', 'Sofyan', 'Nayef',
    'Walid', 'Ismail', 'Brahim', 'Ilias', 'Amine', 'Hamza', 'Zakaria', 'Abde',
    'Yassine', 'Munir', 'Noussair', 'Romain', 'Ayoub', 'Soufiane', 'Karim', 'Nabil',
  ],
  Senegal: [
    'Sadio', 'Amadou', 'Moussa', 'Cheikh', 'Pape', 'Boulaye', 'Idrissa', 'Kalidou',
    'Abdou', 'Ismaïla', 'Iliman', 'Lamine', 'Nicolas', 'Habib', 'Youssouf', 'Krepin',
    'Bouna', 'Fode', 'Pathé', 'Moustapha', 'Ousseynou', 'Cheikhou', 'Formose', 'Bamba',
  ],
  Ghana: [
    'Kwame', 'Kofi', 'Mohammed', 'Thomas', 'Jordan', 'André', 'Antoine', 'Tariq',
    'Abdul', 'Daniel', 'Gideon', 'Kamaldeen', 'Ernest', 'Joseph', 'Alexander', 'Lawrence',
    'Ibrahim', 'Samuel', 'Elisha', 'Francis', 'Yaw', 'Kojo', 'Nana', 'Kwesi',
  ],
  Cameroon: [
    'André', 'Bryan', 'Vincent', 'Karl', 'Eric', 'Martin', 'Frank', 'Zambo',
    'Nouhou', 'Jean-Charles', 'Olivier', 'Moumi', 'Clinton', 'Samuel', 'Stéphane', 'Georges',
    'Fabrice', 'Harold', 'Collins', 'Christian', 'Ignatius', 'Pierre', 'Gael', 'Arnaud',
  ],
  Egypt: [
    'Mohammed', 'Omar', 'Mostafa', 'Tarek', 'Ahmed', 'Mahmoud', 'Karim', 'Yasser',
    'Rami', 'Hamdy', 'Emam', 'Zizo', 'Ibrahim', 'Hossam', 'Marwan', 'Ali',
    'Amr', 'Saad', 'Nabil', 'Sherif', 'Abdelrahman', 'Khaled', 'Moustafa', 'Hassan',
  ],
  'Ivory Coast': [
    'Wilfried', 'Franck', 'Sekou', 'Ousmane', 'Amad', 'Simon', 'Nicolas', 'Jean-Philippe',
    'Sébastien', 'Ibrahim', 'Max', 'Serge', 'Evan', 'Odilon', 'Willy', 'Ghislain',
    'Koffi', 'Yaya', 'Didier', 'Baky', 'Eric', 'Christian', 'Jérémie', 'Karim',
  ],
  Algeria: [
    'Riyad', 'Ismaël', 'Saïd', 'Amine', 'Rayan', 'Ramy', 'Aïssa', 'Hicham',
    'Yacine', 'Farès', 'Nabil', 'Baghdad', 'Mohamed', 'Sofiane', 'Adam', 'Houssem',
    'Youcef', 'Mehdi', 'Karim', 'Bilal', 'Rafik', 'Walid', 'Samir', 'Ilies',
  ],
};

const LAST_NAMES_BY_NAT: Record<string, string[]> = {
  England: [
    'Hargreaves', 'Whitaker', 'Maddox', 'Bennett', 'Rowe', 'Fletcher', 'Dawson', 'Barton',
    'Aldridge', 'Bramwell', 'Shepherd', 'Vickers', 'Gould', 'Hutton', 'Mercer', 'Sutton',
    'Chambers', 'Taylor', 'Wright', 'Walker', 'Edwards', 'Turner', 'Collins', 'Barker',
    'Hawkins', 'Payne', 'Burton', 'Dixon', 'Pearson', 'Holmes', 'Kemp', 'Ward',
    'Palmer', 'Shaw', 'Foster', 'Mason', 'Chapman', 'Webb', 'Marshall', 'Cole',
  ],
  Scotland: [
    'Kerr', 'Cowan', 'Campbell', 'Robertson', 'Thomson', 'Fraser', 'Morrison', 'Reid',
    'Murray', 'Sinclair', 'Stewart', 'MacLeod', 'MacDonald', 'Ross', 'Scott', 'Hamilton',
    'Wallace', 'Graham', 'Ferguson', 'Douglas', 'Gordon', 'Baird', 'Paterson', 'McGregor',
    'McLean', 'McAllister', 'Hendry', 'Armstrong', 'Tierney', 'McGinn', 'Gilmour', 'Christie',
  ],
  Ireland: [
    'Gallagher', 'Byrne', 'McBride', 'Nolan', 'Murphy', 'Kelly', 'Brennan', 'Doyle',
    'Quinn', 'Reilly', 'O’Connor', 'O’Brien', 'Ryan', 'Walsh', 'McCarthy', 'Kavanagh',
    'Kennedy', 'Lynch', 'Burke', 'Doherty', 'Fitzgerald', 'Daly', 'Kelleher', 'Coleman',
    'Collins', 'Ferguson', 'Idah', 'Cullen', 'O’Shea', 'Molumby', 'Brady', 'Hendrick',
  ],
  Wales: [
    'Hughes', 'Davies', 'Evans', 'Roberts', 'Williams', 'Jones', 'Thomas', 'Morgan',
    'James', 'Griffiths', 'Owen', 'Morris', 'Price', 'Lewis', 'Rees', 'Phillips',
    'Pritchard', 'Parry', 'Rowlands', 'Richards', 'Bowen', 'Bale', 'Ramsey', 'Wilson',
    'Rodon', 'Ampadu', 'Mepham', 'Neco', 'Brooks', 'Cabango', 'Broadhead', 'Hedges',
  ],
  Spain: [
    'García', 'Martínez', 'López', 'Sánchez', 'Pérez', 'Gómez', 'Martín', 'Jiménez',
    'Ruiz', 'Hernández', 'Díaz', 'Moreno', 'Muñoz', 'Álvarez', 'Romero', 'Alonso',
    'Gutiérrez', 'Navarro', 'Torres', 'Domínguez', 'Vázquez', 'Ramos', 'Gil', 'Ramírez',
    'Serrano', 'Blanco', 'Molina', 'Morales', 'Suárez', 'Ortega', 'Delgado', 'Castro',
    'Ortiz', 'Rubio', 'Marín', 'Sanz', 'Núñez', 'Iglesias', 'Medina', 'Garrido',
  ],
  Germany: [
    'Müller', 'Schmidt', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker',
    'Schulz', 'Hoffmann', 'Schäfer', 'Koch', 'Bauer', 'Richter', 'Klein', 'Wolf',
    'Schröder', 'Neumann', 'Schwarz', 'Zimmermann', 'Braun', 'Krüger', 'Hofmann', 'Hartmann',
    'Lange', 'Schmitt', 'Werner', 'Schmitz', 'Krause', 'Meier', 'Lehmann', 'Schmid',
    'Schulze', 'Maier', 'Köhler', 'Herrmann', 'König', 'Walter', 'Mayer', 'Huber',
  ],
  Italy: [
    'Rossi', 'Russo', 'Ferrari', 'Esposito', 'Bianchi', 'Romano', 'Colombo', 'Ricci',
    'Marino', 'Greco', 'Bruno', 'Gallo', 'Conti', 'De Luca', 'Mancini', 'Costa',
    'Giordano', 'Rizzo', 'Lombardi', 'Moretti', 'Barbieri', 'Fontana', 'Santoro', 'Mariani',
    'Rinaldi', 'Caruso', 'Ferrara', 'Gallucci', 'Pellegrini', 'Palumbo', 'Sartori', 'Farina',
    'Bellini', 'Ferretti', 'Riva', 'Orlando', 'Sorrentino', 'Leone', 'Gatti', 'Serra',
  ],
  France: [
    'Moreau', 'Dubois', 'Lefèvre', 'Laurent', 'Chevalier', 'Mercier', 'Rousseau', 'Garnier',
    'Faure', 'Girard', 'Bonnet', 'Lambert', 'Fontaine', 'Marchand', 'Dupont', 'Lemoine',
    'Gauthier', 'Blanc', 'Perrin', 'Clément', 'Barbier', 'Noël', 'Renard', 'Fabre',
    'Roux', 'Vincent', 'Fournier', 'Morel', 'Andre', 'Leroy', 'Simon', 'Michel',
    'Bertrand', 'Guillaume', 'Benoit', 'Masson', 'Nicolas', 'Henry', 'Joly', 'Lucas',
  ],
  Portugal: [
    'Ferreira', 'Silva', 'Pereira', 'Costa', 'Oliveira', 'Santos', 'Martins', 'Sousa',
    'Rodrigues', 'Almeida', 'Mendes', 'Carvalho', 'Ribeiro', 'Teixeira', 'Correia', 'Nogueira',
    'Fonseca', 'Azevedo', 'Barbosa', 'Tavares', 'Monteiro', 'Lopes', 'Pinto', 'Vieira',
    'Gomes', 'Fernandes', 'Marques', 'Ramos', 'Nunes', 'Moura', 'Machado', 'Neves',
    'Cardoso', 'Sá', 'Cunha', 'Soares', 'Pires', 'Reis', 'Mota', 'Batista',
  ],
  Netherlands: [
    'van Dijk', 'de Vries', 'de Jong', 'Bakker', 'Jansen', 'Vermeer', 'Hendriks', 'Meijer',
    'van den Berg', 'Visser', 'Smit', 'Dekker', 'de Boer', 'Mulder', 'Brouwer', 'van Leeuwen',
    'Koster', 'Peeters', 'Hoekstra', 'van der Meer', 'Veldman', 'Schouten', 'Klaassen', 'Boon',
    'Bos', 'Vos', 'Peters', 'Kuiper', 'de Groot', 'Huisman', 'Kramer', 'Maas',
    'Verhoeven', 'Scholten', 'van Wijk', 'Koopman', 'Hermans', 'Driessen', 'Wolters', 'Janssen',
  ],
  Poland: [
    'Nowak', 'Kowalski', 'Wiśniewski', 'Wójcik', 'Kowalczyk', 'Kamiński', 'Lewandowski', 'Zieliński',
    'Szymański', 'Woźniak', 'Dąbrowski', 'Kozłowski', 'Jankowski', 'Mazur', 'Kwiatkowski', 'Krawczyk',
    'Piotrowski', 'Grabowski', 'Nowakowski', 'Pawłowski', 'Michalski', 'Król', 'Wieczorek', 'Jabłoński',
    'Wróbel', 'Nowicki', 'Majewski', 'Olszewski', 'Stępień', 'Malinowski', 'Jaworski', 'Adamczyk',
    'Dudek', 'Górski', 'Witkowski', 'Walczak', 'Sikora', 'Baran', 'Szewczyk', 'Błaszczykowski',
  ],
  Belgium: [
    'Peeters', 'Janssens', 'Maes', 'Jacobs', 'Mertens', 'Willems', 'Claes', 'Goossens',
    'Wouters', 'De Smet', 'Vermeulen', 'Pauwels', 'Dubois', 'Hermans', 'Aerts', 'Michiels',
    'Lambert', 'De Vries', 'Declercq', 'Lemmens', 'Dupont', 'Lauwers', 'Bogaerts', 'Verheyen',
    'Sels', 'Tielemans', 'Castagne', 'Trossard', 'Doku', 'Openda', 'Debast', 'Onana',
  ],
  Denmark: [
    'Jensen', 'Nielsen', 'Hansen', 'Pedersen', 'Andersen', 'Christensen', 'Larsen', 'Sørensen',
    'Rasmussen', 'Jørgensen', 'Petersen', 'Madsen', 'Kristensen', 'Olsen', 'Thomsen', 'Christiansen',
    'Poulsen', 'Johansen', 'Møller', 'Mortensen', 'Hald', 'Lind', 'Dahl', 'Vestergaard',
    'Kjaer', 'Norgaard', 'Hojbjerg', 'Damsgaard', 'Wind', 'Skov', 'Mæhle', 'Schmeichel',
  ],
  Norway: [
    'Hansen', 'Johansen', 'Olsen', 'Larsen', 'Andersen', 'Pedersen', 'Nilsen', 'Kristiansen',
    'Jensen', 'Karlsen', 'Johnsen', 'Pettersen', 'Eriksen', 'Berg', 'Haugen', 'Hagen',
    'Solberg', 'Bakke', 'Moen', 'Strand', 'Lund', 'Dahl', 'Lie', 'Nygård',
    'Ødegaard', 'Haaland', 'Sørloth', 'Berge', 'Ryersen', 'Nusa', 'Bobb', 'Ajer',
  ],
  Sweden: [
    'Andersson', 'Johansson', 'Karlsson', 'Nilsson', 'Eriksson', 'Larsson', 'Olsson', 'Persson',
    'Svensson', 'Gustafsson', 'Pettersson', 'Jonsson', 'Jansson', 'Hansson', 'Bengtsson', 'Jönsson',
    'Lindholm', 'Lindberg', 'Lindqvist', 'Magnusson', 'Olofsson', 'Lindström', 'Sjöberg', 'Bergström',
    'Isak', 'Kulusevski', 'Gyökeres', 'Elanga', 'Bergvall', 'Forsberg', 'Svanberg', 'Hien',
  ],
  Croatia: [
    'Horvat', 'Kovačević', 'Babić', 'Marić', 'Jurić', 'Novak', 'Kovačić', 'Knežević',
    'Vuković', 'Marković', 'Petrović', 'Tomić', 'Pavlović', 'Kovač', 'Božić', 'Blažević',
    'Grgić', 'Pavić', 'Perić', 'Radić', 'Barišić', 'Šimić', 'Vidović', 'Modrić',
    'Brozović', 'Perišić', 'Gvardiol', 'Sosa', 'Stanišić', 'Majer', 'Pašalić', 'Budimir',
  ],
  Brazil: [
    'Silva', 'Santos', 'Oliveira', 'Souza', 'Rodrigues', 'Ferreira', 'Alves', 'Pereira',
    'Lima', 'Gomes', 'Costa', 'Ribeiro', 'Martins', 'Carvalho', 'Almeida', 'Lopes',
    'Soares', 'Fernandes', 'Vieira', 'Barbosa', 'Rocha', 'Dias', 'Nascimento', 'Andrade',
    'Moreira', 'Nunes', 'Marques', 'Machado', 'Mendes', 'Freitas', 'Cardoso', 'Ramos',
    'Teixeira', 'Moura', 'Bastos', 'Araújo', 'Correia', 'Monteiro', 'Pinto', 'Guimarães',
  ],
  Argentina: [
    'González', 'Rodríguez', 'Gómez', 'Fernández', 'López', 'Díaz', 'Martínez', 'Pérez',
    'Romero', 'Sánchez', 'García', 'Sosa', 'Torres', 'Álvarez', 'Ruiz', 'Ramírez',
    'Benítez', 'Acosta', 'Medina', 'Herrera', 'Suárez', 'Aguirre', 'Giménez', 'Gutiérrez',
    'Ríos', 'Molina', 'Castro', 'Rojas', 'Ortiz', 'Paredes', 'Cabrera', 'Ledesma',
  ],
  Uruguay: [
    'Rodríguez', 'González', 'Martínez', 'Fernández', 'López', 'García', 'Pérez', 'Sánchez',
    'Díaz', 'Silva', 'Suárez', 'Cavani', 'Valverde', 'Núñez', 'Araújo', 'Giménez',
    'Bentancur', 'Ugarte', 'Olivera', 'Pellistri', 'De la Cruz', 'Vecino', 'Torreira', 'Viña',
  ],
  Colombia: [
    'Rodríguez', 'Gómez', 'González', 'Martínez', 'García', 'López', 'Hernández', 'Sánchez',
    'Ramírez', 'Pérez', 'Díaz', 'Muñoz', 'Rojas', 'Moreno', 'Jiménez', 'Vargas',
    'Torres', 'Castro', 'Ortiz', 'Restrepo', 'Cuadrado', 'Lerma', 'Uribe', 'Asprilla',
  ],
  Japan: [
    'Sato', 'Suzuki', 'Takahashi', 'Tanaka', 'Watanabe', 'Ito', 'Yamamoto', 'Nakamura',
    'Kobayashi', 'Kato', 'Yoshida', 'Yamada', 'Sasaki', 'Yamaguchi', 'Saito', 'Matsumoto',
    'Inoue', 'Kimura', 'Hayashi', 'Shimizu', 'Kubo', 'Mitoma', 'Endo', 'Doan',
    'Tomiyasu', 'Kamada', 'Minamino', 'Itakura', 'Ueda', 'Morita', 'Maeda', 'Furuhashi',
  ],
  'South Korea': [
    'Kim', 'Lee', 'Park', 'Choi', 'Jung', 'Kang', 'Cho', 'Yoon',
    'Jang', 'Lim', 'Han', 'Oh', 'Seo', 'Shin', 'Kwon', 'Hwang',
    'Ahn', 'Song', 'Jeon', 'Hong', 'Son', 'Bae', 'Yang', 'Moon',
  ],
  USA: [
    'Adams', 'Pulisic', 'McKennie', 'Reyna', 'Weah', 'Musah', 'Robinson', 'Richards',
    'Balogun', 'Pepi', 'Turner', 'Aaronson', 'Dest', 'Scally', 'Tillman', 'Carter',
    'Miller', 'Davis', 'Brown', 'Wilson', 'Moore', 'Taylor', 'Anderson', 'Clark',
  ],
  Mexico: [
    'Hernández', 'García', 'Martínez', 'López', 'González', 'Pérez', 'Rodríguez', 'Sánchez',
    'Ramírez', 'Cruz', 'Flores', 'Gómez', 'Morales', 'Vázquez', 'Reyes', 'Jiménez',
    'Torres', 'Díaz', 'Álvarez', 'Lozano', 'Pineda', 'Vásquez', 'Ochoa', 'Romo',
  ],
  Nigeria: [
    'Okafor', 'Osimhen', 'Lookman', 'Iwobi', 'Ndidi', 'Adebayo', 'Chukwueze', 'Eze',
    'Awoniyi', 'Bassey', 'Aina', 'Ajayi', 'Onyeka', 'Moffi', 'Onuachu', 'Sadiq',
    'Balogun', 'Okoye', 'Nwabali', 'Iheanacho', 'Simon', 'Musa', 'Troost', 'Ekong',
    'Ogunleye', 'Adeyemi', 'Abubakar', 'Danladi', 'Oladipo', 'Adegoke', 'Nwosu', 'Okonkwo',
  ],
  Morocco: [
    'Hakimi', 'Ziyech', 'Mazraoui', 'Aguerd', 'Amrabat', 'En-Nesyri', 'Ounahi', 'El Khannouss',
    'Saiss', 'Bono', 'Attiat', 'Adli', 'Harit', 'Ben Seghir', 'Rahimi', 'Ezzalzouli',
    'El Kaabi', 'Boufal', 'Bennani', 'El Fassi', 'Tazi', 'Berrada', 'Chakir', 'Idrissi',
  ],
  Senegal: [
    'Diallo', 'Sarr', 'Ndiaye', 'Diagne', 'Gueye', 'Mendy', 'Koulibaly', 'Cissé',
    'Niang', 'Diop', 'Mané', 'Kouyaté', 'Gana', 'Jakobs', 'Sabaly', 'Dieng',
    'Camara', 'Thiaw', 'Seck', 'Faye', 'Ba', 'Fall', 'Sow', 'Ndoye',
  ],
  Ghana: [
    'Mensah', 'Kudus', 'Semenyo', 'Partey', 'Ayew', 'Amartey', 'Salisu', 'Lamptey',
    'Nuamah', 'Sulemana', 'Williams', 'Baba', 'Djiku', 'Fatawu', 'Owusu', 'Boateng',
    'Asamoah', 'Gyan', 'Appiah', 'Osei', 'Addo', 'Amoah', 'Tetteh', 'Kumi',
  ],
  Cameroon: [
    'Onana', 'Anguissa', 'Mbeumo', 'Aboubakar', 'Choupo', 'Castelletto', 'Tolo', 'Toko',
    'Ngadeu', 'Ncham', 'Kunde', 'Fai', 'Wooh', 'Moumi', 'Ntcham', 'Song',
    'Eto’o', 'Mboma', 'Nkoulou', 'Bassogog', 'Bahoken', 'Moukoudi', 'Njié', 'Baleba',
  ],
  Egypt: [
    'Salah', 'Marmoush', 'Elneny', 'Hegazi', 'Trezeguet', 'Mohamed', 'Ashour', 'Fathi',
    'Abdelmonem', 'Sayed', 'Hamdy', 'El Shenawy', 'Hassan', 'Sobhi', 'Zizo', 'Hamed',
    'Gaber', 'Mansi', 'Adel', 'Koka', 'Afsha', 'Ramy', 'Kahraba', 'Ibrahim',
  ],
  'Ivory Coast': [
    'Kessié', 'Fofana', 'Haller', 'Sangaré', 'Ndicka', 'Kossonou', 'Adingra', 'Diallo',
    'Konan', 'Aurier', 'Boly', 'Pépé', 'Boga', 'Gradel', 'Seri', 'Singo',
    'Kouamé', 'Krasso', 'Zaha', 'Traoré', 'Bailly', 'Drogba', 'Touré', 'Akpé',
  ],
  Algeria: [
    'Mahrez', 'Bennacer', 'Aït-Nouri', 'Mandi', 'Bensebaïni', 'Boudaoui', 'Gouiri', 'Amoura',
    'Chaïbi', 'Aouar', 'Atal', 'Bentaleb', 'Slimani', 'Bounedjah', 'Brahimi', 'Feghouli',
    'Benrahma', 'Zerrouki', 'Mandrea', 'Tougaï', 'Zorgane', 'Ounas', 'Maza', 'Hadj',
  ],
};

// Traits are assigned dynamically by position using getEligibleTraitsForPosition(position)

const DEFAULT_ROLE_BY_POS: Record<Position, PlayerRole> = {
  GK: 'Sweeper Keeper',
  CB: 'Ball-Playing Defender',
  LB: 'Wing-Back',
  RB: 'Full-Back',
  DM: 'Deep-Lying Playmaker',
  CM: 'Box-to-Box',
  AM: 'Advanced Playmaker',
  LW: 'Inside Forward',
  RW: 'Winger',
  ST: 'Complete Forward',
};

const SECONDARY_MAP: Record<Position, Position[]> = {
  GK: [],
  CB: ['DM', 'RB'],
  LB: ['LW', 'CB'],
  RB: ['RW', 'CB'],
  DM: ['CM', 'CB'],
  CM: ['DM', 'AM'],
  AM: ['CM', 'LW', 'RW'],
  LW: ['AM', 'RW', 'ST'],
  RW: ['AM', 'LW', 'ST'],
  ST: ['LW', 'RW', 'AM'],
};

interface RealPlayerSeed {
  name: string;
  pos: Position;
  ovr: number;
  pot?: number;
  age: number;
  nat: string;
  region: ScoutRegion;
  sec?: Position[];
  traits?: PlayerTrait[];
  isYouth?: boolean;
  breakoutMomentum?: number;
}

// Deterministic PRNG for stable ratings jitter & youth intakes
let seedCounter = 42071;
function rand(): number {
  seedCounter = (seedCounter * 1664525 + 1013904223) % 4294967296;
  return seedCounter / 4294967296;
}
function randInt(min: number, max: number): number {
  return Math.floor(rand() * (max - min + 1)) + min;
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}

export function resetSeed(seed = 42071) {
  seedCounter = seed;
}

export function buildAttributes(position: Position, overall: number): PlayerAttributes {
  const clamp = (n: number) => Math.max(38, Math.min(96, Math.round(n)));
  const j = () => randInt(-5, 5);
  switch (position) {
    case 'GK':
      return {
        pace: clamp(overall - 24 + j()),
        shooting: clamp(overall - 36 + j()),
        passing: clamp(overall - 7 + j()),
        dribbling: clamp(overall - 19 + j()),
        defending: clamp(overall + 4 + j()),
        physical: clamp(overall - 1 + j()),
        vision: clamp(overall - 8 + j()),
        composure: clamp(overall + 3 + j()),
      };
    case 'CB':
      return {
        pace: clamp(overall - 7 + j()),
        shooting: clamp(overall - 32 + j()),
        passing: clamp(overall - 7 + j()),
        dribbling: clamp(overall - 18 + j()),
        defending: clamp(overall + 6 + j()),
        physical: clamp(overall + 5 + j()),
        vision: clamp(overall - 9 + j()),
        composure: clamp(overall + 1 + j()),
      };
    case 'LB':
    case 'RB':
      return {
        pace: clamp(overall + 5 + j()),
        shooting: clamp(overall - 18 + j()),
        passing: clamp(overall + 0 + j()),
        dribbling: clamp(overall - 2 + j()),
        defending: clamp(overall + 2 + j()),
        physical: clamp(overall - 2 + j()),
        vision: clamp(overall - 4 + j()),
        composure: clamp(overall - 2 + j()),
      };
    case 'DM':
      return {
        pace: clamp(overall - 4 + j()),
        shooting: clamp(overall - 13 + j()),
        passing: clamp(overall + 4 + j()),
        dribbling: clamp(overall - 3 + j()),
        defending: clamp(overall + 4 + j()),
        physical: clamp(overall + 2 + j()),
        vision: clamp(overall + 2 + j()),
        composure: clamp(overall + 3 + j()),
      };
    case 'CM':
      return {
        pace: clamp(overall - 2 + j()),
        shooting: clamp(overall - 7 + j()),
        passing: clamp(overall + 5 + j()),
        dribbling: clamp(overall + 2 + j()),
        defending: clamp(overall - 5 + j()),
        physical: clamp(overall - 4 + j()),
        vision: clamp(overall + 4 + j()),
        composure: clamp(overall + 3 + j()),
      };
    case 'AM':
      return {
        pace: clamp(overall + 1 + j()),
        shooting: clamp(overall + 0 + j()),
        passing: clamp(overall + 6 + j()),
        dribbling: clamp(overall + 6 + j()),
        defending: clamp(overall - 30 + j()),
        physical: clamp(overall - 18 + j()),
        vision: clamp(overall + 7 + j()),
        composure: clamp(overall + 4 + j()),
      };
    case 'LW':
    case 'RW':
      return {
        pace: clamp(overall + 7 + j()),
        shooting: clamp(overall + 2 + j()),
        passing: clamp(overall + 1 + j()),
        dribbling: clamp(overall + 6 + j()),
        defending: clamp(overall - 32 + j()),
        physical: clamp(overall - 14 + j()),
        vision: clamp(overall + 2 + j()),
        composure: clamp(overall + 2 + j()),
      };
    case 'ST':
      return {
        pace: clamp(overall + 3 + j()),
        shooting: clamp(overall + 7 + j()),
        passing: clamp(overall - 12 + j()),
        dribbling: clamp(overall + 1 + j()),
        defending: clamp(overall - 34 + j()),
        physical: clamp(overall + 2 + j()),
        vision: clamp(overall - 6 + j()),
        composure: clamp(overall + 4 + j()),
      };
  }
}

export function estimateBaseValue(overall: number, age: number, potential: number, demandScore = 50, isBreakout = false): number {
  const ovrFactor = Math.pow(Math.max(0.5, (overall - 52) / 14), 2.55) * 4.2;
  const ageMultiplier =
    age <= 19 ? 1.52 :
    age <= 22 ? 1.36 :
    age <= 25 ? 1.22 :
    age <= 27 ? 1.08 :
    age <= 29 ? 0.92 :
    age <= 31 ? 0.68 :
    0.42;
  const potentialBonus = Math.max(0, potential - overall) * (age <= 23 ? 0.08 : 0.02);
  const demandMultiplier = 0.85 + (demandScore / 100) * 0.35;
  const breakoutMult = isBreakout ? 1.24 : 1.0;
  const raw = Math.max(0.6, ovrFactor * ageMultiplier * (1 + potentialBonus) * demandMultiplier * breakoutMult);
  return Number(Math.min(220, raw).toFixed(1));
}

export function estimateWage(overall: number, age: number): number {
  const base = Math.pow(Math.max(0.4, (overall - 52) / 12), 2.2) * 14;
  const ageMult = age <= 20 ? 0.62 : age >= 30 ? 0.95 : 1.0;
  return Math.max(8, Math.round(base * ageMult));
}

/** Normalizes a player name for accent-, case-, and punctuation-insensitive matching. */
export function normalizePlayerName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const CANONICAL_NAME_ALIASES: Record<string, string> = {
  estevao: 'estevao willian',
  'samu aghehowa': 'samu omorodion',
  'kvara': 'khvicha kvaratskhelia',
  'khvicha': 'khvicha kvaratskhelia',
};

function getCanonicalPlayerKey(name: string): string {
  const norm = normalizePlayerName(name);
  return CANONICAL_NAME_ALIASES[norm] ?? norm;
}

/**
 * Removes any free agent (`clubId === null`) whose normalized name (or known short-name alias)
 * matches a player already registered at any active club (or an earlier free-agent copy).
 * Always preserves club-registered players as the source of truth.
 */
export function deduplicateFreeAgents(players: Player[]): { players: Player[]; removed: Player[] } {
  const clubPlayerKeys = new Set<string>();
  for (const p of players) {
    if (p.clubId !== null) {
      clubPlayerKeys.add(getCanonicalPlayerKey(p.name));
    }
  }
  const seenFreeKeys = new Set<string>();
  const kept: Player[] = [];
  const removed: Player[] = [];
  for (const p of players) {
    if (p.clubId !== null) {
      kept.push(p);
      continue;
    }
    const key = getCanonicalPlayerKey(p.name);
    if (clubPlayerKeys.has(key) || seenFreeKeys.has(key)) {
      removed.push(p);
      continue;
    }
    seenFreeKeys.add(key);
    kept.push(p);
  }
  return { players: kept, removed };
}

/** Removes duplicate free agents from a GameState and prunes any dangling references to removed IDs. */
export function cleanupDuplicateFreeAgents(state: GameState): GameState {
  const { players, removed } = deduplicateFreeAgents(state.players);
  if (removed.length === 0) return state;
  const removedIds = new Set(removed.map((p) => p.id));
  return {
    ...state,
    players,
    scouts: (state.scouts ?? []).map((sc) => ({
      ...sc,
      assignedPlayerIds: sc.assignedPlayerIds.filter((id) => !removedIds.has(id)),
    })),
    negotiations: (state.negotiations ?? []).filter(
      (n) => !(n.sellerClubId === null && removedIds.has(n.playerId)),
    ),
    tactics: state.tactics
      ? {
          ...state.tactics,
          benchPlayerIds: state.tactics.benchPlayerIds.filter((id) => !removedIds.has(id)),
        }
      : state.tactics,
  };
}

let usedNames = new Set<string>();

/** Seeds the generator's used-name registry from an existing player pool to prevent duplicate names. */
export function syncUsedPlayerNames(players: Array<Pick<Player, 'name'>>): void {
  usedNames = new Set<string>();
  for (const p of players) {
    usedNames.add(getCanonicalPlayerKey(p.name));
  }
}

const MIDDLE_INITIALS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L',
  'M', 'N', 'O', 'P', 'R', 'S', 'T', 'V', 'W',
];

const NUMERIC_SUFFIX_RE = /-\d+$/;

function inferRegionFromNationality(nationality?: string): ScoutRegion {
  if (!nationality) return 'Mainland Europe';
  for (const [region, list] of Object.entries(NATIONALITIES_BY_REGION) as Array<[ScoutRegion, string[]]>) {
    if (list.includes(nationality)) return region;
  }
  return 'Mainland Europe';
}

function canHyphenateSurname(surname: string): boolean {
  return !surname.includes('-') && !surname.includes(' ') && surname.length <= 12;
}

function tryRegisterName(candidate: string): string | null {
  const key = getCanonicalPlayerKey(candidate);
  if (usedNames.has(key)) return null;
  usedNames.add(key);
  return candidate;
}

/**
 * Generates a realistic, culturally matched, strictly unique player name.
 * Never appends numeric suffixes (`-24`, `-91`, etc.). Falls back through:
 *   1. Nationality First + Last (random draws, then full deterministic sweep)
 *   2. Regional First + Last (when nationality pool is exhausted)
 *   3. Nationality First + Middle Initial + Last
 *   4. Nationality First + Compound Hyphenated Surname (e.g. Kowalski-Nowak)
 *   5. Nationality First + Middle Initial + Compound Surname
 *   6. Cross-region First + Middle Initial + Compound Surname (millions of combos)
 */
export function generateUniqueName(region: ScoutRegion, nationality?: string): string {
  const fNat = nationality && FIRST_NAMES_BY_NAT[nationality];
  const lNat = nationality && LAST_NAMES_BY_NAT[nationality];
  const fPool = fNat && fNat.length > 0 ? fNat : FIRST_NAMES_BY_REGION[region];
  const lPool = lNat && lNat.length > 0 ? lNat : LAST_NAMES_BY_REGION[region];

  // Tier 1: Fast random draws from nationality pool (or regional fallback)
  for (let i = 0; i < 120; i++) {
    const hit = tryRegisterName(`${pick(fPool)} ${pick(lPool)}`);
    if (hit) return hit;
  }

  // Tier 2: Full deterministic sweep of nationality pool (random start offset for variety)
  const fStart = Math.floor(Math.random() * fPool.length);
  const lStart = Math.floor(Math.random() * lPool.length);
  for (let fi = 0; fi < fPool.length; fi++) {
    const fn = fPool[(fStart + fi) % fPool.length];
    for (let li = 0; li < lPool.length; li++) {
      const ln = lPool[(lStart + li) % lPool.length];
      const hit = tryRegisterName(`${fn} ${ln}`);
      if (hit) return hit;
    }
  }

  // Tier 3: Middle initial with nationality pool (21x more realistic combos)
  const mStart = Math.floor(Math.random() * MIDDLE_INITIALS.length);
  for (let i = 0; i < 160; i++) {
    const hit = tryRegisterName(`${pick(fPool)} ${pick(MIDDLE_INITIALS)}. ${pick(lPool)}`);
    if (hit) return hit;
  }
  for (let fi = 0; fi < fPool.length; fi++) {
    const fn = fPool[(fStart + fi) % fPool.length];
    for (let mi = 0; mi < MIDDLE_INITIALS.length; mi++) {
      const m = MIDDLE_INITIALS[(mStart + mi) % MIDDLE_INITIALS.length];
      for (let li = 0; li < lPool.length; li++) {
        const ln = lPool[(lStart + li) % lPool.length];
        const hit = tryRegisterName(`${fn} ${m}. ${ln}`);
        if (hit) return hit;
      }
    }
  }

  // Tier 4: Compound hyphenated surname within the same nationality pool
  const simpleSurnames = lPool.filter(canHyphenateSurname);
  const compPool = simpleSurnames.length >= 2 ? simpleSurnames : LAST_NAMES_BY_REGION[region].filter(canHyphenateSurname);
  for (let i = 0; i < 160; i++) {
    const s1 = pick(compPool);
    const s2 = pick(compPool);
    if (s1 === s2) continue;
    const hit = tryRegisterName(`${pick(fPool)} ${s1}-${s2}`);
    if (hit) return hit;
  }

  // Tier 5: Middle initial + compound surname (hundreds of thousands per nationality)
  for (let fi = 0; fi < fPool.length; fi++) {
    const fn = fPool[(fStart + fi) % fPool.length];
    for (let s1i = 0; s1i < compPool.length; s1i++) {
      const s1 = compPool[(lStart + s1i) % compPool.length];
      for (let s2i = 0; s2i < compPool.length; s2i++) {
        if (s1i === s2i) continue;
        const s2 = compPool[(lStart + s2i) % compPool.length];
        const m = MIDDLE_INITIALS[(mStart + fi + s1i + s2i) % MIDDLE_INITIALS.length];
        const hit = tryRegisterName(`${fn} ${m}. ${s1}-${s2}`);
        if (hit) return hit;
      }
    }
  }

  // Tier 6: Broad international pool with middle initial & compound surname (never digits)
  const intlFirst = FIRST_NAMES_BY_REGION[region];
  const intlLast = LAST_NAMES_BY_REGION[region].filter(canHyphenateSurname);
  for (const fn of intlFirst) {
    for (const m1 of MIDDLE_INITIALS) {
      for (const m2 of MIDDLE_INITIALS) {
        if (m1 === m2) continue;
        for (const s1 of intlLast) {
          for (const s2 of intlLast) {
            if (s1 === s2) continue;
            const hit = tryRegisterName(`${fn} ${m1}. ${m2}. ${s1}-${s2}`);
            if (hit) return hit;
          }
        }
      }
    }
  }

  const finalName = `${pick(intlFirst)} ${pick(MIDDLE_INITIALS)}. ${pick(intlLast)}-${pick(intlLast)}`;
  usedNames.add(getCanonicalPlayerKey(finalName));
  return finalName;
}

/**
 * Save-migration helper: replaces any legacy player name carrying a trailing numeric suffix
 * (e.g. "Tomas Kowalski-24", "Kilian Vermeer-91") across senior squads, youth prospects,
 * free agents, and pending youth intake while preserving IDs, stats, history, and club links.
 */
export function cleanNumericPlayerNames(state: GameState): GameState {
  const hasDirtyMain = state.players.some((p) => NUMERIC_SUFFIX_RE.test(p.name));
  const pending = state.pendingYouthIntake ?? [];
  const hasDirtyPending = pending.some((p) => NUMERIC_SUFFIX_RE.test(p.name));
  if (!hasDirtyMain && !hasDirtyPending) return state;

  // Seed registry with all already-clean names first so regenerated names never collide
  const cleanList = [
    ...state.players.filter((p) => !NUMERIC_SUFFIX_RE.test(p.name)),
    ...pending.filter((p) => !NUMERIC_SUFFIX_RE.test(p.name)),
  ];
  syncUsedPlayerNames(cleanList);

  const renamePlayer = (p: Player): Player => {
    if (!NUMERIC_SUFFIX_RE.test(p.name)) return p;
    const region = inferRegionFromNationality(p.nationality);
    return {
      ...p,
      name: generateUniqueName(region, p.nationality),
    };
  };

  return {
    ...state,
    players: hasDirtyMain ? state.players.map(renamePlayer) : state.players,
    pendingYouthIntake: hasDirtyPending ? pending.map(renamePlayer) : state.pendingYouthIntake,
  };
}

export function createPlayer(params: {
  id: string;
  clubId: string | null;
  position: Position;
  overall: number;
  age: number;
  potential?: number;
  region?: ScoutRegion;
  nationality?: string;
  secondaryPositions?: Position[];
  name?: string;
  isYouthProspect?: boolean;
  scoutProgress?: number;
  traits?: PlayerTrait[];
  breakoutMomentum?: number;
  season?: number;
  isLegend?: boolean;
  legendEra?: string;
  legendClub?: string;
}): Player {
  const region = params.region ?? pick<ScoutRegion>(['UK & Ireland', 'Mainland Europe', 'South America & World', 'Africa']);
  const name = params.name ?? generateUniqueName(region, params.nationality);
  usedNames.add(getCanonicalPlayerKey(name));
  const potential = Math.max(
    params.overall,
    params.potential ?? Math.min(95, params.overall + (params.age <= 20 ? randInt(8, 17) : params.age <= 24 ? randInt(2, 9) : randInt(0, 2))),
  );
  const demandScore = params.age <= 23 && potential >= 82 ? randInt(60, 82) : randInt(35, 65);
  const val = params.isYouthProspect
    ? Number(Math.max(0.4, estimateBaseValue(params.overall, params.age, potential, 48, false) * 0.65).toFixed(1))
    : estimateBaseValue(params.overall, params.age, potential, demandScore, false);
  const wage = params.isYouthProspect ? randInt(2, 7) : estimateWage(params.overall, params.age);
  const traits: PlayerTrait[] = params.traits ?? (() => {
    const eligible = getEligibleTraitsForPosition(params.position).map((d) => d.id);
    const count = params.overall >= 85 ? 3 : params.overall >= 76 ? 2 : rand() > 0.25 ? 1 : 0;
    const list: PlayerTrait[] = [];
    let tries = 0;
    while (list.length < count && tries < 10 && eligible.length > 0) {
      tries++;
      const t = pick(eligible);
      if (!list.includes(t)) list.push(t);
    }
    return list;
  })();

  const secOptions = SECONDARY_MAP[params.position];
  const secondaryPositions = params.secondaryPositions ?? (secOptions.length > 0 && rand() > 0.35 ? [pick(secOptions)] : []);

  return {
    id: params.id,
    name,
    age: params.age,
    nationality: params.nationality ?? pick(NATIONALITIES_BY_REGION[region]),
    region,
    clubId: params.clubId,
    position: params.position,
    secondaryPositions,
    preferredRole: DEFAULT_ROLE_BY_POS[params.position],
    overall: params.overall,
    potential,
    attributes: buildAttributes(params.position, params.overall),
    traits,
    marketValue: val,
    prevMarketValue: val,
    valueHistory: [{ week: 0, season: params.season ?? 1, value: val }],
    wage,
    contractYears: params.clubId ? randInt(2, 5) : 0,
    morale: randInt(74, 88),
    fitness: randInt(92, 100),
    sharpness: randInt(76, 89),
    form: [],
    demandScore,
    transferListed: false,
    isBreakout: false,
    breakoutMomentum: params.breakoutMomentum ?? (params.age <= 22 && potential >= params.overall + 5 ? randInt(28, 55) : randInt(8, 26)),
    breakoutSeason: null,
    injury: null,
    stats: {
      appearances: 0,
      goals: 0,
      assists: 0,
      cleanSheets: 0,
      yellowCards: 0,
      redCards: 0,
      ratingSum: 0,
      ratingCount: 0,
      minutesPlayed: 0,
      motm: 0,
    },
    isYouthProspect: params.isYouthProspect ?? false,
    developmentFocus: 'Balanced',
    mentorId: null,
    xpProgress: params.isYouthProspect ? randInt(15, 65) : randInt(0, 30),
    scoutProgress: params.scoutProgress ?? (params.clubId === null ? randInt(35, 82) : randInt(20, 75)),
    shortlisted: false,
    askingPriceMultiplier: 1 + rand() * 0.25,
    personality: pickPersonalityForSeed(`${params.id}-${name}`, traits),
    playingTimeHappiness: 'Happy',
    consecutiveBenched: 0,
    promisedMinutesWeeks: 0,
    adaptability: randInt(48, 92),
    clubCaps: params.clubId ? randInt(8, 85) : 0,
    clubGoals: 0,
    clubSeasons: params.clubId ? randInt(1, 3) : 0,
    clubTrophies: 0,
    clubLegendStatus: 'None',
    careerHistory: [],
    ...(params.isLegend
      ? {
          isLegend: true,
          legendEra: params.legendEra,
          legendClub: params.legendClub,
        }
      : {}),
  };
}

export function createClubs(): Club[] {
  const baseClubs: Club[] = ALL_EUROPEAN_CLUBS.map((c) => {
    const club: Club = {
      ...c,
      reputationTier: getReputationTier(c.reputation),
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      points: 0,
      form: [],
    };
    club.history = getClubHistory(club);
    return club;
  });
  const guestClubs: Club[] = GUEST_EURO_CLUBS.map((g) => {
    const club: Club = {
      ...g.club,
      reputationTier: getReputationTier(g.club.reputation),
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      points: 0,
      form: [],
    };
    club.history = getClubHistory(club);
    return club;
  });
  return [...baseClubs, ...guestClubs];
}

// Real senior & academy squads for the 4 playable clubs (2026/27 season)
const FULL_SQUADS: Record<string, RealPlayerSeed[]> = {
  arsenal: [
    { name: 'David Raya', pos: 'GK', ovr: 87, pot: 88, age: 30, nat: 'Spain', region: 'Mainland Europe', traits: ['Sweeper Instincts'] },
    { name: 'Tommy Setford', pos: 'GK', ovr: 70, pot: 84, age: 20, nat: 'England', region: 'UK & Ireland' },
    { name: 'William Saliba', pos: 'CB', ovr: 90, pot: 93, age: 25, nat: 'France', region: 'Mainland Europe', traits: ['Composure Under Pressure', 'Leadership'], breakoutMomentum: 64 },
    { name: 'Gabriel Magalhães', pos: 'CB', ovr: 88, pot: 89, age: 28, nat: 'Brazil', region: 'South America & World', traits: ['Aerial Threat', 'Leadership'] },
    { name: 'Ezri Konsa', pos: 'CB', ovr: 83, pot: 85, age: 28, nat: 'England', region: 'UK & Ireland', sec: ['RB'] },
    { name: 'Piero Hincapié', pos: 'CB', ovr: 82, pot: 88, age: 24, nat: 'Ecuador', region: 'South America & World', sec: ['LB'], traits: ['Press-Resistant'] },
    { name: 'Cristhian Mosquera', pos: 'CB', ovr: 79, pot: 88, age: 22, nat: 'Spain', region: 'Mainland Europe', traits: ['Speed Merchant'] },
    { name: 'Riccardo Calafiori', pos: 'LB', ovr: 83, pot: 88, age: 24, nat: 'Italy', region: 'Mainland Europe', sec: ['CB'], traits: ['Versatile'] },
    { name: 'Jurrien Timber', pos: 'RB', ovr: 85, pot: 89, age: 25, nat: 'Netherlands', region: 'Mainland Europe', sec: ['LB', 'CB'], traits: ['Press-Resistant'] },
    { name: 'Ben White', pos: 'RB', ovr: 83, pot: 84, age: 28, nat: 'England', region: 'UK & Ireland', sec: ['CB'] },
    { name: 'Declan Rice', pos: 'DM', ovr: 89, pot: 90, age: 27, nat: 'England', region: 'UK & Ireland', sec: ['CM'], traits: ['Engine', 'Leadership'] },
    { name: 'Martín Zubimendi', pos: 'DM', ovr: 86, pot: 88, age: 27, nat: 'Spain', region: 'Mainland Europe', sec: ['CM'], traits: ['Press-Resistant'] },
    { name: 'Bruno Guimarães', pos: 'CM', ovr: 86, pot: 87, age: 28, nat: 'Brazil', region: 'South America & World', sec: ['DM'], traits: ['Leadership', 'Press-Resistant'] },
    { name: 'Martin Ødegaard', pos: 'AM', ovr: 88, pot: 90, age: 27, nat: 'Norway', region: 'Mainland Europe', sec: ['CM'], traits: ['Leadership', 'Set-Piece Specialist'] },
    { name: 'Mikel Merino', pos: 'CM', ovr: 82, pot: 83, age: 30, nat: 'Spain', region: 'Mainland Europe', traits: ['Aerial Threat', 'Engine'] },
    { name: 'Bukayo Saka', pos: 'RW', ovr: 90, pot: 93, age: 24, nat: 'England', region: 'UK & Ireland', sec: ['LW'], traits: ['Big-Game Player', 'Clinical Finisher'], breakoutMomentum: 72 },
    { name: 'Noni Madueke', pos: 'RW', ovr: 81, pot: 86, age: 24, nat: 'England', region: 'UK & Ireland', sec: ['LW'], traits: ['Speed Merchant'] },
    { name: 'Christos Tzolis', pos: 'LW', ovr: 82, pot: 87, age: 24, nat: 'Greece', region: 'Mainland Europe', sec: ['RW', 'ST'], traits: ['Clinical Finisher'] },
    { name: 'Kai Havertz', pos: 'ST', ovr: 84, pot: 86, age: 27, nat: 'Germany', region: 'Mainland Europe', sec: ['AM', 'CM'], traits: ['Aerial Threat'] },
    { name: 'Viktor Gyökeres', pos: 'ST', ovr: 87, pot: 88, age: 28, nat: 'Sweden', region: 'Mainland Europe', traits: ['Clinical Finisher', 'Speed Merchant'] },
    // Academy
    { name: 'Myles Lewis-Skelly', pos: 'LB', ovr: 77, pot: 91, age: 19, nat: 'England', region: 'UK & Ireland', sec: ['DM', 'CM'], traits: ['Press-Resistant'], isYouth: true, breakoutMomentum: 72 },
    { name: 'Max Dowman', pos: 'AM', ovr: 71, pot: 94, age: 16, nat: 'England', region: 'UK & Ireland', isYouth: true, breakoutMomentum: 70 },
    { name: 'Ayden Heaven', pos: 'CB', ovr: 70, pot: 85, age: 19, nat: 'England', region: 'UK & Ireland', isYouth: true },
    { name: 'Josh Nichols', pos: 'RB', ovr: 66, pot: 82, age: 19, nat: 'England', region: 'UK & Ireland', isYouth: true },
    { name: 'Andre Harriman-Annous', pos: 'ST', ovr: 65, pot: 84, age: 18, nat: 'England', region: 'UK & Ireland', isYouth: true },
  ],
  mancity: [
    { name: 'Gianluigi Donnarumma', pos: 'GK', ovr: 89, pot: 91, age: 27, nat: 'Italy', region: 'Mainland Europe', traits: ['Sweeper Instincts', 'Big-Game Player'] },
    { name: 'Gerónimo Rulli', pos: 'GK', ovr: 79, pot: 79, age: 34, nat: 'Argentina', region: 'South America & World' },
    { name: 'Rúben Dias', pos: 'CB', ovr: 88, pot: 89, age: 29, nat: 'Portugal', region: 'Mainland Europe', traits: ['Leadership', 'Aerial Threat'] },
    { name: 'Marc Guéhi', pos: 'CB', ovr: 84, pot: 87, age: 25, nat: 'England', region: 'UK & Ireland', traits: ['Leadership'] },
    { name: 'Joško Gvardiol', pos: 'LB', ovr: 87, pot: 91, age: 24, nat: 'Croatia', region: 'Mainland Europe', sec: ['CB'], traits: ['Composure Under Pressure'], breakoutMomentum: 64 },
    { name: 'Nathan Aké', pos: 'CB', ovr: 81, pot: 81, age: 31, nat: 'Netherlands', region: 'Mainland Europe', sec: ['LB'] },
    { name: 'Abdukodir Khusanov', pos: 'CB', ovr: 80, pot: 88, age: 22, nat: 'Uzbekistan', region: 'South America & World', traits: ['Speed Merchant'] },
    { name: 'Rayan Aït-Nouri', pos: 'LB', ovr: 83, pot: 86, age: 25, nat: 'Algeria', region: 'South America & World', traits: ['Versatile'] },
    { name: 'Matheus Nunes', pos: 'RB', ovr: 81, pot: 83, age: 27, nat: 'Portugal', region: 'Mainland Europe', sec: ['CM'] },
    { name: 'Enzo Fernández', pos: 'CM', ovr: 86, pot: 90, age: 25, nat: 'Argentina', region: 'South America & World', sec: ['DM'], traits: ['Line-Breaker', 'Big-Game Player'] },
    { name: 'Elliot Anderson', pos: 'CM', ovr: 84, pot: 89, age: 23, nat: 'England', region: 'UK & Ireland', sec: ['AM'], traits: ['Engine', 'Line-Breaker'], breakoutMomentum: 70 },
    { name: 'Tijjani Reijnders', pos: 'CM', ovr: 85, pot: 87, age: 27, nat: 'Netherlands', region: 'Mainland Europe', traits: ['Line-Breaker'] },
    { name: 'Mateo Kovačić', pos: 'DM', ovr: 81, pot: 81, age: 32, nat: 'Croatia', region: 'Mainland Europe', sec: ['CM'] },
    { name: 'Phil Foden', pos: 'AM', ovr: 88, pot: 91, age: 26, nat: 'England', region: 'UK & Ireland', sec: ['RW', 'LW'], traits: ['Clinical Finisher', 'Line-Breaker'], breakoutMomentum: 60 },
    { name: 'Rayan Cherki', pos: 'AM', ovr: 83, pot: 90, age: 22, nat: 'France', region: 'Mainland Europe', sec: ['RW'], breakoutMomentum: 68 },
    { name: 'Savinho', pos: 'RW', ovr: 83, pot: 90, age: 22, nat: 'Brazil', region: 'South America & World', sec: ['LW'], traits: ['Speed Merchant'], breakoutMomentum: 72 },
    { name: 'Jérémy Doku', pos: 'LW', ovr: 83, pot: 88, age: 24, nat: 'Belgium', region: 'Mainland Europe', sec: ['RW'], traits: ['Speed Merchant'] },
    { name: 'Iliman Ndiaye', pos: 'LW', ovr: 82, pot: 85, age: 26, nat: 'Senegal', region: 'South America & World', sec: ['AM', 'ST'] },
    { name: 'Omar Marmoush', pos: 'ST', ovr: 85, pot: 87, age: 27, nat: 'Egypt', region: 'South America & World', sec: ['LW'], traits: ['Clinical Finisher'] },
    { name: 'Erling Haaland', pos: 'ST', ovr: 92, pot: 94, age: 26, nat: 'Norway', region: 'Mainland Europe', traits: ['Clinical Finisher', 'Aerial Threat', 'Speed Merchant'] },
    // Academy
    { name: 'Rico Lewis', pos: 'RB', ovr: 79, pot: 87, age: 21, nat: 'England', region: 'UK & Ireland', sec: ['DM', 'LB'], traits: ['Press-Resistant'], isYouth: true, breakoutMomentum: 68 },
    { name: 'Oscar Bobb', pos: 'RW', ovr: 77, pot: 88, age: 22, nat: 'Norway', region: 'Mainland Europe', sec: ['AM'], traits: ['Line-Breaker'], isYouth: true, breakoutMomentum: 66 },
    { name: "Nico O'Reilly", pos: 'CM', ovr: 75, pot: 88, age: 21, nat: 'England', region: 'UK & Ireland', sec: ['LB'], isYouth: true, breakoutMomentum: 62 },
    { name: 'Vitor Reis', pos: 'CB', ovr: 74, pot: 90, age: 20, nat: 'Brazil', region: 'South America & World', isYouth: true },
    { name: 'Divine Mukasa', pos: 'AM', ovr: 67, pot: 87, age: 18, nat: 'England', region: 'UK & Ireland', isYouth: true },
  ],
  liverpool: [
    { name: 'Alisson Becker', pos: 'GK', ovr: 88, pot: 88, age: 33, nat: 'Brazil', region: 'South America & World', traits: ['Sweeper Instincts', 'Big-Game Player'] },
    { name: 'Giorgi Mamardashvili', pos: 'GK', ovr: 84, pot: 88, age: 25, nat: 'Georgia', region: 'Mainland Europe' },
    { name: 'Virgil van Dijk', pos: 'CB', ovr: 88, pot: 88, age: 34, nat: 'Netherlands', region: 'Mainland Europe', traits: ['Leadership', 'Aerial Threat', 'Composure Under Pressure'] },
    { name: 'Ronald Araújo', pos: 'CB', ovr: 86, pot: 89, age: 27, nat: 'Uruguay', region: 'South America & World', traits: ['Speed Merchant', 'Aerial Threat'] },
    { name: 'Joe Gomez', pos: 'CB', ovr: 79, pot: 80, age: 29, nat: 'England', region: 'UK & Ireland', sec: ['RB', 'LB'] },
    { name: 'Giovanni Leoni', pos: 'CB', ovr: 76, pot: 88, age: 19, nat: 'Italy', region: 'Mainland Europe' },
    { name: 'Milos Kerkez', pos: 'LB', ovr: 83, pot: 89, age: 22, nat: 'Hungary', region: 'Mainland Europe', traits: ['Speed Merchant', 'Engine'], breakoutMomentum: 66 },
    { name: 'Kostas Tsimikas', pos: 'LB', ovr: 79, pot: 79, age: 30, nat: 'Greece', region: 'Mainland Europe' },
    { name: 'Jeremie Frimpong', pos: 'RB', ovr: 85, pot: 88, age: 25, nat: 'Netherlands', region: 'Mainland Europe', sec: ['RW'], traits: ['Speed Merchant'] },
    { name: 'Conor Bradley', pos: 'RB', ovr: 80, pot: 86, age: 22, nat: 'Northern Ireland', region: 'UK & Ireland', traits: ['Engine'] },
    { name: 'Ryan Gravenberch', pos: 'DM', ovr: 86, pot: 89, age: 24, nat: 'Netherlands', region: 'Mainland Europe', sec: ['CM'], traits: ['Press-Resistant', 'Line-Breaker'], breakoutMomentum: 72 },
    { name: 'Alexis Mac Allister', pos: 'CM', ovr: 86, pot: 88, age: 27, nat: 'Argentina', region: 'South America & World', sec: ['DM'], traits: ['Set-Piece Specialist', 'Composure Under Pressure'] },
    { name: 'Florian Wirtz', pos: 'AM', ovr: 89, pot: 95, age: 23, nat: 'Germany', region: 'Mainland Europe', sec: ['LW', 'CM'], traits: ['Line-Breaker', 'Big-Game Player'], breakoutMomentum: 76 },
    { name: 'Dominik Szoboszlai', pos: 'CM', ovr: 85, pot: 88, age: 25, nat: 'Hungary', region: 'Mainland Europe', sec: ['AM'], traits: ['Engine', 'Set-Piece Specialist'] },
    { name: 'Wataru Endo', pos: 'DM', ovr: 78, pot: 78, age: 33, nat: 'Japan', region: 'South America & World', traits: ['Engine'] },
    { name: 'Bradley Barcola', pos: 'LW', ovr: 85, pot: 91, age: 23, nat: 'France', region: 'Mainland Europe', sec: ['RW'], traits: ['Speed Merchant', 'Line-Breaker'] },
    { name: 'Cody Gakpo', pos: 'LW', ovr: 84, pot: 86, age: 27, nat: 'Netherlands', region: 'Mainland Europe', sec: ['ST'], traits: ['Clinical Finisher'] },
    { name: 'Federico Chiesa', pos: 'RW', ovr: 81, pot: 82, age: 28, nat: 'Italy', region: 'Mainland Europe', sec: ['LW'] },
    { name: 'Alexander Isak', pos: 'ST', ovr: 88, pot: 91, age: 26, nat: 'Sweden', region: 'Mainland Europe', traits: ['Clinical Finisher', 'Speed Merchant', 'Big-Game Player'] },
    { name: 'Hugo Ekitiké', pos: 'ST', ovr: 83, pot: 88, age: 24, nat: 'France', region: 'Mainland Europe', sec: ['LW'], traits: ['Line-Breaker'] },
    // Academy
    { name: 'Rio Ngumoha', pos: 'LW', ovr: 71, pot: 92, age: 17, nat: 'England', region: 'UK & Ireland', traits: ['Speed Merchant'], isYouth: true, breakoutMomentum: 72 },
    { name: 'Trey Nyoni', pos: 'CM', ovr: 70, pot: 88, age: 18, nat: 'England', region: 'UK & Ireland', traits: ['Press-Resistant'], isYouth: true, breakoutMomentum: 64 },
    { name: 'Jérémy Jacquet', pos: 'CB', ovr: 73, pot: 87, age: 20, nat: 'France', region: 'Mainland Europe', isYouth: true },
    { name: 'Jayden Danns', pos: 'ST', ovr: 71, pot: 84, age: 20, nat: 'England', region: 'UK & Ireland', isYouth: true },
    { name: 'Victor Muñoz', pos: 'RW', ovr: 71, pot: 85, age: 22, nat: 'Spain', region: 'Mainland Europe', isYouth: true },
  ],
  brighton: [
    { name: 'Bart Verbruggen', pos: 'GK', ovr: 82, pot: 88, age: 23, nat: 'Netherlands', region: 'Mainland Europe', traits: ['Sweeper Instincts'], breakoutMomentum: 64 },
    { name: 'Jason Steele', pos: 'GK', ovr: 73, pot: 73, age: 35, nat: 'England', region: 'UK & Ireland' },
    { name: 'Lewis Dunk', pos: 'CB', ovr: 79, pot: 79, age: 34, nat: 'England', region: 'UK & Ireland', traits: ['Leadership', 'Aerial Threat'] },
    { name: 'Jan Paul van Hecke', pos: 'CB', ovr: 82, pot: 86, age: 26, nat: 'Netherlands', region: 'Mainland Europe', traits: ['Composure Under Pressure'] },
    { name: 'Pervis Estupiñán', pos: 'LB', ovr: 80, pot: 82, age: 28, nat: 'Ecuador', region: 'South America & World', traits: ['Speed Merchant'] },
    { name: 'Ferdi Kadıoğlu', pos: 'RB', ovr: 80, pot: 85, age: 26, nat: 'Turkey', region: 'Mainland Europe', sec: ['LB'] },
    { name: 'Joël Veltman', pos: 'RB', ovr: 75, pot: 75, age: 34, nat: 'Netherlands', region: 'Mainland Europe', sec: ['CB'] },
    { name: 'Igor Julio', pos: 'CB', ovr: 76, pot: 78, age: 28, nat: 'Brazil', region: 'South America & World' },
    { name: 'Adam Webster', pos: 'CB', ovr: 74, pot: 74, age: 31, nat: 'England', region: 'UK & Ireland' },
    { name: 'Carlos Baleba', pos: 'DM', ovr: 83, pot: 91, age: 22, nat: 'Cameroon', region: 'South America & World', sec: ['CM'], traits: ['Engine', 'Line-Breaker'], breakoutMomentum: 74 },
    { name: 'Mats Wieffer', pos: 'DM', ovr: 79, pot: 84, age: 26, nat: 'Netherlands', region: 'Mainland Europe' },
    { name: 'Yasin Ayari', pos: 'CM', ovr: 76, pot: 85, age: 22, nat: 'Sweden', region: 'Mainland Europe', breakoutMomentum: 58 },
    { name: "Matt O'Riley", pos: 'CM', ovr: 78, pot: 84, age: 25, nat: 'Denmark', region: 'Mainland Europe', sec: ['AM'] },
    { name: 'Georginio Rutter', pos: 'AM', ovr: 80, pot: 87, age: 24, nat: 'France', region: 'Mainland Europe', sec: ['ST'], traits: ['Press-Resistant'], breakoutMomentum: 64 },
    { name: 'Kaoru Mitoma', pos: 'LW', ovr: 83, pot: 84, age: 29, nat: 'Japan', region: 'South America & World', traits: ['Line-Breaker', 'Speed Merchant'] },
    { name: 'Yankuba Minteh', pos: 'RW', ovr: 79, pot: 88, age: 21, nat: 'Gambia', region: 'South America & World', traits: ['Speed Merchant'], breakoutMomentum: 72 },
    { name: 'Simon Adingra', pos: 'LW', ovr: 77, pot: 84, age: 24, nat: 'Ivory Coast', region: 'South America & World', sec: ['RW'] },
    { name: 'Solly March', pos: 'RW', ovr: 75, pot: 75, age: 31, nat: 'England', region: 'UK & Ireland' },
    { name: 'Danny Welbeck', pos: 'ST', ovr: 77, pot: 77, age: 35, nat: 'England', region: 'UK & Ireland', traits: ['Leadership'] },
    { name: 'Brajan Gruda', pos: 'RW', ovr: 76, pot: 87, age: 22, nat: 'Germany', region: 'Mainland Europe', sec: ['AM'] },
    // Academy
    { name: 'Jack Hinshelwood', pos: 'CM', ovr: 77, pot: 88, age: 21, nat: 'England', region: 'UK & Ireland', sec: ['RB', 'DM'], traits: ['Versatile'], isYouth: true, breakoutMomentum: 68 },
    { name: 'Stefanos Tzimas', pos: 'ST', ovr: 74, pot: 89, age: 20, nat: 'Greece', region: 'Mainland Europe', isYouth: true, breakoutMomentum: 66 },
    { name: 'Evan Ferguson', pos: 'ST', ovr: 75, pot: 88, age: 21, nat: 'Ireland', region: 'UK & Ireland', traits: ['Aerial Threat'], isYouth: true },
    { name: 'Facundo Buonanotte', pos: 'AM', ovr: 75, pot: 87, age: 21, nat: 'Argentina', region: 'South America & World', isYouth: true },
    { name: 'Diego Gómez', pos: 'CM', ovr: 75, pot: 85, age: 23, nat: 'Paraguay', region: 'South America & World', isYouth: true },
  ],
};

// Up-to-date 2026/27 rival rosters (richer squads for browsing top clubs like Chelsea!)
const RIVAL_ROSTERS: Record<string, RealPlayerSeed[]> = {
  chelsea: [
    { name: 'Emiliano Martínez', pos: 'GK', ovr: 87, pot: 87, age: 33, nat: 'Argentina', region: 'South America & World', traits: ['Big-Game Player', 'Sweeper Instincts'] },
    { name: 'Mike Penders', pos: 'GK', ovr: 76, pot: 88, age: 21, nat: 'Belgium', region: 'Mainland Europe' },
    { name: 'Reece James', pos: 'RB', ovr: 84, pot: 86, age: 26, nat: 'England', region: 'UK & Ireland', sec: ['CB'], traits: ['Leadership', 'Set-Piece Specialist'] },
    { name: 'Malo Gusto', pos: 'RB', ovr: 80, pot: 85, age: 23, nat: 'France', region: 'Mainland Europe', traits: ['Speed Merchant'] },
    { name: 'Levi Colwill', pos: 'CB', ovr: 83, pot: 88, age: 23, nat: 'England', region: 'UK & Ireland', traits: ['Composure Under Pressure'] },
    { name: 'Wesley Fofana', pos: 'CB', ovr: 81, pot: 85, age: 25, nat: 'France', region: 'Mainland Europe' },
    { name: 'Maxence Lacroix', pos: 'CB', ovr: 81, pot: 85, age: 26, nat: 'France', region: 'Mainland Europe', traits: ['Speed Merchant'] },
    { name: 'Jorrel Hato', pos: 'LB', ovr: 79, pot: 89, age: 20, nat: 'Netherlands', region: 'Mainland Europe', sec: ['CB'], traits: ['Press-Resistant'] },
    { name: 'Valentín Barco', pos: 'LB', ovr: 77, pot: 85, age: 22, nat: 'Argentina', region: 'South America & World', sec: ['CM'] },
    { name: 'Moisés Caicedo', pos: 'DM', ovr: 86, pot: 90, age: 24, nat: 'Ecuador', region: 'South America & World', traits: ['Engine', 'Press-Resistant'] },
    { name: 'Cole Palmer', pos: 'AM', ovr: 89, pot: 93, age: 24, nat: 'England', region: 'UK & Ireland', sec: ['RW'], traits: ['Clinical Finisher', 'Set-Piece Specialist', 'Big-Game Player'] },
    { name: 'Morgan Rogers', pos: 'AM', ovr: 85, pot: 90, age: 23, nat: 'England', region: 'UK & Ireland', sec: ['LW', 'CM'], traits: ['Line-Breaker'], breakoutMomentum: 72 },
    { name: 'Jamie Gittens', pos: 'LW', ovr: 81, pot: 89, age: 21, nat: 'England', region: 'UK & Ireland', traits: ['Speed Merchant', 'Line-Breaker'] },
    { name: 'Pedro Neto', pos: 'RW', ovr: 82, pot: 84, age: 26, nat: 'Portugal', region: 'Mainland Europe', traits: ['Speed Merchant'] },
    { name: 'João Pedro', pos: 'ST', ovr: 83, pot: 88, age: 24, nat: 'Brazil', region: 'South America & World', sec: ['AM'], traits: ['Clinical Finisher', 'Composure Under Pressure'] },
    { name: 'Joshua Acheampong', pos: 'RB', ovr: 72, pot: 86, age: 20, nat: 'England', region: 'UK & Ireland', sec: ['CB'] },
  ],
  newcastle: [
    { name: 'Nick Pope', pos: 'GK', ovr: 81, pot: 81, age: 34, nat: 'England', region: 'UK & Ireland' },
    { name: 'Sven Botman', pos: 'CB', ovr: 82, pot: 85, age: 26, nat: 'Netherlands', region: 'Mainland Europe' },
    { name: 'Tino Livramento', pos: 'RB', ovr: 80, pot: 86, age: 23, nat: 'England', region: 'UK & Ireland' },
    { name: 'Lewis Hall', pos: 'LB', ovr: 79, pot: 87, age: 21, nat: 'England', region: 'UK & Ireland' },
    { name: 'Sandro Tonali', pos: 'DM', ovr: 84, pot: 87, age: 26, nat: 'Italy', region: 'Mainland Europe', traits: ['Engine'] },
    { name: 'Joelinton', pos: 'CM', ovr: 81, pot: 82, age: 29, nat: 'Brazil', region: 'South America & World', traits: ['Engine'] },
    { name: 'Jacob Murphy', pos: 'RW', ovr: 78, pot: 78, age: 31, nat: 'England', region: 'UK & Ireland' },
    { name: 'Harvey Barnes', pos: 'LW', ovr: 80, pot: 81, age: 28, nat: 'England', region: 'UK & Ireland' },
  ],
  astonvilla: [
    { name: 'Ollie Watkins', pos: 'ST', ovr: 85, pot: 85, age: 30, nat: 'England', region: 'UK & Ireland', traits: ['Engine', 'Clinical Finisher'] },
    { name: 'Nicolas Jackson', pos: 'ST', ovr: 82, pot: 86, age: 25, nat: 'Senegal', region: 'South America & World', traits: ['Speed Merchant'] },
    { name: 'Alejandro Garnacho', pos: 'LW', ovr: 81, pot: 88, age: 21, nat: 'Argentina', region: 'South America & World', traits: ['Speed Merchant'] },
    { name: 'Leon Goretzka', pos: 'CM', ovr: 82, pot: 82, age: 31, nat: 'Germany', region: 'Mainland Europe', traits: ['Engine', 'Aerial Threat'] },
    { name: 'Youri Tielemans', pos: 'CM', ovr: 83, pot: 83, age: 29, nat: 'Belgium', region: 'Mainland Europe' },
    { name: 'Amadou Onana', pos: 'DM', ovr: 82, pot: 87, age: 24, nat: 'Belgium', region: 'Mainland Europe', traits: ['Aerial Threat'] },
    { name: 'Pau Torres', pos: 'CB', ovr: 82, pot: 83, age: 29, nat: 'Spain', region: 'Mainland Europe' },
  ],
  tottenham: [
    { name: 'Guglielmo Vicario', pos: 'GK', ovr: 82, pot: 84, age: 29, nat: 'Italy', region: 'Mainland Europe' },
    { name: 'Cristian Romero', pos: 'CB', ovr: 85, pot: 86, age: 28, nat: 'Argentina', region: 'South America & World', traits: ['Big-Game Player'] },
    { name: 'Micky van de Ven', pos: 'CB', ovr: 84, pot: 88, age: 25, nat: 'Netherlands', region: 'Mainland Europe', traits: ['Speed Merchant'] },
    { name: 'Destiny Udogie', pos: 'LB', ovr: 81, pot: 86, age: 23, nat: 'Italy', region: 'Mainland Europe' },
    { name: 'Pedro Porro', pos: 'RB', ovr: 82, pot: 84, age: 26, nat: 'Spain', region: 'Mainland Europe' },
    { name: 'James Maddison', pos: 'AM', ovr: 83, pot: 84, age: 29, nat: 'England', region: 'UK & Ireland', traits: ['Set-Piece Specialist'] },
    { name: 'Dejan Kulusevski', pos: 'RW', ovr: 84, pot: 87, age: 26, nat: 'Sweden', region: 'Mainland Europe', sec: ['AM'], traits: ['Engine'] },
    { name: 'Mykhailo Mudryk', pos: 'LW', ovr: 79, pot: 84, age: 25, nat: 'Ukraine', region: 'Mainland Europe', traits: ['Speed Merchant'] },
    { name: 'Dominic Solanke', pos: 'ST', ovr: 82, pot: 83, age: 28, nat: 'England', region: 'UK & Ireland' },
  ],
  manutd: [
    { name: 'André Onana', pos: 'GK', ovr: 81, pot: 82, age: 30, nat: 'Cameroon', region: 'South America & World' },
    { name: 'Altay Bayındır', pos: 'GK', ovr: 76, pot: 80, age: 28, nat: 'Turkey', region: 'Mainland Europe' },
    { name: 'Lisandro Martínez', pos: 'CB', ovr: 83, pot: 84, age: 28, nat: 'Argentina', region: 'South America & World', traits: ['Tackle Master'] },
    { name: 'Matthijs de Ligt', pos: 'CB', ovr: 84, pot: 86, age: 27, nat: 'Netherlands', region: 'Mainland Europe', traits: ['Aerial Threat', 'Leadership'] },
    { name: 'Leny Yoro', pos: 'CB', ovr: 79, pot: 90, age: 20, nat: 'France', region: 'Mainland Europe', traits: ['Composure Under Pressure'] },
    { name: 'Noussair Mazraoui', pos: 'RB', ovr: 81, pot: 82, age: 28, nat: 'Morocco', region: 'South America & World', sec: ['LB'] },
    { name: 'Diogo Dalot', pos: 'RB', ovr: 80, pot: 82, age: 27, nat: 'Portugal', region: 'Mainland Europe', sec: ['LB'] },
    { name: 'Luke Shaw', pos: 'LB', ovr: 80, pot: 80, age: 31, nat: 'England', region: 'UK & Ireland' },
    { name: 'Patrick Dorgu', pos: 'LB', ovr: 77, pot: 87, age: 21, nat: 'Denmark', region: 'Mainland Europe', sec: ['LW'], traits: ['Speed Merchant'] },
    { name: 'Kobbie Mainoo', pos: 'CM', ovr: 81, pot: 90, age: 21, nat: 'England', region: 'UK & Ireland', traits: ['Press-Resistant', 'Composure Under Pressure'] },
    { name: 'Manuel Ugarte', pos: 'DM', ovr: 80, pot: 84, age: 25, nat: 'Uruguay', region: 'South America & World', traits: ['Ball-Winning Mid'] },
    { name: 'Bruno Fernandes', pos: 'AM', ovr: 87, pot: 87, age: 31, nat: 'Portugal', region: 'Mainland Europe', traits: ['Leadership', 'Set-Piece Specialist', 'Playmaker'] },
    { name: 'Mason Mount', pos: 'AM', ovr: 79, pot: 82, age: 27, nat: 'England', region: 'UK & Ireland', sec: ['CM'] },
    { name: 'Amad Diallo', pos: 'RW', ovr: 82, pot: 88, age: 23, nat: 'Ivory Coast', region: 'South America & World', traits: ['Line-Breaker', 'Cuts Inside'], breakoutMomentum: 68 },
    { name: 'Matheus Cunha', pos: 'ST', ovr: 84, pot: 86, age: 27, nat: 'Brazil', region: 'South America & World', sec: ['AM'], traits: ['Clinical Finisher'] },
    { name: 'Joshua Zirkzee', pos: 'ST', ovr: 79, pot: 85, age: 25, nat: 'Netherlands', region: 'Mainland Europe', sec: ['AM'], traits: ['Target Man'] },
  ],
  nottm: [
    { name: 'Morgan Gibbs-White', pos: 'AM', ovr: 82, pot: 86, age: 25, nat: 'England', region: 'UK & Ireland', traits: ['Line-Breaker'] },
    { name: 'Chris Wood', pos: 'ST', ovr: 81, pot: 81, age: 33, nat: 'New Zealand', region: 'South America & World', traits: ['Aerial Threat', 'Clinical Finisher'] },
    { name: 'Murillo', pos: 'CB', ovr: 82, pot: 89, age: 22, nat: 'Brazil', region: 'South America & World', traits: ['Composure Under Pressure'], breakoutMomentum: 66 },
    { name: 'Anthony Elanga', pos: 'RW', ovr: 79, pot: 85, age: 23, nat: 'Sweden', region: 'Mainland Europe', traits: ['Speed Merchant'] },
    { name: 'Matz Sels', pos: 'GK', ovr: 81, pot: 81, age: 33, nat: 'Belgium', region: 'Mainland Europe' },
    { name: 'Callum Hudson-Odoi', pos: 'LW', ovr: 79, pot: 83, age: 24, nat: 'England', region: 'UK & Ireland' },
  ],
  palace: [
    { name: 'Eberechi Eze', pos: 'AM', ovr: 84, pot: 86, age: 27, nat: 'England', region: 'UK & Ireland', sec: ['LW'], traits: ['Line-Breaker', 'Set-Piece Specialist'] },
    { name: 'Jean-Philippe Mateta', pos: 'ST', ovr: 82, pot: 83, age: 28, nat: 'France', region: 'Mainland Europe', traits: ['Aerial Threat'] },
    { name: 'Chris Richards', pos: 'CB', ovr: 78, pot: 83, age: 26, nat: 'USA', region: 'South America & World' },
    { name: 'Adam Wharton', pos: 'DM', ovr: 82, pot: 90, age: 22, nat: 'England', region: 'UK & Ireland', traits: ['Press-Resistant'], breakoutMomentum: 68 },
    { name: 'Dean Henderson', pos: 'GK', ovr: 80, pot: 82, age: 29, nat: 'England', region: 'UK & Ireland' },
    { name: 'Ismaïla Sarr', pos: 'RW', ovr: 80, pot: 81, age: 28, nat: 'Senegal', region: 'South America & World', traits: ['Speed Merchant'] },
  ],
  brentford: [
    { name: 'Bryan Mbeumo', pos: 'RW', ovr: 83, pot: 86, age: 25, nat: 'Cameroon', region: 'South America & World', sec: ['ST'], traits: ['Clinical Finisher', 'Speed Merchant'] },
    { name: 'Yoane Wissa', pos: 'ST', ovr: 81, pot: 81, age: 28, nat: 'DR Congo', region: 'South America & World', traits: ['Clinical Finisher'] },
    { name: 'Mikkel Damsgaard', pos: 'AM', ovr: 79, pot: 84, age: 24, nat: 'Denmark', region: 'Mainland Europe' },
    { name: 'Nathan Collins', pos: 'CB', ovr: 79, pot: 84, age: 24, nat: 'Ireland', region: 'UK & Ireland', traits: ['Aerial Threat'] },
    { name: 'Mark Flekken', pos: 'GK', ovr: 79, pot: 79, age: 32, nat: 'Netherlands', region: 'Mainland Europe' },
    { name: 'Kevin Schade', pos: 'LW', ovr: 77, pot: 85, age: 23, nat: 'Germany', region: 'Mainland Europe', traits: ['Speed Merchant'] },
  ],
  fulham: [
    { name: 'Antonee Robinson', pos: 'LB', ovr: 82, pot: 83, age: 27, nat: 'USA', region: 'South America & World', traits: ['Engine', 'Speed Merchant'] },
    { name: 'Emile Smith Rowe', pos: 'AM', ovr: 79, pot: 84, age: 24, nat: 'England', region: 'UK & Ireland' },
    { name: 'Raúl Jiménez', pos: 'ST', ovr: 78, pot: 78, age: 34, nat: 'Mexico', region: 'South America & World', traits: ['Aerial Threat'] },
    { name: 'Alex Iwobi', pos: 'RW', ovr: 80, pot: 80, age: 29, nat: 'Nigeria', region: 'South America & World', sec: ['CM'] },
    { name: 'Bernd Leno', pos: 'GK', ovr: 82, pot: 82, age: 33, nat: 'Germany', region: 'Mainland Europe' },
    { name: 'Rodrigo Muniz', pos: 'ST', ovr: 78, pot: 84, age: 24, nat: 'Brazil', region: 'South America & World' },
  ],
  bournemouth: [
    { name: 'Antoine Semenyo', pos: 'RW', ovr: 82, pot: 86, age: 25, nat: 'Ghana', region: 'South America & World', sec: ['LW'], traits: ['Speed Merchant'] },
    { name: 'Justin Kluivert', pos: 'AM', ovr: 80, pot: 83, age: 26, nat: 'Netherlands', region: 'Mainland Europe', sec: ['LW'] },
    { name: 'Marcos Senesi', pos: 'CB', ovr: 79, pot: 81, age: 29, nat: 'Argentina', region: 'South America & World', traits: ['Tackle Master'] },
    { name: 'Illia Zabarnyi', pos: 'CB', ovr: 81, pot: 87, age: 22, nat: 'Ukraine', region: 'Mainland Europe' },
    { name: 'Evanilson', pos: 'ST', ovr: 80, pot: 84, age: 25, nat: 'Brazil', region: 'South America & World' },
    { name: 'Tyler Adams', pos: 'DM', ovr: 78, pot: 81, age: 26, nat: 'USA', region: 'South America & World', traits: ['Engine'] },
  ],
  westham: [
    { name: 'Jarrod Bowen', pos: 'RW', ovr: 84, pot: 84, age: 28, nat: 'England', region: 'UK & Ireland', sec: ['ST'], traits: ['Clinical Finisher', 'Leadership'] },
    { name: 'Mohammed Kudus', pos: 'AM', ovr: 83, pot: 87, age: 24, nat: 'Ghana', region: 'South America & World', sec: ['RW'], traits: ['Line-Breaker'] },
    { name: 'Lucas Paquetá', pos: 'CM', ovr: 82, pot: 83, age: 27, nat: 'Brazil', region: 'South America & World' },
    { name: 'Max Kilman', pos: 'CB', ovr: 79, pot: 80, age: 28, nat: 'England', region: 'UK & Ireland' },
    { name: 'Alphonse Areola', pos: 'GK', ovr: 79, pot: 79, age: 32, nat: 'France', region: 'Mainland Europe' },
    { name: 'Crysencio Summerville', pos: 'LW', ovr: 79, pot: 85, age: 23, nat: 'Netherlands', region: 'Mainland Europe', traits: ['Speed Merchant'] },
  ],
  everton: [
    { name: 'Jordan Pickford', pos: 'GK', ovr: 84, pot: 84, age: 31, nat: 'England', region: 'UK & Ireland', traits: ['Big-Game Player', 'Leadership'] },
    { name: 'Jarrad Branthwaite', pos: 'CB', ovr: 82, pot: 88, age: 22, nat: 'England', region: 'UK & Ireland', traits: ['Aerial Threat'], breakoutMomentum: 62 },
    { name: 'Iliman Ndiaye', pos: 'LW', ovr: 79, pot: 83, age: 25, nat: 'Senegal', region: 'South America & World', sec: ['AM'] },
    { name: 'Dwight McNeil', pos: 'LW', ovr: 79, pot: 81, age: 25, nat: 'England', region: 'UK & Ireland', traits: ['Set-Piece Specialist'] },
    { name: 'James Tarkowski', pos: 'CB', ovr: 79, pot: 79, age: 32, nat: 'England', region: 'UK & Ireland', traits: ['Aerial Threat'] },
    { name: 'Dominic Calvert-Lewin', pos: 'ST', ovr: 78, pot: 78, age: 28, nat: 'England', region: 'UK & Ireland', traits: ['Aerial Threat'] },
  ],
};

// Real-world transfer targets NOT registered at any playable or guest European club
// (Former entries for PSG, Sporting CP, Benfica, FC Porto, and Galatasaray were removed after those clubs joined the database.)
const WORLD_FREE_TARGETS: RealPlayerSeed[] = [
  { name: 'Estêvão Willian', pos: 'RW', ovr: 77, pot: 93, age: 17, nat: 'Brazil', region: 'South America & World', traits: ['Line-Breaker'], breakoutMomentum: 76 },
];

function generateRoundRobinForClubs(clubs: Club[], leagueId: LeagueId): Fixture[] {
  const ids = clubs.map((c) => c.id);
  const n = ids.length;
  if (n < 2) return [];
  const rounds = n - 1;
  const fixtures: Fixture[] = [];
  const list = [...ids];

  for (let r = 0; r < rounds; r++) {
    const week = r + 1;
    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      // Proper circle-method / Berger-style alternation:
      // - Fixed club at index 0 (i === 0) alternates H/A each round.
      // - Rotating clubs (i > 0) alternate by pairing index i so they alternate H/A
      //   each round instead of staying locked Home or Away for the entire half-season.
      const home = i === 0 ? (r % 2 === 0 ? a : b) : (i % 2 === 0 ? a : b);
      const away = home === a ? b : a;
      fixtures.push({
        id: `fix-${leagueId}-w${week}-${home}-${away}`,
        leagueId,
        week,
        homeClubId: home,
        awayClubId: away,
        played: false,
      });
    }
    const last = list.pop()!;
    list.splice(1, 0, last);
  }

  // Second half mirrors every first-half pairing with Home/Away reversed.
  // Cyclic -1 round shift prevents both the 2-club 3-game streak across the
  // half-season boundary AND any back-to-back rematch between weeks N-1 and N.
  const firstHalf = [...fixtures];
  for (const f of firstHalf) {
    const roundIdx = f.week - 1;
    const week = rounds + ((roundIdx + rounds - 1) % rounds) + 1;
    fixtures.push({
      id: `fix-${leagueId}-w${week}-${f.awayClubId}-${f.homeClubId}`,
      leagueId,
      week,
      homeClubId: f.awayClubId,
      awayClubId: f.homeClubId,
      played: false,
    });
  }

  return fixtures.sort((a, b) => a.week - b.week);
}

// Generates synchronized double round-robin fixtures across ALL 8 European divisions (excludes guest Euro cup clubs)
export function generateFixtures(clubs: Club[]): Fixture[] {
  const byLeague = new Map<LeagueId, Club[]>();
  for (const c of clubs) {
    if (c.isGuestEuroClub || !c.leagueId) continue;
    const lid: LeagueId = c.leagueId;
    if (!byLeague.has(lid)) byLeague.set(lid, []);
    byLeague.get(lid)!.push(c);
  }
  const all: Fixture[] = [];
  byLeague.forEach((group, lid) => {
    all.push(...generateRoundRobinForClubs(group, lid));
  });
  return all;
}

// Ensure any club the user chooses (or moves to) has a balanced 20-man senior + 5-man youth squad
export function ensureClubPlayableSquad(
  club: Club,
  existingPlayers: Player[],
  season = 1,
): Player[] {
  const existingClubPlayers = existingPlayers.filter((p) => p.clubId === club.id);
  const seniors = existingClubPlayers.filter((p) => !p.isYouthProspect);
  const youth = existingClubPlayers.filter((p) => p.isYouthProspect);
  const additions: Player[] = [];
  const country = club.country ?? 'ENG';
  const region = getCountryRegion(country);
  const nat = getCountryNationality(country);

  const desiredPositions: Position[] = [
    'GK', 'GK',
    'CB', 'CB', 'CB',
    'LB', 'LB',
    'RB', 'RB',
    'DM', 'DM',
    'CM', 'CM', 'CM',
    'AM',
    'LW', 'LW',
    'RW',
    'ST', 'ST',
  ];
  const counts: Partial<Record<Position, number>> = {};
  for (const p of seniors) counts[p.position] = (counts[p.position] ?? 0) + 1;

  let idx = 0;
  for (const pos of desiredPositions) {
    if ((counts[pos] ?? 0) > 0) {
      counts[pos] = (counts[pos] ?? 1) - 1;
      continue;
    }
    idx++;
    const ovr = Math.max(58, Math.min(84, club.strength + randInt(-6, 1)));
    const age = randInt(21, 30);
    additions.push(
      createPlayer({
        id: `${club.id}-sq-${season}-${idx}-${randInt(100, 999)}`,
        clubId: club.id,
        position: pos,
        overall: ovr,
        potential: Math.min(91, ovr + (age <= 23 ? randInt(4, 9) : randInt(0, 2))),
        age,
        region,
        nationality: rand() < 0.68 ? nat : undefined,
        scoutProgress: 100,
        season,
      }),
    );
  }

  // Ensure at least 5 youth prospects
  const youthNeeded = Math.max(0, 5 - youth.length);
  const yPositions: Position[] = ['ST', 'CM', 'CB', 'RW', 'GK', 'LB'];
  for (let i = 0; i < youthNeeded; i++) {
    const pos = yPositions[i % yPositions.length];
    const baseOvr = Math.max(52, Math.min(68, club.strength - 18 + randInt(-2, 3)));
    additions.push(
      createPlayer({
        id: `${club.id}-yt-${season}-${i + 1}-${randInt(100, 999)}`,
        clubId: club.id,
        position: pos,
        overall: baseOvr,
        potential: Math.min(93, baseOvr + randInt(14, 24)),
        age: randInt(16, 18),
        region,
        nationality: rand() < 0.8 ? nat : undefined,
        isYouthProspect: true,
        scoutProgress: 100,
        season,
      }),
    );
  }

  // Make sure existing club players are 100% scouted for the user
  return additions;
}

function seedPlayersFromList(clubId: string | null, list: RealPlayerSeed[], idPrefix: string, isUserClub: boolean): Player[] {
  return list.map((s, idx) =>
    createPlayer({
      id: `${idPrefix}-${idx + 1}`,
      clubId,
      name: s.name,
      position: s.pos,
      overall: s.ovr,
      potential: s.pot ?? Math.max(s.ovr, s.age <= 22 ? Math.min(94, s.ovr + 6) : s.ovr + 1),
      age: s.age,
      nationality: s.nat,
      region: s.region,
      secondaryPositions: s.sec,
      traits: s.traits,
      isYouthProspect: s.isYouth ?? false,
      scoutProgress: isUserClub ? 100 : s.age <= 22 ? randInt(25, 58) : randInt(40, 86),
      breakoutMomentum: s.breakoutMomentum,
    }),
  );
}

export function buildAutoTactics(userPlayers: Player[], formationId: TacticsConfig['formation'] = '4-3-3'): TacticsConfig {
  const active = userPlayers
    .filter((p) => !p.isYouthProspect && !p.injury)
    .sort((a, b) => b.overall - a.overall);
  const f = FORMATIONS[formationId];
  const chosen = new Set<string>();
  const slotPlayerIds: string[] = [];
  const slotRoles: PlayerRole[] = [];

  for (const slot of f.slots) {
    let pickPlayer = active.find((p) => !chosen.has(p.id) && p.position === slot.position);
    if (!pickPlayer) {
      pickPlayer = active.find((p) => !chosen.has(p.id) && p.secondaryPositions.includes(slot.position));
    }
    if (!pickPlayer) {
      pickPlayer = active.find((p) => !chosen.has(p.id));
    }
    if (pickPlayer) {
      chosen.add(pickPlayer.id);
      slotPlayerIds.push(pickPlayer.id);
    } else {
      slotPlayerIds.push('');
    }
    slotRoles.push(slot.defaultRole);
  }

  const benchPlayerIds = active
    .filter((p) => !chosen.has(p.id))
    .slice(0, 9)
    .map((p) => p.id);

  const slotInstructions: TacticsConfig['slotInstructions'] = {};
  for (let i = 0; i < 11; i++) {
    slotInstructions[i] = { ...DEFAULT_INDIVIDUAL_INSTRUCTIONS };
  }

  return {
    formation: formationId,
    activePreset: 'gegenpress',
    mentality: 'Positive',
    passing: 'Mixed',
    tempo: 'Standard',
    pressing: 'High Press',
    defensiveLine: 'High',
    width: 'Balanced',
    transition: 'Counter-Attack',
    setPieceFocus: 'Near Post',
    sliders: { ...DEFAULT_TACTICAL_SLIDERS },
    slotPlayerIds,
    slotRoles,
    slotInstructions,
    benchPlayerIds,
  };
}

export function buildFacilities(
  club: Club,
  techEra = 1,
  season = 1,
): Record<FacilityKey, FacilityLevel> {
  const stLv = club.stadiumCapacity >= 55000 ? 4 : club.stadiumCapacity >= 40000 ? 3 : club.stadiumCapacity >= 28000 ? 2 : 1;
  const upkeepScale =
    club.reputation >= 82 ? 1.0 : club.reputation >= 72 ? 0.62 : club.reputation >= 62 ? 0.36 : 0.22;
  const scaleUpkeep = (base: number) => Math.max(8, Math.round(base * upkeepScale));
  return {
    stadium: {
      key: 'stadium',
      name: club.stadiumName,
      level: stLv,
      maxLevel: 5,
      description: 'Expand tiered seating, concourses, and matchday acoustics to scale ticket revenue.',
      benefitLabel: `${club.stadiumCapacity.toLocaleString('en-US')} capacity`,
      upgradeCost: stLv === 1 ? 14 : stLv === 2 ? 22 : stLv === 3 ? 34 : 48,
      upgradeWeeks: stLv + 3,
      upkeepPerWeek: scaleUpkeep(110 + stLv * 35),
      techEra,
      lastUpgradedSeason: season,
      downgradedWarning: false,
    },
    training: {
      key: 'training',
      name: 'First-Team Training Complex',
      level: 3,
      maxLevel: 5,
      description: 'Precision video analysis suites, heated pitches, and GPS recovery labs.',
      benefitLabel: '+36% squad growth speed',
      upgradeCost: 14,
      upgradeWeeks: 4,
      upkeepPerWeek: scaleUpkeep(80),
      techEra,
      lastUpgradedSeason: season,
      downgradedWarning: false,
    },
    academy: {
      key: 'academy',
      name: 'Youth Academy Complex',
      level: 3,
      maxLevel: 5,
      description: 'Dedicated coaching pitches, classrooms, and scouting pipelines for prospects.',
      benefitLabel: '+42% youth XP & intake quality',
      upgradeCost: 12,
      upgradeWeeks: 4,
      upkeepPerWeek: scaleUpkeep(65),
      techEra,
      lastUpgradedSeason: season,
      downgradedWarning: false,
    },
    medical: {
      key: 'medical',
      name: 'Sports Science & Medical Center',
      level: 2,
      maxLevel: 5,
      description: 'Hydrotherapy, cryotherapy, and preventative biomechanics to keep starters fit.',
      benefitLabel: '-22% injury risk · faster rehab',
      upgradeCost: 10,
      upgradeWeeks: 3,
      upkeepPerWeek: scaleUpkeep(50),
      techEra,
      lastUpgradedSeason: season,
      downgradedWarning: false,
    },
    commercial: {
      key: 'commercial',
      name: 'Commercial & Hospitality Wing',
      level: 3,
      maxLevel: 5,
      description: 'Executive boxes, shirt sponsorship activation, and global broadcast partnerships.',
      benefitLabel: '+€0.35M weekly sponsor income',
      upgradeCost: 13,
      upgradeWeeks: 3,
      upkeepPerWeek: scaleUpkeep(45),
      techEra,
      lastUpgradedSeason: season,
      downgradedWarning: false,
    },
  };
}

export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidgetConfig[] = [
  { id: 'next-fixture', title: 'Next Fixture & Matchday Prep', visible: true, span: 'full' },
  { id: 'financial-pulse', title: 'Club Finances & Confidence', visible: true, span: 'half' },
  { id: 'squad-form', title: 'Squad Form & Morale', visible: true, span: 'half' },
  { id: 'mini-table', title: 'League Standings', visible: true, span: 'half' },
  { id: 'board-expectations', title: 'Board Expectations', visible: true, span: 'half' },
  { id: 'world-news', title: 'World & Club News', visible: true, span: 'half' },
  { id: 'breakout-watch', title: 'Breakout Season Watch', visible: true, span: 'half' },
  { id: 'market-movers', title: 'Transfer Market Movers', visible: true, span: 'half' },
  { id: 'injury-report', title: 'Medical & Availability', visible: true, span: 'half' },
  { id: 'stadium-status', title: 'Stadium & Facilities', visible: true, span: 'full' },
];

export function buildBoardObjectives(club: Club, clubs: Club[]): BoardObjective[] {
  const leagueId: LeagueId = club.leagueId ?? 'eng-1';
  const leagueDef = LEAGUES[leagueId];
  const leagueClubs = clubs.filter((c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === leagueId);
  const rankByStr = [...leagueClubs].sort((a, b) => b.strength - a.strength).findIndex((c) => c.id === club.id) + 1;
  const targetFinish =
    leagueDef.division === 2
      ? rankByStr <= 4 ? 2 : rankByStr <= 8 ? 5 : 8
      : rankByStr <= 3 ? 2 : rankByStr <= 5 ? 4 : rankByStr <= 9 ? 7 : 10;
  const targetGD = targetFinish <= 2 ? 12 : targetFinish <= 5 ? 5 : -2;
  const titleText =
    leagueDef.division === 2 && targetFinish <= 2
      ? `Win promotion from ${leagueDef.name} (Top 2)`
      : `Finish in top ${targetFinish} of ${leagueDef.name}`;
  return [
    {
      id: 'obj-league',
      title: titleText,
      targetLabel: leagueDef.division === 2 && targetFinish <= 2 ? 'Promote (Top 2)' : `Top ${targetFinish}`,
      currentLabel: 'Week 1',
      progress: 50,
      status: 'On Track',
      importance: 'High',
    },
    {
      id: 'obj-gd',
      title: `Achieve goal difference of at least ${targetGD >= 0 ? '+' : ''}${targetGD}`,
      targetLabel: `${targetGD >= 0 ? '+' : ''}${targetGD} GD`,
      currentLabel: '0 GD',
      progress: 40,
      status: 'On Track',
      importance: 'Medium',
    },
    {
      id: 'obj-youth',
      title: 'Promote at least 2 youth academy prospects',
      targetLabel: '2 promoted',
      currentLabel: '0 promoted',
      progress: 0,
      status: 'On Track',
      importance: 'High',
    },
    {
      id: 'obj-finance',
      title: 'Keep club cash balance positive',
      targetLabel: '> €0.0M',
      currentLabel: `€${club.budget.toFixed(1)}M`,
      progress: 100,
      status: 'On Track',
      importance: 'Medium',
    },
  ];
}

export function createOpeningPressConference(userClub: Club, firstOpponent: Club): PressConference {
  const leagueName = LEAGUES[userClub.leagueId ?? 'eng-1'].name;
  return {
    id: `pc-s1-w1`,
    week: 1,
    season: 1,
    stage: 'pre-match',
    opponentClubId: firstOpponent.id,
    opponentManager: getClubManagerName(firstOpponent.id, firstOpponent.name),
    contextLabel: `Opening Day · vs ${firstOpponent.name}`,
    journalist: 'David Ornstein',
    outlet: 'European Football Report',
    question: `${userClub.name} open the ${leagueName} campaign against ${firstOpponent.name}. Supporters are excited about your appointment—what is the realistic ambition this season?`,
    answered: false,
    options: [
      {
        id: 'opt-measured',
        tone: 'Measured',
        label: 'Take it match by match, build identity, and let the table speak in spring.',
        moraleDelta: 2,
        boardDelta: 4,
        fanDelta: 1,
        mediaReaction: 'Pundits praised the calm, disciplined tone heading into the opener.',
      },
      {
        id: 'opt-assertive',
        tone: 'Assertive',
        label: `We are here to compete with anyone in ${leagueName} and push right to the top.`,
        moraleDelta: 6,
        boardDelta: 2,
        fanDelta: 7,
        mediaReaction: 'Bold ambition electrified the fanbase—now the squad has to deliver on the pitch.',
      },
      {
        id: 'opt-protective',
        tone: 'Protective',
        label: 'We have a young core developing together. Give them freedom without unfair pressure.',
        moraleDelta: 5,
        boardDelta: -2,
        fanDelta: 2,
        mediaReaction: 'Young players visibly appreciated the backing; board members stayed watchful.',
      },
    ],
  };
}

export function createInitialGameState(
  userClubId = 'leeds',
  options?: {
    managerName?: string;
    managerNationality?: string;
    managerAppearance?: ManagerAppearance;
    managerTier?: ManagerTier;
    careerStarted?: boolean;
    includeLegends?: boolean;
  },
): GameState {
  usedNames = new Set<string>();
  resetSeed(42071 + userClubId.length * 913);

  const managerTier: ManagerTier = options?.managerTier ?? 'novice';
  const managerName = options?.managerName?.trim() || 'Alex Mercer';
  const managerNationality = options?.managerNationality?.trim() || 'England';
  const managerAppearance: ManagerAppearance = options?.managerAppearance ?? {
    outfit: 'suit-tie',
    suitColor: '#1e293b',
    accentColor: '#10b981',
    skinTone: '#d9a47a',
    hairStyle: 'short',
    hairColor: '#2c1e16',
    facialHair: 'stubble',
    glasses: false,
  };
  const careerStarted = options?.careerStarted ?? false;

  const clubs = createClubs();
  const userClub = clubs.find((c) => c.id === userClubId) ?? clubs[0];
  const userLeagueId: LeagueId = userClub.leagueId ?? 'eng-1';
  const leagueDef = LEAGUES[userLeagueId];

  const allPlayers: Player[] = [];

  // Seed real players for EVERY club across all 8 European divisions + guest Euro giants
  const guestMap = new Map(GUEST_EURO_CLUBS.map((g) => [g.club.id, g.stars]));
  for (const c of clubs) {
    const isUser = c.id === userClub.id;
    const country = c.country ?? 'ENG';
    const region = getCountryRegion(country);
    const guestStars = guestMap.get(c.id);

    if (isUser && FULL_SQUADS[c.id]) {
      allPlayers.push(...seedPlayersFromList(c.id, FULL_SQUADS[c.id], `${c.id}-p`, true));
    } else if (guestStars) {
      const converted: RealPlayerSeed[] = guestStars.map((s) => ({
        name: s.name,
        pos: s.pos,
        ovr: s.ovr,
        pot: s.pot,
        age: s.age,
        nat: s.nat,
        region: ['Nigeria', 'Morocco', 'Senegal', 'Ghana', 'Cameroon', 'Egypt', 'Ivory Coast', 'Algeria'].includes(s.nat)
          ? 'Africa'
          : region,
      }));
      allPlayers.push(...seedPlayersFromList(c.id, converted, `${c.id}-p`, isUser));
    } else if (EUROPE_KEY_STARS[c.id]) {
      const converted: RealPlayerSeed[] = EUROPE_KEY_STARS[c.id].map((s) => ({
        name: s.name,
        pos: s.pos,
        ovr: s.ovr,
        pot: s.pot,
        age: s.age,
        nat: s.nat,
        region: ['Nigeria', 'Morocco', 'Senegal', 'Ghana', 'Cameroon', 'Egypt', 'Ivory Coast', 'Algeria', 'Guinea'].includes(s.nat)
          ? 'Africa'
          : region,
      }));
      allPlayers.push(...seedPlayersFromList(c.id, converted, `${c.id}-p`, isUser));
    } else if (RIVAL_ROSTERS[c.id]) {
      allPlayers.push(...seedPlayersFromList(c.id, RIVAL_ROSTERS[c.id], `${c.id}-star`, isUser));
    } else if (FULL_SQUADS[c.id]) {
      allPlayers.push(...seedPlayersFromList(c.id, FULL_SQUADS[c.id].filter((p) => !p.isYouth), `${c.id}-star`, isUser));
    }
  }

  // Guarantee EVERY club has a balanced playable senior squad (≥18 players: 2 GK, full DEF/MID/FWD coverage)
  const countsByClub = new Map<string, Partial<Record<Position, number>>>();
  for (const p of allPlayers) {
    if (!p.clubId || p.isYouthProspect) continue;
    if (!countsByClub.has(p.clubId)) countsByClub.set(p.clubId, {});
    const cm = countsByClub.get(p.clubId)!;
    cm[p.position] = (cm[p.position] ?? 0) + 1;
  }

  const aiBaselineShape: Position[] = [
    'GK', 'GK',
    'CB', 'CB', 'CB',
    'LB', 'RB',
    'DM', 'CM', 'CM', 'AM',
    'LW', 'RW', 'ST', 'ST',
    'LB', 'RB', 'CM',
  ];

  for (const c of clubs) {
    if (c.id === userClub.id) continue;
    const cm = countsByClub.get(c.id) ?? {};
    const country = c.country ?? 'ENG';
    const region = getCountryRegion(country);
    const nat = getCountryNationality(country);
    let idx = 0;
    for (const pos of aiBaselineShape) {
      if ((cm[pos] ?? 0) > 0) {
        cm[pos] = (cm[pos] ?? 1) - 1;
        continue;
      }
      idx++;
      const ovr = Math.max(55, Math.min(82, c.strength + randInt(-6, 0)));
      const age = randInt(20, 31);
      allPlayers.push(
        createPlayer({
          id: `${c.id}-bal-${idx}-${randInt(10, 99)}`,
          clubId: c.id,
          position: pos,
          overall: ovr,
          potential: Math.min(90, ovr + (age <= 22 ? randInt(4, 10) : randInt(0, 2))),
          age,
          region: rand() < 0.12 ? 'Africa' : region,
          nationality: rand() < 0.7 ? nat : undefined,
          scoutProgress: randInt(22, 60),
          season: 1,
        }),
      );
    }
  }

  // Expand chosen user club to a full 20-player senior + 5-player youth squad
  const extraUserPlayers = ensureClubPlayableSquad(userClub, allPlayers, 1);
  allPlayers.push(...extraUserPlayers);
  const userAll = allPlayers.filter((p) => p.clubId === userClub.id);
  const userSquad = userAll.filter((p) => !p.isYouthProspect);

  // Add African scouting gems pool so Africa region is vibrant immediately
  const africanGems: RealPlayerSeed[] = [
    { name: 'Ibrahim Diakité', pos: 'RB', ovr: 72, pot: 84, age: 21, nat: 'Guinea', region: 'Africa', traits: ['Speed Merchant'] },
    { name: 'Chido Obi-Martin', pos: 'ST', ovr: 67, pot: 89, age: 18, nat: 'Nigeria', region: 'Africa', traits: ['Clinical Finisher'], breakoutMomentum: 64 },
    { name: 'Sekou Koné', pos: 'DM', ovr: 69, pot: 87, age: 20, nat: 'Mali', region: 'Africa', traits: ['Press-Resistant'], breakoutMomentum: 60 },
    { name: 'Youssef En-Koulibaly', pos: 'CB', ovr: 74, pot: 85, age: 22, nat: 'Senegal', region: 'Africa', traits: ['Aerial Threat'] },
    { name: 'Kwame Mensah', pos: 'CM', ovr: 71, pot: 84, age: 20, nat: 'Ghana', region: 'Africa', traits: ['Engine'] },
    { name: 'Amine Zouhzouh', pos: 'AM', ovr: 73, pot: 83, age: 23, nat: 'Morocco', region: 'Africa', traits: ['Line-Breaker'] },
    { name: 'Pape Sarr-Mendy', pos: 'LW', ovr: 70, pot: 86, age: 19, nat: 'Senegal', region: 'Africa', traits: ['Speed Merchant'] },
    { name: 'Samuel Essende', pos: 'ST', ovr: 75, pot: 81, age: 25, nat: 'DR Congo', region: 'Africa', traits: ['Aerial Threat'] },
    { name: 'Bilal El-Moussa', pos: 'GK', ovr: 70, pot: 82, age: 22, nat: 'Algeria', region: 'Africa', traits: ['Sweeper Instincts'] },
    { name: 'Kofi Asante', pos: 'RW', ovr: 68, pot: 85, age: 19, nat: 'Ghana', region: 'Africa', traits: ['Speed Merchant'] },
  ];
  const uniqueAfricanGems = africanGems.filter((p) => !usedNames.has(getCanonicalPlayerKey(p.name)));
  allPlayers.push(...seedPlayersFromList(null, uniqueAfricanGems, 'africa-gem', false));

  // Add real European / World marquee transfer targets not registered at any playable or guest club
  const uniqueWorldTargets = WORLD_FREE_TARGETS.filter((p) => !usedNames.has(getCanonicalPlayerKey(p.name)));
  allPlayers.push(...seedPlayersFromList(null, uniqueWorldTargets, 'world', false));

  // Optional Classic Legends database — all unlocked as prime Free Agents
  const includeLegends = options?.includeLegends ?? false;
  if (includeLegends) {
    CLASSIC_LEGENDS.forEach((leg, idx) => {
      if (usedNames.has(getCanonicalPlayerKey(leg.name))) return;
      allPlayers.push(
        createPlayer({
          id: `legend-${idx + 1}`,
          clubId: null,
          name: leg.name,
          position: leg.pos,
          secondaryPositions: leg.sec,
          overall: leg.ovr,
          potential: leg.pot,
          age: leg.age,
          nationality: leg.nat,
          region: leg.region,
          traits: leg.traits,
          scoutProgress: 100,
          isLegend: true,
          legendEra: leg.era,
          legendClub: leg.iconicClub,
        }),
      );
    });
  }

  // Final safety pass: strip any free agent whose normalized name matches a club-registered player
  const { players: dedupedPlayers } = deduplicateFreeAgents(allPlayers);
  allPlayers.length = 0;
  allPlayers.push(...dedupedPlayers);

  const tactics = buildAutoTactics(userSquad, '4-3-3');
  const fixtures = generateFixtures(clubs);
  const firstFixture = fixtures.find((f) => f.week === 1 && (f.homeClubId === userClub.id || f.awayClubId === userClub.id))!;
  const firstOppId = firstFixture.homeClubId === userClub.id ? firstFixture.awayClubId : firstFixture.homeClubId;
  const firstOpp = clubs.find((c) => c.id === firstOppId)!;

  const scouts: Scout[] = buildDefaultScoutsByReputation(userClub.reputation);

  // Auto-assign scouts to 3 exciting real wonderkids
  const initialClubMap = buildClubMap(clubs);
  const worldProspects = allPlayers
    .filter((p) => p.clubId !== userClub.id && p.age <= 22 && p.potential >= 84)
    .sort((a, b) => b.potential - a.potential);
  for (const scout of scouts) {
    const match = worldProspects.find(
      (p) =>
        getPlayerScoutingRegion(p, initialClubMap) === scout.region &&
        !scouts.some((s) => s.assignedPlayerIds.includes(p.id)),
    );
    if (match) scout.assignedPlayerIds.push(match.id);
  }

  const facilities = buildFacilities(userClub);
  const seasonStartOveralls: Record<string, number> = {};
  for (const p of allPlayers) {
    seasonStartOveralls[p.id] = p.overall;
  }

  const youngHot = userSquad.find((p) => p.age <= 24 && (p.breakoutMomentum >= 55 || p.potential >= userClub.strength + 4));

  const initialNews: NewsItem[] = [
    {
      id: 'news-welcome',
      week: 1,
      season: 1,
      category: 'Board',
      title: `${managerName} unveiled as ${userClub.name} manager`,
      body: `The board welcomed ${managerName} to ${leagueDef.name} (${leagueDef.countryName}) with a €${userClub.budget.toFixed(1)}M transfer budget and a €${userClub.wageBudget}k weekly wage cap.`,
      read: false,
      clubId: userClub.id,
      impact: `Budget €${userClub.budget.toFixed(1)}M`,
    },
    {
      id: 'news-opener',
      week: 1,
      season: 1,
      category: 'Match',
      title: `Opening day awaits against ${firstOpp.name}`,
      body: `Training intensity has been sharp all week at ${userClub.stadiumName}. ${firstOpp.name} pose an early ${leagueDef.name} test—check your tactical shape before kickoff.`,
      read: false,
      clubId: firstOpp.id,
    },
    ...(youngHot
      ? [
          {
            id: 'news-breakout-tip',
            week: 1,
            season: 1,
            category: 'Breakout' as const,
            title: `Coaches tip ${youngHot.name} for a breakout campaign`,
            body: `Staff report outstanding sharpness from ${youngHot.age}-year-old ${youngHot.position} ${youngHot.name}. Regular minutes could trigger a sharp jump in overall rating and market value.`,
            read: false,
            playerId: youngHot.id,
            impact: 'High potential',
          },
        ]
      : []),
    {
      id: 'news-window',
      week: 1,
      season: 1,
      category: 'Transfer',
      title: 'Transfer window open across Europe',
      body: 'Clubs across England, Spain, Germany, Italy, France, Portugal, and Netherlands are active in the market. Promotion and relegation run across all seven countries every season.',
      read: true,
    },
    ...(includeLegends
      ? [
          {
            id: 'news-legends',
            week: 1,
            season: 1,
            category: 'Transfer' as const,
            title: `${CLASSIC_LEGENDS.length} Classic Legends have entered Free Agency!`,
            body: 'Icons of football history — including Pelé, Maradona, Cruyff, Zidane, Ronaldo Nazário, Ronaldinho, Maldini, and Lev Yashin — are available as prime free agents. Visit Transfers → Free Agents to sign them!',
            read: false,
            impact: `${CLASSIC_LEGENDS.length} Legends`,
          },
        ]
      : []),
  ];

  const userLeagueCount = clubs.filter((c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === userLeagueId).length;
  const totalWeeks = Math.max(22, (userLeagueCount - 1) * 2); // CH = 46, LL2 = 42, PL/LL/SA/SB = 38, BL/BL2 = 34
  const startCash = Number((userClub.budget + Math.max(4, userClub.budget * 0.25)).toFixed(1));
  const sponsors = buildDefaultSponsors(userClub, facilities.commercial.level);
  const cups = buildSeasonCups(clubs, 1, userClub.country ?? 'ENG', totalWeeks);
  const s1SummerOpen = buildWindowOpenAlert('summer', 1, totalWeeks);

  const defaultDelegation: ClubDelegation = {
    trainingMode: 'assisted',
    trainingPreset: 'balanced-fitness',
    scoutingMode: 'assisted',
    scoutingFocus: 'balanced',
    academyMode: 'assisted',
    academyPolicy: 'balanced',
    autoSubsEnabled: false,
    autoSquadSelection: false,
    assistantHandlesPress: false,
    assistantHandlesPepTalks: false,
  };

  const managers = buildInitialManagers(clubs, userClub.id, {
    managerName,
    nationality: managerNationality,
    reputation: MANAGER_TIERS[managerTier].startReputation,
    formation: tactics.formation,
    mentality: tactics.mentality,
    trophiesWon: 0,
    seasonsAtClub: 1,
  });
  const staffMarket = generateStaffMarket(userClub.reputation, 1);
  const scoutMarket = generateScoutMarket(userClub.reputation, 1);
  const inUcl = cups.some((c) => c.id === 'ucl' && isClubInCompetition(c, userClub.id));
  const sponsorOffers = buildDynamicSponsorOffers(
    userClub,
    facilities.commercial.level,
    0,
    inUcl,
    sponsors.map((s) => s.brandName),
  );

  const initialTraining = buildDefaultTrainingState(userClub.reputation);
  const initialWkWageK = getClubWeeklyWageK(allPlayers, userClub.id, initialTraining.coaches);
  const startWageBudget = Math.max(userClub.wageBudget, Math.ceil((initialWkWageK * 1.12) / 10) * 10);

  return {
    version: 6,
    careerStarted,
    managerName,
    managerNationality,
    managerAppearance,
    managerTier,
    managerReputation: MANAGER_TIERS[managerTier].startReputation,
    managerHistory: [],
    jobOffers: [],
    lastSeasonRecap: null,
    userClubId: userClub.id,
    userLeagueId,
    season: 1,
    week: 1,
    totalWeeks,
    phase: 'pre-match',
    transferBudget: userClub.budget,
    wageBudget: startWageBudget,
    cashBalance: startCash,
    boardConfidence: 76,
    fanSupport: 74,
    squadMorale: 80,
    transferWindowOpen: true,
    clubs,
    players: allPlayers,
    fixtures,
    tactics,
    scouts,
    bids: [],
    news: [s1SummerOpen.news, ...initialNews],
    pressConferences: [createOpeningPressConference(userClub, firstOpp)],
    facilities,
    facilityTechEra: 1,
    activeConstruction: null,
    boardObjectives: buildBoardObjectives(userClub, clubs),
    dashboardWidgets: DEFAULT_DASHBOARD_WIDGETS,
    financialHistory: [{ week: 0, income: 0, expenses: 0, balance: startCash }],
    seasonAwards: [],
    lastMatchResult: null,
    seasonStartOveralls,
    promotedYouthCount: 0,
    savedTactics: [],
    training: initialTraining,
    delegation: defaultDelegation,
    negotiations: [],
    deferredObligations: 0,
    sponsors,
    seasonNetTransferSpend: 0,
    debtInterestPaid: 0,
    ffpViolationWeeks: 0,
    cups,
    trophiesWon: [],
    seasonFinaleEvent: null,
    sackedState: null,
    youthIntakePendingNotice: false,
    lastYouthIntakeSeason: 1,
    aiTransferCountThisSeason: 0,
    legendsEnabled: includeLegends,
    managers,
    aiManagerMovements: [],
    staffMarket,
    scoutMarket,
    liveEditorCheats: {
      permanentFitness: false,
      injuryImmunity: false,
      freezeAttributes: false,
      frozenPlayerIds: [],
    },
    ffpManualOverride: null,
    preSeason: {
      active: true,
      season: 1,
      completed: false,
      friendlies: [],
      tour: null,
    },
    competitionHistory: [],
    awardsHistory: [],
    internationalBreaks: [],
    internationalTournaments: [],
    deadlineDayActive: false,
    transferWindowAlertsSent: { [s1SummerOpen.alert.key]: true },
    activeWindowAlert: s1SummerOpen.alert,
    dismissedWindowAlerts: {},
    sponsorOffers,
  };
}

/**
 * Automatically upgrades older localStorage saves (e.g. 4-nation or 12-team Division 2 saves)
 * to the full 270-club, 14-division European database across ENG, ESP, GER, ITA, FRA, POR, and NED.
 * Also cleanly promotes former guest Euro clubs (PSG, Monaco, Benfica, Porto, Sporting, Ajax, PSV, Feyenoord)
 * into their real domestic leagues without discarding existing standings or career progress.
 */
export function migrateSaveToFullEuropeanLeagues(state: GameState): GameState {
  const canonicalById = new Map(ALL_EUROPEAN_CLUBS.map((c) => [c.id, c]));
  const expandedLeagues = new Set<LeagueId>();
  let promotedAnyGuest = false;

  // Promote ex-guest clubs that now belong to a playable domestic league
  const normalizedExisting = state.clubs.map((c) => {
    const def = canonicalById.get(c.id);
    if (def && (c.isGuestEuroClub || !c.leagueId || c.country !== def.country)) {
      promotedAnyGuest = true;
      expandedLeagues.add(def.leagueId);
      return {
        ...c,
        leagueId: def.leagueId,
        country: def.country,
        isGuestEuroClub: undefined,
      };
    }
    return c;
  });

  const existingClubIds = new Set(normalizedExisting.map((c) => c.id));
  const missingDefs = ALL_EUROPEAN_CLUBS.filter((c) => !existingClubIds.has(c.id));
  if (missingDefs.length === 0 && !promotedAnyGuest) return state;

  const newClubs: Club[] = missingDefs.map((c) => ({
    ...c,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    points: 0,
    form: [],
  }));

  for (const c of newClubs) {
    if (!c.isGuestEuroClub && c.leagueId) expandedLeagues.add(c.leagueId);
  }

  // Seed generator name registry from existing players so migration additions never collide
  syncUsedPlayerNames(state.players);

  // Ensure every newly added or promoted club has a playable squad (at least 11+ balanced players)
  const newPlayers: Player[] = [];
  const spine: Position[] = ['GK', 'GK', 'CB', 'CB', 'LB', 'RB', 'DM', 'CM', 'CM', 'LW', 'RW', 'ST'];
  const clubsNeedingPlayers = [
    ...newClubs,
    ...normalizedExisting.filter((c) => promotedAnyGuest && canonicalById.has(c.id) && expandedLeagues.has(c.leagueId as LeagueId)),
  ];
  for (const c of clubsNeedingPlayers) {
    const existingCount = state.players.filter((p) => p.clubId === c.id && !p.isYouthProspect).length;
    if (existingCount >= 12) continue;
    const country = c.country ?? 'ENG';
    const region = getCountryRegion(country);
    const nat = getCountryNationality(country);
    const needed = Math.max(0, 12 - existingCount);
    spine.slice(0, needed).forEach((pos, idx) => {
      const ovr = Math.max(56, Math.min(80, c.strength + randInt(-4, 1)));
      newPlayers.push(
        createPlayer({
          id: `${c.id}-mig-${idx + 1}-${randInt(10, 99)}`,
          clubId: c.id,
          position: pos,
          overall: ovr,
          age: randInt(20, 30),
          region,
          nationality: rand() < 0.72 ? nat : undefined,
          scoutProgress: randInt(25, 65),
          season: state.season ?? 1,
        }),
      );
    });
  }

  let clubs = [...normalizedExisting, ...newClubs];
  let fixtures = [...(state.fixtures ?? [])];
  let totalWeeks = state.totalWeeks;
  const userLeagueId: LeagueId = state.userLeagueId ?? 'eng-1';

  for (const lid of expandedLeagues) {
    const leagueClubs = clubs.filter((c) => !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === lid);
    const existingLeagueFixtures = fixtures.filter((f) => (f.leagueId ?? 'eng-1') === lid);
    const anyPlayed = existingLeagueFixtures.some((f) => f.played);

    if (lid !== userLeagueId || !anyPlayed) {
      // Cleanly reset & regenerate full double round-robin schedule for this league
      clubs = clubs.map((c) =>
        !c.isGuestEuroClub && (c.leagueId ?? 'eng-1') === lid
          ? {
              ...c,
              played: 0,
              won: 0,
              drawn: 0,
              lost: 0,
              goalsFor: 0,
              goalsAgainst: 0,
              points: 0,
              form: [],
            }
          : c,
      );
      fixtures = [
        ...fixtures.filter((f) => (f.leagueId ?? 'eng-1') !== lid),
        ...generateRoundRobinForClubs(leagueClubs, lid),
      ];
      if (lid === userLeagueId) {
        totalWeeks = Math.max(22, (leagueClubs.length - 1) * 2);
      }
    } else {
      // User is already mid-season in this expanded Division 2 league:
      // preserve played fixtures & append unplayed matchups involving the newly added clubs.
      const existingPairs = new Set(
        existingLeagueFixtures.map((f) => `${f.homeClubId}|${f.awayClubId}`),
      );
      const fullSchedule = generateRoundRobinForClubs(leagueClubs, lid);
      const missingFixtures = fullSchedule.filter(
        (f) => !existingPairs.has(`${f.homeClubId}|${f.awayClubId}`),
      );
      const nextOpenWeek = Math.max(state.week ?? 1, 1);
      const remapped = missingFixtures.map((f, idx) => ({
        ...f,
        week: Math.max(nextOpenWeek, f.week),
        id: `fix-mig-${lid}-${idx + 1}-${f.homeClubId}-${f.awayClubId}`,
      }));
      fixtures = [...fixtures, ...remapped];
      totalWeeks = Math.max(totalWeeks, (leagueClubs.length - 1) * 2);
    }
  }

  return cleanupDuplicateFreeAgents({
    ...state,
    clubs,
    players: [...state.players, ...newPlayers],
    fixtures,
    totalWeeks,
  });
}
