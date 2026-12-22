// A made-up wardrobe and trip, so the site is never empty. Pictures are pre-drawn by tools/build.mjs.
const it = (id, name, name2, spec, more) => ({ id, name, name2, type: spec.type, spec, img: `img/${id}.webp`, ...more });
export const SAMPLE_ITEMS = [
  it('s-white-tee', 'White tee', 'white', { type: 'tee', color: '#ecebe8', fabric: 'plain' }),
  it('s-black-tee', 'Black tee', 'black', { type: 'tee', color: '#26262a', fabric: 'plain' }),
  it('s-green-polo', 'Bottle green polo', 'green', { type: 'polo', color: '#245343', fabric: 'fineknit' }),
  it('s-sky-shirt', 'Sky blue shirt', 'blue', { type: 'shirt', color: '#a9c3dd', fabric: 'twill' }),
  it('s-stripe-tee', 'Striped tee', 'white', { type: 'tee', color: '#eeeae0', fabric: 'plain', stripes: ['#eeeae0', '#27345a'] }, { pattern: true }),
  it('s-mustard-knit', 'Mustard sweater', 'yellow', { type: 'vneck', color: '#cf9a2c', fabric: 'knit' }),
  it('s-grey-hoodie', 'Grey hoodie', 'grey', { type: 'hoodie', color: '#a5a6aa', fabric: 'heather', cord: '#e9e9ea' }),
  it('s-denim-jacket', 'Denim jacket', 'blue', { type: 'jacket', color: '#4c6d99', fabric: 'denim', collar: 'point' }),
  it('s-red-puffer', 'Red puffer', 'red', { type: 'puffer', hood: true, color: '#a92a33', fabric: 'nylon' }),
  it('s-blue-jeans', 'Blue jeans', 'navy', { type: 'jeans', color: '#3b5078', fabric: 'denim', fade: '#8197b8', stitch: '#c98d4e' }),
  it('s-khaki', 'Khaki trousers', 'beige', { type: 'trousers', color: '#b49b78', fabric: 'twill', fly: true }),
  it('s-joggers', 'Black joggers', 'black', { type: 'joggers', color: '#2b2b30', fabric: 'fleece', cord: '#d9d9dc' }),
  it('s-sneakers', 'White sneakers', 'white', { type: 'shoes', color: '#efede8' }),
];
export const SAMPLE_TRIP = { place: 'Jaipur', from: '2027-01-15', to: '2027-01-18' };
export const SAMPLE_DAYS = [
  { date: '2027-01-15', hi: 23, lo: 10, acts: ['travel', 'dinner'] }, { date: '2027-01-16', hi: 24, lo: 10, acts: ['sunrise', 'walk'] },
  { date: '2027-01-17', hi: 24, lo: 11, acts: ['temple', 'party'] }, { date: '2027-01-18', hi: 23, lo: 10, acts: ['walk', 'travel'] },
];
