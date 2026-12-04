# CORIUM 0.12 implementation contract

Current authorized request: minimum action15seconds; Ready button to end command early only when BOTH sides ready; replace permanently docked bottom UI with contextual popups; left empty captain/commander slot opens deployment dogtags; tag-back/flip button must dismiss cleanly; carrier opens own popup; captain opens portrait+all7BASEstats, not just current HP. Add main menu left navigation Play/Deck/Shop/Settings. Owned collection and chosen8captains; separate persistent recruitment credits earned for victory; unit draws; test Master mode gated by PIN0328 giving unlimited recruitment credits, never Corium. Reduce match deck10→8, initial EXACTLY2tags (no start bonus draw), one per subsequentround, handmax3. Replace one-tag reroll with whole-hand shuffle returning all held tags to deck then redrawsamecount. No new factions/units this turn; retain existing10catalog and art/sound/guard logic.

Source opened/synchronized using Sites helper; existing owner-private project unchanged. Parent publishes. All files at /workspace/sites/corium-rebuild. Explicit continuing user model preference GPT-6.2 Astra. Agents no Sites/browser/commits.

## Ownership
- engine_v12: dist/engine.js,dist/config.js, tests/rules.test.mjs,tests/simulation.test.mjs,tests/guard.test.mjs only narrowly needed assertion/config changes; new tests/readiness-deck.test.mjs. No app/CSS/profile/lobby.
- profile_v12: dist/profile.js,tests/profile.test.mjs. No other productionfiles.
- lobby_ui_v12: dist/lobby.js(new),dist/index.html,dist/styles.css. Mainmenu/deck/shop/settings interactions; popup shell styling + HTML. No app/engine/profile/renderer.
- root: dist/app.js,dist/commands.js ifneeded, docs/package, integrations, browserQA, publish. Preserve currentrenderer/art.

## Engine API / semantics
- CONFIG deckSize8, initialHand2,handLimit3,actionMinSeconds15; retain max3deployed. Whole-hand shuffle cost50Corium (existing rerollCost for one whole shuffle), no newrealmoney; UIstatescost. Same tags CAN reappear naturally; no rigging. Can't shuffle emptyhand or nootherundeployeddeck; nochargeonfailure. Never shuffles fieldunits,dead,reserveddeploys or withdrawal placeholders.
- Game({decks:[ownIds,enemyIds], ...oldOptions}); each supplieddeck exactly8unique knownids. If omitted use deterministic valid8. Store player.roster:[ids] for inventory. Prefer player0 defaultfirst8, enemyshuffled8; tests may override deckSize to isolatelegacyfixtures but currentproduction tests verify8 exactly.
- start(): initializes2held, NO extra_draw at start. _endAction draws1 at latercommand respecting handoccupancy reservations. player.shuffled countoptional.
- `shuffleHand(team)` returns{ok,reason}. Atomic budget check with reservedmoney, holds count, puts oldhand with deck, deterministicshuffle,drawsamecount, one cost. Old reroll canbe removed iftests updated to newrule, root won't call it.
- `player.ready:boolean`; `setReady(team,value=true)` returns{ok,reason}. Togglesonlyunpausedcommand. BOTHready causesnexttick beginAction AFTER troopprocess/wincheck (keepdeposit-before-spend). One ready doesn'tskip, 30secondsstilldeadline. Resetbothready onnewcommand.
- Readylocks own editable commands. _command(team) must distinguish globalphase vs teamready; allmutations includingcancel,deploy,mine,shuffle,upgrade(commandonly) honorlock. setReady(false) canunlockbeforetransition. Action upgradesstillallowed. canDeploy/canWithdraw/UIread methodsrespectlock. Users caninspectpopupswhilelocked.
- AI plans publicinformation then declaresready (e.g.1.2seconds aftercommandstart); ifready it stopsrewritingcommands. Newcaptains/death shouldn't leakopponenthiddenorders. AIreadyobservable and no forcedwait30sec ifhumanready.
- Tests update oldsupersededrules explicitly; keep resource/inventory/guard/collision invariants. Account selected8, notcatalog10. Sixfullmatch simulations shouldstillfinish. New meaningfulcases both/one/no ready, reset/cancel/commandlock, exact2initial then3,8selectionvalidation, fullhandshuffle conservation/reservations/cost/determinism.

## Profile API definitive (DOM-free)
`import {ProfileStore,META} from './profile.js'`
`META={deckSize:8,startingCredits:300,drawCost:100,duplicateRefund:40,winReward:150,currencyName:'보급 크레딧'}` testtuning, not Corium.
`new ProfileStore({storage,random}={})` defaults safe globalThis.localStorage fallback,Math.random; storage keycorium-profile-v1. `.state`={version:1,credits:300,owned:[first8captainIds],deck:[same8],wins:0,claimedMatches:[]}.
`.snapshot()` returnsdeepcopy; `.master`runtimebool initiallyfalse everyload; `.storageError`boolean.
`.setDeck(ids)` {ok,reason}: exact8uniqueownedknown, atomic, persistonvalid.
`.draw()` {ok,reason,captainId,duplicate,cost,refund,master}: uniformeach10existingcatalog; standardcharge100 +40refundonduplicate; newunitaddsowned once. Master mode givesunlimiteddraws without debiting or inflating savedfinitecredits; newlyunlockedunits canpersist. UIexplainall10equal10%, duplicate40credits. No realmoney.
`.unlockMaster(pin)` {ok,reason}: only'0328' enablesruntime master; `.disableMaster()` turns off,no changefinitecredits. PINformmask. It's a local testingfeature, no claimserversecurity. Do notshowPINinUIorlog it.
`.claimVictory(matchId)` {ok,awarded,amount}: stringuniqueid, gives150credits andwins++once perid, persist. Parentcallonlywinner===0, notdraw/loss/abandon. Duplicatecalls/reloadingprofile don'tpayagain.
- Sanitizecorrupt storage,unknownIDs,duplicates,invalidfinitebalances and invaliddeck. Ensure enoughstarterowned8. Avoid lostdata/resetduequota; exposeflag storageError. Don'tpersistmasterflag/PIN. Testscoverduplicates/unlocks,budget,masteron/off,validation,rewardidempotence,corruptstorage.

## Lobby UI module API
`new Lobby({root,profile,portrait,onPlay,onSoundChange,getSoundEnabled,onClick})`
rootHTMLElement #lobby-root, profileProfileStore instance,portrait(id,team=0) currentdataURLexport.
`.isOpen`bool, `.show(screen='home')`, `.hide()`, `.render()`.
onPlay(deckIds) onlywith8validownedunique callsroot to startnewmatch (no extrapermissionmodal); onSoundChange(bool) and getSoundEnabled() bridgesound; onClick(kind='click') forUIaudio. Root handlesAudioContextunlock inactualusergesture beforestart.
- AlllobbyclicksdelegatedWITHINroot, distinctdata-lobby actionsneverdata-do so existingappglobalactionhandlerdoesn'tcollide.
- Leftnav game start/deck building/shop/settings, heroCORIUM branding, readablehint8captains/2opening/3hand. Ownoriginalart viaexistingportrait andstagecanvasbackground, optionalCSSportraits montage. Mainmenu visuallypremium, charcoalmetal/cyan/brass,Pretendard,full16:9frame. No externalassets/deps.
- Deckscreencollection10 cards showingownedvslocked,8selectedslots/count. Editingdraft allowsremove/add, saveonly8validowned; explicit '편성 저장' button. Startusespersistedvaliddeck; keepdraftvisiblyseparate. Clickinglockedunitshowsgettingitfromshop; don'tsilentlyunlock. Unitdetailportrait+all7base stats, cleanplainlabels.
- Shopdrawwithpersistentbudgetor∞whenmaster, clear100cost/10%each/duplicate40, animatedresult,new/duplicatefeedback, updatesbalance/collection. Preventdoubleinvokeononeclick/drawanim; noautoloop.
- SettingsmasterONviaPINformtypepassword (no embedded0328display),wrongpininlineerror,OFFimmediate; note testsetting. Soundtogglebridged. Ifstoragefails show smallrelevantnotice. Returnmainnavigation clear. Hide battleHUD frommainmenu via rootapplied .is-lobby class.

## Battle UI HTML/CSS bridge
- Preserve existing coreDOMIDs! Root reuses .context-panel and #context-content, #panel-title,#panel-summary,#panel-kicker,#deselect-button; change footer to section ifdesired, default hidden, witharia dialog(nonmodal), explicit close #deselect-button labeled'닫기'. It's floatingpopup/rightpane, NOTfixedbottomstrip. No backdrop blockingboard; no pause when inspectingbattlepopups.
- #lobby-root siblinginside#game-shell; root excludesit whenmakingbattlemodalinert. #modal-shade retainedoldpause/help/result dialogs. Distinctheadmenu button #home-button (rootreturnlobbyhandler). #ready-button and #ready-status visiblecompactbesidetimer; rootownsstate/wiring. Sound/settings/pauseIDs stay.
- Root ui.panel=null|'hand'|'captain'|'carrier'; initiallynone inbattle. Emptyrosterslot openshand; selectedcaptain/carrier opensrespectivepanel. Clicktagfrontarmsdeployment andCLOSESpaneltoexposeboard; keepselectedtaganddeployId/pendingghost; tapinfoonlyflipsexistingtag. Closingpanel clearsflippedTag andleavesnoorphaninfooverlay/button, cleanesc outsidepanel. Deployreservationscanbecancelledbyreopenhand.
- Fullcaptainpopup portrait + baseHP,ATK,DEF%,RNG,MOV,SPD,COST chart. CurrentHPbarstaysonfield/roster, baseHPtableusestaticc.hpnotu.hp. Commandbuttonsbelow range/guard/withdraw/hold/cancel. Enemyinspecttablepubliconly. Battlepopuppositionright(desktop~340px,phone~280–320px) allowingboardtargetstobevisible; root maydismissaftercommandortoggle targeting. Readable14pxdesktop/12pxsmalltargetlabels; scrollingwithinboundedheight forphone; nooverflow.
- Handpopuptagmax3 aslargepremiumtags,flipbuttonactualtogglewithuniqueevent; reserve/cancelcontrols. Carrierpopuptabsmining/upgrades. Readybuttoncanbeoutsidepopupalwaysaccessible, countdownstilltop.
- RootfitInsets removesbottomdockreservation completely (mapusesfreedarea); camera insetright adjustonlyifneeded,butdon'tjumpcameraonopeningpopupunlessactualsizechange. Usercanpan/zoombehindpopup. root.pointer adaptersmusttreatpopup/lobbyasUIneverclickthrough. ClosingwhileheldusescancelInput.

## Verification / publish
Root runsalltests, managedpreviewCUAonly, mainmenu→decksave→shopdraw→masterwrong/correct/off→play2tags→handpopupdismissflip→deployment→readyearlyaction15→stats/carrierpopups, mobile667x375/844x475. No actual phoneaudio/networkmultiplayerclaims. Root documentslocalbrowserpersistencelimits andtestprices, nofactionsadded. PublishsameprivateURL afterconcretechecks.
