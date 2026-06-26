// === 미니게임 (꿈) for 비밀 유토피아 ===
// 시험형 소원 카드가 뽑히면, 보존가는 명소의 꿈속으로 들어가 미니게임으로 판정한다.
// 결과 보정값(+1 / 0 / -1 / -2)이 기존 시험카드 값을 대체한다.

const { useState, useEffect, useRef, useCallback } = React;

// ---- 보정값(밴드) 메타 ----
function bandMeta(v) {
  if (v >= 1)  return { label:'매우 잘함', tone:'best', mark:'＋1' };
  if (v === 0) return { label:'잘함',     tone:'ok',   mark:'0'  };
  if (v === -1)return { label:'보통',     tone:'miss', mark:'−1' };
  return            { label:'실패',     tone:'fail', mark:'−2' };
}

// =====================================================================
//  1. 작몽 (作夢) · 시간 — 영사기 게이지 멈추기
// =====================================================================
function ProjectorGame({ place, resign, onFinish }) {
  // target: 금빛 실금(선명 구간) 위치 (0~1)
  const targetRef = useRef(0.18 + Math.random() * 0.64);
  const target = targetRef.current;

  const [pos, setPos] = useState(0);     // 게이지 마커 위치 0~1
  const [stopped, setStopped] = useState(false);
  const [band, setBand] = useState(null); // 멈춘 뒤 결과 보정값

  // 체념 농도(0~10)가 높을수록 게이지가 빨라진다
  const speed = 0.85 + (resign || 0) * 0.06; // 화면 폭/초
  const posRef = useRef(0);
  const dirRef = useRef(1);
  const rafRef = useRef(null);
  const lastRef = useRef(null);
  const stoppedRef = useRef(false);

  useEffect(() => {
    const tick = (t) => {
      if (lastRef.current == null) lastRef.current = t;
      const dt = Math.min(0.05, (t - lastRef.current) / 1000);
      lastRef.current = t;
      let p = posRef.current + dirRef.current * speed * dt;
      if (p >= 1) { p = 1; dirRef.current = -1; }
      if (p <= 0) { p = 0; dirRef.current = 1; }
      posRef.current = p;
      setPos(p);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [speed]);

  const doStop = useCallback(() => {
    if (stoppedRef.current) return;
    stoppedRef.current = true;
    cancelAnimationFrame(rafRef.current);
    setStopped(true);
    const dist = Math.abs(posRef.current - targetRef.current);
    // 표준 난이도 거리 밴드
    let v;
    if (dist <= 0.028) v = 1;
    else if (dist <= 0.095) v = 0;
    else if (dist <= 0.20) v = -1;
    else v = -2;
    setBand(v);
    // 잠깐 결과 장면을 보여준 뒤 셸로 전달
    setTimeout(() => onFinish(v), 1150);
  }, [onFinish]);

  // 스페이스/엔터/클릭으로 멈춤
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); doStop(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doStop]);

  // 마커가 실금에 가까울수록 추억 장면이 선명해진다
  const dist = Math.abs((stopped ? posRef.current : pos) - target);
  const clarity = Math.max(0, 1 - dist / 0.30); // 0~1
  const blur = (1 - clarity) * 7;
  const sceneOpacity = 0.35 + clarity * 0.65;

  return (
    <div className="mg-stage mg-projector" onClick={doStop} title="클릭하여 멈추기">
      {/* 영사 스크린 — 추억 장면 (배경 에셋 자리) */}
      <div className="mg-screen">
        <div className="mg-scene-slot"
             style={{ filter:`blur(${blur.toFixed(2)}px) sepia(.35)`, opacity:sceneOpacity }}>
          <div className="mg-scene-grid"></div>
          <div className="mg-scene-tag">추억 · {place} · 배경 에셋</div>
        </div>
        {/* 영사기 빛 깜빡임 라인 */}
        <div className="mg-flicker"></div>
        {stopped && band != null && (
          <div className={`mg-screen-verdict ${bandMeta(band).tone}`}>
            {clarity > 0.7 ? '선명하게 떠올랐다' : clarity > 0.35 ? '어렴풋이 떠올랐다' : '흐릿하게 스쳐갔다'}
          </div>
        )}
      </div>

      {/* 게이지 */}
      <div className="mg-gauge-wrap">
        <div className="mg-gauge">
          {/* 선명 구간(금빛 실금) + 허용 밴드 */}
          <div className="mg-gauge-band" style={{ left:`${(target-0.095)*100}%`, width:`${0.19*100}%` }}></div>
          <div className="mg-gauge-line" style={{ left:`${target*100}%` }}></div>
          {/* 마커 */}
          <div className={`mg-gauge-marker ${stopped?'stopped':''}`} style={{ left:`${pos*100}%` }}></div>
        </div>
        <div className="mg-gauge-hint">
          {stopped ? bandMeta(band ?? 0).label : '금빛 실금에 맞춰 — 클릭 / Space 로 멈추기'}
        </div>
      </div>
    </div>
  );
}

// =====================================================================
//  2. 백일몽 (白日夢) · 생명 — 낙하물 받기
// =====================================================================
function OrchardGame({ place, resign, onFinish }) {
  const FIELD = useRef(null);
  const TYPES = [
    { k:'pinecone', glyph:'씨앗', size:34 },
    { k:'acorn',    glyph:'도토리', size:34 },
    { k:'birch',    glyph:'잎',   size:32 },
    { k:'maple',    glyph:'단풍', size:34 },
    { k:'berries',  glyph:'열매', size:34 },
    { k:'peapod',   glyph:'꼬투리', size:34 },
  ];
  const MAX_SPAWN = 15;
  const MAX_MISS = 5;
  const CATCH_HALF = 0.12; // 바구니 잡기 허용폭 (필드 폭 비율)

  // 체념 농도(0~10) → 빠르고 많아진다
  const r = resign || 0;
  const fallDur = Math.max(1.5, 2.7 - r * 0.11);   // 초
  const spawnGap = Math.max(420, 820 - r * 38);    // ms

  const itemsRef = useRef([]);   // {id,x,born,type,state:'fall'|'caught'|'miss'}
  const basketRef = useRef(0.5);
  const caughtRef = useRef(0);
  const missRef = useRef(0);
  const spawnedRef = useRef(0);
  const startRef = useRef(null);
  const lastSpawnRef = useRef(0);
  const rafRef = useRef(null);
  const doneRef = useRef(false);

  const [, force] = useState(0);
  const [basket, setBasket] = useState(0.5);
  const [caught, setCaught] = useState(0);
  const [miss, setMiss] = useState(0);
  const [pop, setPop] = useState(null); // 잡은 순간 연출

  const finish = useCallback((c, m) => {
    if (doneRef.current) return;
    doneRef.current = true;
    cancelAnimationFrame(rafRef.current);
    // 표준 난이도 밴드
    let v;
    if (m >= MAX_MISS)      v = c >= 8 ? -1 : -2;
    else if (c >= 12)       v = 1;
    else if (c >= 8)        v = 0;
    else if (c >= 4)        v = -1;
    else                    v = -2;
    setTimeout(() => onFinish(v), 900);
    setPop({ end:true, v });
  }, [onFinish]);

  useEffect(() => {
    const tick = (t) => {
      if (startRef.current == null) { startRef.current = t; lastSpawnRef.current = t - spawnGap; }
      // 스폰
      if (spawnedRef.current < MAX_SPAWN && t - lastSpawnRef.current >= spawnGap) {
        lastSpawnRef.current = t;
        spawnedRef.current += 1;
        itemsRef.current.push({
          id: 'i'+spawnedRef.current+'_'+Math.floor(t),
          x: 0.08 + Math.random() * 0.84,
          born: t,
          type: TYPES[Math.floor(Math.random() * TYPES.length)],
          state: 'fall',
        });
      }
      // 낙하 & 판정
      const bx = basketRef.current;
      for (const it of itemsRef.current) {
        if (it.state !== 'fall') continue;
        const y = (t - it.born) / (fallDur * 1000);
        it.y = y;
        if (y >= 0.80 && y <= 1.04 && Math.abs(it.x - bx) <= CATCH_HALF) {
          it.state = 'caught';
          caughtRef.current += 1;
          setCaught(caughtRef.current);
          setPop({ x:it.x, glyph:it.type.glyph });
        } else if (y > 1.04) {
          it.state = 'miss';
          missRef.current += 1;
          setMiss(missRef.current);
        }
      }
      // 청소 (caught/miss 표시 후 잠깐 두고 제거)
      itemsRef.current = itemsRef.current.filter(it => it.state === 'fall' || (t - (it.resolvedAt || (it.resolvedAt = t))) < 260);

      // 종료 판정
      if (missRef.current >= MAX_MISS) {
        finish(caughtRef.current, missRef.current);
        return;
      }
      if (spawnedRef.current >= MAX_SPAWN && itemsRef.current.every(it => it.state !== 'fall')) {
        finish(caughtRef.current, missRef.current);
        return;
      }
      force(v => (v + 1) & 1023);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [finish, fallDur, spawnGap]);

  const onMove = (e) => {
    const el = FIELD.current; if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (('clientX' in e) ? e.clientX : e.touches?.[0]?.clientX) - rect.left;
    const x = Math.max(0, Math.min(1, px / rect.width));
    basketRef.current = x;
    setBasket(x);
  };

  return (
    <div className="mg-stage mg-orchard" ref={FIELD}
         onPointerMove={onMove} onTouchMove={onMove}>
      {/* 거대한 나무 (배경 에셋 자리) */}
      <div className="mg-tree">
        <div className="mg-tree-slot">나무 · {place} · 배경 에셋</div>
      </div>

      {/* 낙하물 */}
      {itemsRef.current.map(it => (
        <div key={it.id}
             className={`mg-drop ${it.state}`}
             style={{ left:`${it.x*100}%`, top:`${Math.min(1.02,(it.y||0))*100}%`, fontSize:`12px` }}>
          {it.type.glyph}
        </div>
      ))}

      {/* 바구니 */}
      <div className="mg-basket" style={{ left:`${basket*100}%` }}>
        <div className="mg-basket-shape"></div>
        {pop && !pop.end && <span className="mg-basket-pop">＋</span>}
      </div>

      {/* HUD */}
      <div className="mg-hud">
        <div className="mg-hud-caught"><b>{caught}</b> 받음</div>
        <div className="mg-hud-miss">
          {Array.from({length:MAX_MISS}).map((_,i)=>(
            <span key={i} className={`mg-miss-pip ${i < miss ? 'on':''}`}></span>
          ))}
        </div>
      </div>
      <div className="mg-orchard-hint">마우스로 바구니를 움직여 떨어지는 것을 받으세요</div>
    </div>
  );
}

// =====================================================================
//  3. 환몽 (幻夢) · 흐름 — 이동수단 타고 장애물 피하기 (러너)
// =====================================================================
function RunnerGame({ place, resign, onFinish }) {
  const FIELD = useRef(null);
  const VEHICLES = ['자전거','킥보드','수상택시'];
  const OBSTACLES = ['마감','스트레스','회의','알림','업무'];
  const TREATS = ['커피','꽃','아이스크림','노래'];
  const TARGET = 15;          // 생존 목표(초)
  const r = resign || 0;
  const speed0 = 220 + r * 16;

  // 물리/엔티티 — 모두 ref로 관리하고 force로 렌더
  const W = useRef(590), H = useRef(360);
  const yR = useRef(0), vyR = useRef(0), jumpsR = useRef(0);
  const obsR = useRef([]);     // {id,x,w,h,type,hit}
  const treatR = useRef([]);   // {id,x,y,r,kind,got}
  const progR = useRef(0);
  const livesR = useRef(3);
  const bonusR = useRef(0);
  const invulnR = useRef(0);
  const spawnAccR = useRef(0);
  const nextGapR = useRef(260);
  const lastR = useRef(null);
  const rafR = useRef(null);
  const doneR = useRef(false);

  const [, force] = useState(0);
  const [lives, setLives] = useState(3);
  const [bonus, setBonus] = useState(0);
  const [prog, setProg] = useState(0);
  const [hitFlash, setHitFlash] = useState(false);

  const PW = 30, PH = 34, GROUND = 50;

  const jump = useCallback(() => {
    if (doneR.current) return;
    if (jumpsR.current < 2) {
      vyR.current = jumpsR.current === 0 ? 560 : 510;
      jumpsR.current += 1;
    }
  }, []);

  const finish = useCallback((survived) => {
    if (doneR.current) return;
    doneR.current = true;
    cancelAnimationFrame(rafR.current);
    const p = progR.current, lv = livesR.current, bn = bonusR.current;
    let v;
    if (!survived || lv <= 0) {
      v = p >= 0.6 ? -1 : -2;
    } else {
      v = (lv >= 3 && bn >= 3) ? 1 : (lv >= 2 || bn >= 2) ? 0 : 0;
    }
    setTimeout(() => onFinish(v), 850);
  }, [onFinish]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); jump(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [jump]);

  useEffect(() => {
    if (FIELD.current) { W.current = FIELD.current.clientWidth; H.current = FIELD.current.clientHeight; }
    const tick = (t) => {
      if (lastR.current == null) lastR.current = t;
      const dt = Math.min(0.04, (t - lastR.current) / 1000);
      lastR.current = t;
      const Wv = W.current, Hv = H.current;
      const speed = speed0 * (1 + progR.current * 0.5); // 점점 빨라짐
      const groundTop = Hv - GROUND;

      // 물리
      vyR.current -= 1500 * dt;
      yR.current += vyR.current * dt;
      if (yR.current <= 0) { yR.current = 0; vyR.current = 0; jumpsR.current = 0; }

      // 진행도
      progR.current = Math.min(1, progR.current + dt / TARGET);
      if (invulnR.current > 0) invulnR.current -= dt;

      // 스폰 (공간 간격 일정)
      spawnAccR.current += speed * dt;
      if (spawnAccR.current >= nextGapR.current) {
        spawnAccR.current = 0;
        nextGapR.current = 200 + Math.random() * 150;
        const h = 32 + Math.random() * 26;
        obsR.current.push({ id:'o'+t+Math.random(), x:Wv + 20, w:26 + Math.random()*8, h, type:OBSTACLES[Math.floor(Math.random()*OBSTACLES.length)], hit:false });
        // 가끔 유희 아이템 (점프 궤도에)
        if (Math.random() < 0.45) {
          treatR.current.push({ id:'tr'+t+Math.random(), x:Wv + 90 + Math.random()*60, y:55 + Math.random()*55, r:13, kind:TREATS[Math.floor(Math.random()*TREATS.length)], got:false });
        }
      }

      // 이동 & 충돌
      const px = 70;
      const py = yR.current; // 지면 위 높이
      for (const o of obsR.current) {
        o.x -= speed * dt;
        if (!o.hit && invulnR.current <= 0 &&
            px + PW > o.x && px < o.x + o.w && py < o.h) {
          o.hit = true;
          livesR.current -= 1; setLives(livesR.current);
          invulnR.current = 0.9;
          setHitFlash(true); setTimeout(()=>setHitFlash(false), 220);
        }
      }
      obsR.current = obsR.current.filter(o => o.x > -50);
      for (const it of treatR.current) {
        it.x -= speed * dt;
        if (!it.got) {
          const cx = px + PW/2, cyTop = groundTop - (py + PH/2);
          const ix = it.x, iy = groundTop - it.y;
          if (Math.hypot((ix) - cx, iy - cyTop) < it.r + 18) {
            it.got = true;
            bonusR.current += 1; setBonus(bonusR.current);
          }
        }
      }
      treatR.current = treatR.current.filter(it => it.x > -40 && !it.got);

      setProg(progR.current);
      // 종료
      if (livesR.current <= 0) { finish(false); return; }
      if (progR.current >= 1) { finish(true); return; }
      force(v => (v + 1) & 2047);
      rafR.current = requestAnimationFrame(tick);
    };
    rafR.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafR.current);
  }, [finish, jump, speed0]);

  const vehicle = VEHICLES[prog < 0.34 ? 0 : prog < 0.67 ? 1 : 2];
  const Hv = H.current, groundTop = Hv - GROUND;
  const invuln = invulnR.current > 0;

  return (
    <div className={`mg-stage mg-runner ${hitFlash?'flash':''}`} ref={FIELD}
         onPointerDown={jump} title="클릭 / Space 로 점프 (이단점프 가능)">
      {/* HUD */}
      <div className="mg-hud">
        <div className="mg-run-lives">
          {Array.from({length:3}).map((_,i)=>(
            <span key={i} className={`mg-heart ${i < lives ? 'on':''}`}>◆</span>
          ))}
        </div>
        <div className="mg-run-vehicle">{vehicle}</div>
        <div className="mg-hud-caught"><b>{bonus}</b> 유희</div>
      </div>

      {/* 진행도 바 */}
      <div className="mg-run-progress"><div className="fill" style={{width:`${prog*100}%`}}></div></div>

      {/* 지면 */}
      <div className="mg-run-ground" style={{height:`${GROUND}px`}}></div>

      {/* 플레이어 (배경 에셋: 이동수단 자리) */}
      <div className={`mg-runner-player ${invuln?'invuln':''}`}
           style={{ left:`70px`, bottom:`${GROUND + yR.current}px`, width:`${PW}px`, height:`${PH}px` }}>
        <span className="mg-rp-tag">{vehicle}</span>
      </div>

      {/* 장애물 */}
      {obsR.current.map(o => (
        <div key={o.id} className={`mg-run-obstacle ${o.hit?'hit':''}`}
             style={{ left:`${o.x}px`, bottom:`${GROUND}px`, width:`${o.w}px`, height:`${o.h}px` }}>
          <span>{o.type}</span>
        </div>
      ))}

      {/* 유희 아이템 */}
      {treatR.current.map(it => !it.got && (
        <div key={it.id} className="mg-run-treat"
             style={{ left:`${it.x}px`, bottom:`${GROUND + it.y}px`, width:`${it.r*2}px`, height:`${it.r*2}px` }}>
          <span>{it.kind}</span>
        </div>
      ))}

      <div className="mg-orchard-hint">클릭 / Space — 점프 (공중에서 한 번 더 = 이단점프)</div>
    </div>
  );
}

// =====================================================================
//  4. 동상이몽 (同床異夢) · 사람 — 눈빛 반사 맞추기
// =====================================================================
function pathCumLen(pts){ let L=0; const cum=[0]; for(let i=1;i<pts.length;i++){ L+=Math.hypot(pts[i].x-pts[i-1].x, pts[i].y-pts[i-1].y); cum.push(L);} return { L, cum }; }
function pointsUpTo(pts, cum, d){
  const out=[pts[0]];
  for(let i=1;i<pts.length;i++){
    if(cum[i] <= d){ out.push(pts[i]); }
    else { const seg=cum[i]-cum[i-1]; const f=seg>0?(d-cum[i-1])/seg:0; out.push({ x:pts[i-1].x+(pts[i].x-pts[i-1].x)*f, y:pts[i-1].y+(pts[i].y-pts[i-1].y)*f }); break; }
  }
  return out;
}

function EyebeamGame({ place, resign, onFinish }) {
  const FIELD = useRef(null);
  const SHOTS = 6;
  const W = useRef(620), H = useRef(450);
  const shotsR = useRef(SHOTS), succR = useRef(0), levelR = useRef(0);
  const firingR = useRef(false);
  const doneR = useRef(false);
  const rafR = useRef(null);

  const [dims, setDims] = useState({ w:620, h:450 });
  const [shots, setShots] = useState(SHOTS);
  const [succ, setSucc] = useState(0);
  const [target, setTarget] = useState({ x:300, y:90 });
  const [aim, setAim] = useState({ x:0.7, y:-0.7 });
  const [beam, setBeam] = useState(null);   // {drawn:[...], hit}
  const [flash, setFlash] = useState(null); // 'hit' | 'miss'

  const S = () => ({ x:46, y:H.current - 46 });
  const wallX = () => W.current - 12;
  const hitR = () => Math.max(17, 26 - levelR.current * 1.6);

  const placeTarget = useCallback(() => {
    const w = W.current, h = H.current, lv = levelR.current;
    const yMax = Math.max(34 + 30, h * 0.42 - lv * 9);
    const x = 64 + Math.random() * (w * 0.60);
    const y = 34 + Math.random() * (yMax - 34);
    setTarget({ x, y });
  }, []);

  useEffect(() => {
    if (FIELD.current) {
      W.current = FIELD.current.clientWidth;
      H.current = FIELD.current.clientHeight;
      setDims({ w:W.current, h:H.current });
    }
    placeTarget();
    return () => cancelAnimationFrame(rafR.current);
  }, [placeTarget]);

  const finish = useCallback(() => {
    if (doneR.current) return;
    doneR.current = true;
    const s = succR.current;
    let v;
    if (s >= 5) v = 1;
    else if (s >= 3) v = 0;
    else if (s >= 1) v = -1;
    else v = -2;
    setTimeout(() => onFinish(v), 850);
  }, [onFinish]);

  const onMove = (e) => {
    if (firingR.current || doneR.current) return;
    const el = FIELD.current; if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (('clientX' in e) ? e.clientX : e.touches?.[0]?.clientX) - rect.left;
    const py = (('clientY' in e) ? e.clientY : e.touches?.[0]?.clientY) - rect.top;
    const s = S();
    let dx = px - s.x, dy = py - s.y;
    if (dx < 36) dx = 36;            // 반드시 오른쪽으로
    const len = Math.hypot(dx, dy) || 1;
    setAim({ x:dx/len, y:dy/len });
  };

  const simulate = (dir) => {
    const w = W.current, h = H.current, wx = wallX(), R = hitR();
    const s = S();
    let x = s.x, y = s.y, vx = dir.x, vy = dir.y;
    const pts = [{ x, y }];
    let hit = false, bounced = false; const step = 4;
    for (let i=0;i<3000;i++){
      x += vx*step; y += vy*step;
      if (x >= wx) { x = wx; vx = -vx; bounced = true; pts.push({ x, y }); }
      // 반드시 오른쪽 벽에 한 번 튕긴 뒤에만 명중 인정
      if (bounced && Math.hypot(x - target.x, y - target.y) < R) { hit = true; pts.push({ x, y }); break; }
      if (x <= 0 || y <= 0 || y >= h) { pts.push({ x:Math.max(0,Math.min(w,x)), y:Math.max(0,Math.min(h,y)) }); break; }
    }
    return { pts, hit };
  };

  const fire = () => {
    if (firingR.current || doneR.current) return;
    firingR.current = true;
    const { pts, hit } = simulate(aim);
    const { L, cum } = pathCumLen(pts);
    const dur = Math.max(260, Math.min(620, L * 1.1));
    let t0 = null;
    const animate = (t) => {
      if (t0 == null) t0 = t;
      const p = Math.min(1, (t - t0) / dur);
      setBeam({ drawn: pointsUpTo(pts, cum, L * p), hit });
      if (p < 1) { rafR.current = requestAnimationFrame(animate); return; }
      // resolve
      shotsR.current -= 1; setShots(shotsR.current);
      if (hit) { succR.current += 1; setSucc(succR.current); levelR.current += 1; setFlash('hit'); }
      else setFlash('miss');
      setTimeout(() => {
        setBeam(null); setFlash(null);
        if (hit) placeTarget();
        if (shotsR.current <= 0) finish();
        else firingR.current = false;
      }, 620);
    };
    rafR.current = requestAnimationFrame(animate);
  };

  // 조준 가이드 — 첫 벽 충돌점까지
  const s = S(), wx = wallX();
  const guideHit = aim.x > 0.001 ? { x:wx, y:s.y + aim.y * ((wx - s.x) / aim.x) } : { x:wx, y:s.y };
  const beamColor = flash === 'hit' ? 'var(--good)' : 'var(--lilac)';

  return (
    <div className={`mg-stage mg-eyebeam ${flash?('flash-'+flash):''}`} ref={FIELD}
         onPointerMove={onMove} onTouchMove={onMove} onPointerDown={fire}
         title="마우스로 조준 · 클릭으로 눈빛 발사">
      {/* 위·아래 공간 구분선 */}
      <div className="mg-eb-divider"></div>
      {/* 오른쪽 반사벽 */}
      <div className="mg-eb-wall"><span>반사벽</span></div>

      {/* 낯선 사람 (위, 거꾸로) */}
      <div className="mg-eb-target" style={{ left:`${target.x}px`, top:`${target.y}px` }}>
        <span className="mg-eb-fig upside">낯선 이</span>
        <span className="mg-eb-eye"></span>
      </div>

      {/* 보존가 (아래) */}
      <div className="mg-eb-shooter" style={{ left:`${s.x}px`, top:`${s.y}px` }}>
        <span className="mg-eb-eye big"></span>
        <span className="mg-eb-fig">보존가</span>
      </div>

      {/* 빔 / 가이드 */}
      <svg className="mg-eb-svg" viewBox={`0 0 ${dims.w} ${dims.h}`} preserveAspectRatio="none">
        {!beam && !firingR.current && (
          <line x1={s.x} y1={s.y} x2={guideHit.x} y2={guideHit.y}
                stroke="var(--lilac)" strokeWidth="1.5" strokeDasharray="4 5" opacity="0.7"/>
        )}
        {beam && (
          <polyline points={beam.drawn.map(p=>`${p.x},${p.y}`).join(' ')}
                    fill="none" stroke={beamColor} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"
                    style={{ filter:'drop-shadow(0 0 4px '+beamColor+')' }}/>
        )}
      </svg>

      {/* HUD */}
      <div className="mg-hud">
        <div className="mg-hud-caught"><b>{succ}</b> 닿음</div>
        <div className="mg-eb-shots">
          {Array.from({length:SHOTS}).map((_,i)=>(
            <span key={i} className={`mg-eb-shot ${i < shots ? 'on':''}`}></span>
          ))}
        </div>
      </div>
      <div className="mg-orchard-hint">마우스로 각도 조준 · 클릭으로 발사 — 오른쪽 벽에 튕겨 위의 사람에게</div>
    </div>
  );
}

// =====================================================================
//  결별 메타 — 미니게임 라우팅
// =====================================================================
const MG_BY_CORE = {
  '시간': {
    han:'作夢', kr:'작몽', romaja:'JAKMONG', Comp: ProjectorGame,
    tagline:'영사기가 추억을 상영한다',
    intro:(p)=>[ '보존가가 눈을 감는다.',
                 `낡은 극장, 영사기가 «${p}»의 잊혀진 기억을 상영한다.`,
                 '가장 선명해지는 순간 — 멈춰라.' ],
  },
  '생명': {
    han:'白日夢', kr:'백일몽', romaja:'BAEGILMONG', Comp: OrchardGame,
    tagline:'거대한 나무가 생명을 내린다',
    intro:(p)=>[ '보존가가 눈을 감는다.',
                 `«${p}»의 거대한 나무가 씨앗과 열매와 잎을 떨군다.`,
                 '하나도 놓치지 말 것 — 받아내라.' ],
  },
  '흐름': {
    han:'幻夢', kr:'환몽', romaja:'HWANMONG', Comp: RunnerGame,
    tagline:'관광객의 마음으로 달린다',
    intro:(p)=>[ '보존가가 눈을 감는다.',
                 `«${p}» 위를 이동수단에 올라 가볍게 달린다.`,
                 '현생의 장애물을 뛰어넘어 — 유희만을 좇아라.' ],
  },
  '사람': {
    han:'同床異夢', kr:'동상이몽', romaja:'DONGSANGIMONG', Comp: EyebeamGame,
    tagline:'눈빛을 튕겨 마음에 닿는다',
    intro:(p)=>[ '보존가가 눈을 감는다.',
                 `«${p}», 마주친 적 없는 존재가 거꾸로 서 있다.`,
                 '오른쪽 벽에 눈빛을 튕겨 — 그에게 연민을 보내라.' ],
  },
};

// =====================================================================
//  미니게임 모달 셸 — 인트로 → 플레이 → 결과
// =====================================================================
function MinigameModal({ modal, placeOf, onComplete }) {
  const place = placeOf(modal.pid);
  const meta = MG_BY_CORE[modal.core];
  const [phase, setPhase] = useState('intro'); // intro | play | result
  const [band, setBand] = useState(null);

  // 준비 안 된 결별 — 안전 가드 (0 보정으로 통과)
  if (!meta) {
    return (
      <div className="mg-back">
        <div className="mg-window">
          <div className="mg-body" style={{justifyContent:'center',textAlign:'center'}}>
            <div className="mg-intro-text">이 결의 꿈은 아직 준비 중입니다.</div>
            <div className="mg-actions">
              <button className="btn primary" onClick={()=>onComplete(0)}>깨어나기</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const Comp = meta.Comp;
  const hopeDelta = band == null ? null
    : band >= 1 ? 2 : band === 0 ? 1 : band === -1 ? 0 : -1;
  const resignDown = (modal.card.reward && modal.card.reward.resignDown) || 0;

  return (
    <div className="mg-back">
      <div className={`mg-window phase-${phase}`}>
        {/* 헤더 */}
        <div className="mg-head">
          <div className="mg-head-l">
            <span className="mg-han">{meta.han}</span>
            <span className="mg-kr">{meta.kr}</span>
          </div>
          <div className="mg-head-r">
            <span className="mg-place">{place.name}</span>
            <span className="mg-core">{place.core}의 결</span>
          </div>
        </div>

        {/* INTRO */}
        {phase === 'intro' && (
          <div className="mg-body mg-intro">
            <div className="mg-intro-kicker">— 꿈속으로 —</div>
            <div className="mg-intro-text">
              {meta.intro(place.name).map((line, i) => <p key={i}>{line}</p>)}
            </div>
            <div className="mg-actions">
              <button className="btn primary" onClick={()=>setPhase('play')}>꿈에 들어간다</button>
            </div>
          </div>
        )}

        {/* PLAY */}
        {phase === 'play' && (
          <div className="mg-body mg-play">
            <Comp
              place={place.name}
              resign={modal.resign}
              onFinish={(v)=>{ setBand(v); setPhase('result'); }}/>
          </div>
        )}

        {/* RESULT */}
        {phase === 'result' && band != null && (
          <div className="mg-body mg-result">
            <div className="mg-intro-kicker">— 꿈에서 깨어났다 —</div>
            <div className={`mg-band ${hopeDelta > 0 ? (band >= 1 ? 'best' : 'ok') : hopeDelta < 0 ? 'fail' : 'miss'}`}>
              <span className="mg-band-label">
                {bandMeta(band).label}
              </span>
            </div>
            <div className="mg-calc">
              {hopeDelta > 0 ? '꿈이 이뤄졌다' : hopeDelta === 0 ? '꿈이 어렴풋이 스쳤다' : '꿈이 흐트러졌다'}
            </div>
            <div className={`mg-outcome ${hopeDelta > 0 ? 'good' : hopeDelta < 0 ? 'warn' : 'flat'}`}>
              {hopeDelta > 0
                ? (resignDown > 0 ? `◆ 희망 +${hopeDelta} · 체념 −${resignDown}` : `◆ 희망 +${hopeDelta}`)
                : hopeDelta === 0
                  ? '○ 희망 그대로'
                  : '✕ 희망 −1'}
            </div>
            <div className="mg-actions">
              <button className="btn primary" onClick={()=>onComplete(band)}>돌아가기</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

window.MG = { MinigameModal, MG_BY_CORE, bandMeta };
