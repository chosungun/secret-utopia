// === Main game state & action handlers ===

const { useState, useEffect, useRef, useMemo, useCallback } = React;

// c방식 — 동적 반반 분할 재셔플 (최대 6섹션)
// clone:0 = 원본 → 앞 섹션, clone:1/2 = 복제 → 뒤 섹션, orphans 균등 분배
// 비극 < 2장이면 단순 셔플 fallback
function reshuffleWithStratification(discard, shuffleFn) {
  const tragedies  = discard.filter(c => c.type === 'tragedy');
  const placeCards = discard.filter(c => c.type === 'place');

  if (tragedies.length < 2) return shuffleFn([...discard]);

  // clone 정규화: false→0, true→1, 숫자→숫자 (하위호환)
  const normClone = (c) => c.clone === false ? 0 : c.clone === true ? 1 : (c.clone ?? 0);

  // 각 placeId별로 원본(clone:0)/복제(clone:1,2) 존재 여부 파악
  const byId = {};
  placeCards.forEach(c => {
    if (!byId[c.placeId]) byId[c.placeId] = { orig: null, clone: null };
    if (normClone(c) === 0) byId[c.placeId].orig  = c;
    else                    byId[c.placeId].clone = c;
  });

  const paired_originals = [];
  const paired_replicas  = [];
  const orphans          = [];
  placeCards.forEach(c => {
    const pair = byId[c.placeId];
    if (pair.orig && pair.clone) {
      (normClone(c) === 0 ? paired_originals : paired_replicas).push(c);
    } else {
      orphans.push(c);
    }
  });

  const N          = tragedies.length;
  const frontCount = Math.floor(N / 2);
  const backCount  = N - frontCount;
  const sections   = [];

  // 앞 섹션: paired_originals 균등 분할
  for (let i = 0; i < frontCount; i++) {
    const s = Math.floor(i * paired_originals.length / frontCount);
    const e = Math.floor((i + 1) * paired_originals.length / frontCount);
    sections.push(paired_originals.slice(s, e));
  }
  // 뒤 섹션: paired_replicas 균등 분할
  for (let i = 0; i < backCount; i++) {
    const s = Math.floor(i * paired_replicas.length / backCount);
    const e = Math.floor((i + 1) * paired_replicas.length / backCount);
    sections.push(paired_replicas.slice(s, e));
  }
  // orphans 균등 분배
  orphans.forEach((card, idx) => sections[idx % N].push(card));

  // 각 섹션에 비극 1장 넣고 내부 셔플 후 순서대로 쌓기
  const out = [];
  sections.forEach((sec, i) => out.push(...shuffleFn([...sec, tragedies[i]])));
  return out;
}

// 딜링 직전 슬라이딩 윈도우 — 같은 명소의 원본+복제 충돌 방지
function applySlideWindow(deck, discard, count) {
  if (deck.length <= count) return;
  let attempts = 0;
  while (attempts < 30) {
    let swapIdx = -1;
    const win = deck.slice(0, count);
    outer: for (let i = 0; i < win.length; i++) {
      if (win[i].type !== 'place') continue;
      for (let j = i + 1; j < win.length; j++) {
        if (win[j].type !== 'place') continue;
        if (win[i].placeId === win[j].placeId) {
          // 폐기더미에 짝이 있는 쪽을 우선 밀어냄
          const iPairInDiscard = discard.some(c => c.type === 'place' && c.placeId === win[i].placeId);
          swapIdx = iPairInDiscard ? i : j;
          break outer;
        }
      }
    }
    if (swapIdx < 0) break;
    const tail = deck.length - count;
    const swapTarget = count + Math.floor(Math.random() * tail);
    const [card] = deck.splice(swapIdx, 1);
    deck.splice(swapTarget, 0, card);
    attempts++;
  }
}

function makeInitial() {
  const G = window.GAME;
  const placeState = {};
  G.PLACES.forEach(p => placeState[p.id] = { hope:0, dis:0, preserved:false, protectRounds:0 });
  const keepers = {};
  // v2: 의지 게이지 폐기 — pos만 유지
  G.KEEPERS.forEach(k => keepers[k.id] = { pos: k.startPos || 'seoullo' });
  return {
    phase:'menu', // menu | howto | setup | playing | result
    round:1,
    ap:4,
    apMax:4,
    resign:0,
    trialPerRound:1,           // R1~3=1, R4~7=2, R8~11=3, R12~15=4, R16~20=5 (자정 이벤트로 증가)
    resignThresholdHit:false,
    boardTint:'neutral',       // 'neutral' | 'resign5' | 'resign9' — 체념 단계별 보드 표현 (v2: 체념7 트리거 폐기)
    selectedKeepers:[],
    activeKeeperId:null,
    places:placeState,
    keepers,
    wishDecks:G.buildWishDecks(),
    wishDiscard:{},
    testDeck:G.buildTestDeck(),
    testDiscard:[],
    trialDeck:G.buildTrialDeck(),
    trialDiscard:[],
    log:[],
    modal:null, // {type, data}
    result:null,
    // ===== run telemetry (결과 화면용) =====
    startedAt:null,        // ms epoch — set on startGame()
    maxResign:0,           // 피크 체념
    despairAppearances:0,  // 명소가 dis>=4 상태로 전이한 누적 횟수
    placeWasDespair:{},    // {pid: bool} 전 프레임 절망 상태 캡쳐
    preserveLog:[],        // [{round, pid}] 보존 이벤트 기록
    despairLog:[],         // [{round, pid}] 절망 상태 진입 기록
    peek:null, // {cards:[...]} preview info
    intent:null, // 'preserve' | 'hope' | null — UI mode for centre click
    navSource:null, // 항해사 재주 2단계: 실망 출발 명소
  };
}

function reducer(s, action) {
  switch(action.type){
    default: return s;
  }
}

function App() {
  const [s, setS] = useState(makeInitial);
  const sRef = useRef(s);
  useEffect(()=>{ sRef.current = s; }, [s]);

  const G = window.GAME;
  const U = window.UI;

  // ============ helpers ============
  const update = (fn) => setS(prev => {
    const next = structuredClone(prev);
    fn(next);
    // ===== telemetry: maxResign, despair appearances, preserve events =====
    if (next.startedAt) {
      const G2 = window.GAME;
      next.maxResign = Math.max(next.maxResign || 0, next.resign || 0);
      next.despairAppearances = next.despairAppearances || 0;
      next.placeWasDespair = next.placeWasDespair || {};
      next.preserveLog = next.preserveLog || [];
      next.despairLog = next.despairLog || [];
      const prevPreserved = new Set(
        G2.PLACES.filter(p => prev.places[p.id] && prev.places[p.id].preserved).map(p => p.id)
      );
      G2.PLACES.forEach(p => {
        const ps = next.places[p.id];
        // 절망 출현 (dis>=4) 전이 집계
        const wasDespair = !!next.placeWasDespair[p.id];
        const isDespair = ps.dis >= 4 && !ps.preserved;
        if (isDespair && !wasDespair) {
          const already = next.despairLog.some(e => e.pid === p.id && e.round === next.round);
          if (!already) {
            next.despairAppearances += 1;
            next.despairLog.push({ round: next.round, pid: p.id });
          }
        }
        next.placeWasDespair[p.id] = isDespair;
        // 보존 전이
        if (ps.preserved && !prevPreserved.has(p.id)) {
          const already = next.preserveLog.some(e => e.pid === p.id);
          if (!already) next.preserveLog.push({ round: next.round, pid: p.id });
        }
      });
    }
    return next;
  });

  const logIt = (next, text, kind) => {
    next.log.unshift({ r: next.round, text, kind });
    if (next.log.length > 80) next.log.pop();
  };

  // ============ START / RESTART ============
  const merchantPeek = (n) => {
    if (n.trialDeck.length > 0) {
      const upcoming = n.trialDeck.slice(0, n.trialPerRound);
      if (upcoming.some(c => c.type === 'tragedy')) {
        n.trialDiscard = G.shuffle(n.trialDiscard);
      }
      n.peek = { trial: upcoming };
    } else {
      n.peek = null;
    }
  };

  const startGame = (picks) => {
    update(n => {
      n.selectedKeepers = picks;
      n.activeKeeperId = picks[0];
      n.phase = 'playing';
      n.startedAt = Date.now();
      logIt(n, `오늘 밤, ${picks.map(id => G.KEEPERS.find(k=>k.id===id).short).join(' · ')} 가 도시로.`);
      merchantPeek(n);
    });
  };

  const restart = () => setS(makeInitial());

  // ============ KEEPER SELECT ============
  const onKeeperClick = (kid) => {
    const st = sRef.current;
    // 이미 활성 보존가의 토큰을 다시 클릭 = 명소 메뉴 열기
    if (kid === st.activeKeeperId) {
      const pos = st.keepers[kid].pos;
      if (!G.isRegular(pos) && !st.modal) {
        update(n => { n.modal = { type:'place-menu', pid: pos }; });
      }
      return;
    }
    update(n => { n.activeKeeperId = kid; });
  };

  // ============ PLACE CLICK ============
  const onPlaceClick = (pid) => {
    const st = sRef.current;
    const kid = st.activeKeeperId;
    if (!kid) return;
    const k = st.keepers[kid];
    const here = k.pos;

    // ability-targeted modes — must come BEFORE the modal block check
    // (because targeting itself opens an ability-prompt modal)
    if (st.intent && st.intent.startsWith('ability:')) {
      const which = st.intent.split(':')[1];
      handleAbilityTarget(which, pid);
      return;
    }

    // preserve target mode — 보존 시도 (원격) 선택 모드
    if (st.intent === 'preserve') {
      const ps = st.places[pid];
      if (!ps || ps.preserved || ps.hope < 2) return;
      tryPreserveNow(pid, true);
      return;
    }

    // any other modal blocks clicks
    if (st.modal) return;

    // intent is active — don't fall through to move/menu
    if (st.intent) return;

    if (pid === here) {
      // current node
      if (G.isRegular(pid)) return; // no menu on regular tile
      openPlaceMenu(pid);
    } else {
      // 항해사 습관: 일반칸 무시 직접 이동 (ADJ), 그 외엔 MOVE_ADJ
      const navDirect = kid === 'navigator' && !G.isRegular(here);
      const adj = navDirect ? G.ADJ[here] : G.MOVE_ADJ[here];
      if (adj && adj.has(pid)) {
        moveKeeper(kid, pid);
      }
    }
  };

  const openPlaceMenu = (pid) => {
    update(n => {
      n.modal = { type:'place-menu', pid };
    });
  };

  // ============ MOVE ============
  const moveKeeper = (kid, pid) => {
    if (sRef.current.ap < 1) return;
    update(n => {
      if (n.ap < 1) return;
      n.ap -= 1;
      n.keepers[kid].pos = pid;
      const k = G.KEEPERS.find(x=>x.id===kid);

      // regular tile — quiet pass-through
      if (G.isRegular(pid)) {
        logIt(n, `${k.short} → 일반칸 (제 하는 걸음)`);
        return;
      }

      const p = G.PLACES.find(x=>x.id===pid);
      logIt(n, `${k.short} → ${p.name}`);

      const ps = n.places[pid];
      // v2: 의지 게이지 폐기 — 절망 명소 진입은 체념 +2 페널티만 남김
      if (ps.dis >= 4 && !ps.preserved) {
        n.resign = Math.min(10, n.resign + 2);
        logIt(n, `${k.short} 절망 명소 진입 · 체념 +2`, 'warn');
      }
    });
    // wish only if landed on a real place
    if (!G.isRegular(pid)) {
      setTimeout(() => triggerWishCard(pid), 280);
    }
  };

  // v2: 의지 게이지 폐기 — checkWill 함수 제거됨 (no-op)
  const checkWill = () => {};

  // ============ WISH CARD ============
  const triggerWishCard = (pid) => {
    const st = sRef.current;
    const deck = st.wishDecks[pid];
    if (!deck || deck.length === 0) return;
    update(n => {
      const card = n.wishDecks[pid].shift();
      n.modal = { type:'wish', pid, card };
    });
  };

  const resolveWish = (choice) => {
    const st = sRef.current;
    const { pid, card } = st.modal;
    const kid = st.activeKeeperId;
    update(n => {
      const k = G.KEEPERS.find(x=>x.id===kid);
      const p = G.PLACES.find(x=>x.id===pid);
      const ps = n.places[pid];
      // record discard
      (n.wishDiscard[pid] = n.wishDiscard[pid] || []).push(card);

      if (card.type === 'reward') {
        if (card.effect === 'hope_here') {
          ps.hope += card.amt;
          logIt(n, `[${p.name}] 보상 — 희망 +${card.amt}`, 'good');
        } else if (card.effect === 'resign_down') {
          n.resign = Math.max(0, n.resign - card.amt);
          logIt(n, `[${p.name}] 보상 — 체념 −${card.amt}`, 'good');
        }
      } else if (card.type === 'threat') {
        if (card.effect === 'dis_here') {
          let rem = card.amt;
          while (rem > 0 && ps.hope > 0) { ps.hope -= 1; rem -= 1; }
          const absorbed = card.amt - rem;
          if (rem > 0) ps.dis += rem;
          const desc = absorbed > 0 && rem > 0 ? `희망 ${absorbed} 흡수 · 실망 +${rem}` : absorbed > 0 ? `희망 ${absorbed} 흡수 (실망 무효)` : `실망 +${rem}`;
          logIt(n, `[${p.name}] 위협 — ${desc}`, rem > 0 ? 'warn' : 'good');
        } else if (card.effect === 'will_down') {
          // v2: 의지 게이지 폐기 — 위협 카드는 체념 +1 로 대체
          n.resign = Math.min(10, n.resign + 1);
          logIt(n, `[${p.name}] 위협 — 체념 +1`, 'warn');
        }
      } else if (card.type === 'scout') {
        logIt(n, `[${p.name}] 무효`, 'info');
      } else if (card.type === 'test') {
        // branching: 시험 vs 우회
        if (choice === 'bypass') {
          let rem = card.bypass.dis;
          while (rem > 0 && ps.hope > 0) { ps.hope -= 1; rem -= 1; }
          const absorbed = card.bypass.dis - rem;
          if (rem > 0) ps.dis += rem;
          const desc = absorbed > 0 && rem > 0 ? `희망 ${absorbed} 흡수 · 실망 +${rem}` : absorbed > 0 ? `희망 ${absorbed} 흡수 (실망 무효)` : `실망 +${rem}`;
          logIt(n, `[${p.name}] 우회 — ${desc}`, rem > 0 ? 'warn' : 'good');
        } else {
          // 시험: draw test card + add ability stat
          const testV = drawTest(n);
          const abil = k.stats[CORE_KEY_OF(card.testCore)];
          const total = abil + testV;
          const ok = total >= card.testDC;
          const resignDown = card.reward.resignDown || 0;
          logIt(n, `[${p.name}] 시험 — ${card.testCore} ${abil} ${testV>=0?'+':''}${testV} vs ${card.testDC} → ${ok?'성공':'실패'}`, ok?'good':'warn');
          if (ok) {
            ps.hope += card.reward.hope;
            // v2: 일부 시험형 소원 카드는 성공 시 체념 -1 추가
            if (resignDown > 0) {
              n.resign = Math.max(0, n.resign - resignDown);
              logIt(n, `[${p.name}] 시험 성공 — 체념 −${resignDown}`, 'good');
            }
          } else {
            let rem = card.penalty.dis;
            while (rem > 0 && ps.hope > 0) { ps.hope -= 1; rem -= 1; }
            if (rem > 0) ps.dis += rem;
          }
          // store test result for modal animation
          n.modal = { ...n.modal, testResult: { value: testV, total, ok, abil, dc:card.testDC, core:card.testCore, resignDown } };
          checkResignTriggers(n);
          checkLoseStates(n);
          return;
        }
      }
      n.modal = null;
      checkResignTriggers(n);
      checkLoseStates(n);
    });
  };

  const closeWish = () => update(n => { n.modal = null; });

  // ============ MINIGAME (꿈) ============
  // 시험형 카드 → 미니게임 진입. 결과 보정값이 시험카드 값을 대체한다.
  const startMinigame = () => update(n => {
    const { pid, card } = n.modal;
    const kid = n.activeKeeperId;
    const k = G.KEEPERS.find(x=>x.id===kid);
    const abil = k.stats[G.CORE_KEY[card.testCore]];
    n.modal = { type:'minigame', pid, card, core:card.testCore, abil, dc:card.testDC, resign:n.resign };
  });

  // 미니게임 종료 — 게임 결과(band)만으로 판정 (능력치 합산 폐기)
  // 밴드 → 희망 보정:  매우잘함(+1) 희망+2 · 보통(0) +1 · 아쉬움(−1) 0 · 실패(−2) −1
  const applyMinigameResult = (bonus) => update(n => {
    const { pid, card } = n.modal;
    const p = G.PLACES.find(x=>x.id===pid);
    const ps = n.places[pid];
    (n.wishDiscard[pid] = n.wishDiscard[pid] || []).push(card);
    const tier = bonus >= 1 ? '매우 잘함' : bonus === 0 ? '잘함' : bonus === -1 ? '보통' : '실패';
    const hopeDelta = bonus >= 1 ? 2 : bonus === 0 ? 1 : bonus === -1 ? 0 : -1;
    const resignDown = card.reward.resignDown || 0;
    logIt(n, `[${p.name}] 꿈 — ${tier} → 희망 ${hopeDelta>=0?'+':''}${hopeDelta}`, hopeDelta>0?'good':hopeDelta<0?'warn':'');
    if (hopeDelta > 0) {
      ps.hope += hopeDelta;
      // v2: 일부 시험형 소원 카드는 성공 시 체념 -1 추가
      if (resignDown > 0) {
        n.resign = Math.max(0, n.resign - resignDown);
        logIt(n, `[${p.name}] 꿈 성공 — 체념 −${resignDown}`, 'good');
      }
    } else if (hopeDelta < 0) {
      let rem = -hopeDelta;
      while (rem > 0 && ps.hope > 0) { ps.hope -= 1; rem -= 1; }
      if (rem > 0) ps.dis += rem;
    }
    // 아쉬움(0) — 변화 없음
    n.modal = null;
    checkResignTriggers(n);
    checkLoseStates(n);
  });

  const drawTest = (n) => {
    if (n.testDeck.length === 0) {
      n.testDeck = G.shuffle(n.testDiscard);
      n.testDiscard = [];
    }
    const v = n.testDeck.shift();
    n.testDiscard.push(v);
    return v;
  };

  const CORE_KEY_OF = (core) => G.CORE_KEY[core];

  // ============ PLACE HOPE ============
  // 모달 메뉴에서 호출
  const placeHope = () => {
    const st = sRef.current;
    const { pid } = st.modal;
    placeHopeNow(pid, true);
  };
  // 하단 빠른 버튼에서 호출 (모달 없이)
  const placeHopeNow = (pid, closeModal=false) => {
    update(n => {
      if (n.ap < 1) return;
      if (n.places[pid].preserved) return;
      n.ap -= 1;
      const p = G.PLACES.find(x=>x.id===pid);
      const ps = n.places[pid];
      if (ps.dis > 0) {
        ps.dis -= 1;
        n.resign = Math.max(0, n.resign - 1);
        logIt(n, `[${p.name}] 희망이 실망을 상쇄 — 실망 −1, 체념 −1`, 'good');
      } else {
        ps.hope += 1;
        logIt(n, `[${p.name}] 희망 +1 배치`, 'good');
      }
      if (closeModal) n.modal = null;
    });
  };

  // ============ PRESERVE (v2 — 플테 1회차 변경) ============
  // - 비용: 3 AP
  // - 요구 희망: 3개
  // - 요구치(DC): 전 명소 2 통일
  // - 인접 흔들림 보너스 폐기 / 보존가 특화 결 보너스 폐기 — 어떤 보존가든 동일 난이도
  // - 성공: 체념 −3 (v1의 −1에서 강화)
  // - 실패: 희망 −1, 체념 +1

  const tryPreserve = () => {
    const st = sRef.current;
    const { pid } = st.modal;
    tryPreserveNow(pid, true);
  };
  const tryPreserveNow = (pid, closeModal=false) => {
    const st = sRef.current;
    const place = G.PLACES.find(p=>p.id===pid);
    const ps = st.places[pid];
    if (ps.hope < 3 || ps.preserved) return;
    if (st.ap < 3) return;

    const coreKey = G.CORE_KEY[place.core];
    let total = 0;
    st.selectedKeepers.forEach(kid => {
      const k = G.KEEPERS.find(x=>x.id===kid);
      total += k.stats[coreKey];
    });

    const isMerchant = st.selectedKeepers.includes('merchant');

    update(n => {
      if (n.ap < 3) return;
      n.ap -= 3;
      if (closeModal) n.modal = null;
      n.intent = null;

      const effReq = place.req;
      const p = G.PLACES.find(x=>x.id===pid);

      if (isMerchant) {
        // 습관: 두 장의 패 — 카드 2장 뽑아 선택 모달
        const v1 = drawTest(n);
        const v2 = drawTest(n);
        n.modal = {
          type: 'merchant-two-cards',
          pid, total, effReq, core: place.core, cards: [v1, v2]
        };
        logIt(n, `[${p.name}] 두 장의 패 발동 — 시험 카드 2장 공개`);
        return;
      }

      const testV = drawTest(n);
      const final = total + testV;
      const success = final >= effReq;
      n.modal = {
        type:'preserve-result',
        pid, total, testV, useV: testV, final, success,
        req: place.req, reqMod: 0, effReq,
        core: place.core, hopeBonus: false
      };
      logIt(n, `[${p.name}] 보존 시도 — 능력 ${total} + 시험 ${testV>=0?'+':''}${testV} = ${final} vs ${effReq} → ${success?'성공':'실패'}`, success?'good':'warn');
      if (success) {
        n.places[pid].preserved = true;
        n.places[pid].hope = 0;
        n.places[pid].dis = 0;
        n.resign = Math.max(0, n.resign - 3);
        n.trialDeck    = n.trialDeck.filter(c    => !(c.type === 'place' && c.placeId === pid));
        n.trialDiscard = n.trialDiscard.filter(c => !(c.type === 'place' && c.placeId === pid));
        logIt(n, `★ ${p.name} 보존! 체념 −3`, 'good');
      } else {
        n.places[pid].hope = Math.max(0, n.places[pid].hope - 1);
        n.resign = Math.min(10, n.resign + 1);
        logIt(n, `${p.name} 보존 실패 — 희망 −1, 체념 +1`, 'warn');
      }
      checkResignTriggers(n);
      checkLoseStates(n);
    });
  };

  // 두 장의 패 선택 후 해결
  const resolveMerchantTwoCards = (chosenIdx) => {
    const st = sRef.current;
    const { pid, total, effReq, core, cards } = st.modal;
    const chosenV = cards[chosenIdx];
    const place = G.PLACES.find(p=>p.id===pid);
    update(n => {
      const final = total + chosenV;
      const success = final >= effReq;
      n.modal = {
        type:'preserve-result',
        pid, total, testV: chosenV, useV: chosenV, final, success,
        req: effReq, reqMod: 0, effReq,
        core, hopeBonus: false
      };
      logIt(n, `[${place.name}] 두 장의 패 선택 — 능력 ${total} + 시험 ${chosenV>=0?'+':''}${chosenV} = ${final} vs ${effReq} → ${success?'성공':'실패'}`, success?'good':'warn');
      if (success) {
        n.places[pid].preserved = true;
        n.places[pid].hope = 0;
        n.places[pid].dis = 0;
        n.resign = Math.max(0, n.resign - 3);
        n.trialDeck    = n.trialDeck.filter(c    => !(c.type === 'place' && c.placeId === pid));
        n.trialDiscard = n.trialDiscard.filter(c => !(c.type === 'place' && c.placeId === pid));
        logIt(n, `★ ${place.name} 보존! 체념 −3`, 'good');
      } else {
        n.places[pid].hope = Math.max(0, n.places[pid].hope - 1);
        n.resign = Math.min(10, n.resign + 1);
        logIt(n, `${place.name} 보존 실패 — 희망 −1, 체념 +1`, 'warn');
      }
      checkResignTriggers(n);
      checkLoseStates(n);
    });
  };

  // ============ ABILITY ============
  const onAbility = () => {
    const st = sRef.current;
    const kid = st.activeKeeperId;
    if (!kid) return;

    // 다른 보존가 — 미구현
    if (st.ap < 2) return;
    update(n => {
      if (kid === 'navigator') {
        n.navSource = null;
        n.intent = 'ability:navigator';
        n.modal = { type:'ability-prompt', text:'실망 1개를 옮길 명소를 선택하세요. (원격)', target:'dis' };
      } else if (kid === 'watcher') {
        n.intent = 'ability:watcher';
        n.modal = { type:'ability-prompt', text:'보호 표식(2라운드 시련 무효)을 부여할 명소를 선택하세요.', target:'any' };
      } else if (kid === 'gardener') {
        n.intent = 'ability:gardener';
        n.modal = { type:'ability-prompt', text:'희망 +1 을 둘 생명 명소를 선택하세요.', target:'life' };
      }
    });
  };

  const handleAbilityTarget = (which, pid) => {
    const st = sRef.current;
    const place = G.PLACES.find(p=>p.id===pid);
    if (!place) return;
    const ps = st.places[pid];

    // 항해사 — 원격 2단계: 출발 명소 → 인접 명소. AP는 완료 시 차감.
    if (which === 'navigator') {
      update(n => {
        const k = G.KEEPERS.find(x=>x.id===n.activeKeeperId);
        if (n.navSource == null) {
          // 1단계: 실망 1+ 명소 선택
          if (ps.preserved || ps.dis < 1) {
            logIt(n, `[${k.short}] 실망이 없는 명소 — 다시 선택`);
            return;
          }
          n.navSource = pid;
          n.modal = { type:'ability-prompt', text:`[${place.name}]의 실망 1개를 옮길 인접 명소를 선택하세요.`, target:'adj' };
        } else {
          // 2단계: 인접 명소 선택
          const src = n.navSource;
          const srcPlace = G.PLACES.find(p=>p.id===src);
          if (!G.ADJ[src].has(pid) || n.places[pid].preserved) {
            logIt(n, `[${k.short}] 인접하지 않은 명소 — 다시 선택`);
            return;
          }
          n.ap -= 2;
          n.places[src].dis -= 1;
          n.places[pid].dis += 1;
          logIt(n, `[${k.short}] ${srcPlace.name}의 실망 1을 ${place.name}으로 옮김 (원격)`, 'good');
          n.navSource = null;
          n.intent = null;
          n.modal = null;
          checkResignTriggers(n);
          checkLoseStates(n);
        }
      });
      return;
    }

    // 파수꾼 / 정원사 — 단일 단계, 2 AP
    update(n => {
      const k = G.KEEPERS.find(x=>x.id===n.activeKeeperId);
      n.ap -= 2;
      let ok = true;
      if (which === 'watcher') {
        if (n.places[pid].preserved) ok = false;
        else {
          n.places[pid].protectRounds = 2;
          logIt(n, `[${k.short}] ${place.name}에 보호 표식 — 2라운드간 시련 무효`, 'good');
        }
      } else if (which === 'gardener') {
        if (place.core !== '생명' || ps.preserved) ok=false;
        else {
          n.places[pid].hope += 1;
          logIt(n, `[${k.short}] ${place.name}에 희망 +1 즉시 배치`, 'good');
        }
      }
      if (!ok) {
        n.ap += 2;
        logIt(n, `[${k.short}] 재주 대상 부적합 — 취소`);
      }
      n.intent = null;
      n.modal = null;
      checkResignTriggers(n);
      checkLoseStates(n);
    });
  };

  const cancelAbility = () => update(n => { n.intent = null; n.modal = null; n.navSource = null; });

  // (드래그 토큰 시스템 폐기 — 보존가 액션 버튼으로 대체됨)

  // 토큰을 클릭으로 바로 사용 — 주체 보존가가 위치한 명소에 적용
  const onTokenClick = (tokenId) => {
    update(n => {
      if (n.ap < 1) return;
      const G = window.GAME;
      const kid = n.activeKeeperId;
      if (!kid) return;
      const pos = n.keepers[kid]?.pos;
      if (!pos || G.isRegular(pos)) return; // 일반칸에서는 사용 불가
      const ps = n.places[pos];
      if (!ps || ps.preserved) return;
      const p = G.PLACES.find(x=>x.id===pos);
      if (tokenId === 'hope') {
        n.ap -= 1;
        if (ps.dis > 0) {
          ps.dis -= 1;
          n.resign = Math.max(0, n.resign - 1);
          logIt(n, `[${p.name}] 희망이 실망을 상쇄 — 실망 −1, 체념 −1`, 'good');
        } else {
          ps.hope += 1;
          logIt(n, `[${p.name}] 희망 +1`, 'good');
        }
      } else if (tokenId === 'relief') {
        if (ps.dis < 1) return;
        n.ap -= 1;
        ps.dis -= 1;
        logIt(n, `[${p.name}] 구호 — 실망 −1`, 'good');
      }
    });
  };

  // ============ RESIGN THRESHOLD TRIGGERS ============
  // 10 도달 : 즉시 패배 (checkLoseStates에서 처리)
  const checkResignTriggers = () => {};

  // ============ WIN / LOSE (v9) ============
  // 승리: 20라운드 완주 (패배 조건이 안 터지고).
  // 패배: 체념 10 도달 / 절망 명소 동시 3곳 / (라운드>20은 _runRoundCleanup에서 win 처리)
  // 보존 수는 결말의 N% 보존 표시로만 사용. 승리 조건 아님.
  const checkWinStates = () => {}; // (사용 안 함 — 호환용)

  const checkLoseStates = (n) => {
    if (n.resign >= 10) {
      endGame(n, false, '체념의 농도 10 도달.', '도시는 잠시 마음을 잃었다. 다음 밤, 누군가 다시 듣기 시작할 것이다.');
      return;
    }
    const overloadedList = G.PLACES.filter(p => !n.places[p.id].preserved && n.places[p.id].dis > 5);
    if (overloadedList.length) {
      // 파수꾼 습관: 실망 6 도달 시 즉시 패배 대신 한 밤 유예 (실망 5로 억제) — 무제한
      if (n.selectedKeepers.includes('watcher')) {
        overloadedList.forEach(p => {
          n.places[p.id].dis = 5;
          logIt(n, `파수꾼의 유예 — [${p.name}] 패배를 한 밤 미뢸다`, 'warn');
        });
      } else {
        endGame(n, false, `${overloadedList[0].name} 실망 초과.`, '한 곳이 끝내 무너졌다. 도시는 잠시 어두워졌다.');
        return;
      }
    }
    if (n.round > 20) {
      // 20라운드 완주 = 생존 승리
      const preservedCount = G.PLACES.filter(p => n.places[p.id].preserved).length;
      const pct = Math.round(preservedCount / G.PLACES.length * 100);
      endGame(n, true, `20라운드 완주 · 세계 ${pct}% 보존`, '아침이 왔다. 도시의 일부가 오늘 밤을 견뎌냈다.');
      return;
    }
  };

  const endGame = (n, win, reason, narration) => {
    n.phase = 'result';
    n.result = { win, reason, narration };
  };

  // ============ END ROUND ============
  // PHASE 1: pull trial cards + apply their effects + set reveal modal
  // PHASE 2 (continueEndRound): despair spread, will recovery, next round, win/lose
  const endRound = () => {
    update(n => {
      // 1. reveal trial cards
      // c방식: 덱 부족 시 동적 반반 분할 재구성 (슬라이딩 윈도우 전에 실행)
      if (n.trialDeck.length < n.trialPerRound && n.trialDiscard.length > 0) {
        const reshuffled = reshuffleWithStratification(n.trialDiscard, G.shuffle);
        n.trialDeck = [...n.trialDeck, ...reshuffled];
        n.trialDiscard = [];
        logIt(n, '시련 덱 소진 — 폐기더미를 재구성한다.');
      }
      // 딜링 직전 충돌 방지 슬라이딩 윈도우
      applySlideWindow(n.trialDeck, n.trialDiscard, n.trialPerRound);

      const revealed = [];
      for (let i = 0; i < n.trialPerRound; i++) {
        if (n.trialDeck.length === 0) break;
        revealed.push(n.trialDeck.shift());
      }
      const effects = [];
      revealed.forEach(card => {
        if (card.type === 'place') {
          const ps = n.places[card.placeId];
          const p = G.PLACES.find(x=>x.id===card.placeId);
          if (ps.preserved) {
            effects.push({ status:'noop', text:`이미 보존됨, 효과 무효` });
            logIt(n, `시련 — ${p.name} 이미 보존됨, 효과 무효`);
          } else if (ps.protectRounds > 0) {
            effects.push({ status:'protected', text:`보호 표식으로 무효 (${ps.protectRounds}라운드 남음)` });
            logIt(n, `시련 — ${p.name} 보호로 무효`, 'good');
          } else if (ps.hope > 0) {
            ps.hope -= 1;
            effects.push({ status:'hit', text:`[${p.name}] 희망이 실망 흡수` });
            logIt(n, `시련 — [${p.name}] 희망이 실망 흡수 (희망 −1)`, 'good');
          } else {
            ps.dis += 1;
            effects.push({ status:'hit', text:`[${p.name}] 실망 +1` });
            logIt(n, `시련 — [${p.name}] 실망 +1`, 'warn');
          }
          n.trialDiscard.push(card);
        } else {
          // tragedy — 체념 +3 · 폐기더미 맨 아래 명소 실망 +3
          const detailLines = [];
          n.resign = Math.min(10, n.resign + 3);
          detailLines.push('체념 +3');
          logIt(n, `비극 — 체념 +3`, 'warn');
          // 폐기더미를 셔플 후 무작위 명소 카드에 실망 +3 (라운드 시작 시 이미 셔플됨)
          if (!n.peek) n.trialDiscard = G.shuffle(n.trialDiscard);
          const bottomPlace = n.trialDiscard.find(c => c.type === 'place');
          if (bottomPlace) {
            const bps = n.places[bottomPlace.placeId];
            const bp = G.PLACES.find(x => x.id === bottomPlace.placeId);
            if (!bps.preserved) {
              let remaining = 3;
              while (remaining > 0 && bps.hope > 0) {
                bps.hope -= 1;
                remaining -= 1;
              }
              const absorbed = 3 - remaining;
              if (remaining > 0) bps.dis += remaining;
              const desc = absorbed > 0 && remaining > 0
                ? `희망 ${absorbed} 흡수 · 실망 +${remaining}`
                : absorbed > 0
                  ? `희망 ${absorbed} 흡수 (실망 무효)`
                  : `실망 +3`;
              detailLines.push(`[${bp.name}] ${desc}`);
              logIt(n, `비극 — [${bp.name}] ${desc}`, remaining > 0 ? 'warn' : 'good');
            } else {
              detailLines.push(`[${bp.name}] 보존됨, 실망 무효`);
              logIt(n, `비극 — [${bp.name}] 이미 보존됨, 실망 무효`);
            }
          }
          n.trialDiscard.push(card);
          effects.push({ status:'tragedy', text: detailLines.join(' · ') });
        }
      });

      if (revealed.length > 0) {
        n.modal = { type:'trial-reveal', cards: revealed, effects };
      } else {
        // 카드 없음 — 바로 라운드 마무리
        _runRoundCleanup(n);
      }
    });
  };

  // 라운드 종료 후처리 (시련 공개 모달 닫힐 때 호출)
  const _runRoundCleanup = (n) => {
    // 2. despair spread
    G.PLACES.forEach(p => {
      if (!n.places[p.id].preserved && n.places[p.id].dis >= 4) {
        const eligible = [...G.ADJ[p.id]].filter(id => !n.places[id].preserved);
        eligible.forEach(id => {
          n.places[id].dis += 1;
          const tp = G.PLACES.find(x=>x.id===id);
          logIt(n, `절망 확산 — [${p.name}] → [${tp.name}] 실망 +1`, 'warn');
        });
      }
    });

    // 보호 표식 지속 감소 (2라운드 지속)
    G.PLACES.forEach(p => {
      if (n.places[p.id].protectRounds > 0) {
        n.places[p.id].protectRounds -= 1;
        if (n.places[p.id].protectRounds === 0) {
          logIt(n, `[${p.name}] 보호 표식 소멸`);
        }
      }
    });

    // 자정 이벤트: R4, R8, R12, R16 종료 시 trialPerRound +1
    if (n.round === 4 || n.round === 8 || n.round === 12 || n.round === 16) {
      n.trialPerRound += 1;
      logIt(n, `자정 — 시련 카드 장수 ${n.trialPerRound}로 증가`, 'warn');
    }

    // 3. next round
    n.round += 1;
    n.ap = n.apMax;
    merchantPeek(n);

    checkResignTriggers(n);
    checkLoseStates(n);
  };

  // 시련 카드 공개 모달에서 "계속" 누를 때
  const continueAfterTrial = () => {
    update(n => {
      n.modal = null;
      _runRoundCleanup(n);
    });
  };

  const onTryPreserveStart = () => update(n => {
    n.modal = { type:'preserve-pick' };
  });

  // ============ derived view ============
  const here = s.keepers[s.activeKeeperId]?.pos;
  // 항해사 습관: 일반칸을 무시하고 인접 명소로 직접 이동 (ADJ 사용)
  const navDirect = s.activeKeeperId === 'navigator' && here && !G.isRegular(here);
  const selectableForMove = here ? [...((navDirect ? G.ADJ[here] : G.MOVE_ADJ[here]) || [])] : [];
  const intentTargets = (() => {
    if (!s.intent) return [];
    if (s.intent === 'preserve') {
      return G.PLACES.filter(p => !s.places[p.id].preserved && s.places[p.id].hope >= 3).map(p=>p.id);
    }
    const which = s.intent.split(':')[1];
    if (which === 'navigator') {
      // 1단계: 실망 1+ 명소 / 2단계: 출발의 인접 명소
      if (s.navSource == null) return G.PLACES.filter(p => s.places[p.id].dis >= 1 && !s.places[p.id].preserved).map(p=>p.id);
      return [...G.ADJ[s.navSource]].filter(id => !s.places[id].preserved);
    }
    if (which === 'watcher') return G.PLACES.filter(p => !s.places[p.id].preserved).map(p=>p.id);
    if (which === 'gardener') return G.PLACES.filter(p => p.core === '생명' && !s.places[p.id].preserved).map(p=>p.id);
    if (which === 'merchant') return [];
    return [];
  })();

  // ============ RENDER ============
  if (s.phase === 'menu') return <U.MainMenu
    onPlay={() => update(n => { n.phase = 'setup'; })}
    onHowTo={() => update(n => { n.phase = 'howto'; })}
    onDebugJump={(target) => {
      if (target === 'menu') update(n => { n.phase = 'menu'; });
      else if (target === 'howto') update(n => { n.phase = 'howto'; });
      else if (target === 'setup') update(n => { n.phase = 'setup'; });
      else if (target === 'playing') {
        // 첫 보존가 1명으로 게임 시작
        startGame([G.KEEPERS[0].id]);
      } else if (target === 'mg-time' || target === 'mg-life' || target === 'mg-flow' || target === 'mg-people') {
        // 게임 시작 후 해당 결 명소의 시험 카드로 미니게임 즉시 진입
        const cfgMap = {
          'mg-time':   { pid:'inwang',  core:'시간', name:'시지프스',   flavor:'끊임없이 돌을 굴리는 시지프스를 생각해보자.' },
          'mg-life':   { pid:'forest',  core:'생명', name:'나만의 방',   flavor:'연두색 벽지의 방에서 노래를 듣거나 책을 읽곤 했다.' },
          'mg-flow':   { pid:'cheongye',core:'흐름', name:'투명 우산',   flavor:'비는 오지 않지만, 투명한 우산을 사기로 했다.' },
          'mg-people': { pid:'plaza',   core:'사람', name:'모순',       flavor:'멀리서 보면 우리의 삶은 서로 별로 다를 게 없었다.' },
        };
        const cfg = cfgMap[target];
        startGame([G.KEEPERS[0].id]);
        setTimeout(() => update(n => {
          const k = G.KEEPERS.find(x=>x.id===n.activeKeeperId);
          const card = { type:'test', name:cfg.name, flavor:cfg.flavor,
                         testCore:cfg.core, testDC:2, reward:{ hope:1, resignDown:1 }, penalty:{ dis:1 }, bypass:{ dis:1 } };
          const abil = k.stats[G.CORE_KEY[cfg.core]];
          n.modal = { type:'minigame', pid:cfg.pid, card, core:cfg.core, abil, dc:card.testDC, resign:n.resign };
        }), 60);
      } else if (target === 'result-win') {
        startGame([G.KEEPERS[0].id]);
        setTimeout(() => update(n => {
          n.phase = 'result';
          // 가상 승리 데이터 — 결과 화면 프리뷰용
          // 레거한 라운드 타임라인을 위해 수동으로 기록 세팅
          n.preserveLog = [
            { round: 2, pid: 'hanyang' },
            { round: 3, pid: 'inwang' },
            { round: 4, pid: 'cheongye' },
            { round: 5, pid: 'forest' },
            { round: 7, pid: 'plaza' },
            { round: 8, pid: 'yeouido' },
          ];
          n.preserveLog.forEach(e => {
            if (n.places[e.pid]) n.places[e.pid].preserved = true;
          });
          n.despairLog = [{ round: 6, pid: 'ddp' }];
          n.placeWasDespair = { ddp: true };
          if (n.places['ddp']) n.places['ddp'].dis = 4;
          if (n.places['namsan']) n.places['namsan'].dis = 3;
          n.despairAppearances = 1;
          n.round = 9;
          n.maxResign = 5;
          n.resign = 4;
          n.startedAt = Date.now() - (8*60*1000 + 23*1000);
          n.result = { win:true, reason:'서로 다른 세 결의 보존을 이뤄다.',
                       narration:'눈이 마주친 적도 없는 시민들이 오늘 밤 잠을 조금 더 깊이 잘 것이다.' };
        }), 50);
      } else if (target === 'result-lose') {
        startGame([G.KEEPERS[0].id]);
        setTimeout(() => update(n => {
          n.phase = 'result';
          n.preserveLog = [
            { round: 3, pid: 'hanyang' },
            { round: 7, pid: 'plaza' },
          ];
          n.preserveLog.forEach(e => { if (n.places[e.pid]) n.places[e.pid].preserved = true; });
          n.despairLog = [
            { round: 5, pid: 'ddp' },
            { round: 8, pid: 'namsan' },
            { round: 11, pid: 'botanic' },
          ];
          n.placeWasDespair = { ddp: true, namsan: true, botanic: true };
          ['ddp','namsan','botanic'].forEach(pid => { if (n.places[pid]) n.places[pid].dis = 4; });
          n.despairAppearances = 3;
          n.round = 12;
          n.maxResign = 9;
          n.resign = 9;
          n.startedAt = Date.now() - (12*60*1000 + 47*1000);
          n.result = { win:false, reason:'절망 3곳 동시 출현.',
                       narration:'세 곳에서 불빛이 꺼졌다. 도시는 잠시 어두워졌다.' };
        }), 50);
      }
    }} />;
  if (s.phase === 'howto') return <U.HowToPlay onBack={() => update(n => { n.phase = 'menu'; })} />;
  if (s.phase === 'setup') return <U.KeeperSelect onStart={startGame} onBack={() => update(n => { n.phase = 'menu'; })} />;
  if (s.phase === 'result') return <>
    <GameView s={s} here={here} selectable={[]} G={G} U={U}
      onPlaceClick={()=>{}} onKeeperClick={()=>{}} onAbility={()=>{}} endRound={()=>{}}
      onTokenClick={()=>{}}
      placeHopeNow={()=>{}} tryPreserveNow={()=>{}}/>
    <U.ResultScreen state={s} onRestart={restart} onToMenu={() => setS(makeInitial())} />
  </>;

  // active modal renders
  const modal = s.modal;
  const placeOf = (pid) => G.PLACES.find(p=>p.id===pid);

  return (
    <>
      <GameView s={s} here={here}
        selectable={s.intent ? intentTargets : selectableForMove}
        G={G} U={U}
        onPlaceClick={onPlaceClick}
        onKeeperClick={onKeeperClick}
        onAbility={onAbility}
        endRound={endRound}
        onTokenClick={onTokenClick}
        placeHopeNow={placeHopeNow}
        tryPreserveNow={tryPreserveNow}
        onTryPreserveStart={onTryPreserveStart}/>
      {modal && modal.type === 'place-menu' && (
        <U.Modal>
          <div className="kicker">이곳에서 무엇을 할까</div>
          <h2>{placeOf(modal.pid).name}</h2>
          <div className="place-tag">{placeOf(modal.pid).core} · 요구 {placeOf(modal.pid).req}</div>
          <div className="body-text">
            현재 <em>희망 {s.places[modal.pid].hope}</em> · <em>실망 {s.places[modal.pid].dis}</em>.<br/>
            보존 시도는 <em>희망 3 이상</em>에서 가능하다. 성공 시 체념 −3, 실패 시 체념 +1.
          </div>
          <div className="choices">
            <button className="btn" disabled={s.ap < 1 || s.places[modal.pid].preserved} onClick={placeHope}>
              희망 배치 <span className="cost">1 AP</span>
            </button>
            <button className="btn primary" disabled={s.ap < 3 || s.places[modal.pid].hope < 3 || s.places[modal.pid].preserved} onClick={tryPreserve}>
              보존 시도 <span className="cost">3 AP</span>
            </button>
            <button className="btn ghost" onClick={()=>update(n=>{n.modal=null})}>취소</button>
          </div>
        </U.Modal>
      )}
      {modal && modal.type === 'trial-reveal' && (
        <TrialRevealModal modal={modal} onContinue={continueAfterTrial}/>
      )}
      {modal && modal.type === 'preserve-pick' && (
        <PreserveTargetModal
          state={s}
          onPick={(pid)=>tryPreserveNow(pid, true)}
          onCancel={()=>update(n=>{n.modal=null})}/>
      )}
      {modal && modal.type === 'wish' && (
        <WishCardModal modal={modal} placeOf={placeOf} onResolve={resolveWish} onClose={closeWish} onStartMinigame={startMinigame}/>
      )}
      {modal && modal.type === 'minigame' && (
        <window.MG.MinigameModal modal={modal} placeOf={placeOf} onComplete={applyMinigameResult}/>
      )}
      {modal && modal.type === 'preserve-result' && (
        <PreserveResultModal modal={modal} placeOf={placeOf} onClose={()=>update(n=>{n.modal=null})}/>
      )}
      {modal && modal.type === 'merchant-two-cards' && (
        <MerchantTwoCardsModal modal={modal} placeOf={placeOf} onPick={resolveMerchantTwoCards}/>
      )}
      {modal && modal.type === 'ability-prompt' && (
        <U.Modal>
          <div className="kicker">재주 발동</div>
          <h2>{G.KEEPERS.find(k=>k.id===s.activeKeeperId).activeLabel}</h2>
          <div className="body-text">{modal.text}</div>
          <div className="choices">
            <button className="btn ghost" onClick={cancelAbility}>취소</button>
          </div>
        </U.Modal>
      )}
    </>
  );
}

// ============ WISH CARD MODAL ============
function PreserveTargetModal({ state, onPick, onCancel }) {
  const G = window.GAME;
  const eligible = G.PLACES.filter(p => !state.places[p.id].preserved && state.places[p.id].hope >= 3);
  return (
    <window.UI.Modal>
      <div className="kicker">보존 시도 · 3 AP</div>
      <h2>어디를 보존할까</h2>
      <div className="body-text">
        희망 <em>3개 이상</em> 모인 명소만 시도할 수 있다. 위치에 관계없이 모든 보존가의 능력치가 합산된다.
        <br/><span style={{color:'var(--g400)',fontSize:12}}>성공 시 체념 −3 · 실패 시 희망 −1 · 체념 +1</span>
      </div>

      {eligible.length === 0 ? (
        <div className="body-text" style={{textAlign:'center',color:'var(--ink-500)',marginTop:18}}>
          현재 보존 가능한 명소가 없습니다.
        </div>
      ) : (
        <div className="preserve-pick-list">
          {eligible.map(p => {
            const ps = state.places[p.id];
            const coreKey = G.CORE_KEY[p.core];
            const allKeepers = state.selectedKeepers.map(kid => G.KEEPERS.find(k=>k.id===kid));
            const total = allKeepers.reduce((sum, k) => sum + k.stats[coreKey], 0);
            return (
              <button key={p.id} className="preserve-pick-row" onClick={()=>onPick(p.id)}>
                <div className="ppr-main">
                  <div className="ppr-name">{p.name}</div>
                  <div className="ppr-meta">
                    {p.core} · 요구 {p.req}
                  </div>
                </div>
                <div className="ppr-stats">
                  <div className="ppr-stat">
                    <span className="num">{ps.hope}</span>
                    <span className="lab">희망</span>
                  </div>
                  {ps.dis > 0 && (
                    <div className="ppr-stat warn">
                      <span className="num">{ps.dis}</span>
                      <span className="lab">실망</span>
                    </div>
                  )}
                </div>
                <div className="ppr-presence">
                  <div className="ppr-bonus">+{total}</div>
                  <div className="ppr-who">{allKeepers.map(k=>k.short).join(' · ')}</div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <div className="choices">
        <button className="btn ghost" onClick={onCancel}>취소</button>
      </div>
    </window.UI.Modal>
  );
}

function TrialRevealModal({ modal, onContinue }) {
  const G = window.GAME;
  const { cards, effects } = modal;
  const [revealed, setRevealed] = useState(() => cards.map(() => false));
  const [flipping, setFlipping] = useState(() => cards.map(() => false));

  const flipOne = (i) => {
    if (revealed[i] || flipping[i]) return;
    const f = [...flipping]; f[i] = true; setFlipping(f);
    setTimeout(() => {
      setRevealed(prev => { const p = [...prev]; p[i] = true; return p; });
    }, 500);
  };
  const flipAll = () => {
    cards.forEach((_, i) => flipOne(i));
  };
  const allRevealed = revealed.every(Boolean);

  return (
    <window.UI.Modal className="modal--bare">
      <div className="trial-flip-row trial-flip-row--big">
        {cards.map((card, i) => {
          const isTragedy = card.type === 'tragedy';
          const place = isTragedy ? null : G.PLACES.find(p=>p.id===card.placeId);
          const isFlipped = flipping[i] || revealed[i];
          const effect = effects[i];
          return (
            <div key={i} className="trial-flip-cell">
              <div className={`wish-card trial trial--big ${isTragedy?'t-threat':'t-place'} ${isFlipped?'flipped':''} ${effect?`fx-${effect.status}`:''}`}
                   onClick={() => flipOne(i)}
                   role="button"
                   tabIndex={0}
                   onKeyDown={(e)=>{ if (e.key==='Enter'||e.key===' ') flipOne(i); }}>
                <div className="face back"></div>
                <div className="face front">
                  <div className="tc-kicker">{isTragedy ? '· 비극 ·' : '· 시련 ·'}</div>
                  <div className="tc-name">{isTragedy ? '울부림' : (place?.name || '')}</div>
                  <div className="tc-rule"/>
                  <div className="tc-effect">{effect ? effect.text : '…'}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="choices">
        {!allRevealed ? (
          <button className="btn" onClick={flipAll}>모두 공개</button>
        ) : (
          <button className="btn primary" onClick={onContinue}>계속</button>
        )}
      </div>
    </window.UI.Modal>
  );
}

function WishCardModal({ modal, placeOf, onResolve, onClose, onStartMinigame }) {
  const { card, pid } = modal;
  const place = placeOf(pid);
  const [revealed, setRevealed] = useState(false);
  const [flipping, setFlipping] = useState(false);

  // For auto cards (reward/threat/scout), show flavor then close — but only AFTER reveal
  useEffect(() => {
    if (!revealed) return;
    if (card.type === 'test') return;
    // user dismisses via button now — no auto-resolve
  }, [revealed]);

  const kicker = window.GAME.TYPE_LABEL[card.type];
  const typeCls = `t-${card.type}`;
  const handleFlip = () => {
    if (revealed || flipping) return;
    setFlipping(true);
    setTimeout(() => setRevealed(true), 500);
  };

  return (
    <window.UI.Modal className="modal--bare">
      <div className="wish-flip-row">
        <div className={`wish-card wish-card--big ${typeCls} ${flipping||revealed?'flipped':''}`}
             onClick={handleFlip}
             role="button"
             tabIndex={0}
             onKeyDown={(e)=>{ if (e.key==='Enter'||e.key===' ') handleFlip(); }}
             title={revealed ? '' : '클릭하여 공개'}>
          <div className="face back"></div>
          <div className="face front">
            <div className="wc-kicker">· {kicker} ·</div>
            <div className="wc-name">{card.name || place.name}</div>
            <div className="wc-tag">{place.core} · 요구 {place.req}</div>
            <div className="wc-rule"/>
            <div className="wc-flavor">{card.flavor}</div>
          </div>
        </div>
        {revealed && card.type === 'test' && modal.testResult && (
          <window.UI.TestCardFlip value={modal.testResult.value} onDone={()=>{}}/>
        )}
      </div>

      {revealed && card.type === 'test' && !modal.testResult && (
        <div className="choices">
          <button className="btn primary" onClick={()=>onStartMinigame()}>시험에 응한다</button>
        </div>
      )}
      {revealed && card.type === 'test' && modal.testResult && (
        <TestCardResultText result={modal.testResult} onClose={onClose}/>
      )}
      {revealed && card.type !== 'test' && (
        <div className="choices"><button className="btn primary" onClick={()=>onResolve()}>확인</button></div>
      )}
    </window.UI.Modal>
  );
}

function TestCardResultText({ result, onClose }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setDone(true), 1900);
    return () => clearTimeout(t);
  }, []);
  return (
    <>
      <div className="body-text" style={{textAlign:'center',color:'var(--paper)',textShadow:'0 1px 8px rgba(0,0,0,.6)'}}>
        {result.core} <em>{result.abil}</em> + 시험 <em>{result.value>=0?'+':''}{result.value}</em> = <em>{result.total}</em> vs {result.dc}
        <br/>
        <span style={{color:result.ok?'var(--good)':'var(--warn)',fontSize:18,fontFamily:'var(--serif)'}}>
          {result.ok
            ? (result.resignDown > 0 ? `◆ 성공 · 희망 +1 · 체념 −${result.resignDown}` : '◆ 성공 · 희망 +1')
            : '✕ 실패 · 실망 +1'}
        </span>
      </div>
      <div className="choices">
        <button className="btn primary" disabled={!done} onClick={onClose}>다음</button>
      </div>
    </>
  );
}

function TestCardResult({ result, onClose }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setDone(true), 1900);
    return () => clearTimeout(t);
  }, []);
  return (
    <>
      <div className="card-row">
        <window.UI.TestCardFlip value={result.value} onDone={()=>{}}/>
      </div>
      <div className="body-text" style={{textAlign:'center'}}>
        {result.core} <em>{result.abil}</em> + 시험 <em>{result.value>=0?'+':''}{result.value}</em> = <em>{result.total}</em> vs {result.dc}
        <br/>
        <span style={{color:result.ok?'var(--good)':'var(--warn)',fontSize:18,fontFamily:'var(--serif)'}}>
          {result.ok ? '◆ 성공 · 희망 +1' : '✕ 실패 · 실망 +1'}
        </span>
      </div>
      <div className="choices">
        <button className="btn primary" disabled={!done} onClick={onClose}>다음</button>
      </div>
    </>
  );
}

// ============ PRESERVE RESULT MODAL ============
function PreserveResultModal({ modal, placeOf, onClose }) {
  const { pid, total, testV, useV, final, success, req, reqMod, effReq, core, hopeBonus } = modal;
  const place = placeOf(pid);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setDone(true), 2100);
    return () => clearTimeout(t);
  }, []);
  const shownReq = effReq != null ? effReq : req;
  return (
    <window.UI.Modal>
      <div className="kicker">보존 의식 · 3 AP</div>
      <h2>{place.name}</h2>
      <div className="place-tag">
        {core} · 요구 {shownReq}
      </div>
      <div className="card-row">
        <window.UI.TestCardFlip value={testV} onDone={()=>{}} label="시험"/>
      </div>
      <div className="body-text" style={{textAlign:'center'}}>
        능력 <em>{total}</em> + 시험 <em>{useV>=0?'+':''}{useV}</em>
        {' '}= <em>{final}</em> vs {shownReq}
        <br/>
        <span style={{color:success?'var(--good)':'var(--warn)',fontSize:22,fontFamily:'var(--serif)',letterSpacing:'.05em'}}>
          {success ? '◆ 보존 성공' : '✕ 보존 실패'}
        </span>
        <br/>
        <span style={{fontSize:12,color:'var(--g400)'}}>
          {success ? '명소의 마음이 보존되었다. 체념 −3.' : '아직 닿지 않았다. 희망 −1, 체념 +1.'}
        </span>
      </div>
      <div className="choices">
        <button className="btn primary" disabled={!done} onClick={onClose}>다음</button>
      </div>
    </window.UI.Modal>
  );
}

// ============ MERCHANT TWO CARDS MODAL ============
function MerchantTwoCardsModal({ modal, placeOf, onPick }) {
  const { pid, total, effReq, core, cards } = modal;
  const place = placeOf(pid);
  return (
    <window.UI.Modal>
      <div className="kicker">습관 · 두 장의 패</div>
      <h2>{place.name}</h2>
      <div className="place-tag">{core} · 요구 {effReq} · 능력 {total}</div>
      <div className="body-text" style={{textAlign:'center',marginBottom:4}}>
        더 나은 시험 카드를 선택하세요.
      </div>
      <div className="merchant-cards-row">
        {cards.map((v, i) => {
          const final = total + v;
          const ok = final >= effReq;
          return (
            <button key={i} className={`merchant-card-opt ${ok?'ok':'fail'}`} onClick={()=>onPick(i)}>
              <div className="mco-val">{v >= 0 ? '+' : ''}{v}</div>
              <div className="mco-sum">합계 {final}</div>
              <div className="mco-res">{ok ? '◆ 성공' : '✕ 실패'}</div>
            </button>
          );
        })}
      </div>
    </window.UI.Modal>
  );
}

// ============ GAME VIEW (5-area frame layout) ============
function GameView({ s, here, selectable, G, U, onPlaceClick, onKeeperClick, onAbility, endRound, onTokenClick, placeHopeNow, tryPreserveNow, onTryPreserveStart }) {
  const activeKid = s.activeKeeperId;
  const activeK = activeKid ? G.KEEPERS.find(k=>k.id===activeKid) : null;
  const activeKstate = activeKid ? s.keepers[activeKid] : null;
  // visual-only phase index — 행동단계 is "active" during play


  return (
    <div className="app">
      {/* TOP — phase progress + sys btns */}
      <div className="topbar">
        <U.NightBar round={s.round}/>
        <div className="meta">
          <div className="sys-btns">
            <button className="sys-btn" title="저장 (예시)">SAVE</button>
            <button className="sys-btn" title="메뉴 (예시)">MENU</button>
          </div>
        </div>
      </div>

      {/* LEFT — resign + cores */}
      <div className="col left">
        <U.ResignBlock value={s.resign}/>
        <U.CoresBlock state={s}/>
      </div>

      {/* CENTER — board + floating trial deck + floating log */}
      <div className="col center">
        <div className="trial-overlay">
          <div className="section-h">시련 덱 <span className="v">{s.trialDeck.length}장</span></div>
          <div className="gauge-block">
            <div className="trial-stack">
              <span className="num">{s.trialDeck.length}</span>
            </div>
            {s.peek && s.peek.trial && (() => {
              const bottomPlace = s.trialDiscard.find(c => c.type === 'place');
              const bottomName = bottomPlace ? G.PLACES.find(p=>p.id===bottomPlace.placeId)?.name : null;
              return (
                <div style={{marginTop:8,fontSize:10.5,color:'var(--lilac)',fontFamily:'var(--serif)',letterSpacing:'.04em',lineHeight:1.6}}>
                  <span style={{fontFamily:'var(--ui)',fontSize:9,letterSpacing:'.2em',opacity:.7}}>이번 라운드 시련</span><br/>
                  {(Array.isArray(s.peek.trial)?s.peek.trial:[s.peek.trial]).map((c,i) => (
                    <span key={i}>
                      {i > 0 && ' · '}
                      {c.type === 'tragedy'
                        ? <b>비극{bottomName ? <span style={{fontWeight:400,fontSize:9.5}}> ({bottomName} 실망+3)</span> : ''}</b>
                        : <b>{G.PLACES.find(p=>p.id===c.placeId)?.name}</b>
                      }
                    </span>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>
        <U.LogOverlay log={s.log} inline/>
        <U.Board state={s}
          onPlaceClick={onPlaceClick}
          onKeeperClick={onKeeperClick}
          selectableIds={selectable}
          activeKeeperId={activeKid}/>
      </div>

      {/* RIGHT — keeper cards */}
      <div className="col right keepers-col">
        <div className="ap-gauge" aria-label={`AP ${s.ap}/${s.apMax}`}>
          <div className="ap-gauge-head">
            <span className="ap-label">AP</span>
            <span className="ap-frac"><b>{s.ap}</b><span className="slash">/</span>{s.apMax}</span>
            <span className="ap-hint">행동력 · 라운드당 {s.apMax}</span>
          </div>
          <div className="ap-pips">
            {Array.from({length:s.apMax}).map((_,i) => (
              <div key={i} className={`ap-pip ${i < s.ap ? 'on' : ''}`}/>
            ))}
          </div>
        </div>
        <U.KeeperIconRow
          state={s}
          onKeeperClick={onKeeperClick}
          onAbility={onAbility}
          apLeft={s.ap}
          onTokenClick={onTokenClick}
          onTryPreserve={onTryPreserveStart}/>
      </div>

      {/* BOTTOM — end round only */}
      <div className="bottombar">
        <div className="here-bar"></div>

        <U.EndRoundButton round={s.round} ap={s.ap} onClick={endRound}/>
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App/>);
