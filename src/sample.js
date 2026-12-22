// The example anyone can open: real clothes, photographed on a bed. The trip and its weather are made up.
import { curve } from './weather.js';
const it = (id, name, type, color, more) => ({ id, name, type, color, img: `img/${id}.webp`, ...more });
export const SAMPLE_ITEMS = [
  it('navy-leather-jacket', 'Lee leather jacket', 'leather', '#474d5e'), it('spiderman-puffer', 'Spider-Man jacket', 'puffer', '#2a2a30', { pattern: true }), it('brown-corduroy-jacket', 'Corduroy jacket', 'jacket', '#574842'),
  it('orange-striped-sweater', 'Striped sweater', 'vneck', '#cf3f22', { pattern: true }), it('beige-knit-halfzip', 'Beige knit half-zip', 'halfzip', '#b5a68c'), it('grey-halfzip', 'Grey half-zip', 'halfzip', '#cfcbc3'), it('cream-sweatshirt', 'Lee Cooper sweatshirt', 'crew', '#e3dccd'), it('taupe-hoodie', 'Taupe hoodie', 'hoodie', '#bfb1a3'),
  it('blue-baggy-jeans', 'Blue baggy jeans', 'jeans', '#62789a'), it('tan-jeans', 'Tan jeans', 'jeans', '#c0a07a'), it('navy-joggers', 'Navy joggers', 'joggers', '#2f3447'), it('grey-wide-sweatpants', 'Grey wide sweatpants', 'joggers', '#b6b7b7'),
];
// Three of them after Iron it, so the example shows what it does.
export const SAMPLE_PICS = Object.fromEntries(['cream-sweatshirt', 'orange-striped-sweater', 'spiderman-puffer'].map(id => [id, { ironed: `img/${id}-ironed.webp` }]));
export const SAMPLE_TRIP = { place: 'Jaipur', region: 'Rajasthan, India', from: '2027-01-15', to: '2027-01-18', bag: 'normal', source: 'Example weather',
  text: 'Fri 15\n10 AM Land, check in\n4 PM Old city bazaar\n8 PM Rooftop dinner\n\nSat 16\n6 AM Sunrise at Nahargarh, by scooter\n11 AM Amber Fort\n7 PM Light and sound show\n\nSun 17\n10 AM Govind Dev Ji temple\n1 PM City Palace\n9 PM Concert\n\nMon 18\n7 AM Train home' };
export const SAMPLE_DAYS = [[9, 24], [8, 25], [10, 25], [8, 22]].map(([lo, hi], i) => ({ date: `2027-01-${15 + i}`, lo, hi, feel: curve(lo, hi), rain: 3, uv: 5 }));
