// The kinds of shops. `share`: how many there are compared with the others. `jobs`: how many people work in one.
// `errand`: what somebody says who goes there, and on the way back. `bag`: do they carry something home?
export const KINDS = {
  convenience: { label: 'Convenience store', sign: 'CORNER STORE', share: 4, jobs: 3, errand: ['Getting milk and snacks', 'Bringing snacks home'], bag: true, names: ['Corner Store', 'Quick Stop', 'Day & Night', 'The Little Store', 'Main Street Market'] },
  grocery: { label: 'Grocery store', sign: 'FRESH MARKET', share: 2, jobs: 9, errand: ['Going to buy groceries', 'Bringing groceries home'], bag: true, names: ['Fresh Market', 'Green Basket', 'Harvest Foods', 'Family Grocer'] },
  bakery: { label: 'Bakery', sign: 'BAKERY', share: 2, jobs: 4, errand: ['Going to buy fresh bread', 'Bringing fresh bread home'], bag: true, names: ['Golden Crust Bakery', 'Miller’s Bakery', 'The Bread Oven', 'Early Bird Bakery'] },
  cafe: { label: 'Café', sign: 'COFFEE', share: 2, jobs: 4, errand: ['Going out for coffee', 'Coming home from the café'], bag: false, names: ['Corner Coffee', 'Morning Cup', 'The Daily Grind', 'Copper Kettle'] },
  clothes: { label: 'Clothes store', sign: 'CLOTHING', share: 2, jobs: 4, errand: ['Shopping for clothes', 'Bringing new clothes home'], bag: true, names: ['Threads', 'Oak & Cotton', 'The Wardrobe', 'Sunday Best'] },
  hardware: { label: 'Hardware store', sign: 'HARDWARE', share: 1, jobs: 6, errand: ['Getting tools for the garden', 'Bringing new tools home'], bag: true, names: ['Hammer & Nail', 'Handy Hardware', 'Baker & Sons Hardware'] },
  pharmacy: { label: 'Pharmacy', sign: 'PHARMACY', share: 1, jobs: 4, errand: ['Going to the pharmacy', 'Coming home from the pharmacy'], bag: true, names: ['Town Pharmacy', 'Wellness Pharmacy', 'Main Street Pharmacy'] },
  diner: { label: 'Diner', sign: 'DINER', share: 1, jobs: 6, errand: ['Going out to eat', 'Coming home from dinner'], bag: false, names: ['Rosie’s Diner', 'Blue Plate Diner', 'The Lunch Counter'] },
};
