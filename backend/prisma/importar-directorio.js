// Carga como borradores (SIN_CONFIRMAR, sin publicar) los locales del directorio gastronómico en
// PDF (relevamiento multifuente de La Costa), salteando los que ya están en la base (a mano, del
// relevamiento, de OpenStreetMap, de Overture o de una corrida anterior). No necesita internet:
// lee prisma/directorio/directorio-*.json, que se arma con prisma/directorio/leer_pdf.py.
//   node --env-file=.env.production.local prisma/importar-directorio.js                 muestra qué haría (todos)
//   ... --localidad "Mar de Ajó"     solo esa localidad (sin importar tildes ni mayúsculas)
//   ... --categoria bares            solo esa categoría (la clave: restaurantes, cafeterias, bares...)
//   ... --limite 50                  como mucho 50 negocios nuevos en esta tanda
//   ... --ver-repetidos              lista también los que saltea por estar ya cargados
//   ... --confirmar                  los crea como borradores (no se publican)
// El PDF no trae coordenadas: un local ya cargado se reconoce por el nombre en la localidad, o
// por la misma dirección con alguna palabra del nombre en común (ver importar/cargar.js).
// Se saltean los alfajores y regionales (no hay categoría), los que no tienen nombre publicado y
// los que el directorio marca con indicios de cierre.
import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import { lugarDe } from "./importar/directorio.js";
import { cargarLugares, correr, leerOpciones } from "./importar/cargar.js";

const opciones = leerOpciones();
const carpeta = new URL("./directorio/", import.meta.url);

correr(async () => {
  // El más nuevo de directorio/directorio-AAAA-MM-DD.json.
  const archivos = (await readdir(carpeta)).filter((a) => /^directorio-.*\.json$/.test(a)).sort();
  if (!archivos.length) throw new Error("No hay directorio: corré python prisma/directorio/leer_pdf.py");
  const { fecha, lugares } = JSON.parse(await readFile(new URL(archivos.at(-1), carpeta), "utf8"));
  const hoy = new Date().toISOString().slice(0, 10);
  console.log(`Directorio gastronómico del ${fecha} (${archivos.at(-1)}).`);
  await cargarLugares({
    fuente: "Directorio",
    lugares: lugares.map((l) => lugarDe(l, { fecha, hoy })),
    opciones,
  });
});
