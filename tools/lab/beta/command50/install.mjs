// Change only the live command window. Both the HUD and manual read
// CFG.command. The quick-ready path still resolves every 50 ms of mining.
export async function installCommand50(patch,one){
  const clock=s=>one(s,'command:40,action:15,actionSafety:60','command:50,action:15,actionSafety:60');
  await patch('territos/battle-v15.js',clock);
  await patch('campaign-study.js',s=>{
    // Let the packaged match supply its real opening budget on both sides.
    s=one(clock(s),'openingFunds:[300,300],','');
    s=one(s,'const requested=options.commandSeconds??40;', 'const requested=options.commandSeconds??CFG.command;');
    s=one(s,'requested<4||requested>40','requested<4||requested>CFG.command');
    s=one(s,'Math.min(CFG.command??30,requested)','Math.min(CFG.command,requested)');
    s=one(s,'(CFG.command??30)-commandSeconds','CFG.command-commandSeconds');
    return one(s,'commandSeconds:40,maxSeconds:4550,',
      'commandSeconds:CFG.command,maxSeconds:(CFG.command+CFG.actionSafety)*CFG.roundLimit+50,');
  });
  await patch('beta-portal.js',s=>one(s,"text:'실전에서는 40초 동안 명령을 정해요",
    "text:'실전에서는 '+CFG.command+'초 동안 명령을 정해요"));
  await patch('three-build.json',s=>one(s,'40s command settled in fixed steps immediately after both ready',
    '50s command settled in fixed steps after both ready'));
}
