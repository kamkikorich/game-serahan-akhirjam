import { cases } from './missions.js';
export const COLORS = {
  ground: 0x0b0f12,
  panel: 0x101316,
  ink: 0xf9fbfc,
  cream: 0xeeeeea,
  amber: 0xffb512,
  gold: 0xffbf31,
  dusk: 0x3a3730,
};

export const WORLD = {
  width: 54,
  depth: 34,
  halfW: 27,
  halfD: 17,
  playerRadius: 0.42,
};

export const ZOMBIE_TYPE = {
  LAMA_LUPA: 0,
  AMBIL_CUTI: 1,
  AUDITOR: 2,
};

export const ZOMBIE_STATS = [
  { key: 'LamaLupa', hp: 62, speed: 1.15, radius: 0.43, damage: 5, attackTime: 1.2, scale: 1, color: 0x9cab94 },
  { key: 'AmbilCuti', hp: 46, speed: 1.72, radius: 0.38, damage: 4, attackTime: 0.9, scale: 0.92, color: 0xffbf31 },
  { key: 'Auditor', hp: 760, speed: 0.92, radius: 0.68, damage: 11, attackTime: 1.55, scale: 1.48, color: 0xd8d0bd },
];

export const TIMING = {
  preludeMs: 24_000,
  waveMs: 60_000,
  restMs: 20_000,
};

export const FAST_TIMING = {
  preludeMs: 1_000,
  waveMs: 2_800,
  restMs: 800,
};

export const WAVES = cases.map((item,index)=>({
  name: item.name.toUpperCase(),
  count: [58,72,88,104,124,148][index],
  cutiRatio: [0,.12,.18,.24,.3,.34][index],
  briefing: 'Fail 0'+(index+1)+' dibuka · Pilih 1 atau 2',
}));

export const PRELUDE_LINES = [
 {start:0,end:5200,text:'Arahan KNG / 01. Sebagai pegawai pemeriksa, semak enam fail untuk menjaga kepentingan pekerja.'},
 {start:5200,end:10400,text:'Zombi melambangkan risiko seperti rekod tidak lengkap dan caruman tertunggak. Majikan dan pekerja ialah pihak yang anda bantu.'},
 {start:10400,end:15800,text:'Setiap gelombang membuka satu kes. Tekan 1 atau 2 untuk memilih tindakan dan baca sebabnya.'},
 {start:15800,end:20600,text:'Klik untuk menghayun Fail Pemeriksaan. Tekan R untuk melancarkan Ribut Borang apabila dikepung.'},
 {start:20600,end:24000,text:'Lindungi empat kabinet rekod dan bertahan hingga laporan akhir. Sasaran anda ialah enam fail disemak.'},
];

export const GAME = {
  stampRange: 2.95,
  stampArc: Math.PI * 0.84,
  stampDamage: 52,
  stampCooldown: 0.42,
  aoeRadius: 4.8,
  aoeDamage: 76,
  aoeCooldown: 8,
  sprintDuration: 3,
  sprintCooldown: 5.5,
  walkSpeed: 4.25,
  sprintSpeed: 7.55,
  playerIntegrity: 100,
  checkpointHeal: 24,
  maxZombies: 500,
};
