import { INDIA_STATES, project } from "./indiaMapData";

// Where to put a store on the map. Stores only record a free-text city and state,
// so we look the city up here. Unknown city: fall back to the middle of its state
// (marked "approximate"). Unknown state too: not placed (listed under the map).
// To add a city: one line "Name|lat|lon". To add a spelling: add to ALIASES.
const CITY_LIST = `
Mumbai|19.076|72.878;Delhi|28.614|77.209;Pune|18.520|73.857;Bengaluru|12.972|77.594;Hyderabad|17.385|78.487;
Chennai|13.083|80.271;Kolkata|22.573|88.364;Ahmedabad|23.023|72.572;Surat|21.170|72.831;Jaipur|26.912|75.787;
Lucknow|26.847|80.947;Kanpur|26.449|80.332;Nagpur|21.146|79.088;Indore|22.720|75.858;Bhopal|23.259|77.413;
Visakhapatnam|17.687|83.218;Vijayawada|16.506|80.648;Guntur|16.307|80.437;Tirupati|13.629|79.419;Nellore|14.443|79.987;
Kakinada|16.989|82.247;Rajahmundry|17.000|81.804;Patna|25.594|85.137;Ranchi|23.344|85.310;Jamshedpur|22.805|86.203;
Dhanbad|23.795|86.430;Bhubaneswar|20.296|85.825;Cuttack|20.462|85.883;Rourkela|22.226|84.864;Berhampur|19.314|84.794;
Guwahati|26.144|91.736;Dibrugarh|27.472|94.912;Shillong|25.578|91.893;Imphal|24.817|93.937;Agartala|23.831|91.286;
Gangtok|27.338|88.606;Siliguri|26.727|88.395;Chandigarh|30.733|76.779;Mohali|30.705|76.717;Panchkula|30.695|76.853;
Ludhiana|30.901|75.857;Amritsar|31.634|74.872;Jalandhar|31.326|75.576;Dehradun|30.316|78.032;Haridwar|29.946|78.164;
Gurugram|28.459|77.027;Noida|28.535|77.391;Greater Noida|28.474|77.504;Ghaziabad|28.667|77.449;Faridabad|28.408|77.318;
Kochi|9.931|76.267;Thiruvananthapuram|8.524|76.937;Kozhikode|11.259|75.780;Thrissur|10.527|76.214;
Coimbatore|11.017|76.956;Madurai|9.925|78.120;Tiruchirappalli|10.790|78.705;Salem|11.664|78.146;Tiruppur|11.108|77.341;
Vellore|12.916|79.133;Hosur|12.740|77.825;Mysuru|12.296|76.639;Mangaluru|12.914|74.856;Hubballi|15.364|75.124;
Belagavi|15.850|74.498;Panaji|15.491|73.828;Margao|15.270|73.958;Vadodara|22.307|73.181;Rajkot|22.304|70.802;
Nashik|19.998|73.790;Chhatrapati Sambhajinagar|19.876|75.343;Thane|19.218|72.978;Navi Mumbai|19.033|73.030;
Kolhapur|16.705|74.243;Raipur|21.251|81.630;Bilaspur|22.080|82.140;Jodhpur|26.238|73.024;Udaipur|24.585|73.712;
Kota|25.213|75.864;Ajmer|26.450|74.639;Bikaner|28.022|73.312;Agra|27.176|78.008;Varanasi|25.317|82.973;
Prayagraj|25.435|81.846;Meerut|28.984|77.706;Bareilly|28.347|79.432;Aligarh|27.897|78.088;Moradabad|28.839|78.777;
Gorakhpur|26.760|83.373;Jhansi|25.449|78.569;Gwalior|26.218|78.182;Jabalpur|23.182|79.986;Ujjain|23.179|75.785;
Srinagar|34.084|74.797;Jammu|32.727|74.857;Leh|34.153|77.577;Shimla|31.105|77.173;Puducherry|11.934|79.830;
Warangal|17.969|79.594;Karimnagar|18.439|79.129;Port Blair|11.623|92.726
`;

const ALIASES: Record<string, string> = {
  bangalore: "bengaluru",
  bombay: "mumbai",
  calcutta: "kolkata",
  madras: "chennai",
  poona: "pune",
  gurgaon: "gurugram",
  vizag: "visakhapatnam",
  vigaz: "visakhapatnam", // spelling used in the live data
  vishakhapatnam: "visakhapatnam",
  trivandrum: "thiruvananthapuram",
  cochin: "kochi",
  ernakulam: "kochi",
  mysore: "mysuru",
  mangalore: "mangaluru",
  baroda: "vadodara",
  allahabad: "prayagraj",
  benaras: "varanasi",
  banaras: "varanasi",
  pondicherry: "puducherry",
  panjim: "panaji",
  hubli: "hubballi",
  belgaum: "belagavi",
  bhubaneshwar: "bhubaneswar",
  "new delhi": "delhi",
  "delhi ncr": "delhi",
  ncr: "delhi",
  ahmadabad: "ahmedabad",
  trichy: "tiruchirappalli",
  tiruchirapalli: "tiruchirappalli",
  aurangabad: "chhatrapati sambhajinagar",
  "navi-mumbai": "navi mumbai",
  gauhati: "guwahati",
  kozhikkode: "kozhikode",
  calicut: "kozhikode",
  jamshedpur: "jamshedpur",
};

const STATE_ALIASES: Record<string, string> = {
  "delhi ncr": "delhi",
  "nct of delhi": "delhi",
  "new delhi": "delhi",
  ncr: "delhi",
  orissa: "odisha",
  pondicherry: "puducherry",
  uttaranchal: "uttarakhand",
  "j&k": "jammu and kashmir",
  "jammu & kashmir": "jammu and kashmir",
  "andaman & nicobar islands": "andaman and nicobar islands",
  "dadra and nagar haveli": "dadra and nagar haveli and daman and diu",
  "daman and diu": "dadra and nagar haveli and daman and diu",
  "dadra & nagar haveli and daman & diu": "dadra and nagar haveli and daman and diu",
};

const norm = (s: string) => s.toLowerCase().replace(/\./g, "").replace(/\s+/g, " ").trim();

const CITIES = new Map<string, { lat: number; lon: number }>();
for (const row of CITY_LIST.split(";")) {
  const [name, lat, lon] = row.trim().split("|");
  if (name) CITIES.set(norm(name), { lat: +lat, lon: +lon });
}

const STATE_BY_NAME = new Map(INDIA_STATES.map((s) => [norm(s.name), s]));

export interface Located {
  x: number;
  y: number;
  /** "city" = pinned to the city; "state" = middle of the state (approximate) */
  precision: "city" | "state";
  /** the state shape this falls in, for highlighting */
  stateName?: string;
}

export function canonicalState(state: string): string | undefined {
  const n = norm(state);
  return STATE_BY_NAME.get(STATE_ALIASES[n] ?? n)?.name;
}

export function locate(city: string, state: string): Located | null {
  const stateName = canonicalState(state);
  const c = norm(city);
  const hit = CITIES.get(ALIASES[c] ?? c);
  if (hit) return { ...project(hit.lat, hit.lon), precision: "city", stateName };
  const st = stateName ? STATE_BY_NAME.get(norm(stateName)) : undefined;
  if (st) return { x: st.cx, y: st.cy, precision: "state", stateName: st.name };
  return null;
}
