// The wardrobe a first-time visitor sees: real clothes, photographed on a bed and ironed. The trip is an example.
const it = (id, name, name2, type, color, more) => ({ id, name, name2, type, spec: { type, color }, img: `img/${id}.webp`, fixed: true, ...more });
export const SAMPLE_ITEMS = [
  it('navy-leather-jacket', 'Lee leather jacket', 'navy', 'jacket', '#474d5e'), it('spiderman-puffer', 'Spider-Man jacket', 'black', 'puffer', '#2a2a30', { pattern: true }),
  it('orange-striped-sweater', 'Striped sweater', 'orange', 'vneck', '#cf3f22', { pattern: true }), it('cream-sweatshirt', 'Lee Cooper sweatshirt', 'cream', 'crew', '#e3dccd'),
  it('grey-halfzip', 'Grey half-zip', 'grey', 'halfzip', '#cfcbc3'), it('taupe-hoodie', 'Taupe hoodie', 'beige', 'hoodie', '#bfb1a3'),
  it('blue-baggy-jeans', 'Blue baggy jeans', 'blue', 'jeans', '#62789a'), it('tan-jeans', 'Tan jeans', 'beige', 'jeans', '#c0a07a'), it('navy-joggers', 'Navy joggers', 'navy', 'joggers', '#2f3447'),
  it('brown-corduroy-jacket', 'Corduroy jacket', 'brown', 'jacket', '#574842'), it('beige-knit-halfzip', 'Beige knit half-zip', 'beige', 'halfzip', '#b5a68c'), it('grey-wide-sweatpants', 'Grey wide sweatpants', 'grey', 'trousers', '#b6b7b7'),
];
export const SAMPLE_TRIP = { place: 'the hills', from: '2027-01-15', to: '2027-01-18' };
const look = (when, what, ...wear) => ({ when, what, wear });
export const SAMPLE_DAYS = [
  { date: '2027-01-15', hi: 17, lo: 6, acts: ['travel', 'dinner'], looks: [look('Day', 'Travel', 'grey-halfzip', 'blue-baggy-jeans'), look('Evening', 'Dinner out', 'navy-leather-jacket', 'grey-halfzip', 'blue-baggy-jeans')] },
  { date: '2027-01-16', hi: 16, lo: 5, acts: ['sunrise', 'walk'], looks: [look('Early morning', 'Sunrise', 'spiderman-puffer', 'orange-striped-sweater', 'tan-jeans'), look('Day', 'Sightseeing', 'orange-striped-sweater', 'tan-jeans')] },
  { date: '2027-01-17', hi: 17, lo: 6, acts: ['walk', 'party'], looks: [look('Day', 'Sightseeing', 'cream-sweatshirt', 'blue-baggy-jeans'), look('Evening', 'Party', 'navy-leather-jacket', 'cream-sweatshirt', 'blue-baggy-jeans')] },
  { date: '2027-01-18', hi: 16, lo: 5, acts: ['travel'], looks: [look('Day', 'Travel home', 'taupe-hoodie', 'navy-joggers')] },
];
