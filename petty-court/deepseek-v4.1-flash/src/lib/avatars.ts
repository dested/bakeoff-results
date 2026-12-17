import type { PersonId } from './types';

const wrap = (inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${inner}</svg>`;

const you = wrap(`
  <ellipse cx="50" cy="13" rx="17" ry="4.5" fill="none" stroke="#F6C84A" stroke-width="3"/>
  <rect x="42" y="62" width="16" height="22" rx="7" fill="#D29A73"/>
  <path d="M4 104 C6 84 22 77 38 73 C42 82 58 82 62 73 C78 77 94 84 96 104 Z" fill="#EF4B2B"/>
  <path d="M38 73 C42 82 58 82 62 73" fill="none" stroke="#1C1712" stroke-width="2" stroke-linecap="round"/>
  <path d="M45 79 L50 88 L55 79 Z" fill="#FBF6EC"/>
  <path d="M11 96 C18 84 28 80 34 78" fill="none" stroke="#C9351A" stroke-width="2" stroke-linecap="round"/>
  <path d="M89 96 C82 84 72 80 66 78" fill="none" stroke="#C9351A" stroke-width="2" stroke-linecap="round"/>
  <circle cx="28" cy="46" r="4.6" fill="#E8B58E"/><circle cx="72" cy="46" r="4.6" fill="#E8B58E"/>
  <ellipse cx="50" cy="43" rx="21" ry="24" fill="#E8B58E"/>
  <path d="M27 44 C24 24 36 10 52 10 C68 10 79 24 75 46 C73 38 70 34 66 31 C58 37 42 35 34 31 C30 36 29 40 27 44 Z" fill="#3A2A22"/>
  <path d="M34 31 C40 20 62 18 68 34 C58 27 44 28 34 31 Z" fill="#3A2A22"/>
  <path d="M37 21 C43 16 52 15 58 17" fill="none" stroke="#5A4033" stroke-width="1.8" stroke-linecap="round"/>
  <ellipse cx="35" cy="53" rx="4.2" ry="2.2" fill="#EF4B2B" opacity=".18"/>
  <ellipse cx="65" cy="53" rx="4.2" ry="2.2" fill="#EF4B2B" opacity=".18"/>
  <path d="M35 36.5 Q40 33 45.5 35.5" fill="none" stroke="#2B1E18" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M54.5 34.5 Q60 31 65.5 35" fill="none" stroke="#2B1E18" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="41.5" cy="45" r="2.4" fill="#1C1712"/><circle cx="58.5" cy="45" r="2.4" fill="#1C1712"/>
  <circle cx="42.4" cy="44.2" r=".8" fill="#FFF8EC"/><circle cx="59.4" cy="44.2" r=".8" fill="#FFF8EC"/>
  <path d="M50 46 C48 50 48 52 52 52.5" fill="none" stroke="#C58B65" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M43 57.5 Q49 61.5 57 56.5" fill="none" stroke="#1C1712" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M47 59.5 Q50 61 53 59.5" fill="none" stroke="#C58B65" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M71 33 C68 38 69 41 72 41 C75 41 75 37 71 33 Z" fill="#A5C8E8" stroke="#1C1712" stroke-width="1.2"/>
`);

const maya = wrap(`
  <path d="M23 46 C21 20 36 9 50 9 C66 9 79 21 77 47 L79 64 C73 68 67 62 67 50 L67 36 C58 39 42 39 33 36 L33 50 C33 62 27 68 21 64 Z" fill="#1B1512"/>
  <rect x="42" y="62" width="16" height="22" rx="7" fill="#D9A67E"/>
  <path d="M6 104 C8 84 24 77 38 73 C42 82 58 82 62 73 C76 77 92 84 94 104 Z" fill="#C4553A"/>
  <path d="M38 73 C42 82 58 82 62 73" fill="none" stroke="#1C1712" stroke-width="2" stroke-linecap="round"/>
  <path d="M42 77 Q50 83 58 77" fill="none" stroke="#F6C84A" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="28" cy="47" r="4.4" fill="#F1C7A3"/><circle cx="72" cy="47" r="4.4" fill="#F1C7A3"/>
  <ellipse cx="50" cy="43" rx="20" ry="23.5" fill="#F1C7A3"/>
  <path d="M31 35 C34 22 47 16 55 17 C65 18 70 26 70 35 C62 30 52 28 42 30 C38 31 34 33 31 35 Z" fill="#1B1512"/>
  <path d="M32 26 C39 17 53 13 63 19" fill="none" stroke="#352A24" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="29.5" cy="55" r="2.2" fill="#F6C84A"/><circle cx="70.5" cy="55" r="2.2" fill="#F6C84A"/>
  <path d="M35.5 34.5 Q41 32 46.5 34" fill="none" stroke="#1C1712" stroke-width="2" stroke-linecap="round"/>
  <path d="M53.5 34 Q59 32 64.5 34.5" fill="none" stroke="#1C1712" stroke-width="2" stroke-linecap="round"/>
  <circle cx="41" cy="45" r="2" fill="#1C1712"/><circle cx="59" cy="45" r="2" fill="#1C1712"/>
  <circle cx="41.8" cy="44.3" r=".65" fill="#FFF8EC"/><circle cx="59.8" cy="44.3" r=".65" fill="#FFF8EC"/>
  <path d="M50 46 C48.5 50 49 52 52 52.5" fill="none" stroke="#C9926B" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M43.5 57 Q50 61.5 56.5 56.5" fill="none" stroke="#8E3A2E" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="41" cy="45" r="8.2" fill="#FBF6EC" fill-opacity=".22" stroke="#1C1712" stroke-width="2.2"/>
  <circle cx="59" cy="45" r="8.2" fill="#FBF6EC" fill-opacity=".22" stroke="#1C1712" stroke-width="2.2"/>
  <path d="M49.2 44.5 Q50 43.3 50.8 44.5" fill="none" stroke="#1C1712" stroke-width="2"/>
  <path d="M32.8 44.5 L28.5 43" fill="none" stroke="#1C1712" stroke-width="2" stroke-linecap="round"/>
  <path d="M67.2 44.5 L71.5 43" fill="none" stroke="#1C1712" stroke-width="2" stroke-linecap="round"/>
`);

const marcus = wrap(`
  <rect x="42" y="62" width="16" height="22" rx="7" fill="#5F3720"/>
  <path d="M4 104 C6 83 22 76 38 72 C42 80 58 80 62 72 C78 76 94 83 96 104 Z" fill="#3D6B52"/>
  <path d="M34 74 C34 87 44 86 50 84 C56 86 66 87 66 74 C62 79 56 81 50 81 C44 81 38 79 34 74 Z" fill="#2E5540"/>
  <path d="M38 73 C42 80 58 80 62 73" fill="none" stroke="#1C1712" stroke-width="2" stroke-linecap="round"/>
  <path d="M43 82 L42 96" fill="none" stroke="#F4EBDD" stroke-width="2" stroke-linecap="round"/>
  <path d="M57 82 L58 96" fill="none" stroke="#F4EBDD" stroke-width="2" stroke-linecap="round"/>
  <path d="M39 75 Q50 88 61 75" fill="none" stroke="#F6C84A" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M50 84 L47 89 L50 89 L49 94 L54 87 L51 87 Z" fill="#F6C84A"/>
  <circle cx="28" cy="46" r="4.6" fill="#7B4A2D"/><circle cx="72" cy="46" r="4.6" fill="#7B4A2D"/>
  <ellipse cx="50" cy="43" rx="20.5" ry="24" fill="#7B4A2D"/>
  <path d="M30 39 C28 21 38 12 50 12 C62 12 72 21 70 39 C68 31 62 27 50 27 C38 27 32 31 30 39 Z" fill="#171311"/>
  <path d="M31 38 L32 49 L34 49 L34 36 Z" fill="#171311"/>
  <path d="M69 38 L68 49 L66 49 L66 36 Z" fill="#171311"/>
  <ellipse cx="35.5" cy="53" rx="4" ry="2.2" fill="#A4663F" opacity=".5"/>
  <ellipse cx="64.5" cy="53" rx="4" ry="2.2" fill="#A4663F" opacity=".5"/>
  <path d="M35 36.5 Q40 34 45.5 36" fill="none" stroke="#171311" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M54.5 36 Q60 34 65 36.5" fill="none" stroke="#171311" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M36.5 44.5 Q41 41.5 45.5 44.5" fill="none" stroke="#171311" stroke-width="2" stroke-linecap="round"/>
  <path d="M54.5 44.5 Q59 41.5 63.5 44.5" fill="none" stroke="#171311" stroke-width="2" stroke-linecap="round"/>
  <circle cx="41" cy="45.8" r="1.9" fill="#171311"/><circle cx="59" cy="45.8" r="1.9" fill="#171311"/>
  <path d="M50 45 Q47.5 51 52 52" fill="none" stroke="#55321F" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M31 50 C32 65 40 74 50 74 C60 74 68 65 69 50" fill="none" stroke="#1E1612" stroke-width="5.2" stroke-linecap="round"/>
  <path d="M42 57 Q50 54 58 57" fill="none" stroke="#1E1612" stroke-width="3" stroke-linecap="round"/>
  <path d="M44.5 62 Q50 65.5 55.5 61.5" fill="none" stroke="#E8B58E" stroke-width="2" stroke-linecap="round"/>
  <circle cx="70.8" cy="53" r="2.1" fill="#F6C84A"/>
`);

const priya = wrap(`
  <path d="M22 40 C20 17 36 8 50 8 C65 8 80 17 78 41 C81 55 82 72 77 84 C72 72 71 60 71 47 L29 47 C29 60 28 72 23 84 C18 72 19 55 22 40 Z" fill="#211713"/>
  <rect x="42" y="62" width="16" height="22" rx="7" fill="#B37A51"/>
  <path d="M5 104 C7 84 23 77 38 73 C42 82 58 82 62 73 C77 77 93 84 95 104 Z" fill="#F6C84A"/>
  <path d="M39 73 Q50 86 61 73 Z" fill="#C98B5F"/>
  <path d="M38 73 C40 86 60 86 62 73" fill="none" stroke="#1C1712" stroke-width="2" stroke-linecap="round"/>
  <path d="M12 100 C18 88 27 82 34 79" fill="none" stroke="#E2AE2B" stroke-width="2" stroke-linecap="round"/>
  <path d="M88 100 C82 88 73 82 66 79" fill="none" stroke="#E2AE2B" stroke-width="2" stroke-linecap="round"/>
  <circle cx="28" cy="47" r="4.4" fill="#C98B5F"/><circle cx="72" cy="47" r="4.4" fill="#C98B5F"/>
  <ellipse cx="50" cy="43" rx="20" ry="23" fill="#C98B5F"/>
  <path d="M30 36 C32 21 44 15 56 17 C67 20 71 28 70 38 C65 29 58 26 52 25 C46 31 38 34 30 36 Z" fill="#211713"/>
  <path d="M30 35 C24 48 25 64 29 77 C31 64 33 52 34 37 Z" fill="#211713"/>
  <path d="M68 34 C74 46 74 62 73 75 C70 62 67 50 66 36 Z" fill="#211713"/>
  <path d="M36 25 C40 19 47 17 53 17" fill="none" stroke="#4A332B" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="50" cy="30.5" r="1.9" fill="#EF4B2B"/>
  <ellipse cx="35" cy="52.5" rx="4.2" ry="2.2" fill="#EF4B2B" opacity=".2"/>
  <ellipse cx="65" cy="52.5" rx="4.2" ry="2.2" fill="#EF4B2B" opacity=".2"/>
  <path d="M36.5 41.5 Q41 38.5 45.5 41" fill="none" stroke="#F6C84A" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M54.5 41 Q59 38.5 63.5 41.5" fill="none" stroke="#F6C84A" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M35 36.5 Q40 32.5 46 35.5" fill="none" stroke="#1C1712" stroke-width="2.3" stroke-linecap="round"/>
  <path d="M54 35 Q60 32 65 36.5" fill="none" stroke="#1C1712" stroke-width="2.3" stroke-linecap="round"/>
  <ellipse cx="41" cy="45" rx="3.5" ry="3.1" fill="#FFF8EC"/><ellipse cx="59" cy="45" rx="3.5" ry="3.1" fill="#FFF8EC"/>
  <circle cx="41.3" cy="45" r="2.1" fill="#1C1712"/><circle cx="58.7" cy="45" r="2.1" fill="#1C1712"/>
  <circle cx="42.1" cy="44.2" r=".65" fill="#FFF8EC"/><circle cx="59.5" cy="44.2" r=".65" fill="#FFF8EC"/>
  <path d="M37.5 44 Q41 40.6 44.7 43.8" fill="none" stroke="#1C1712" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M55.3 43.8 Q59 40.6 62.5 44" fill="none" stroke="#1C1712" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M50 46 C48 50 48.5 51.8 51.5 52.2" fill="none" stroke="#9F6841" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="53.2" cy="52.2" r="2.3" fill="none" stroke="#F6C84A" stroke-width="1.6"/>
  <path d="M42.5 56.5 Q50 65.5 57.5 56.5 Z" fill="#5A1F1A"/>
  <path d="M44.8 57.2 Q50 60.6 55.2 57.2 Z" fill="#FFF8EC"/>
  <path d="M42.5 56.5 Q50 65.5 57.5 56.5" fill="none" stroke="#1C1712" stroke-width="1.6" stroke-linejoin="round"/>
  <circle cx="27" cy="57" r="6.4" fill="none" stroke="#F6C84A" stroke-width="2.3"/>
  <circle cx="73" cy="57" r="6.4" fill="none" stroke="#F6C84A" stroke-width="2.3"/>
`);

const theo = wrap(`
  <rect x="42" y="62" width="16" height="22" rx="7" fill="#452B1F"/>
  <path d="M5 104 C7 84 23 77 38 73 C42 82 58 82 62 73 C77 77 93 84 95 104 Z" fill="#D96B33"/>
  <circle cx="16" cy="92" r="3" fill="#FBEFD9"/>
  <circle cx="29" cy="86" r="2.3" fill="#FBEFD9"/>
  <circle cx="83" cy="90" r="3" fill="#FBEFD9"/>
  <path d="M69 93 l3.4 4.5 -3.4 4.5 -3.4 -4.5 z" fill="#FBEFD9"/>
  <path d="M20 101 l2.6 3.2 -2.6 3.2 -2.6 -3.2 z" fill="#FBEFD9"/>
  <path d="M78 76 l2.6 3.4 -2.6 3.4 -2.6 -3.4 z" fill="#FBEFD9"/>
  <path d="M38 73 C42 82 58 82 62 73" fill="none" stroke="#F6C84A" stroke-width="2.4" stroke-linecap="round"/>
  <circle cx="28" cy="46" r="4.5" fill="#5C3B2A"/><circle cx="72" cy="46" r="4.5" fill="#5C3B2A"/>
  <ellipse cx="50" cy="43" rx="20" ry="23" fill="#5C3B2A"/>
  <circle cx="34" cy="27" r="9" fill="#171210"/><circle cx="44" cy="18" r="10" fill="#171210"/>
  <circle cx="57" cy="16" r="10" fill="#171210"/><circle cx="67" cy="22" r="9" fill="#171210"/>
  <circle cx="72" cy="32" r="7" fill="#171210"/><circle cx="30" cy="36" r="6" fill="#171210"/>
  <circle cx="50" cy="25" r="8" fill="#171210"/><circle cx="62" cy="28" r="7" fill="#171210"/>
  <path d="M37 21 C40 16 46 14 51 15" fill="none" stroke="#342C28" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M55 21 C60 20 65 22 67 26" fill="none" stroke="#342C28" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M36 37.5 Q41 35.5 46 37" fill="none" stroke="#171210" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M54 37 Q59 35.5 64 37.5" fill="none" stroke="#171210" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="41" cy="46" r="1.9" fill="#171210"/><circle cx="58.5" cy="46" r="1.9" fill="#171210"/>
  <circle cx="41.7" cy="45.3" r=".6" fill="#FFF8EC"/><circle cx="59.2" cy="45.3" r=".6" fill="#FFF8EC"/>
  <path d="M50 45 Q47.5 51 51.5 52" fill="none" stroke="#3E2618" stroke-width="1.8" stroke-linecap="round"/>
  <rect x="33.5" y="40.5" width="14.5" height="10" rx="2" fill="#FBF6EC" fill-opacity=".2" stroke="#171210" stroke-width="2.1"/>
  <rect x="52" y="40.5" width="14.5" height="10" rx="2" fill="#FBF6EC" fill-opacity=".2" stroke="#171210" stroke-width="2.1"/>
  <path d="M48 44.5 Q50 43 52 44.5" fill="none" stroke="#171210" stroke-width="2"/>
  <path d="M33.5 44 L28.8 42.5" fill="none" stroke="#171210" stroke-width="2" stroke-linecap="round"/>
  <path d="M66.5 44 L71.2 42.5" fill="none" stroke="#171210" stroke-width="2" stroke-linecap="round"/>
  <path d="M41.5 57.5 C44.5 54.5 48 55 50 56.5 C52 55 55.5 54.5 58.5 57.5" fill="none" stroke="#171210" stroke-width="3" stroke-linecap="round"/>
  <path d="M45 62 Q50 64.5 55 62" fill="none" stroke="#E8B58E" stroke-width="1.9" stroke-linecap="round"/>
  <path d="M46 71 Q50 75 54 71" fill="none" stroke="#171210" stroke-width="2.5" stroke-linecap="round"/>
  <ellipse cx="34.5" cy="53" rx="4" ry="2" fill="#7A4F39" opacity=".45"/>
  <ellipse cx="65.5" cy="53" rx="4" ry="2" fill="#7A4F39" opacity=".45"/>
`);

const jonah = wrap(`
  <rect x="42" y="62" width="16" height="22" rx="7" fill="#D9A883"/>
  <path d="M5 104 C7 84 23 77 38 73 C42 82 58 82 62 73 C77 77 93 84 95 104 Z" fill="#2E4B7D"/>
  <path d="M40 74 L50 87 L60 74 Z" fill="#FBF6EC"/>
  <path d="M38 73 C42 81 58 81 62 73" fill="none" stroke="#1C1712" stroke-width="2" stroke-linecap="round"/>
  <path d="M13 97 C20 86 28 81 34 79" fill="none" stroke="#223A63" stroke-width="2" stroke-linecap="round"/>
  <path d="M87 97 C80 86 72 81 66 79" fill="none" stroke="#223A63" stroke-width="2" stroke-linecap="round"/>
  <circle cx="28" cy="46" r="4.6" fill="#F0C6A2"/><circle cx="72" cy="46" r="4.6" fill="#F0C6A2"/>
  <ellipse cx="50" cy="43" rx="20.5" ry="23.5" fill="#F0C6A2"/>
  <circle cx="35" cy="27" r="9" fill="#B45B2C"/><circle cx="46" cy="18" r="10" fill="#B45B2C"/>
  <circle cx="59" cy="19" r="9" fill="#B45B2C"/><circle cx="68" cy="27" r="8" fill="#B45B2C"/>
  <circle cx="71" cy="36" r="6" fill="#B45B2C"/><circle cx="31" cy="36" r="6" fill="#B45B2C"/>
  <circle cx="50" cy="24" r="8" fill="#B45B2C"/><circle cx="40" cy="22" r="7" fill="#B45B2C"/>
  <path d="M42 16 C46 12 52 12 56 15" fill="none" stroke="#D47B47" stroke-width="2" stroke-linecap="round"/>
  <path d="M58 24 C62 23 66 25 68 28" fill="none" stroke="#D47B47" stroke-width="2" stroke-linecap="round"/>
  <path d="M31 51 C33 66 41 74 50 74 C59 74 67 66 69 51 C65 58 59 61 50 61 C41 61 35 58 31 51 Z" fill="#B48A72" opacity=".3"/>
  <ellipse cx="34.5" cy="53" rx="4.4" ry="2.4" fill="#EF4B2B" opacity=".22"/>
  <ellipse cx="65.5" cy="53" rx="4.4" ry="2.4" fill="#EF4B2B" opacity=".22"/>
  <circle cx="36" cy="50.5" r=".8" fill="#B06B48"/><circle cx="38.6" cy="52.3" r=".8" fill="#B06B48"/><circle cx="33.4" cy="52" r=".7" fill="#B06B48"/>
  <circle cx="64" cy="50.5" r=".8" fill="#B06B48"/><circle cx="61.4" cy="52.3" r=".8" fill="#B06B48"/><circle cx="66.6" cy="52" r=".7" fill="#B06B48"/>
  <path d="M35 37 Q40 34 45 36" fill="none" stroke="#96481F" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M55 36 Q60 34 65 37" fill="none" stroke="#96481F" stroke-width="2.4" stroke-linecap="round"/>
  <circle cx="41" cy="45.3" r="2.2" fill="#1C1712"/><circle cx="59" cy="45.3" r="2.2" fill="#1C1712"/>
  <circle cx="41.8" cy="44.5" r=".7" fill="#FFF8EC"/><circle cx="59.8" cy="44.5" r=".7" fill="#FFF8EC"/>
  <path d="M50 46 C48 50 48.5 51.5 51.5 52" fill="none" stroke="#C4926C" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M42 58 Q50 66 58 58 Z" fill="#5A2A22"/>
  <path d="M44.3 58.6 Q50 62.3 55.7 58.6 Z" fill="#FFF8EC"/>
  <path d="M42 58 Q50 66 58 58" fill="none" stroke="#1C1712" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M64 89 l4 -2.5 l2.5 4 l-4 2.5 z" fill="#F6C84A"/>
  <path d="M70 96 l2.5 -1.5 l1.5 2.5 l-2.5 1.5 z" fill="#F6C84A"/>
`);

const sofia = wrap(`
  <path d="M58 18 C73 6 91 15 85 32 C82 44 89 56 81 72 C78 58 76 48 75 36 C73 27 67 23 58 24 Z" fill="#181311"/>
  <rect x="42" y="62" width="16" height="22" rx="7" fill="#BD8762"/>
  <path d="M5 104 C7 84 23 77 38 73 C42 82 58 82 62 73 C77 77 93 84 95 104 Z" fill="#5B7FAA"/>
  <path d="M39 73 Q50 86 61 73 Z" fill="#FBF6EC"/>
  <path d="M38 73 L30 84 L37 93 L44 78 Z" fill="#4B6E98" stroke="#1C1712" stroke-width="1.7" stroke-linejoin="round"/>
  <path d="M62 73 L70 84 L63 93 L56 78 Z" fill="#4B6E98" stroke="#1C1712" stroke-width="1.7" stroke-linejoin="round"/>
  <path d="M14 98 C20 88 28 82 34 80" fill="none" stroke="#F6C84A" stroke-width="1.6" stroke-dasharray="2 3" stroke-linecap="round"/>
  <path d="M86 98 C80 88 72 82 66 80" fill="none" stroke="#F6C84A" stroke-width="1.6" stroke-dasharray="2 3" stroke-linecap="round"/>
  <circle cx="28" cy="46" r="4.4" fill="#D9A17B"/><circle cx="72" cy="46" r="4.4" fill="#D9A17B"/>
  <ellipse cx="50" cy="43" rx="19.5" ry="23.5" fill="#D9A17B"/>
  <path d="M29 42 C27 22 38 11 50 10 C63 10 75 21 73 43 C71 34 66 29 59 27 C52 25 43 27 36 32 C33 35 31 38 29 42 Z" fill="#181311"/>
  <path d="M33 38 C34 46 34 52 33 57" fill="none" stroke="#181311" stroke-width="3" stroke-linecap="round"/>
  <circle cx="69" cy="24" r="4.2" fill="#F6C84A"/>
  <path d="M35 36.5 Q40 33.5 46 36" fill="none" stroke="#1C1712" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M54 35.5 Q60 33 65 36.5" fill="none" stroke="#1C1712" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M36.5 45.5 Q41 41.5 45.5 44.5" fill="none" stroke="#1C1712" stroke-width="2" stroke-linecap="round"/>
  <path d="M36 45.5 L33.2 43.6" fill="none" stroke="#1C1712" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M54.5 44.5 Q59 41.5 63.5 45.5" fill="none" stroke="#1C1712" stroke-width="2" stroke-linecap="round"/>
  <path d="M64 45.5 L66.8 43.6" fill="none" stroke="#1C1712" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="41" cy="46" r="2" fill="#1C1712"/><circle cx="59" cy="46" r="2" fill="#1C1712"/>
  <circle cx="41.7" cy="45.3" r=".6" fill="#FFF8EC"/><circle cx="59.7" cy="45.3" r=".6" fill="#FFF8EC"/>
  <path d="M50 46 C48.5 50 49 52 52 52.5" fill="none" stroke="#B07A56" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M41.5 57.5 Q46 56 50 57.6 Q54 56 58.5 57.5 Q55 65.5 50 65.5 Q45 65.5 41.5 57.5 Z" fill="#D7362C"/>
  <path d="M45.5 59 Q50 60.3 54.5 59" fill="none" stroke="#F27C6E" stroke-width="1.4" stroke-linecap="round"/>
  <circle cx="62" cy="54.5" r="1.3" fill="#1C1712"/>
  <ellipse cx="34.5" cy="52.5" rx="4" ry="2" fill="#EF4B2B" opacity=".16"/>
  <circle cx="27" cy="57" r="6.3" fill="none" stroke="#F6C84A" stroke-width="2.3"/>
  <circle cx="73" cy="57" r="6.3" fill="none" stroke="#F6C84A" stroke-width="2.3"/>
`);

const danny = wrap(`
  <rect x="42" y="62" width="16" height="22" rx="7" fill="#CFA27C"/>
  <path d="M5 104 C7 84 23 77 38 73 C42 82 58 82 62 73 C77 77 93 84 95 104 Z" fill="#EFE3CC"/>
  <path d="M36 74 C36 87 45 87 50 84 C55 87 64 87 64 74" fill="none" stroke="#CDBFA8" stroke-width="3" stroke-linecap="round"/>
  <path d="M38 73 C42 81 58 81 62 73" fill="none" stroke="#1C1712" stroke-width="2" stroke-linecap="round"/>
  <path d="M43 84 L42.5 97" fill="none" stroke="#1C1712" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M57 84 L57.5 97" fill="none" stroke="#1C1712" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M32 90 C36 103 64 103 68 90" fill="none" stroke="#1C1712" stroke-width="7" stroke-linecap="round"/>
  <path d="M32 90 C36 103 64 103 68 90" fill="none" stroke="#EF4B2B" stroke-width="4" stroke-linecap="round"/>
  <rect x="24" y="82" width="11" height="17" rx="5" fill="#EF4B2B" stroke="#1C1712" stroke-width="2.2"/>
  <rect x="65" y="82" width="11" height="17" rx="5" fill="#EF4B2B" stroke="#1C1712" stroke-width="2.2"/>
  <circle cx="28" cy="46" r="4.5" fill="#EBC19A"/><circle cx="72" cy="46" r="4.5" fill="#EBC19A"/>
  <ellipse cx="50" cy="43" rx="20" ry="23.5" fill="#EBC19A"/>
  <path d="M27 43 C24 22 38 10 52 10 C67 10 77 23 73 44 L70 38 L67 45 L63 36 L59 43 L55 34 L50 42 L46 34 L41 43 L37 35 L32 44 Z" fill="#171312"/>
  <path d="M50 11 C48 4 55 3 56 8" fill="none" stroke="#171312" stroke-width="2.5" stroke-linecap="round"/>
  <ellipse cx="34.5" cy="53" rx="4.2" ry="2.2" fill="#EF4B2B" opacity=".2"/>
  <ellipse cx="65.5" cy="53" rx="4.2" ry="2.2" fill="#EF4B2B" opacity=".2"/>
  <path d="M35.5 35 Q40 32 45.5 35.2" fill="none" stroke="#2B1E18" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M54.5 35.2 Q60 32 64.5 35" fill="none" stroke="#2B1E18" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="41" cy="45.5" r="2" fill="#1C1712"/><circle cx="59" cy="45.5" r="2" fill="#1C1712"/>
  <circle cx="41.7" cy="44.8" r=".6" fill="#FFF8EC"/><circle cx="59.7" cy="44.8" r=".6" fill="#FFF8EC"/>
  <path d="M50 46 C48.5 49.5 49 51.5 51.5 52" fill="none" stroke="#C0926C" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M42.5 58 Q47 61.5 50 59.3 Q53 61.5 57.5 58" fill="none" stroke="#1C1712" stroke-width="2.2" stroke-linecap="round"/>
  <circle cx="41" cy="45.5" r="8.4" fill="#FBF6EC" fill-opacity=".24" stroke="#1C1712" stroke-width="2.4"/>
  <circle cx="59" cy="45.5" r="8.4" fill="#FBF6EC" fill-opacity=".24" stroke="#1C1712" stroke-width="2.4"/>
  <path d="M49.4 45 Q50 43.8 50.6 45" fill="none" stroke="#1C1712" stroke-width="2"/>
  <path d="M32.6 45 L28.5 43.5" fill="none" stroke="#1C1712" stroke-width="2" stroke-linecap="round"/>
  <path d="M67.4 45 L71.5 43.5" fill="none" stroke="#1C1712" stroke-width="2" stroke-linecap="round"/>
`);

const bea = wrap(`
  <rect x="42" y="62" width="16" height="22" rx="7" fill="#56301F"/>
  <path d="M5 104 C7 84 23 77 38 73 C42 82 58 82 62 73 C77 77 93 84 95 104 Z" fill="#FBF6EC"/>
  <path d="M14 104 L20 74 L27 72 L21 104 Z" fill="#1F7A75"/>
  <path d="M33 104 L36 69 L43 68 L39 104 Z" fill="#F6C84A"/>
  <path d="M50 104 L51 68 L58 68 L56 104 Z" fill="#1F7A75"/>
  <path d="M66 104 L68 72 L75 74 L72 104 Z" fill="#F6C84A"/>
  <path d="M81 104 L84 78 L91 82 L88 104 Z" fill="#1F7A75"/>
  <path d="M38 73 C42 82 58 82 62 73" fill="none" stroke="#1C1712" stroke-width="2" stroke-linecap="round"/>
  <circle cx="28" cy="46" r="4.6" fill="#6E422D"/><circle cx="72" cy="46" r="4.6" fill="#6E422D"/>
  <ellipse cx="50" cy="43" rx="20.5" ry="23" fill="#6E422D"/>
  <path d="M21 45 C18 18 36 6 50 6 C65 6 82 18 79 45 C72 39 62 35 50 35 C38 35 28 39 21 45 Z" fill="#C43D6B"/>
  <path d="M25 34 C34 20 64 16 75 32 C65 26 38 28 25 34 Z" fill="#1F7A75"/>
  <path d="M28 24 C37 12 59 10 71 22 C59 17 39 19 28 24 Z" fill="#F6C84A"/>
  <path d="M34 19 C42 13 54 12 62 16" fill="none" stroke="#1C1712" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>
  <path d="M32 31 C42 25 58 24 68 29" fill="none" stroke="#1C1712" stroke-width="1.6" stroke-linecap="round" opacity=".4"/>
  <circle cx="41" cy="23" r="1.8" fill="#FBF6EC"/><circle cx="55" cy="21" r="1.6" fill="#FBF6EC"/><circle cx="64" cy="27" r="1.5" fill="#FBF6EC"/>
  <circle cx="44" cy="30" r="1.5" fill="#F6C84A"/><circle cx="58" cy="29" r="1.4" fill="#F6C84A"/>
  <path d="M71 14 C82 6 91 14 87 25 C82 21 77 23 73 26 Z" fill="#1F7A75"/>
  <circle cx="78" cy="14" r="4.6" fill="#C43D6B" stroke="#1C1712" stroke-width="1.6"/>
  <ellipse cx="34.5" cy="53" rx="4.2" ry="2.2" fill="#EF4B2B" opacity=".26"/>
  <ellipse cx="65.5" cy="53" rx="4.2" ry="2.2" fill="#EF4B2B" opacity=".26"/>
  <path d="M34.5 37 Q40 33 46 36.3" fill="none" stroke="#1C1712" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M54 36.3 Q60 33 65.5 37" fill="none" stroke="#1C1712" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M36.5 45.2 Q41 41.4 45.5 44.4" fill="none" stroke="#1C1712" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M36 45.2 L32.8 42.8" fill="none" stroke="#1C1712" stroke-width="2" stroke-linecap="round"/>
  <path d="M54.5 44.4 Q59 41.4 63.5 45.2" fill="none" stroke="#1C1712" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M64 45.2 L67.2 42.8" fill="none" stroke="#1C1712" stroke-width="2" stroke-linecap="round"/>
  <circle cx="41" cy="46" r="2.2" fill="#1C1712"/><circle cx="59" cy="46" r="2.2" fill="#1C1712"/>
  <circle cx="41.8" cy="45.2" r=".7" fill="#FFF8EC"/><circle cx="59.8" cy="45.2" r=".7" fill="#FFF8EC"/>
  <path d="M50 46 C48 50 48.5 51.8 51.5 52.2" fill="none" stroke="#8C573B" stroke-width="1.9" stroke-linecap="round"/>
  <path d="M40.5 56.5 Q50 67.5 59.5 56.5 Z" fill="#7A2338"/>
  <path d="M42.8 57.5 Q50 62.6 57.2 57.5 Z" fill="#FFF8EC"/>
  <path d="M40.5 56.5 Q50 67.5 59.5 56.5" fill="none" stroke="#1C1712" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M47 62.2 Q50 63.4 53 62.2" fill="none" stroke="#C4566F" stroke-width="1.4" stroke-linecap="round"/>
  <circle cx="35" cy="57.5" r="1.2" fill="#1C1712"/>
  <circle cx="25" cy="58" r="5.5" fill="#F6C84A" stroke="#1C1712" stroke-width="1.8"/>
  <circle cx="25" cy="58" r="2" fill="#EF4B2B"/>
  <circle cx="75" cy="58" r="5.5" fill="#F6C84A" stroke="#1C1712" stroke-width="1.8"/>
  <circle cx="75" cy="58" r="2" fill="#EF4B2B"/>
`);

export const AVATAR_XML: Record<PersonId, string> = {
  you,
  maya,
  marcus,
  priya,
  theo,
  jonah,
  sofia,
  danny,
  bea,
};

export const PERSON_BG: Record<PersonId, string> = {
  you: '#2E6654',
  maya: '#F5C84B',
  marcus: '#A5C8E8',
  priya: '#F3A987',
  theo: '#A7C89F',
  jonah: '#E8B3C4',
  sofia: '#C7B4E6',
  danny: '#8FCBC1',
  bea: '#E96B45',
};
