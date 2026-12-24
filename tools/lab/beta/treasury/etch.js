// Gilt inlays follow the existing 448 px fronts. The source token, printed
// portrait and promotion pin stay independent. No ids shared between SVGs.
const vaultEtch=(()=>{
  const paths={
    union:[
      'M114 177V131L154 91M195 91H291L334 133V177M334 271V352L292 394H262M187 394H155L114 352V271',
      'M111 199l9 7 9-7m-18 19 9 7 9-7m-18 19 9 7 9-7M319 199l9 7 9-7m-18 19 9 7 9-7m-18 19 9 7 9-7M196 389l28 10 28-10'
    ],
    black_comet:[
      'M224 39a185 185 0 1 1 0 370 185 185 0 1 1 0-370M224 80a144 144 0 1 1 0 288 144 144 0 1 1 0-288',
      'M224 56a168 168 0 1 1 0 336 168 168 0 1 1 0-336'
    ],
    astra:[
      'M218 360Q214 316 146 309Q64 299 52 222M219 363Q221 316 291 303Q382 283 392 218M79 202Q85 146 161 104L231 36L308 106Q364 139 367 211',
      'M99 294L67 258M124 303L88 245M174 315L114 287L74 282M332 289L389 250M309 297L353 244M262 315L299 281L351 278M225 75L230 38'
    ],
    monarch:[
      'M224 29Q276 60 391 75L383 219Q379 330 224 417Q69 330 65 219L57 75Q172 60 224 29Z',
      'M98 109l13 22-11 28 15 23-10 28 16 23-8 25 19 24M350 109l-13 22 11 28-15 23 10 28-16 23 8 25-19 24M224 354l14 21-14 19-14-19Z'
    ]
  };
  return faction=>{
    const pair=paths[faction];
    if(!pair)return '';
    const [rim,accent]=pair;
    const dash=faction==='black_comet'?'stroke-dasharray="5 5 16 12"':'';
    return `<svg class="vaultEtch" viewBox="0 0 448 448" aria-hidden="true" fill="none" stroke-linejoin="round">
      <path d="${rim}" stroke="#55341a" stroke-width="13"/>
      <path d="${rim}" stroke="#efad50" stroke-width="9"/>
      <path d="${rim}" stroke="#fff6c6" stroke-width="4" transform="translate(-1 -2)"/>
      <path d="${accent}" stroke="#62300c" stroke-width="11" ${dash}/>
      <path d="${accent}" stroke="#ffe299" stroke-width="7" ${dash}/>
    </svg>`;
  };
})();
