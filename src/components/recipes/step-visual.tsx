import * as React from "react";
import { DishArt, type DishLike } from "@/lib/dish-art";
import { ACTION_LABELS, type StepAction } from "@/lib/step-action";

const FALLBACK = ["#e9a23b", "#7cb342", "#e35d5d"];
const STEEL = "#aeb9c0";
const DARK = "#2f3a36";

const d = (i: number, step = 0.18) => ({ animationDelay: `${(i * step).toFixed(2)}s` });
const pick = (c: string[], i: number) => c[i % c.length];

function Steam({ x, y = 70, n = 3 }: { x: number; y?: number; n?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <path key={i} className="v-anim v-steam" style={d(i, 0.8)} d={`M${x + i * 18} ${y} q6 -10 0 -20 q-6 -10 0 -20`} stroke="#9aa7ae" strokeWidth="4" strokeLinecap="round" fill="none" />
      ))}
    </>
  );
}

function Pot({ liquid, colors, lid, flame = true }: { liquid: string; colors: string[]; lid?: boolean; flame?: boolean }) {
  return (
    <g>
      {flame &&
        [112, 146, 180].map((x, i) => (
          <path key={x} className="v-anim v-flame" style={d(i, 0.12)} d={`M${x} 190 q-10 -14 0 -26 q4 8 10 4 q8 10 0 22z`} fill={i === 1 ? "#ffb300" : "#ff7043"} />
        ))}
      <rect x="62" y="104" width="22" height="9" rx="4.5" fill={STEEL} />
      <rect x="236" y="104" width="22" height="9" rx="4.5" fill={STEEL} />
      <rect x="82" y="86" width="156" height="84" rx="14" fill={STEEL} />
      <rect x="82" y="86" width="156" height="14" rx="7" fill="#c9d2d8" />
      <rect x="90" y="92" width="140" height="14" rx="7" fill={liquid} />
      {[0, 1, 2, 3, 4].map((i) => (
        <circle key={i} className="v-anim v-bob" style={d(i, 0.25)} cx={110 + i * 24} cy={99} r={5.5} fill={pick(colors, i)} />
      ))}
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} className="v-anim v-bubble" style={d(i, 0.45)} cx={104 + i * 34} cy={96} r={3.5} fill="#fff" opacity="0.85" />
      ))}
      {lid && (
        <g transform="rotate(-8 160 84)">
          <ellipse cx="160" cy="80" rx="84" ry="9" fill="#c9d2d8" />
          <rect x="154" y="66" width="12" height="9" rx="4" fill={DARK} />
        </g>
      )}
    </g>
  );
}

function Bowl({ colors, children }: { colors: string[]; children?: React.ReactNode }) {
  return (
    <g>
      <path d="M62 104 h196 a98 98 0 0 1 -196 0z" fill="#f3ede1" stroke="#d9cfba" strokeWidth="3" />
      <ellipse cx="160" cy="104" rx="98" ry="14" fill="#d9cfba" />
      <ellipse cx="160" cy="105" rx="88" ry="11" fill={pick(colors, 0)} />
      <ellipse cx="136" cy="104" rx="30" ry="6" fill={pick(colors, 1)} opacity="0.9" />
      <ellipse cx="190" cy="106" rx="26" ry="5.5" fill={pick(colors, 2)} opacity="0.9" />
      {children}
    </g>
  );
}

export function StepVisual({ actions, colors: input, temp, dish }: { actions: StepAction[]; colors: string[]; temp?: number | null; dish?: DishLike }) {
  const colors = input.length ? input : FALLBACK;
  const [i, setI] = React.useState(0);
  const key = actions.join(",");
  // Если на шаге несколько действий, картинка по очереди показывает каждое.
  React.useEffect(() => {
    setI(0);
    if (actions.length < 2) return;
    const id = setInterval(() => setI((v) => (v + 1) % actions.length), 3500);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const action = actions[Math.min(i, actions.length - 1)];
  let scene: React.ReactNode;

  switch (action) {
    case "chop":
      scene = (
        <>
          <rect x="44" y="118" width="232" height="58" rx="12" fill="#c9985c" />
          <rect x="44" y="118" width="232" height="10" rx="5" fill="#dcb27a" />
          <ellipse cx="96" cy="112" rx="24" ry="20" fill={pick(colors, 0)} />
          {Array.from({ length: 9 }, (_, i) => (
            <rect key={i} x={140 + (i % 5) * 26 + (i > 4 ? 12 : 0)} y={134 + Math.floor(i / 5) * 22} width="15" height="15" rx="4" fill={pick(colors, i)} transform={`rotate(${(i * 23) % 40 - 15} ${148 + (i % 5) * 26} ${142 + Math.floor(i / 5) * 22})`} />
          ))}
          <g className="v-anim v-chop">
            <path d="M118 36 h96 q10 0 6 10 l-4 24 h-98z" fill="#dfe6ea" stroke="#9aa7ae" strokeWidth="2" />
            <rect x="214" y="44" width="66" height="14" rx="7" fill="#7a4a2a" />
          </g>
        </>
      );
      break;
    case "fry":
      scene = (
        <>
          <rect x="226" y="100" width="84" height="14" rx="7" fill={DARK} />
          <circle cx="150" cy="108" r="76" fill={DARK} />
          <circle cx="150" cy="108" r="64" fill="#3d4a45" />
          <circle cx="150" cy="108" r="58" fill="#f0c860" opacity="0.28" />
          {Array.from({ length: 9 }, (_, i) => {
            const a = (i / 9) * Math.PI * 2;
            const r = i % 2 ? 22 : 38;
            return <rect key={i} className="v-anim v-jig" style={d(i, 0.12)} x={150 + Math.cos(a) * r - 9} y={108 + Math.sin(a) * r - 9} width="18" height="18" rx="5" fill={pick(colors, i)} />;
          })}
          {Array.from({ length: 6 }, (_, i) => (
            <circle key={i} className="v-anim v-pop" style={d(i, 0.2)} cx={100 + ((i * 37) % 100)} cy={80 + ((i * 53) % 60)} r="4" fill="#fff6c9" />
          ))}
          <Steam x={118} y={44} />
        </>
      );
      break;
    case "boil":
      scene = (
        <>
          <Pot liquid="#8ec9e8" colors={colors} />
          <Steam x={120} y={72} />
        </>
      );
      break;
    case "stew":
      scene = (
        <>
          <Pot liquid={pick(colors, 0)} colors={colors} lid />
          <Steam x={132} y={62} n={2} />
        </>
      );
      break;
    case "bake":
      scene = (
        <>
          <rect x="56" y="22" width="208" height="162" rx="18" fill="#cfd6da" />
          <rect x="56" y="22" width="208" height="38" rx="18" fill="#b9c3c8" />
          {[92, 124, 156].map((x) => (
            <circle key={x} cx={x} cy="41" r="8" fill={DARK} />
          ))}
          <rect x="196" y="31" width="56" height="20" rx="5" fill="#1d2623" />
          <text x="224" y="46" textAnchor="middle" fontSize="14" fontWeight="700" fill="#ff9d4a" fontFamily="ui-monospace, monospace">
            {temp ? `${temp}°` : "200°"}
          </text>
          <rect x="76" y="76" width="168" height="92" rx="12" fill="#2b2b2b" />
          <rect className="v-glow" x="84" y="84" width="152" height="76" rx="8" fill="#ff8a30" opacity="0.85" />
          <rect x="84" y="136" width="152" height="5" fill="#7a5a3a" />
          {Array.from({ length: 4 }, (_, i) => (
            <rect key={i} className="v-anim v-bob" style={d(i, 0.3)} x={100 + i * 34} y="112" width="26" height="24" rx="9" fill={pick(colors, i)} />
          ))}
          <rect x="96" y="68" width="128" height="6" rx="3" fill="#8b979d" />
        </>
      );
      break;
    case "mix":
      scene = (
        <>
          <Bowl colors={colors} />
          <g className="v-anim v-stir">
            <rect x="150" y="20" width="12" height="84" rx="6" fill="#b07a3e" transform="rotate(14 156 100)" />
            <ellipse cx="168" cy="106" rx="14" ry="8" fill="#c28a4a" />
          </g>
        </>
      );
      break;
    case "whisk":
      scene = (
        <>
          <Bowl colors={colors} />
          <g className="v-anim v-shake" style={{ transformOrigin: "160px 40px" }}>
            <rect x="152" y="14" width="16" height="44" rx="8" fill="#7a4a2a" />
            {[-16, -8, 0, 8, 16].map((o) => (
              <ellipse key={o} cx={160 + o * 0.4} cy="82" rx={Math.max(4, 18 - Math.abs(o))} ry="30" fill="none" stroke="#aeb9c0" strokeWidth="2.5" />
            ))}
          </g>
        </>
      );
      break;
    case "blend":
      scene = (
        <>
          <rect x="108" y="150" width="104" height="34" rx="10" fill={DARK} />
          <circle cx="160" cy="167" r="7" fill="#7cb342" />
          <g className="v-anim v-shake" style={{ animationDuration: "0.12s" }}>
            <path d="M118 36 h84 l-12 114 h-60z" fill="#e7f1f5" stroke="#aeb9c0" strokeWidth="3" />
            <clipPath id="jug"><path d="M122 70 h76 l-9 80 h-58z" /></clipPath>
            <g clipPath="url(#jug)">
              <rect x="110" y="70" width="100" height="90" fill={pick(colors, 0)} />
              <g className="v-wave">
                <path d="M90 84 q10 -10 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 v70 h-140z" fill={pick(colors, 1)} opacity="0.85" />
              </g>
            </g>
            <rect x="112" y="26" width="96" height="12" rx="6" fill={DARK} />
          </g>
        </>
      );
      break;
    case "season":
      scene = (
        <>
          <ellipse cx="160" cy="160" rx="110" ry="24" fill="#f3ede1" stroke="#d9cfba" strokeWidth="3" />
          {Array.from({ length: 6 }, (_, i) => (
            <circle key={i} cx={110 + i * 20} cy={156 + (i % 2) * 6} r="11" fill={pick(colors, i)} />
          ))}
          <g transform="rotate(35 160 40)">
            <rect x="136" y="14" width="46" height="52" rx="12" fill="#e7f1f5" stroke="#aeb9c0" strokeWidth="3" />
            <rect x="136" y="8" width="46" height="14" rx="7" fill="#aeb9c0" />
            <circle cx="150" cy="14" r="1.8" fill="#1d2623" />
            <circle cx="160" cy="14" r="1.8" fill="#1d2623" />
            <circle cx="170" cy="14" r="1.8" fill="#1d2623" />
          </g>
          {Array.from({ length: 8 }, (_, i) => (
            <circle key={i} className="v-anim v-fall" style={d(i, 0.2)} cx={150 + (i % 4) * 10} cy="70" r="2.4" fill="#fff" stroke="#c7ced2" strokeWidth="0.8" />
          ))}
        </>
      );
      break;
    case "cool":
      scene = (
        <>
          <ellipse cx="110" cy="158" rx="84" ry="20" fill="#f3ede1" stroke="#d9cfba" strokeWidth="3" />
          {Array.from({ length: 5 }, (_, i) => (
            <circle key={i} cx={74 + i * 18} cy={152 + (i % 2) * 5} r="10" fill={pick(colors, i)} />
          ))}
          <Steam x={80} y={130} />
          <circle cx="248" cy="90" r="46" fill="#fff" stroke="#aeb9c0" strokeWidth="5" />
          {[0, 90, 180, 270].map((a) => (
            <rect key={a} x="246" y="48" width="4" height="8" rx="2" fill="#6c7a80" transform={`rotate(${a} 248 90)`} />
          ))}
          <rect x="246" y="56" width="4" height="36" rx="2" fill="#2f3a36" />
          <g className="v-anim v-tick" style={{ transformOrigin: "248px 90px", transformBox: "view-box" }}>
            <rect x="247" y="60" width="2.5" height="32" rx="1.2" fill="#e35d5d" />
          </g>
          <circle cx="248" cy="90" r="4" fill="#2f3a36" />
        </>
      );
      break;
    case "serve":
      scene = dish ? (
        <foreignObject x="60" y="0" width="200" height="200">
          <div style={{ width: 200, height: 200, borderRadius: 28, overflow: "hidden" }}>
            <DishArt dish={dish} className="size-full" />
          </div>
        </foreignObject>
      ) : (
        <>
          <ellipse cx="160" cy="120" rx="112" ry="46" fill="#f3ede1" stroke="#d9cfba" strokeWidth="4" />
          {Array.from({ length: 7 }, (_, i) => (
            <circle key={i} cx={104 + i * 19} cy={118 + (i % 2) * 10} r="13" fill={pick(colors, i)} />
          ))}
        </>
      );
      break;
    default:
      // «Подготовка»: продукты падают в миску
      scene = (
        <>
          <Bowl colors={colors} />
          {colors.slice(0, 4).map((c, i) => (
            <circle key={i} className="v-anim v-fall" style={d(i, 0.4)} cx={120 + i * 28} cy="30" r="9" fill={c} />
          ))}
        </>
      );
  }

  return (
    <div key={action} className="fade-in relative overflow-hidden rounded-3xl bg-gradient-to-b from-primary-soft to-card">
      <svg viewBox="0 0 320 200" className="mx-auto block h-auto max-h-56 w-full" role="img" aria-label={ACTION_LABELS[action]}>
        {scene}
      </svg>
      <div className="absolute left-3 top-3 rounded-full bg-card/90 px-3 py-1 text-xs font-semibold text-primary shadow-sm">{ACTION_LABELS[action]}</div>
      {actions.length > 1 && (
        <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
          {actions.map((a, k) => (
            <button key={a} type="button" onClick={() => setI(k)} aria-label={ACTION_LABELS[a]} className={`h-2 rounded-full transition-all ${k === i ? "w-6 bg-primary" : "w-2 bg-primary/30"}`} />
          ))}
        </div>
      )}
      {temp && action === "bake" ? <div className="absolute right-3 top-3 rounded-full bg-accent-soft px-3 py-1 text-xs font-bold text-warning shadow-sm">{temp} °C</div> : null}
    </div>
  );
}
