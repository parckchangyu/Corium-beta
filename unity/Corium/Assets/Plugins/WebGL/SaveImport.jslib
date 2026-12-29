// 1.796 commander.js readProfiles/openLocalCommand/storeProfile and
// v17/rewards.js normalizeRewards300. Only the local, unnamed command is
// eligible. Never infer an account from a session, a draft or the last login.
mergeInto(LibraryManager.library, {
  CoriumReadLocal1796: function (destination, capacity) {
    try {
      if (!destination || capacity < 2 || typeof window === 'undefined' || window.top !== window.self) return 0;
      var source = window.localStorage.getItem('beta_corium_profiles_v15');
      if (!source || source.length > 5242880) return 0;
      var db = JSON.parse(source);
      function object(v) { return v && typeof v === 'object' && !Array.isArray(v); }
      function own(v,k) { return object(v) && Object.prototype.hasOwnProperty.call(v,k) ? v[k] : null; }
      var data = own(own(db, ':field-command'), 'data');
      var team = own(data,'faction'), level = own(data,'stage'), deck = own(data,'deck');
      var book = own(data,'rewardBook'), first = own(book,'first');
      var teams = ['union','black_comet','astra','monarch'];
      var teamId = teams.indexOf(team);
      if (teamId < 0 || !Number.isInteger(level) || level < 1 || level > 20 ||
          !Array.isArray(deck) || deck.length !== 5 || own(data,'master') === true ||
          own(book,'version') !== 2 || !object(first)) return 0;
      for (var j=0; j<deck.length; j++) {
        var unit = deck[j];
        if (typeof unit !== 'string' || unit.length !== 3 || unit[0] !== 'UBAM'[teamId] ||
            !/^[UBAM](0[1-9]|1[0-9]|20)$/.test(unit) || deck.indexOf(unit) !== j) return 0;
      }
      var cleared = [];
      // Each district opens independently. A later clear without an earlier
      // clear in that same district is discarded, as in the source game.
      for (var f=0; f<teams.length; f++) {
        var open = true;
        for (var n=1; n<=20; n++) {
          if (n%5 === 1) open = true;
          var status = own(first,'s1/'+teams[f]+'/'+n);
          open = open && (status === 'paid' || status === 'legacy');
          if (open) cleared.push(20*f+n);
        }
      }
      // Only these four fields cross the WebAssembly boundary. This JSON
      // consists entirely of validated ASCII identifiers and integers.
      var text = JSON.stringify({team:teamId,stage:level,deck:deck,cleared:cleared});
      if (text.length >= capacity) return 0;
      stringToUTF8(text,destination,capacity);
      return text.length;
    } catch (ignore) { return 0; }
  },
  CoriumConfirmLocal1796: function (team,stage,cleared) {
    try {
      var names=['연합군','블랙코멧','아스트라','모나크'];
      return window.confirm('이 브라우저의 기존 로컬 지휘소 기록을 가져올까요?\n\n'+
        names[team]+' · '+stage+'번 전장 · 세력별 승리 기록 총 '+cleared+'개\n\n'+
        '선택 세력과 편성 5기, 현재 전장, 완료한 전장만 이 기기의 Unity 캠페인에 복사합니다. 기존 기록과 온라인 계정은 그대로 유지됩니다.\n\n'+
        '취소하면 새 캠페인으로 시작합니다.') ? 1 : 0;
    } catch (ignore) { return 0; }
  }
});
