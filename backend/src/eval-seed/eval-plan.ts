/**
 * The fixed data of the evaluation Seed List (eval.xlsx). Names, emails and
 * passwords are synthetic; amounts are EGP in minor units (1,000 EGP = 100000).
 */

/** Password of every traveller account. */
export const TRAVELLER_PASSWORD = 'EvalPass2026';
/** Temporary password the admin gives each moderator (ACC-13). */
export const MODERATOR_TEMP_PASSWORD = 'TempPass2026';
/** Password each moderator sets right after the first login. */
export const MODERATOR_PASSWORD = 'ModPass2026';

export const EGP = (pounds: number): number => Math.round(pounds * 100);

export interface TravellerPlan {
  key: string;
  name: string;
  email: string;
}

export const TRAVELLERS: TravellerPlan[] = [
  { key: 'U1', name: 'Sara Ahmed', email: 'u1.sara@example.com' },
  { key: 'U2', name: 'Omar Khaled', email: 'u2.omar@example.com' },
  { key: 'U3', name: 'Mona Fathy', email: 'u3.mona@example.com' },
  { key: 'U4', name: 'Karim Adel', email: 'u4.karim@example.com' },
  { key: 'U5', name: 'Laila Hassan', email: 'u5.laila@example.com' },
  { key: 'U6', name: 'Hany Mostafa', email: 'u6.hany@example.com' },
  { key: 'U7', name: 'Nour Samir', email: 'u7.nour@example.com' },
  // Extra travellers: RV1 needs 11 completed stays by different users and
  // P4-P14 need 11 different authors.
  { key: 'T01', name: 'Youssef Nabil', email: 't01.youssef@example.com' },
  { key: 'T02', name: 'Farida Gamal', email: 't02.farida@example.com' },
  { key: 'T03', name: 'Ahmed Tarek', email: 't03.ahmed@example.com' },
  { key: 'T04', name: 'Salma Reda', email: 't04.salma@example.com' },
  { key: 'T05', name: 'Mostafa Wael', email: 't05.mostafa@example.com' },
  { key: 'T06', name: 'Hana Sherif', email: 't06.hana@example.com' },
  { key: 'T07', name: 'Ziad Emad', email: 't07.ziad@example.com' },
  { key: 'T08', name: 'Malak Ashraf', email: 't08.malak@example.com' },
  { key: 'T09', name: 'Adam Hesham', email: 't09.adam@example.com' },
  { key: 'T10', name: 'Jana Ibrahim', email: 't10.jana@example.com' },
];

export const EXTRA_TRAVELLERS = TRAVELLERS.filter((t) => t.key.startsWith('T'));

export interface ProviderPlan {
  key: string;
  type: 'airline' | 'hotel';
  moderatorKey: string;
  moderatorName: string;
  moderatorEmail: string;
}

export const AIRLINES = [
  {
    key: 'AL1',
    name: 'Nile Air Eval',
    code: 'NL',
    logo: 'logo-al1.png',
    moderatorKey: 'M1',
    moderatorName: 'Mahmoud Saeed',
    moderatorEmail: 'm1.mahmoud@example.com',
  },
  {
    key: 'AL2',
    name: 'Desert Sky Eval',
    code: 'DS',
    logo: 'logo-al2.png',
    moderatorKey: 'M2',
    moderatorName: 'Dina Lotfy',
    moderatorEmail: 'm2.dina@example.com',
  },
  {
    key: 'AL4',
    name: 'Red Sea Airways Eval',
    code: 'RS',
    logo: 'logo-al4.png',
    moderatorKey: 'M5',
    moderatorName: 'Tamer Fouad',
    moderatorEmail: 'm5.tamer@example.com',
  },
] as const;

export const HOTELS = [
  {
    key: 'H1',
    city: 'cairo',
    name: 'Nile View Grand Hotel',
    addressLine: '12 Corniche El Nil, Garden City',
    description:
      'A five-star hotel on the Nile with river-view rooms, a rooftop pool and a short walk to downtown Cairo.',
    starClass: 5,
    amenities: ['Free Wi-Fi', 'Pool', 'Spa', 'Airport shuttle', 'Restaurant'],
    photos: ['hotel-1.jpg', 'hotel-2.jpg', 'hotel-3.jpg'],
    moderatorKey: 'M3',
    moderatorName: 'Rania Aziz',
    moderatorEmail: 'm3.rania@example.com',
  },
  {
    key: 'H2',
    city: 'cairo',
    name: 'Garden City Inn',
    addressLine: '4 Kasr El Ainy Street',
    description:
      'A small, quiet hotel in Garden City with simple double rooms.',
    starClass: 3,
    amenities: ['Free Wi-Fi', 'Breakfast'],
    photos: [] as string[],
    moderatorKey: 'M4',
    moderatorName: 'Sherif Kamal',
    moderatorEmail: 'm4.sherif@example.com',
  },
  {
    key: 'H4',
    city: 'LUXOR',
    name: 'Karnak Palace Hotel',
    addressLine: 'Corniche El Nil, East Bank',
    description: 'A riverside hotel close to Karnak and Luxor temples.',
    starClass: 4,
    amenities: ['Free Wi-Fi', 'Pool', 'Restaurant'],
    photos: [] as string[],
    moderatorKey: 'M6',
    moderatorName: 'Hoda Salah',
    moderatorEmail: 'm6.hoda@example.com',
  },
];

/** Cancellation tiers of AL1 and H1 (and the other providers). */
export const TIERS = [
  { daysBefore: 7, refundPercent: 100 },
  { daysBefore: 3, refundPercent: 50 },
  { daysBefore: 1, refundPercent: 20 },
];

/** H1 rooms R1-R8: number, nightly price (EGP), role in the Seed List. */
export const H1_ROOMS = [
  { key: 'R1', number: '101', price: 1000 },
  { key: 'R2', number: '102', price: 1500 },
  { key: 'R3', number: '103', price: 1200 },
  { key: 'R4', number: '104', price: 1100 },
  { key: 'R5', number: '105', price: 1000 },
  { key: 'R6', number: '106', price: 2000 },
  { key: 'R7', number: '107', price: 2000 },
  { key: 'R8', number: '108', price: 900 },
];

export interface FlightPlan {
  key: string;
  airline: 'AL1' | 'AL2' | 'AL4';
  number: string;
  from: string;
  to: string;
  /** Days after D (Cairo calendar). */
  day: number;
  time: string;
  minutes: number;
  economySeats: number;
  businessSeats?: number;
}

/** "LXR" is replaced by the configured Luxor airport. */
export const FLIGHTS: FlightPlan[] = [
  {
    key: 'F1',
    airline: 'AL1',
    number: 'NL101',
    from: 'CAI',
    to: 'LXR',
    day: 5,
    time: '09:00',
    minutes: 65,
    economySeats: 40,
    businessSeats: 10,
  },
  {
    key: 'F2',
    airline: 'AL1',
    number: 'NL102',
    from: 'LXR',
    to: 'CAI',
    day: 9,
    time: '18:00',
    minutes: 65,
    economySeats: 40,
    businessSeats: 10,
  },
  {
    key: 'F3',
    airline: 'AL1',
    number: 'NL301',
    from: 'CAI',
    to: 'CDG',
    day: 6,
    time: '11:00',
    minutes: 285,
    economySeats: 1,
  },
  {
    key: 'F4',
    airline: 'AL1',
    number: 'NL401',
    from: 'CAI',
    to: 'LHR',
    day: 5,
    time: '13:00',
    minutes: 300,
    economySeats: 30,
    businessSeats: 6,
  },
  {
    key: 'F5',
    airline: 'AL1',
    number: 'NL501',
    from: 'CAI',
    to: 'FRA',
    day: 7,
    time: '08:30',
    minutes: 255,
    economySeats: 30,
  },
  // Created in the future, then moved to D-3 and marked Departed (FB6 needs a real payment first).
  {
    key: 'F6',
    airline: 'AL1',
    number: 'NL601',
    from: 'CAI',
    to: 'RUH',
    day: 12,
    time: '07:00',
    minutes: 160,
    economySeats: 30,
  },
  {
    key: 'F7',
    airline: 'AL1',
    number: 'NL701',
    from: 'CAI',
    to: 'HND',
    day: 4,
    time: '10:00',
    minutes: 690,
    economySeats: 30,
  },
  {
    key: 'F8',
    airline: 'AL2',
    number: 'DS801',
    from: 'CAI',
    to: 'DXB',
    day: 6,
    time: '15:00',
    minutes: 210,
    economySeats: 30,
  },
  {
    key: 'F9',
    airline: 'AL4',
    number: 'RS901',
    from: 'CAI',
    to: 'RUH',
    day: 6,
    time: '12:00',
    minutes: 160,
    economySeats: 30,
  },
  {
    key: 'F10',
    airline: 'AL2',
    number: 'DS110',
    from: 'DXB',
    to: 'CAI',
    day: 5,
    time: '08:00',
    minutes: 240,
    economySeats: 30,
  },
  {
    key: 'F11',
    airline: 'AL2',
    number: 'DS111',
    from: 'CAI',
    to: 'DXB',
    day: 8,
    time: '20:00',
    minutes: 210,
    economySeats: 30,
  },
];

/** EMPTY: a route and day with no flight at all (tell the TA). */
export const EMPTY_SEARCH = { from: 'LHR', to: 'HND', day: 10 };

/** F6 is moved to this many days before D after FB6 is paid. */
export const F6_PAST_DAY = -3;
