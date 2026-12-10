// Convierte las fichas del directorio gastronómico en PDF (directorio/directorio-*.json, ver
// directorio/leer_pdf.py) en lugares para importar (ver cargar.js). El PDF no trae coordenadas:
// la localidad sale del capítulo en el que está cada ficha.
import { claveDeTexto } from '../../src/utils/texto.js';

// Nombre de la localidad en el PDF → nombre en la base.
const LOCALIDADES = { 'San Bernardo del Tuyú': 'San Bernardo' };

const CATEGORIAS = new Set(['restaurantes', 'cafeterias', 'parrillas', 'pizzerias', 'bares', 'heladerias', 'panaderias', 'mariscos']);

const motivoDescarte = (f) => {
  if (!f.nombre?.trim()) return 'sin nombre';
  if (/(sin nombre|nombre no) publicado/i.test(f.nombre)) return 'sin nombre publicado';
  if (f.categoria === 'otros') return 'alfajores y regionales (no hay categoría)';
  if (!CATEGORIAS.has(f.categoria)) return `categoría ${f.categoria} desconocida`;
  if (/indicios de cierre/i.test(f.estado)) return 'con indicios de cierre';
  return null;
};

// "@el.lido.helado.artesa nal [H]": el usuario de Instagram puede venir cortado en dos líneas.
const instagramDe = (fuentes) => {
  const m = /@([\w.]+)(?: ([a-z0-9_.]+)(?= \[|$))?/.exec(fuentes || '');
  return m ? `https://instagram.com/${m[1]}${m[2] || ''}` : '';
};

// "2246 53-5453", "02257 414282", "+54 9 11 2849-8999" → https://wa.me/5492246535453.
// Si hay varios ("a / b") va el primero.
export const whatsappDe = (texto) => {
  let n = (texto || '').split('/')[0].replace(/\D/g, '');
  if (!n) return '';
  if (n.startsWith('549')) n = n.slice(3);
  else if (n.startsWith('54')) n = n.slice(2);
  n = n.replace(/^0/, '');
  if (n.length !== 10) return '';
  return `https://wa.me/549${n}`;
};

// Los links que no son la búsqueda de Maps ni las fichas de Google.
const fuentesDe = (links) => links.filter((u) => !u.includes('google.com/maps'));
const mapsDe = (links) => links.find((u) => u.includes('google.com/maps')) || '';

export const lugarDe = (f, { fecha, hoy }) => {
  const motivo = motivoDescarte(f);
  const nombre = (f.nombre || '').trim();
  const localidad = LOCALIDADES[f.localidad] || f.localidad;
  const otras = fuentesDe(f.links || []);
  return {
    // Reconoce la ficha si se vuelve a importar (va en la referencia de verificación).
    idFuente: `Directorio ${fecha} «${claveDeTexto(nombre)} | ${claveDeTexto(localidad)}»`,
    nombre,
    localidad,
    motivo,
    categoria: motivo ? null : f.categoria,
    ficha: {
      direccion: f.direccion || '',
      telefono: (f.telefono || '').split(' / anterior')[0],
      whatsapp: whatsappDe(f.whatsapp),
      instagram: instagramDe(f.fuentes),
      horariosTexto: f.horario || '',
      prestaciones: [],
      referenciaVerificacion: [
        `Directorio ${fecha} «${claveDeTexto(nombre)} | ${claveDeTexto(localidad)}» (directorio gastronómico multifuente de La Costa del ${fecha}, pág. ${f.pagina}, ${f.estado || 'sin estado'}), importado el ${hoy}.`,
        `Rubro publicado: ${f.rubro || 'sin dato'}.`,
        otras.length ? `Fuentes: ${otras.join(' ')}` : '',
        'Sin verificar: falta confirmar que sigue abierto, horarios y foto.',
        mapsDe(f.links || []) ? `Búsqueda en Maps: ${mapsDe(f.links)}` : '',
      ].filter(Boolean).join(' '),
    },
  };
};
