// The large stroke encodes the effect, the secondary mark the footprint.
for(const {rule:s} of SeasonActives.entries.values()){
  if(!s.owner)continue;
  const form={
    self:'M7 8a5 5 0 1 0 10 0a5 5 0 1 0-10 0',
    guard:'M3 9V4l9-2 9 2v5',squad:'M2 7V2h5m10 0h5v5M2 17v5h5m10 0h5v-5',
    patient:'M10 4h4m-2-2v4',duo:'M3 5h4M5 3v4m12-2h4m-2-2v4',lead:'M3 8l4-5 4 5',battery:'M18 2l-3 4h5l-3 4',
    pair:'M2 16l5 5m-5-9 9 9',single:'M2 7V2h5m10 20h5v-5',weak:'M2 5l3 4 3-4',charged:'M2 8l4-6 1 5 3-3',
    sweep:'M3 16Q12 26 21 16',cone:'M2 8l10-6 10 6',far:'M14 2h8v8m-5-3 5-5',
    line:'M2 20L20 2',blast:'M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5',
    chain:'M2 17l4 4 4-4 4 4 6-6',rim:'M2 8Q12-4 22 8',cargo:'M2 4l4-2 4 2-4 3z',convoy:'M2 15l4 3v4l-4-3zm5 3 4-3v4l-4 3z'
  }[s.shape];
  const frame={U:'M4 22h6',B:'M3 22l3-3 3 3',A:'M2 22q1-5 7-4-2 5-7 4',M:'M3 18l3 4 3-4'}[s.owner[0]];
  const inner=s.actions.includes('join')?'M15 3h6m-3 3 3-3-3-2':s.actions.includes('finish')?'M18 3l4 5m0-5-4 5':s.actions.includes('spin')?'M16 15q7-1 5 6':s.actions.includes('strip')?'M17 2l-4 4':s.actions.includes('retreat')?'M3 9l3-3m-3 3 3 3':
    s.actions.includes('bind')?'M17 18h5m-5 3h5':s.actions.includes('clean')?'M20 15v6m-3-3h6':
    s.actions.some(a=>/^k\d/.test(a))?'M16 18l4-3-2 5 4-2':'';
  symbols[s.icon]='<g transform="translate(3 3) scale(.75)">'+symbols[s.baseIcon]+'</g><path d="'+form+frame+inner+'"/>';
}
