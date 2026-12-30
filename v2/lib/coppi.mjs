/*
 * coppi.mjs - the Cima Coppi, the highest point of each Giro d'Italia since 1965 (Rick 29/12/2026).
 * Only the editions in which the race really went over the top; next = in the official route of a Giro still to come.
 * Checked 29/12/2026 on Wikipedia (en) "Cima Coppi" and Cyclingnews, "What is the Cima Coppi?". Left out because the climb
 * was cancelled: Stelvio 1988, 2013 and 2024, Gavia 1989 and 2019, Agnello 1995, Fauniera 2001, Pordoi 2021. Tre Cime di Lavaredo
 * (1967, 1968, 1974, 1981, 2013, 2023) and Colle d'Esischie (2003) are not climbs of the app.
 * After every Giro: next moves into years, or goes away if the climb was cancelled. Tested in test/v2-coppi.test.mjs.
 */
import { havKm } from "./climb.mjs?v=119";

export const COPPI = [
  { name: "Passo dello Stelvio", lat: 46.52862, lon: 10.45321, years: [1965, 1972, 1975, 1980, 1994, 2005, 2012, 2014, 2017, 2020] },
  { name: "Passo Gavia", lat: 46.34348, lon: 10.48733, years: [1996, 1999, 2004, 2006, 2008, 2010], next: 2027 },
  { name: "Passo Pordoi", lat: 46.48754, lon: 11.81223, years: [1966, 1970, 1979, 1983, 1984, 1986, 1987, 1990, 1991, 1992, 1993, 1997, 2002, 2022] },
  { name: "Passo Giau", lat: 46.48252, lon: 12.05367, years: [1973, 2011, 2021, 2026] },
  { name: "Passo Sella", lat: 46.50807, lon: 11.76733, years: [1969, 1976, 1998, 2024] },
  { name: "Colle dell'Agnello", lat: 44.68388, lon: 6.97959, years: [2000, 2007, 2016] },
  { name: "Colle delle Finestre", lat: 45.07203, lon: 7.05334, years: [2015, 2018, 2025] },
  { name: "Hochtor (Grossglockner)", lat: 47.08119, lon: 12.84259, years: [1971] },
  { name: "Passo Valparola", lat: 46.5256, lon: 11.99667, years: [1977] },
  { name: "Passo Valles", lat: 46.33862, lon: 11.80046, years: [1978] },
  { name: "Col d'Izoard", lat: 44.81966, lon: 6.73497, years: [1982] },
  { name: "Passo del Sempione", lat: 46.25064, lon: 8.03228, years: [1985] },
  { name: "Colle del Sestriere", lat: 44.95853, lon: 6.882, years: [2009] },
  { name: "Passo Manghen", lat: 46.1732, lon: 11.44154, years: [2019] }
];
const NEAR = 0.6;   // km: Valparola and Falzarego are 1.2 km apart
export function coppiFor(lat, lon) { return COPPI.find((p) => Math.abs(p.lat - lat) < 0.02 && havKm(lat, lon, p.lat, p.lon) <= NEAR) || null; }

/* the title over the forecast: "Meteo sulla Cima Coppi del 2020", on a pass "Meteo sul passo", on any other top "Meteo sul GPM" */
const PASS = /(^|[^\p{L}])(passo|pass|joch|valico|colle|col|coll|puerto|port|forcella|bocchetta|sella|sattel)([^\p{L}]|$)|(pass|joch|sattel)([^\p{L}]|$)/iu;
export function meteoTitle(c) {
  const p = coppiFor(c.lat, c.lon);
  if (p) return "Meteo sulla Cima Coppi del " + (p.next || p.years[p.years.length - 1]);
  return PASS.test(c.name || "") ? "Meteo sul passo" : "Meteo sul GPM";
}
