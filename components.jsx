// === Components for 비밀 유토피아 ===

const { useState, useEffect, useRef, useMemo } = React;

// ============ BOARD (SVG) ============
function Board({ state, onPlaceClick, onKeeperClick, selectableIds=[], activeKeeperId }) {
  const { PLACES, REGULAR_TILES, EDGE_LINES, NODE_BY_ID, MOVE_ADJ, CORE_KEY } = window.GAME;
  const tipRef = useRef(null);
  const tint = state.boardTint || 'neutral';

  // direct-DOM tooltip — no React state, no re-renders on hover
  const showTip = (e, pid) => {
    const tip = tipRef.current;
    if (!tip) return;
    const r = e.currentTarget.getBoundingClientRect();
    const p = state.places[pid];
    const place = PLACES.find(x=>x.id===pid);
    if (!place) return;
    const status = p.preserved ? '보존' : p.dis>=4 ? '절망' : p.dis>=2 ? '흔들림' : '고요';
    tip.innerHTML = `
      <div class="tname">${place.name}</div>
      <div class="row"><span>결</span><span class="v">${place.core}</span></div>
      <div class="row"><span>요구치</span><span class="v">${place.req}</span></div>
      <div class="row"><span>희망 / 실망</span><span class="v">${p.hope} / ${p.dis}</span></div>
      <div class="row"><span>상태</span><span class="v">${status}${p.protectRounds>0?' · 보호':''}</span></div>
    `;
    tip.style.left = (r.left + r.width/2) + 'px';
    tip.style.top  = (r.top + r.height + 8) + 'px';
    tip.style.display = 'block';
  };
  const showRegTip = (e) => {
    const tip = tipRef.current;
    if (!tip) return;
    const r = e.currentTarget.getBoundingClientRect();
    tip.innerHTML = `
      <div class="tname">일반칸</div>
      <div class="row"><span>소원카드</span><span class="v">없음</span></div>
      <div class="row"><span>울부림 / 절망</span><span class="v">없음</span></div>
      <div class="row" style="margin-top:4px;color:var(--accent)"><span>휴식</span><span class="v">잠시 쉬어가는 곳</span></div>
    `;
    tip.style.left = (r.left + r.width/2) + 'px';
    tip.style.top  = (r.top + r.height + 8) + 'px';
    tip.style.display = 'block';
  };
  const hideTip = () => {
    if (tipRef.current) tipRef.current.style.display = 'none';
  };

  const placesById = useMemo(() => Object.fromEntries(PLACES.map(p=>[p.id,p])), [PLACES]);

  const kpos = {}; // nodeId -> [keeperIds]
  Object.entries(state.keepers).forEach(([id, k]) => {
    if (!state.selectedKeepers.includes(id)) return;
    (kpos[k.pos] = kpos[k.pos] || []).push(id);
  });

  return (
    <div className={`board-wrap tint-${tint}`}>
      <svg className={`board tint-${tint}`} viewBox="0 0 1000 720" preserveAspectRatio="xMidYMid meet" overflow="visible">
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" className="grid" fill="none"/>
          </pattern>
        </defs>
        <rect width="1000" height="720" fill="url(#grid)" opacity="0.4"/>

         {/* Seoul outline backdrop — fills the SVG viewBox so it scales with nodes */}
        <image href={(window.__resources&&window.__resources.seoulMap)||"textures/seoul-map.png"}
               xlinkHref={(window.__resources&&window.__resources.seoulMap)||"textures/seoul-map.png"}
               x="-100" y="-50" width="1200" height="820"
               preserveAspectRatio="none"/>

        {/* edges — route via regular tiles */}
        {EDGE_LINES.map((e, i) => {
          const A = NODE_BY_ID[e.from], B = NODE_BY_ID[e.to];
          if (!A || !B) return null;
          const here = activeKeeperId ? state.keepers[activeKeeperId]?.pos : null;
          const isAdj = here && (e.from === here || e.to === here);
          return <line key={i} x1={A.x} y1={A.y} x2={B.x} y2={B.y}
            className={isAdj ? 'edge adj' : 'edge'} />;
        })}

        {/* regular tiles — small diamonds, no labels */}
        {REGULAR_TILES.map(r => {
          const selectable = selectableIds.includes(r.id);
          return (
            <g key={r.id}
               className={`regtile ${selectable?'selectable':''}`}
               transform={`translate(${r.x},${r.y})`}
               onClick={()=>onPlaceClick(r.id)}
               onMouseEnter={showRegTip}
               onMouseLeave={hideTip}>
              <rect x="-7" y="-7" width="14" height="14" transform="rotate(45)"
                    fill="var(--paper-2)" stroke="var(--divider)" strokeWidth="1.5"/>
            </g>
          );
        })}

        {/* places */}
        {PLACES.map(p => {
          const ps = state.places[p.id];
          const isDespair = ps.dis >= 4 && !ps.preserved;
          const selectable = selectableIds.includes(p.id);
          return (
            <g key={p.id}
               className={`place t-${CORE_KEY[p.core]} ${ps.preserved?'preserved':''} ${isDespair?'despair':''} ${selectable?'selectable':''}`}
               transform={`translate(${p.x},${p.y})`}
               onClick={()=>onPlaceClick(p.id)}
               onMouseEnter={(e)=>showTip(e, p.id)}
               onMouseLeave={hideTip}>
              <circle className="ring" r="34"/>
              <text className="core" y="-15">{p.core.toUpperCase()}</text>
              <text className="label" y="2">{p.name}</text>
              <text className="req" y="16">요구 {p.req}</text>
              {ps.protectRounds > 0 && <text y="30" textAnchor="middle" fontSize="9" fill="var(--lilac)" fontFamily="var(--serif)">보호</text>}

              {Array.from({length:ps.hope}).map((_,i) =>
                <circle key={'h'+i} className="token tok-hope" r="5"
                  cx={-24 + i*10} cy={-46}/>
              )}
              {Array.from({length:ps.dis}).map((_,i) =>
                <rect key={'d'+i} className={`token tok-dis ${ps.dis>=4?'over':''}`}
                  width="8" height="8" x={-24 + i*10} y={40}/>
              )}
            </g>
          );
        })}

        {/* keeper tokens */}
        {Object.entries(kpos).map(([nid, ids]) => {
          const N = NODE_BY_ID[nid];
          if (!N) return null;
          return ids.map((kid, i) => {
            const k = window.GAME.KEEPERS.find(x=>x.id===kid);
            const offset = ids.length === 1 ? 0 : (i === 0 ? -11 : 11);
            const isActive = kid === activeKeeperId;
            return (
              <g key={kid} className={`keeper-tok ${isActive?'active':''}`}
                 transform={`translate(${N.x + offset},${N.y})`}
                 onClick={(e)=>{e.stopPropagation();onKeeperClick(kid)}}>
                <circle className="body" r="11"/>
                <text className="glyph" y="4">{k.glyph}</text>
              </g>
            );
          });
        })}
      </svg>

      <div ref={tipRef} className="place-tip" style={{display:'none',transform:'translateX(-50%)'}}></div>
    </div>
  );
}

// ============ KEEPER PANEL ============
function KeeperPanel({ keeper, kstate, isActive, onClick, onAbility, apLeft, places }) {
  const pos = places.find(p=>p.id===kstate.pos);
  return (
    <div className={`kp ${isActive?'active':''}`} onClick={onClick}>
      <div className="row">
        <div>
          <div className="name">{keeper.name}</div>
          <div className="spec">{keeper.spec} 특화</div>
        </div>
        <div className="short">{keeper.short}</div>
      </div>
      <div className="stats">
        {['시간','생명','흐름','사람'].map(c=>(
          <div className="stat" key={c}>
            <div className="l">{c}</div>
            <div className="v">{keeper.stats[window.GAME.CORE_KEY[c]]}</div>
          </div>
        ))}
      </div>
      <div className="pos">현재 위치 · {window.GAME.isRegular(kstate.pos) ? '일반칸 (쉬어가는 곳)' : (pos?.name || '—')}</div>
      <div className="ability">
        <strong>습관 · {keeper.passiveLabel || ''}</strong> {keeper.passive}<br/>
        <strong>재주 · {keeper.activeLabel}</strong> {keeper.active}
      </div>
      <button className="btn ghost" style={{marginTop:10, fontSize:11, padding:'7px 10px'}}
        disabled={!keeper.activeLabel || apLeft < 2}
        title={!keeper.activeLabel ? '상인은 습관 전용 — 재주 없음' : (apLeft >= 2 ? `${keeper.activeLabel} (2 AP)` : 'AP 부족 (2 AP 필요)')}
        onClick={(e)=>{e.stopPropagation(); if (keeper.activeLabel && apLeft >= 2) onAbility();}}>
        재주 발동 <span className="cost">{keeper.activeLabel ? '2 AP' : '습관 전용'}</span>
      </button>
    </div>
  );
}

// ============ MODAL WRAPPER ============
function Modal({ children, className }) {
  return <div className="modal-back"><div className={`modal ${className||''}`}>{children}</div></div>;
}

// ============ TEST CARD FLIP ============
function TestCardFlip({ value, onDone, label }) {
  const [flipped, setFlipped] = useState(false);
  useEffect(() => {
    const t = setTimeout(()=>setFlipped(true), 400);
    const t2 = setTimeout(()=>onDone(), 1700);
    return () => { clearTimeout(t); clearTimeout(t2); };
  }, []);
  const cls = value > 0 ? 'win' : value < -1 ? 'lose' : '';
  return (
    <div className={`card ${cls} ${flipped?'flipped':''}`}>
      <div className="face back"><div className="mark">시</div></div>
      <div className="face front">
        <div className="big">{value > 0 ? '+'+value : value}</div>
        <div className="lbl">{label || '시험'}</div>
      </div>
    </div>
  );
}

// ============ MAIN MENU ============
function MainMenu({ onPlay, onHowTo, onDebugJump }) {
  const [debugOpen, setDebugOpen] = useState(false);
  return (
    <div className="screen menu-screen">
      <div className="menu-stage">
        <div className="menu-kicker">2026 서울 플레이업 AI 게임 챌린지</div>
        <div className="menu-title-img" role="img" aria-label="비밀 유토피아 · 세계보존프로젝트"></div>
        <div className="menu-narration">
          “{window.GAME.INTRO_NARR}”
        </div>

        <div className="menu-actions">
          <button className="btn primary big" onClick={onPlay}>
            <span className="lbl">오늘 밤 시작</span>
            <span className="cap">PLAY</span>
          </button>
          <button className="btn ghost big" onClick={onHowTo}>
            <span className="lbl">게임 방법</span>
            <span className="cap">RULES</span>
          </button>
        </div>

        <div className="menu-footer">v0.9 · prototype</div>
      </div>

      {/* DEBUG PANEL — 임시 화면 점프 */}
      <div className={`debug-panel ${debugOpen?'open':''}`}>
        <button className="debug-toggle" onClick={()=>setDebugOpen(v=>!v)}>
          {debugOpen ? '×' : 'DEBUG'}
        </button>
        {debugOpen && (
          <div className="debug-body">
            <div className="debug-title">화면 점프</div>
            <button className="debug-btn" onClick={()=>onDebugJump('menu')}>메인 메뉴</button>
            <button className="debug-btn" onClick={()=>onDebugJump('howto')}>게임 방법</button>
            <button className="debug-btn" onClick={()=>onDebugJump('setup')}>보존가 선택</button>
            <button className="debug-btn" onClick={()=>onDebugJump('playing')}>게임 화면</button>
            <button className="debug-btn" onClick={()=>onDebugJump('mg-time')}>미니게임 · 작몽(시간)</button>
            <button className="debug-btn" onClick={()=>onDebugJump('mg-life')}>미니게임 · 백일몽(생명)</button>
            <button className="debug-btn" onClick={()=>onDebugJump('mg-flow')}>미니게임 · 환몽(흐름)</button>
            <button className="debug-btn" onClick={()=>onDebugJump('mg-people')}>미니게임 · 동상이몽(사람)</button>
            <button className="debug-btn" onClick={()=>onDebugJump('result-win')}>결과 · 승리</button>
            <button className="debug-btn" onClick={()=>onDebugJump('result-lose')}>결과 · 패배</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ============ HOW TO PLAY ============
function HowToPlay({ onBack }) {
  return (
    <div className="screen howto-screen">
      <button className="menu-back" onClick={onBack} aria-label="메인 메뉴로 돌아가기" title="메인 메뉴로">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 6l-6 6 6 6"/>
        </svg>
      </button>
      <div className="howto-stage">
        <header className="howto-header">
          <div className="kicker">HOW TO PLAY</div>
          <h1 className="howto-title">게임 방법</h1>
          <div className="howto-sub">— 한 명의 보존가가 20라운드를 견뎌낸다 —</div>
        </header>

        <div className="howto-grid">
          <section className="howto-sec">
            <div className="howto-h">
              <span className="ord">壹</span>
              <span className="hd">목적</span>
              <span className="hd-en">GOAL</span>
            </div>
            <div className="howto-body">
              <div className="howto-row good">
                <span className="lab">승리</span>
                <span><b>20라운드</b>를 완주한다. 그게 전부.<br/><span style={{color:'var(--g400)',fontSize:12}}>보존한 명소 수는 결말의 N% 보존도로 기록된다.</span></span>
              </div>
              <div className="howto-row bad">
                <span className="lab">패배</span>
                <span>체념 농도 <b>10</b> 도달 · 절망(실망 4+) 명소 <b>3곳 동시</b> 발생.</span>
              </div>
            </div>
          </section>

          <section className="howto-sec">
            <div className="howto-h">
              <span className="ord">貳</span>
              <span className="hd">행동</span>
              <span className="hd-en">ACTIONS</span>
            </div>
            <div className="howto-body">
              <div className="howto-actions">
                <div className="act-card"><span className="cost">1 AP</span><b>이동</b><span className="desc">인접한 명소·일반 칸으로.</span></div>
                <div className="act-card"><span className="cost">1 AP</span><b>희망 배치 <span className="g">希</span></b><span className="desc">현 명소에 희망 +1. 실망이 있으면 1개 상쇄 · 체념 −1.</span></div>
                <div className="act-card"><span className="cost">3 AP</span><b>보존 시도</b><span className="desc">희망 3+ 명소만. 성공 체념 −3 · 실패 체념 +1.</span></div>
                <div className="act-card"><span className="cost">1~2 AP</span><b>재주 발동</b><span className="desc">보존가 고유 능력 (2 AP).</span></div>
              </div>
            </div>
          </section>

          <section className="howto-sec">
            <div className="howto-h">
              <span className="ord">參</span>
              <span className="hd">한 라운드</span>
              <span className="hd-en">ROUND</span>
            </div>
            <div className="howto-body">
              <ol className="howto-flow">
                <li><span><b>AP 4</b>를 한 보존가가 모두 사용한다.</span></li>
                <li><span>명소 진입 시 그 명소의 <b>소원 카드 1장</b>이 발동한다.</span></li>
                <li><span>라운드 종료 시 <b>시련 카드</b>가 공개된다 — R4/R8/R12/R16 자정에 +1장.</span></li>
                <li><span><b>비극 카드</b> 공개 시 체념 <b>+3</b>.</span></li>
              </ol>
            </div>
          </section>
        </div>

        <div className="howto-foot">
          <button className="btn primary" onClick={onBack}>알겠어, 시작하자</button>
        </div>
      </div>
    </div>
  );
}

// ============ KEEPER SELECT (직업 선택) ============
function KeeperSelect({ onStart, onBack }) {
  const [picked, setPicked] = useState([]);
  const [open, setOpen] = useState(null); // index of keeper currently shown in modal
  const keepers = window.GAME.KEEPERS;
  const togglePick = (id) => setPicked(p =>
    p.includes(id) ? [] : [id]   // v9: 단 1명만 선택
  );
  const k = open !== null ? keepers[open] : null;
  const isPicked = k ? picked.includes(k.id) : false;
  const canPickMore = picked.length < 1;

  return (
    <div className="screen kselect-screen">
      <button className="menu-back" onClick={onBack} aria-label="메인 메뉴로 돌아가기" title="메인 메뉴로">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 6l-6 6 6 6"/>
        </svg>
      </button>

      <header className="kselect-header">
        <h1 className="kselect-title">보존가 선택</h1>
        <div className="kselect-sub">오늘 밤을 함께할 한 사람 · <b>{picked.length}/1</b></div>
      </header>

      <div className="kcard-row">
        {keepers.map((kk, i) => {
          const pickIdx = picked.indexOf(kk.id);
          return (
            <button
              key={kk.id}
              type="button"
              className={`kcard ${pickIdx>=0?'picked':''} ${open===i?'lifted':''}`}
              onClick={() => setOpen(i)}>
              <div className="kcard-art" aria-hidden="true">
                <div className="placeholder-frame">
                  <span className="glyph">{kk.glyph}</span>
                  <span className="placeholder-tag">ILLUST</span>
                </div>
              </div>
              <div className="kcard-meta">
                <div className="spec">{kk.spec}</div>
                <div className="name">{kk.name}</div>
              </div>
              {pickIdx >= 0 && <div className="pick-badge">{pickIdx+1}</div>}
            </button>
          );
        })}
      </div>

      <div className="kstart-wrap">
        <button
          className="btn primary big"
          disabled={picked.length!==1}
          onClick={()=>onStart(picked)}>
          <span className="lbl">게임 시작</span>
          <span className="cap">{picked.length}/1 · START →</span>
        </button>
      </div>

      {k && (
        <KeeperDetailModal
          k={k}
          isPicked={isPicked}
          canPick={isPicked || canPickMore}
          onPick={() => togglePick(k.id)}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

function KeeperDetailModal({ k, isPicked, canPick, onPick, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="kdetail-back" onClick={onClose}>
      <div className="kdetail-stage" onClick={e => e.stopPropagation()}>
        <div className="kdetail-modal">
          <button className="kdetail-close" onClick={onClose} aria-label="닫기">×</button>
          <div className="kd-spec">{k.spec}</div>
          <h2 className="kd-name">{k.name}</h2>
          <div className="kd-short">{k.short} · <span className="g">{k.glyph}</span></div>

          <div className="kd-stats">
            {['시간','생명','흐름','사람'].map(c => (
              <div className="stat" key={c}>
                <div className="lab">{c}</div>
                <div className="val">{k.stats[window.GAME.CORE_KEY[c]]}</div>
              </div>
            ))}
          </div>

          {k.quote && (
            <blockquote className="kd-quote">
              <span className="kd-quote-mark" aria-hidden="true">“</span>
              <p className="kd-quote-txt">{k.quote}</p>
              {k.quoteSrc && <cite className="kd-quote-src">— {k.quoteSrc}</cite>}
            </blockquote>
          )}

          {k.lore && (
            <p className="kd-lore">{k.lore}</p>
          )}

          <div className="kd-abilities">
            <div className="ab-row">
              <span className="tag">습관</span>
              {!k.wip && k.passiveLabel && <span className="ab-label">{k.passiveLabel}</span>}
              <span className="txt">{k.wip ? <em style={{color:'var(--g400)',fontStyle:'normal'}}>미정</em> : k.passive}</span>
            </div>
            <div className="ab-row">
              <span className="tag">재주</span>
              {!k.wip && k.activeLabel && <span className="ab-label">{k.activeLabel}</span>}
              <span className="txt">{(k.wip || !k.active) ? <em style={{color:'var(--g400)',fontStyle:'normal'}}>미정</em> : k.active}</span>
            </div>
          </div>

          <button
            className={`btn ${isPicked?'danger':'primary'} kd-pick`}
            onClick={onPick}
            disabled={!canPick}>
            {isPicked ? '선택 해제' : (canPick ? (k.pickVerb || '이 보존가 선택') : '이미 선택됨')}
          </button>
        </div>

        <div className="kdetail-bigcard" aria-hidden="true">
          <div className="placeholder-frame big">
            <span className="glyph">{k.glyph}</span>
            <span className="placeholder-tag">ILLUSTRATION · 추후 추가</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============ RESULT (v2) — 스케치 기반 풀스크린 결과 ============
function ResultScreen({ state, onRestart, onToMenu }) {
  const G = window.GAME;
  const { win, reason, narration } = state.result;
  const preserved = G.PLACES.filter(p => state.places[p.id].preserved);
  const preservedCount = preserved.length;
  const totalPlaces = G.PLACES.length;

  // ===== 점수 계산 (v9) — 보존률 100% 비중 + 생존 보너스 =====
  // 승리(20라운드 생존): 보존률 기반 (50~100)
  // 패배: 보존률 기반 + 35 상한
  const preservePct = (preservedCount / totalPlaces) * 100;
  const N = win
    ? Math.max(50, Math.min(100, Math.round(50 + preservePct / 2)))
    : Math.min(35, Math.round(preservePct * 0.35));

  // ===== 결말 챕터 제목 (v9 — 생존 N% 기반) =====
  const chapterTitle = (() => {
    if (!win) return '도시는 잠시 마음을 잃었다';
    if (preservedCount >= 11) return '마지막 밤, 새벽이 천천히 왔다';
    if (preservedCount >= 9)  return '오래된 도시가 눈을 떴다';
    if (preservedCount >= 6)  return '지키고 남은 것들';
    if (preservedCount >= 3)  return '겨우, 그러나 분명히';
    return '아무도 보지 못한 새벽';
  })();

  // ===== 플레이 시간 =====
  const elapsedMs = state.startedAt ? Date.now() - state.startedAt : 0;
  const elapsedMin = Math.floor(elapsedMs / 60000);
  const elapsedSec = Math.floor((elapsedMs % 60000) / 1000);
  const elapsedStr = elapsedMin > 0
    ? `${elapsedMin}분 ${String(elapsedSec).padStart(2,'0')}초`
    : `${elapsedSec}초`;

  // ===== 도전과제 (v9 — 생존제) =====
  const challenges = [
    { ok: win,                                       lbl: '20라운드를 완주하기' },
    { ok: preservedCount >= 6,                       lbl: '여섯 곳 이상 보존하기' },
    { ok: preservedCount >= 9,                       lbl: '아홉 곳 이상 보존하기' },
    { ok: (state.maxResign || 0) <= 4,               lbl: '체념 4 이하로 견디기' },
    { ok: (state.despairAppearances || 0) === 0,     lbl: '절망 단 한 번도 출현 없이' },
  ];

  // ===== 승리/패배 표시 (v9 — 단순 표시) =====
  const winMode = win
    ? `세계의 ${Math.round(preservePct)}% 보존 · 20라운드 완주`
    : reason;

  return (
    <div className="r2-screen">
      {/* ============ 왼쪽 패널 — 점수 & 다음 도전 ============ */}
      <div className="r2-left">
        <div className="r2-kicker">
          <span>{String(state.round).padStart(2,'0')}번째 밤</span>
          <span className="dot">·</span>
          <span>{win ? '보존' : '후퇴'}</span>
        </div>

        <h1 className="r2-score-line">
          세계를
          <span className={`r2-score ${win?'win':'lose'}`}>
            <span className="num">{N}</span><span className="pct">%</span>
          </span>
          <br/>
          보존하였습니다.
        </h1>

        <div className="r2-cube-frame" aria-label="보존도 큐브 (추후 구현)">
          <div className="r2-cube-art">
            <div className="r2-cube-fill" style={{height: `${(preservedCount/totalPlaces)*100}%`}}/>
            <div className="r2-cube-wave"/>
            <div className="r2-cube-glass"/>
            <span className="r2-cube-spark r2-cube-spark-tl">＋</span>
            <span className="r2-cube-spark r2-cube-spark-tr">＋</span>
            <span className="r2-cube-spark r2-cube-spark-bl">✦</span>
            <span className="r2-cube-spark r2-cube-spark-br">✦</span>
          </div>
          <div className="r2-cube-cap">보존도 큐브 · placeholder</div>
        </div>

        <div className="r2-actions">
          <button className="btn r2-btn" onClick={onToMenu}>
            <span className="lbl">메인 메뉴</span>
          </button>
        </div>
      </div>

      {/* ============ 오른쪽 패널 — 결말 & 통계 & 지도 & 타임라인 ============ */}
      <div className="r2-right">
        <ResultChapter state={state} title={chapterTitle} narration={narration}/>
        <div className="r2-stats-row">
          <ResultStats state={state} winMode={winMode} elapsed={elapsedStr}
            preservedCount={preservedCount}/>
        </div>
        <ResultTimeline state={state}/>
      </div>
    </div>
  );
}

// ===== 결말 챕터 헤더 =====
function ResultChapter({ state, title, narration }) {
  const { win } = state.result;
  const quote = window.GAME.RESULT_QUOTES[win ? 'win' : 'lose'];

  return (
    <div className="r2-chapter">
      {quote && (
        <blockquote className="r2-result-quote">
          <span className="r2-result-quote-mark">&ldquo;</span>
          <p className="r2-result-quote-txt">{quote.text}</p>
          {quote.src && <cite className="r2-result-quote-src">— {quote.src}</cite>}
        </blockquote>
      )}
    </div>
  );
}

// ===== 통계 카드 =====
function ResultStats({ state, winMode, elapsed, preservedCount }) {
  const round = state.round;
  const roundMax = 20;
  return (
    <div className="r2-stats">
      <Stat lbl="플레이 시간">
        <span className="val">{elapsed}</span>
      </Stat>
      <Stat lbl="보존 구역">
        <span className="val"><b>{preservedCount}</b> 곳</span>
      </Stat>
      <Stat lbl={state.result.win ? "승리 방식" : "패배 방식"}>
        <span className="val small">{winMode}</span>
      </Stat>
      <Stat lbl="최종 체념">
        <span className="val"><b>{state.resign}</b><span className="of">/10</span></span>
      </Stat>
      <Stat lbl="피크 체념">
        <span className="val"><b>{state.maxResign || 0}</b><span className="of">/10</span></span>
      </Stat>
      <Stat lbl="절망 출현">
        <span className="val"><b>{state.despairAppearances || 0}</b> 회</span>
      </Stat>
      <Stat lbl="진행 라운드" inline>
        <div className="r2-round-bar">
          <div className="r2-round-fill" style={{width: `${(round/roundMax)*100}%`}}/>
          <div className="r2-round-tick start">1</div>
          <div className="r2-round-marker" style={{left: `${(round/roundMax)*100}%`}}>{round}</div>
          <div className="r2-round-tick end">{roundMax}</div>
        </div>
      </Stat>
    </div>
  );
}

function Stat({ lbl, cap, children, inline }) {
  return (
    <div className={`r2-stat ${inline?'wide':''}`}>
      <div className="r2-stat-h">
        <span className="lbl">{lbl}</span>
      </div>
      <div className="r2-stat-b">{children}</div>
    </div>
  );
}

// ===== 서울 지도 + 보존 마커 =====
// ===== 보존 기록 타임라인 =====
function ResultTimeline({ state }) {
  const G = window.GAME;
  const maxRound = Math.max(state.round, 20);
  // 이벤트 수집
  const preserveEvents = (state.preserveLog || []).map(e => {
    const p = G.PLACES.find(x => x.id === e.pid);
    return { round: e.round, kind: 'preserve', pid: e.pid, label: p ? p.name : '', core: p ? p.core : null };
  });
  const despairEvents = (state.despairLog || []).map(e => {
    const p = G.PLACES.find(x => x.id === e.pid);
    return { round: e.round, kind: 'despair', pid: e.pid, label: p ? p.name : '', core: p ? p.core : null };
  });
  // 각 라운드내 인덱스 부여 (스택 계산용)
  const indexed = (arr) => {
    const byRound = {};
    return arr.map(e => {
      const k = e.round;
      byRound[k] = (byRound[k] || 0) + 1;
      return { ...e, stack: byRound[k] - 1 };
    });
  };
  const pres = indexed(preserveEvents.sort((a,b) => a.round - b.round));
  const desp = indexed(despairEvents.sort((a,b) => a.round - b.round));

  return (
    <div className="r2-timeline">
      <div className="r2-timeline-h">
        <span className="lbl">보존 기록</span>
        <span className="cap">총 {preserveEvents.length + despairEvents.length}건</span>
      </div>
      <div className="r2-timeline-track">
        <div className="r2-tl-line"/>
        {/* 라운드 눈금 */}
        {Array.from({length: maxRound}, (_, i) => i + 1).map(r => (
          <div key={`tk-${r}`} className="r2-tl-tick"
               style={{left: `${((r - 0.5)/maxRound)*100}%`}}>
            <div className="bar"/>
            <span className="rd">{r}</span>
          </div>
        ))}
        {/* 이벤트 마커 — 위에는 보존, 아래에는 절망 */}
        {[...pres, ...desp].map((e, i) => {
          const left = ((e.round - 0.5)/maxRound)*100;
          const isPreserve = e.kind === 'preserve';
          const baseOffset = 18 + e.stack * 16;
          const isRightEdge = left > 80;
          const isLeftEdge = left < 8;
          return (
            <div key={i}
                 className={`r2-tl-event ${e.kind} ${isRightEdge?'edge-r':''} ${isLeftEdge?'edge-l':''}`}
                 style={{
                   left: `${left}%`,
                   top: isPreserve ? `calc(50% - ${baseOffset}px)` : `calc(50% + ${baseOffset}px)`,
                 }}>
              <span className="stem"
                style={{height: `${baseOffset - 4}px`,
                        top: isPreserve ? '100%' : 'auto',
                        bottom: isPreserve ? 'auto' : '100%'}}/>
              <span className="mk">{isPreserve ? '◆' : '✕'}</span>
              <span className="lb">{e.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

window.UI = { Board, KeeperPanel, Modal, TestCardFlip, MainMenu, KeeperSelect, HowToPlay, ResultScreen, NightBar, ResignBlock, CoresBlock, KeeperIconRow, LogOverlay, EndRoundButton };

// ============ NIGHT BAR (top-left) ============
function NightBar({ round }) {
  const section = Math.min(5, Math.ceil(round / 4));
  // 달 5개 사이 4군데 gap 위치 (strip 이미지 폭 기준 %)
  // 이미지 비율에 따라 조정 필요
  const gaps = ['17%', '35%', '52%', '70%'];
  return (
    <div className="night-bar">
      <div className="night-brand">
        <img className="brand-tag-img" src={(window.__resources&&window.__resources.titlePng)||"uploads/title.png"} alt="비밀 유토피아"/>
        <div className="night-label">
          <span className="night-num">{String(round).padStart(2,'0')}</span>
          <span className="night-of">/ 20</span>
        </div>
      </div>
      <div className="moon-strip-wrap">
        <img
          className="moon-progress"
          src={(window.__resources&&window.__resources['moon'+section])||`uploads/moon${section}.png`}
          alt={`${section}번째 자정`}
          title={`R${round} · ${section}번째 구간`}
        />
        {gaps.map((x, i) => (
          <div key={i} className="moon-gap-diamonds" style={{left: x}}>
            {[1,2,3,4].map(d => {
              const active = round >= i * 4 + d;
              return <span key={d} className={`moon-diamond ${active ? 'on' : ''}`}>◆</span>;
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

// ============ RESIGN BLOCK (left top) ============
function ResignBlock({ value, max=10 }) {
  return (
    <div className="resign-block">
      <div className="label">
        <span>체념의 농도</span>
        <span className="val">{value}<span className="max">/{max}</span></span>
      </div>
      <div className="resign-bar">
        {Array.from({length:max}).map((_,i) => (
          <div key={i} className={`seg ${i < value ? 'on':''} ${i >= 7 ? 'crit':''}`}/>
        ))}
      </div>
      <div className="sub">
        {value < 5 ? '도시는 아직 조용히 듣고 있다.' :
         value < 7 ? '한숨이 길어진다. 곧 흔들림이 번질지도.' :
         value < 10 ? '체념이 짙어진다. 밤이 무거워졌다.' :
         '도시가 마음을 잃었다.'}
      </div>
    </div>
  );
}

// ============ CORES BLOCK (preservation status per core) ============
function CoresBlock({ state }) {
  const { PLACES } = window.GAME;
  const cores = [
    { key:'time',   ko:'시간', icon:<TimeIcon/> },
    { key:'life',   ko:'생명', icon:<LifeIcon/> },
    { key:'flow',   ko:'흐름', icon:<FlowIcon/> },
    { key:'people', ko:'사람', icon:<PeopleIcon/> },
  ];
  return (
    <>
      <div className="section-h">보존 현황 <span className="v">{PLACES.filter(p=>state.places[p.id].preserved).length}/{PLACES.length}</span></div>
      <div className="core-list">
        {cores.map(c => {
          const list = PLACES.filter(p=>p.core===c.ko);
          const done = list.filter(p=>state.places[p.id].preserved).length;
          return (
            <div className={`core-row ${c.key}`} key={c.key}>
              <div className="core-icon">{c.icon}</div>
              <div className="core-meta">
                <div className="nm">
                  <span>{c.ko}</span>
                  <span className="cnt"><b>{done}</b>/{list.length}</span>
                </div>
                <div className="core-bar" style={{gridTemplateColumns:`repeat(${list.length},1fr)`}}>
                  {list.map((_,i) => <div key={i} className={`seg ${i<done?'on':''}`}/>)}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

// simple monoline SVG icons for the 4 결 — kept small & geometric
function TimeIcon(){ return <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4" style={{color:'var(--time)'}}>
  <circle cx="7" cy="7" r="5"/><path d="M7 4v3l2 1.5"/></svg>; }
function LifeIcon(){ return <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4" style={{color:'#8a9670'}}>
  <path d="M7 12c0-4 0-7 4-9-1 4-2 6-4 9z"/><path d="M7 12c0-4 0-7-4-9 1 4 2 6 4 9z"/></svg>; }
function FlowIcon(){ return <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4" style={{color:'#7d8895'}}>
  <path d="M2 5c1.5-1.5 3-1.5 4.5 0S10 6.5 12 5"/><path d="M2 9c1.5-1.5 3-1.5 4.5 0S10 10.5 12 9"/></svg>; }
function PeopleIcon(){ return <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4" style={{color:'#c08a78'}}>
  <circle cx="5" cy="5.5" r="2"/><circle cx="9.5" cy="6.5" r="1.5"/><path d="M2 11.5c.5-1.8 2-2.5 3-2.5s2.5.7 3 2.5"/><path d="M8 11.5c.4-1.3 1.3-1.8 2-1.8s1.6.5 2 1.8"/></svg>; }

// ============ KEEPER ICON ROW (right column compact view) ============
function KeeperIconRow({ state, onKeeperClick, onAbility, apLeft, onTokenClick, onTryPreserve }) {
  const G = window.GAME;
  const [hoveredKid, setHoveredKid] = useState(null);
  // show the 2 selected as icon cells; hover reveals full detail card below
  const detailKid = hoveredKid || null;
  const detailK = detailKid ? G.KEEPERS.find(x=>x.id===detailKid) : null;
  const detailKstate = detailKid ? state.keepers[detailKid] : null;
  return (
      <div className="keepers-block">
      <div className="keeper-icon-row">
        {state.selectedKeepers.map(kid => {
          const k = G.KEEPERS.find(x=>x.id===kid);
          const ks = state.keepers[kid];
          const active = kid === state.activeKeeperId;
          const canAbility = active && apLeft >= 2 && !!k.activeLabel && !k.wip;
          return (
            <div key={kid}
              className={`keeper-icon-cell ${active?'active':''}`}
              onClick={()=>onKeeperClick(kid)}
              title="클릭하여 활성 보존가 전환">
              <div className="avatar" aria-hidden="true"
                onMouseEnter={()=>setHoveredKid(kid)}
                onMouseLeave={()=>setHoveredKid(null)}>
                <div className="placeholder-frame">
                  <span className="glyph">{k.glyph}</span>
                  <span className="placeholder-tag">ILLUST</span>
                </div>
                {hoveredKid === kid && (
                  <div className="keeper-pop">
                    <div className="kpop-head">
                      <div className="kpop-name">{k.name}</div>
                      <div className="kpop-spec">{k.spec} 특화 · {k.short}</div>
                    </div>
                    <div className="kpop-stats">
                      {['시간','생명','흐름','사람'].map(c=>(
                        <div className="s" key={c}>
                          <span className="l">{c}</span>
                          <b>{k.stats[G.CORE_KEY[c]]}</b>
                        </div>
                      ))}
                    </div>
                    <div className="kpop-pos">위치 · {G.isRegular(ks.pos) ? '일반칸 (쉬어가는 곳)' : (G.PLACES.find(p=>p.id===ks.pos)?.name || '—')}</div>
                    <div className="kpop-ab">
                      <div><b>습관{k.passiveLabel?` · ${k.passiveLabel}`:''}.</b> {k.wip ? '미정' : k.passive}</div>
                      <div><b>재주{!k.wip&&k.activeLabel?` · ${k.activeLabel}`:''}.</b> {(k.wip || !k.active) ? '미정' : k.active}</div>
                    </div>
                  </div>
                )}
              </div>
              <div className="nm">{k.short}</div>
              {active && (() => {
                // 액션 버튼들 — 현재 위치 기준 (희망 +1, 구호) + 어디서나 (보존 시도)
                const pos = ks.pos;
                const atPlace = pos && !G.isRegular(pos) ? G.PLACES.find(p=>p.id===pos) : null;
                const placeState = atPlace ? state.places[atPlace.id] : null;
                const canHope    = !!(atPlace && placeState && !placeState.preserved && apLeft >= 1);
                const canRelief  = !!(atPlace && placeState && !placeState.preserved && placeState.dis >= 1 && apLeft >= 1);
                // 보존 시도 — 3 AP 만 있으면 활성 (v2: 체념 7 트리거 폐기)
                const canPreserve = !!(apLeft >= 3);
                const anyPreservable = G.PLACES.some(p => {
                  const psx = state.places[p.id];
                  return psx && !psx.preserved && psx.hope >= 3;
                });
                const here = atPlace ? atPlace.name : '일반칸';
                return (
                  <div className="cell-actions">
                    <button className="cell-ability"
                      disabled={!canAbility}
                      onClick={(e)=>{e.stopPropagation(); if (canAbility) onAbility();}}
                      title={k.wip ? '아직 미정인 능력' : (!k.activeLabel ? '상인은 습관 전용 — 재주 없음' : (apLeft >= 2 ? `${k.activeLabel} (2 AP)` : 'AP 부족 (2 AP 필요)'))}>
                      재주 발동 <span className="cost">{k.wip ? '미정' : (k.activeLabel ? '2 AP' : '습관 전용')}</span>
                    </button>
                    <button className="cell-ability"
                      disabled={!canHope}
                      onClick={(e)=>{e.stopPropagation(); if (onTokenClick && canHope) onTokenClick('hope');}}
                      title={canHope ? `[${here}]에 희망 +1 (1 AP)` : '명소 위에서 사용 가능'}>
                      희망 배치 <span className="cost">1 AP</span>
                    </button>
                    <button className="cell-ability"
                      disabled={!canPreserve}
                      onClick={(e)=>{e.stopPropagation(); if (onTryPreserve && canPreserve) onTryPreserve();}}
                      title={!canPreserve ? 'AP 부족 (3 AP 필요)' : (anyPreservable ? '보존 시도 — 희망 3개 이상인 명소 (3 AP) · 성공 시 체념 −3' : '아직 희망 3개 이상 모인 명소가 없음')}>
                      보존 시도 <span className="cost">3 AP</span>
                    </button>
                  </div>
                );
              })()}
            </div>
          );
        })}
      </div>
      </div>
  );
}

// ============ END ROUND BUTTON ============
function EndRoundButton({ round, ap, onClick }) {
  const canEnd = ap === 0;
  return (
    <div className="end-round-wrap">
      <div className="end-round-meta">
        ROUND<br/><b>{String(round).padStart(2,'0')}/20</b>
      </div>
      <button className="end-round-btn" onClick={onClick} disabled={!canEnd}
        title={canEnd ? '라운드 종료 — 시련 카드 공개' : `AP를 모두 소모해야 라운드를 넘길 수 있습니다 (남은 AP: ${ap})`}>
        <span className="pulse"/>
        <span className="play-icon"/>
      </button>
    </div>
  );
}

// ============ LOG OVERLAY (semi-transparent, floating over board) ============
function LogOverlay({ log, inline }) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className={`log-overlay ${collapsed?'collapsed':''} ${inline?'inline':''}`} onClick={()=>{ if (collapsed) setCollapsed(false); }}>
      <div className="log-head">
        <span>오늘 밤의 기록</span>
        <span className="toggle" onClick={(e)=>{ e.stopPropagation(); setCollapsed(v=>!v); }}>{collapsed?'＋':'－'}</span>
      </div>
      {!collapsed && log.slice(0,30).map((l,i)=>(
        <div key={i} className={`l ${l.kind||''}`}>
          <span className="r">R{l.r}</span>
          <span>{l.text}</span>
        </div>
      ))}
    </div>
  );
}
