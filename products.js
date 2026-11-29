// Caden's inventory. Edit this list to change what's for sale.
// SAMPLE DATA: prices, grades and stock below are placeholders until Caden sets real ones.
// image: optional path to a photo of the actual card (e.g. "photos/darkrai.jpg").
//        Leave it out and the site draws a stand-in card in the type's colours.
// type: fire | water | lightning | dark | psychic | grass | dragon
window.PRODUCTS = [
  { id: 'mega-darkrai-ex', name: 'Mega Darkrai ex', set: 'Special Illustration Rare', num: 'SIR', type: 'dark', rarity: 'Illustration', grade: '10', cond: 'Gem Mint', price: 289.0, stock: 1, featured: true,
    desc: "Caden's favourite card in the whole binder. Nightmare-black foil, full-art illustration, graded a perfect ten." },
  { id: 'charizard-ex', name: 'Charizard ex', set: 'Obsidian Flames', num: '223/197', type: 'fire', rarity: 'Illustration', grade: '9', cond: 'Mint', price: 119.0, stock: 2 },
  { id: 'umbreon-vmax', name: 'Umbreon VMAX', set: 'Evolving Skies', num: '215/203', type: 'dark', rarity: 'Illustration', grade: '9', cond: 'Mint', price: 899.0, stock: 1 },
  { id: 'pikachu-ex', name: 'Pikachu ex', set: 'Surging Sparks', num: '238/191', type: 'lightning', rarity: 'Illustration', grade: 'NM', cond: 'Near Mint', price: 249.0, stock: 1 },
  { id: 'mega-lucario-ex', name: 'Mega Lucario ex', set: 'Mega Evolution', num: '179/132', type: 'dragon', rarity: 'Ultra', grade: 'NM', cond: 'Near Mint', price: 64.0, stock: 3 },
  { id: 'mega-gardevoir-ex', name: 'Mega Gardevoir ex', set: 'Mega Evolution', num: '178/132', type: 'psychic', rarity: 'Ultra', grade: 'NM', cond: 'Near Mint', price: 58.0, stock: 2 },
  { id: 'gengar-vmax', name: 'Gengar VMAX', set: 'Fusion Strike', num: '271/264', type: 'psychic', rarity: 'Illustration', grade: '10', cond: 'Gem Mint', price: 329.0, stock: 1 },
  { id: 'rayquaza-vmax', name: 'Rayquaza VMAX', set: 'Evolving Skies', num: '218/203', type: 'dragon', rarity: 'Illustration', grade: '9', cond: 'Mint', price: 479.0, stock: 1 },
  { id: 'mew-ex', name: 'Mew ex', set: 'Scarlet & Violet 151', num: '205/165', type: 'psychic', rarity: 'Holo', grade: 'NM', cond: 'Near Mint', price: 34.0, stock: 4 },
  { id: 'greninja-ex', name: 'Greninja ex', set: 'Twilight Masquerade', num: '214/167', type: 'water', rarity: 'Illustration', grade: 'NM', cond: 'Near Mint', price: 189.0, stock: 1 },
  { id: 'leafeon-ex', name: 'Leafeon ex', set: 'Prismatic Evolutions', num: '144/131', type: 'grass', rarity: 'Holo', grade: 'NM', cond: 'Near Mint', price: 42.0, stock: 3 },
  { id: 'lugia-v', name: 'Lugia V', set: 'Silver Tempest', num: '186/195', type: 'water', rarity: 'Ultra', grade: '9', cond: 'Mint', price: 139.0, stock: 2 }
];
