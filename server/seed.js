import { loadConfig } from './config.js';
import { createDatabase } from './db.js';

const config = loadConfig();
const db = await createDatabase(config);

const existing = await db.listProjects();
if (existing.length > 0) {
  console.log(`Database (${db.driver}) already has ${existing.length} project(s). Skipping demo seed.`);
  await db.close();
  process.exit(0);
}

const samples = [
  {
    title: 'BiT Smart Campus Navigator',
    studentNames: 'Dawit Tesfaye, Selamawit Abebe',
    category: 'Software & AI',
    description:
      'An interactive campus wayfinding app helping freshmen locate lecture halls, labs, Kehas Building, and CSA offices with offline maps and Amharic voice guidance.',
    photoUrl: '/assets/event-poster.jpg'
  },
  {
    title: 'EthioSign VR Classroom',
    studentNames: 'Yonas Girma, Hana Solomon, Bereket Alemu',
    category: 'VR & Gaming',
    description:
      'A Virtual Reality learning prototype built for the CSA Welcome VR Zone that teaches Ethiopian Sign Language basics through interactive 3D gestures.',
    photoUrl: '/assets/csa-logo.jpg'
  },
  {
    title: 'AgriSense IoT Soil Monitor',
    studentNames: 'Mekdes Tadesse, Nathnael Kebede',
    category: 'IoT & Hardware',
    description:
      'Low-cost ESP32 soil moisture and temperature sensor node with solar power and a live Telegram alert dashboard for local farms around Lake Tana.',
    photoUrl: '/assets/metacodz-logo.jpg'
  }
];

for (const item of samples) {
  const created = await db.createProject({ ...item, createdBy: 'seed' });
  console.log(`Seeded project #${created.code} in ${db.driver}: ${created.title}`);
}

await db.close();
