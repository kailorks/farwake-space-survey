// Place names for the Lantern Reach, stitched from syllables so every sector reads as one invented culture.

const STAR_HEADS = ['Ves', 'Ondra', 'Kael', 'Mir', 'Thal', 'Sor', 'Ilu', 'Brae', 'Cass', 'Neth', 'Orro', 'Yelva', 'Quen', 'Dov', 'Hesper', 'Lumi'];
const STAR_TAILS = ['ra', 'is', 'eth', 'ane', 'ion', 'el', 'ora', 'ux', 'yne', 'ar', 'iel', 'os'];
const WORLD_WORDS = ['Glasswater', 'Ashcomb', 'Tallow', 'Briar', 'Cinderfold', 'Hollowmere', 'Sallow', 'Wickfen', 'Duskmoor', 'Saltglass', 'Emberly', 'Frostwick', 'Lanternfall', 'Mossreach', 'Copperdeep', 'Rimeholt', 'Thistledown', 'Gloam', 'Pellucid', 'Sunder', 'Vellum', 'Quillstone', 'Marrow', 'Halcyon', 'Driftmere', 'Kindle', 'Oriel', 'Pewter'];

export function starName(rng) {
  return rng.pick(STAR_HEADS) + rng.pick(STAR_TAILS);
}

export function worldName(rng, used) {
  for (let tries = 0; tries < 40; tries++) {
    const name = rng.pick(WORLD_WORDS);
    if (!used.has(name)) { used.add(name); return name; }
  }
  const fallback = rng.pick(WORLD_WORDS) + ' ' + ['Deep', 'Spire', 'Hollow', 'Minor'][rng.int(0, 3)];
  used.add(fallback);
  return fallback;
}

export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
