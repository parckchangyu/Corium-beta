import {readFile} from 'node:fs/promises';

// The existing reward ledger is part of the portable profile on both ends.
// Install after the simulation worker is assembled. No lesson runs inside LAB.
export async function installOnboarding(patch,one){
  const local=name=>readFile(new URL(name,import.meta.url),'utf8');
  const [ledger,profile,guides,css]=await Promise.all(
    ['ledger.js','profile.js','guides.js','guides.css'].map(local));
  await patch('territos/v17/rewards.js',s=>ledger+'\n'+one(s,
    '    if(old.version===version){',
    '    if(old.training)b.training=TrainingLedger.clean(old.training);\n    if(old.version===version){'));
  await patch('territos/v17/shell.js',s=>one(s,
    '  if(changing)Feedback.enter(pane,',
    '  globalThis.TrainingProfile?.screen();\n  if(changing)Feedback.enter(pane,'));
  await patch('territos/v17/expedition.js',s=>one(s,
    '      }else elites();\n    }\n    if(up)up.onclick=',
    '      }else elites();\n      if(ok)globalThis.TrainingProfile?.growth(action,u);\n    }\n    if(up)up.onclick='));
  await patch('beta-portal.js',s=>s+'\n;'+profile+'\n;'+guides);
  await patch('beta-portal.css',s=>s+'\n'+css);
}
