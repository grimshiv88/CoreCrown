// Line pictures drawn in the site's own hand (24 by 24, stroked in the text colour): the Codex's
// categories and the buttons. Kept as path data so they cost nothing to load.
const SVG = 'http://www.w3.org/2000/svg';
const PATHS = {
  weapons: ['M14.500 3.500H20.500V9.500L9 21 3 15z', 'M5 13l6 6', 'M3 21l3-3'],
  armour: ['M12 3 19.500 6v6c0 4.500-3.200 7.600-7.500 9-4.300-1.400-7.500-4.500-7.500-9V6z', 'M12 7v10'],
  items: ['M8 8V6a4 4 0 0 1 8 0v2', 'M4.500 8h15l-1.200 12.500H5.700z'],
  skills: ['M13 2 4 14h7l-1 8 9-12h-7z'],
  elements: ['M12 3c1.500 3.500 5 5.500 5 10a5 5 0 0 1-10 0c0-2.500 1.500-4 2.500-5 .200 2 1 3 2 3.500.500-2.500 0-5.500.500-8.500z'],
  spells: ['M12 3v4', 'M12 17v4', 'M3 12h4', 'M17 12h4', 'M12 8.500a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7z', 'M6 6l2 2', 'M16 16l2 2', 'M18 6l-2 2', 'M8 16l-2 2'],
  races: ['M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8z', 'M8.500 4.500 7 2', 'M15.500 4.500 17 2', 'M4.500 21c.800-4.500 3.600-7 7.500-7s6.700 2.500 7.500 7'],
  classes: ['M3 8l4.500 3.500L12 4l4.500 7.500L21 8l-2 11H5z', 'M5 22h14'],
  creatures: ['M6 4c-1 4 0 7 2.500 9', 'M12 3c-.700 4.500 0 8 0 10', 'M18 4c1 4 0 7-2.500 9', 'M5 15c2 4.500 4.300 6 7 6s5-1.500 7-6'],
  people: ['M9 4a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7z', 'M2.500 20c.700-4 3.300-6 6.500-6s5.800 2 6.500 6', 'M16 4.500a3 3 0 0 1 0 6', 'M18 14c2 .600 3.200 2.500 3.500 5.500'],
  places: ['M12 21s-7-6.500-7-12a7 7 0 0 1 14 0c0 5.500-7 12-7 12z', 'M12 6.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z'],
  moves: ['M6 9h12a3 3 0 0 1 3 3v3a3 3 0 0 1-5.300 1.900L14 15h-4l-1.700 1.900A3 3 0 0 1 3 15v-3a3 3 0 0 1 3-3z', 'M7.500 11v3', 'M6 12.500h3', 'M15.500 12h.010', 'M17.500 13.500h.010'],
  search: ['M10.500 3.500a7 7 0 1 1 0 14 7 7 0 0 1 0-14z', 'M15.500 15.500 21 21'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  play: ['M8 5.500v13l10.500-6.500z'],
  arrow: ['M5 12h14', 'M13 6l6 6-6 6'],
  left: ['M15 5l-7 7 7 7'],
  right: ['M9 5l7 7-7 7'],
  filter: ['M4 6h16', 'M7 12h10', 'M10 18h4'],
};
export function icon(name, cls = 'ic') {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', cls);
  svg.setAttribute('aria-hidden', 'true');
  for (const d of PATHS[name] || []) svg.appendChild(document.createElementNS(SVG, 'path')).setAttribute('d', d);
  return svg;
}
