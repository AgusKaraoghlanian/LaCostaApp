import { describe, it, expect } from 'vitest';
import { lugarDe, whatsappDe } from '../prisma/importar/directorio.js';

const ficha = (extra) => ({
  localidad: 'San Bernardo del Tuyú', categoria: 'restaurantes', nombre: 'La Gran Familia', estado: 'Previo',
  rubro: 'Restaurantes y comidas', direccion: 'Querini 368', telefono: '', whatsapp: '', horario: '',
  fuentes: 'Buscar en Maps [R]', links: ['https://www.google.com/maps/search/?api=1&query=x', 'https://lacosta.tur.ar/restaurantes/'],
  pagina: 41, ...extra,
});
const opciones = { fecha: '2026-11-28', hoy: '2026-12-10' };

describe('directorio en PDF', () => {
  it('arma el WhatsApp con 549 y el número sin 0 ni 15', () => {
    expect(whatsappDe('2246 53-5453')).toBe('https://wa.me/5492246535453');
    expect(whatsappDe('03446 379398')).toBe('https://wa.me/5493446379398');
    expect(whatsappDe('+54 9 11 2849-8999')).toBe('https://wa.me/5491128498999');
    expect(whatsappDe('2246 501359 / 2246 586785')).toBe('https://wa.me/5492246501359');
    expect(whatsappDe('123')).toBe('');
  });

  it('usa el nombre de la localidad de la base y guarda las fuentes', () => {
    const lugar = lugarDe(ficha(), opciones);
    expect(lugar.localidad).toBe('San Bernardo');
    expect(lugar.motivo).toBeNull();
    expect(lugar.categoria).toBe('restaurantes');
    expect(lugar.ficha.referenciaVerificacion).toContain('https://lacosta.tur.ar/restaurantes/');
    expect(lugar.ficha.referenciaVerificacion).toContain(lugar.idFuente);
  });

  it('une el usuario de Instagram cortado en dos líneas', () => {
    const lugar = lugarDe(ficha({ fuentes: 'Buscar en Maps @el.lido.helado.artesa nal [H]' }), opciones);
    expect(lugar.ficha.instagram).toBe('https://instagram.com/el.lido.helado.artesanal');
  });

  it('descarta alfajores, los sin nombre y los que parecen cerrados', () => {
    expect(lugarDe(ficha({ categoria: 'otros' }), opciones).motivo).toMatch(/alfajores/);
    expect(lugarDe(ficha({ nombre: 'Panadería (nombre no publicado)' }), opciones).motivo).toMatch(/sin nombre/);
    expect(lugarDe(ficha({ estado: 'Contrastado Hay indicios de cierre; verificar actividad.' }), opciones).motivo).toMatch(/cierre/);
  });
});
