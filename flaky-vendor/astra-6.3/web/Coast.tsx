import { useEffect, useRef, memo } from "react"
import { products } from "../src/products"

function rng(seed: number) {
  return () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296
}
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
export function grain() {
  const c = document.createElement("canvas")
  c.width = c.height = 180
  const ctx = c.getContext("2d")!,
    pixels = ctx.createImageData(c.width, c.height),
    random = rng(71)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const v = random() * 255
    pixels.data.set([v, v, v, 255], i)
  }
  ctx.putImageData(pixels, 0, 0)
  document.documentElement.style.setProperty("--paper", "url(" + c.toDataURL() + ")")
}

function Wing({ index }: { index: number }) {
  const { color, alt } = products[index]
  if (index === 1)
    return (
      <g>
        <path fill={color} d="M0 -58 82 43 0 22 -82 43Z" />
        <path fill={alt} d="M0 -58 40 32 0 22 -40 32Z" />
        <path fill="#fff5de" d="M0 -58 -53 35 -41 32ZM0 -58 53 35 41 32Z" />
        <path fill="#155264" d="M0 -58 12 17 0 43 -5 21Z" />
        <path fill="#167286" d="M0 -58 0 43 -14 17Z" />
      </g>
    )
  if (index === 2)
    return (
      <g>
        <path fill={color} d="M-39 -58 Q0 -48 39 -58 L61 -2 27 57 Q0 42 -27 57 L-61 -2Z" />
        <path fill={alt} d="M-39 -58 -61 -2 -27 57ZM39 -58 61 -2 27 57Z" />
        <path fill="#fff4d4" d="M-36 -32 Q0 -23 36 -32 L33 -11 Q0 -4 -33 -11Z" />
        <path
          fill="#29394a"
          d="M-33 -11 Q0 -4 33 -11 L31 6 Q0 13 -31 6ZM-30 23 Q0 30 30 23 L29 35 Q0 41 -29 35Z"
        />
        <path fill="none" stroke="#88451a" strokeWidth="1" d="M-39 -58 -27 57M39 -58 27 57" />
      </g>
    )
  if (index === 3)
    return (
      <g>
        {range(6).map((i) => (
          <g key={i} transform={"rotate(" + i * 60 + ")"}>
            <path fill={i % 2 === 0 ? color : alt} d="M0 -70 23 -39 0 0 -23 -39Z" />
            <path fill="#542765" opacity=".28" d="M0 -70 23 -39 0 0Z" />
            <path fill="#fff5d9" d="M0 -30 6 -12 0 0 -6 -12Z" />
          </g>
        ))}
      </g>
    )
  return (
    <g>
      <path fill="#ff542b" d="M0 -59 62 -12 0 82 -62 -12Z" />
      <path fill="#e6361c" d="M0 -59 62 -12 0 -16Z" />
      <path fill="#ff6f32" d="M0 -59 0 -16 -62 -12Z" />
      <path fill="#ce2e1c" d="M0 -16 62 -12 0 82Z" />
      <path fill="#ffba2f" d="M-62 -12 0 10 62 -12 43 17 0 35 -43 17Z" />
      <path fill="#ffedbf" d="M-62 -12 0 1 62 -12 52 4 0 20 -52 4Z" />
      <path fill="#8c2a18" opacity=".22" d="M0 -16 62 -12 0 82Z" />
      <path
        stroke="#772c21"
        strokeWidth="1.1"
        opacity=".7"
        fill="none"
        d="M0 -60 0 82 M-63 -12 Q0 -21 63 -12"
      />
      <path stroke="#fff1cd" opacity=".8" fill="none" d="M-1 -57 -1 80M-61 -13 Q0 -21 61 -13" />
    </g>
  )
}
function Bows({ alt = false }) {
  return (
    <g strokeWidth=".7" stroke="#72362d">
      <path fill={alt ? "#ffb929" : "#fc4f27"} d="M0 0L-9 -8Q-6 -12 6 -13L2 -1 9 9Q3 13 -7 11Z" />
      <path fill="#a22e19" d="M-1 -2H3V2H-1Z" />
    </g>
  )
}
export function Kite({ index = 0, mini = false }: { index?: number; mini?: boolean }) {
  const alt = index === 2
  return (
    <svg
      className="product-art"
      aria-hidden
      viewBox={mini ? "-95 -80 190 190" : "-142 -100 284 235"}
      overflow="visible"
    >
      <g transform={mini ? "translate(8 -2) rotate(24) scale(1.13)" : "translate(15 -14) rotate(19)"}>
        <g>
          {(index === 1 ? [-80, 80] : index === 2 ? [-27, 27] : index === 3 ? [-60, 60] : [0]).map((x, i) => {
            const y = [82, 42, 57, 35][index]
            return (
              <g key={i} transform={`translate(${x} ${y}) scale(${mini ? 0.62 : 0.8})`}>
                <path
                  fill="none"
                  stroke={index === 0 ? "#82391e" : products[index].color}
                  strokeWidth={index === 0 ? 1.7 : 5}
                  d="M0 0C4 50 -58 5 -81 54 Q-89 70 -117 64"
                />
                {!mini && x === 0 && (
                  <>
                    <g transform="translate(-11 22) rotate(-20)">
                      <Bows alt={alt} />
                    </g>
                    <g transform="translate(-51 29) rotate(-9)">
                      <Bows alt />
                    </g>
                    <g transform="translate(-83 56) rotate(-36)">
                      <Bows />
                    </g>
                  </>
                )}
              </g>
            )
          })}
        </g>
        <Wing index={index} />
      </g>
    </svg>
  )
}

// Each point on the streamer follows the wind with a little more delay.
function FlyingKite({ small = false }: { small?: boolean }) {
  const ref = useRef<SVGGElement>(null)
  useEffect(() => {
    const node = ref.current!,
      wing = node.querySelector(".wing")!,
      tail = node.querySelector(".tail")!,
      string = node.querySelector(".string")!
    const bows = node.querySelectorAll(".bow")
    let frame = 0
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches
    const animate = (ms: number) => {
      const t = ms * 0.001 + (small ? 14 : 0),
        s = small ? 0.48 : 1
      const a = 0.41 + 0.092 * Math.sin(1.41 * t) + 0.06 * Math.sin(t * 1.88)
      const x = (small ? 453 : 716) + 25 * Math.sin(t * 0.64) + 8 * Math.cos(1.98 * t)
      const y = (small ? 127 : 91) + 11 * Math.sin(t * 1.04) + 6 * Math.sin(t * 1.59)
      wing.setAttribute("transform", `translate(${x} ${y}) rotate(${a * 57.3}) scale(${s})`)
      const sx = x - Math.sin(a) * 82 * s,
        sy = y + Math.cos(a) * 82 * s
      string.setAttribute("d", `M${x} ${y} Q${x - 65 * s} ${y + 145 * s} ${x - 365 * s} 349`)
      function pt(f: number) {
        const u = Math.min(f * 5, 1)
        return [
          sx - s * (f * 438 - 12 * Math.sin(11 * f) + 6 * Math.sin(18 * f - 2 * t) * u),
          sy +
            s *
              (f * 115 +
                30 * Math.sin(11 * f) +
                15 * Math.sin(17 * f - 2.6 * t) * u +
                6 * Math.sin(21 * f + 1.2 * t) * u),
        ]
      }
      let d = ""
      for (let i = 0; i <= 90; i++) {
        const [px, py] = pt(i / 90)
        d += (i ? "L" : "M") + px.toFixed(1) + " " + py.toFixed(1)
      }
      tail.setAttribute("d", d)
      bows.forEach((b, i) => {
        const f = [0.075, 0.197, 0.315, 0.446, 0.565, 0.69, 0.818, 0.946][i]
        const [bx, by] = pt(f),
          [nx, ny] = pt(f + 0.01)
        b.setAttribute(
          "transform",
          `translate(${bx} ${by}) rotate(${57.3 * Math.atan2(ny - by, nx - bx) + 13 * Math.sin(t * 4 + i)}) scale(${s * (1 - f * 0.45)})`,
        )
      })
      if (!reduce) frame = requestAnimationFrame(animate)
    }
    animate(0)
    return () => cancelAnimationFrame(frame)
  }, [])
  return (
    <g ref={ref}>
      <path className="string" fill="none" stroke="#30505a" strokeWidth={small ? 0.65 : 1} opacity=".7" />
      <path
        className="tail"
        fill="none"
        stroke={small ? "#84662d" : "#763722"}
        strokeWidth={small ? 1 : 1.5}
      />
      {range(8).map((i) => (
        <g className="bow" key={i}>
          <Bows alt={small || i % 3 === 1} />
        </g>
      ))}
      <g className="wing">
        {small ? (
          <g>
            <path fill="#ffa91d" d="M0 -59 62 -12 0 82 -62 -12Z" />
            <path fill="#ffe07b" d="M0 -59V-17L-62 -12Z" />
            <path fill="#ec6b16" d="M0 -17V82L62 -12Z" />
            <path stroke="#98561a" strokeWidth="2" fill="none" d="M-62 -12Q0 -21 62 -12M0 -59V82" />
          </g>
        ) : (
          <Wing index={0} />
        )}
      </g>
    </g>
  )
}
function House({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path fill="#fff3d0" d="M0 0V-20L14 -35 30 -20V0Z" />
      <path fill="#e1ca9e" d="M30 -20H61V0H30Z" />
      <path fill="#da4f2e" d="M-4 -18L14 -37H49L65 -18H29L14 -33 1 -18Z" />
      <path fill="#253e46" d="M9 -13H18V0H9ZM11 -24H16V-19H11ZM38 -14H44V-6H38ZM50 -14H56V-6H50Z" />
      <path fill="#b6371f" d="M40 -42H46V-31H40Z" />
    </g>
  )
}
function Headland() {
  const random = rng(4)
  return (
    <g>
      <path fill="#44967f" d="M850 250Q975 179 1040 184Q1100 181 1200 155V303H850Z" />
      {range(42).map((i) => {
        const x = 975 + random() * 240,
          y = 182 - (x - 1080) * 0.16 + random() * 7
        return (
          <path
            key={i}
            transform={`translate(${x} ${y}) scale(${random() * 0.55 + 0.36})`}
            fill={i % 2 ? "#1f5351" : "#276656"}
            d="M0 0L-4 -16 -13 -10 -8 -27 -16 -24 -7 -40 -11 -37 -1 -70 10 -39 5 -42 15 -23 8 -25 16 -10 4 -15 6 0Z"
          />
        )
      })}
      <House x={1145} y={175} s={0.82} />
      <House x={1108} y={184} s={0.58} />
      <House x={959} y={209} s={0.55} />
      <g transform="translate(1047 0)">
        <path fill="#fffbdf" d="M-20 190L-11 94H11L20 190Z" />
        <path fill="#e44a2a" d="M-12 104H12L14.5 131H-14.5ZM-16 150H16L18.5 176H-18.5Z" />
        <path fill="#543825" opacity=".23" d="M2 96H11L20 190H5Z" />
        <path
          fill="#193e4d"
          d="M-6 118H-2V126H-6ZM4 137H8V144H4ZM-8 158H-3V166H-8ZM-6 190V179Q0 172 6 179V190Z"
        />
        <path fill="#133644" d="M-18 90H18L12 98H-12ZM-10 73H10V90H-10Z" />
        <path fill="#ffda66" d="M-7 76H-2V88H-7ZM0 76H6V88H0Z" />
        <path fill="#bf4026" d="M-13 74L0 63 13 74Z" />
        <path
          d="M0 65V57M-16 91V83H16V91M-13 74H13M-18 90H18"
          fill="none"
          stroke="#183743"
          strokeWidth="1.6"
        />
        <path d="M0 60V43M0 43L-19 48 0 52" stroke="#263b38" strokeWidth=".85" fill="#fa5927" />
        <path className="beam" fill="url(#beam)" d="M-2 82L-330 30V125Z" />
      </g>
      <House x={1060} y={190} s={0.98} />
      <path fill="#87ab50" d="M850 250Q959 193 1043 184T1200 164V241Z" />
      <path fill="#477e47" d="M980 213Q1088 198 1155 173L1200 169V228Z" />
      <path fill="#f3c976" d="M1036 184Q977 202 1056 198T1189 207L1171 209Q1130 200 1030 204T1036 184Z" />
      <path
        fill="#305557"
        d="M799 273L822 257 865 251 873 235 908 228 917 212 961 211 979 202 1026 201 1048 209 1090 205 1151 188 1200 193V300H951Z"
      />
      <path
        fill="#d68957"
        d="M865 251L876 231 918 210 963 205 935 256 928 231 907 253 910 228 889 256 893 238ZM962 211L977 202 1025 201 996 261 993 232 974 256 982 217 948 253Z"
      />
      <path fill="#8e5440" d="M963 205L937 262 957 241 976 203ZM1025 201L1002 265 1033 229 1048 209Z" />
      <path
        fill="#1e4749"
        d="M898 265L940 248 953 251 985 233 974 254 1033 222 1055 235 1073 208 1160 193 1196 211V299H868Z"
      />
      <path
        fill="#35887c"
        d="M934 221Q982 176 1049 201T1200 165V245L1117 217 1072 238 1022 209Z"
        opacity=".6"
      />
      <path
        fill="#315f4e"
        d="M928 217Q1019 176 1066 213L1133 193 1200 178V289L1097 235 1074 230 1069 222 1041 215 1001 205Z"
      />
      <path fill="#e6cb85" d="M813 273L881 265 932 267 950 274 1037 278 1151 308H936Z" />
      <path fill="#60874b" d="M891 300Q981 265 1042 258T1200 193V300Z" />
      <path fill="#245747" d="M975 300Q1039 264 1087 252T1200 220V300Z" />
      {range(230).map((i) => {
        const x = 932 + random() * 285,
          y = 300 - (x - 932) * 0.33 + random() * 66
        return (
          <path
            key={i}
            transform={`translate(${x} ${y}) rotate(${random() * 80 - 70}) scale(${0.3 + random()})`}
            fill={["#143e3b", "#1c5544", "#b5ae52", "#598940", "#306347"][i % 5]}
            d="M0 10Q-4 0 -2 -16Q4 -7 0 10"
          />
        )
      })}
      {range(32).map((i) => (
        <circle
          key={i}
          cx={1040 + random() * 165}
          cy={268 + random() * 34}
          r={random() * 3.5}
          fill={i % 3 ? "#f89938" : "#fff4bf"}
        />
      ))}
    </g>
  )
}
function Boat({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className="boat">
        <path fill="#194454" d="M-18 -4H19L13 1H-12Z" />
        <path fill="#fffbe6" d="M-1 -7V-49L-18 -7Z" />
        <path fill="#ff6439" d="M1 -7V-41L14 -7Z" />
        <path stroke="#3b4944" d="M0 -2V-49" />
        <path fill="#ff522b" d="M0 -49L-8 -47 0 -45Z" />
      </g>
    </g>
  )
}
const cloud =
  "M0 0Q15 -10 32 -9Q41 -27 63 -24Q76 -58 126 -52Q154 -51 176 -29Q205 -35 225 -13Q244 -14 260 -3L315 1Z"
export const Coast = memo(function Coast() {
  const random = rng(19)
  return (
    <div className="art" aria-hidden>
      <svg viewBox="0 0 1200 300" className="coast" preserveAspectRatio="xMaxYMid meet">
        <defs>
          <linearGradient id="sky" x2="0" y2="1">
            <stop stopColor="#7bcde6" />
            <stop offset=".78" stopColor="#fff1ca" />
          </linearGradient>
          <linearGradient id="ocean" x2="0" y2="1">
            <stop stopColor="#349bb3" />
            <stop offset="1" stopColor="#66d3ca" />
          </linearGradient>
          <linearGradient id="beam">
            <stop stopColor="#ffeb99" stopOpacity="0" />
            <stop offset="1" stopColor="#ffdf72" />
          </linearGradient>
        </defs>
        <path fill="url(#sky)" d="M-1200 0H1200V300H-1200Z" />
        <circle className="sun" cx="908" cy="96" r="57" fill="#ffcf56" />
        <g className="sun" fill="none" stroke="#ffe69d" opacity=".57">
          {range(3).map((i) => (
            <circle key={i} cx="908" cy="96" r={63 + i * 6} />
          ))}
        </g>
        <g fill="#fff9e5" className="clouds">
          <path d={cloud} transform="translate(203 83) scale(1 .74)" />
          <path d={cloud} transform="translate(545 144) scale(.54 .43)" />
          <path d={cloud} transform="translate(723 125) scale(.63 .64)" />
          <path d={cloud} transform="translate(987 119) scale(1.6 1.14)" />
          <path d={cloud} transform="translate(1031 51) scale(.63 .5)" />
          <path d={cloud} transform="translate(280 179) scale(1.07 .8)" />
          <path d={cloud} transform="translate(786 176) scale(.84 .58)" />
          <path d={cloud} transform="translate(484 41) scale(.4 .28)" />
        </g>
        <g fill="none" stroke="#fffdec" opacity=".8" strokeLinecap="round">
          <path d="M563 74q64 -10 33 -22c-21 -6 -24 23 15 17l45 -11 M531 85l101 -11 M748 135l76 -7 M961 39l52 -7 M369 103l58 -9" />
          <path strokeWidth="2" d="M771 141l90 -8 M493 94l53 -8 M331 151l44 -6M768 47l56 -7" />
        </g>
        <g className="gulls" fill="#24485a">
          {[
            [792, 70, 1, -12],
            [820, 55, 0.74, 8],
            [863, 80, 0.5, 9],
            [1162, 62, 0.88, 16],
            [1142, 45, 0.6, -7],
            [523, 133, 0.63, -8],
            [553, 115, 0.42, 9],
          ].map(([x, y, s, a], i) => (
            <path
              key={i}
              transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}
              d="M-18 -5Q-7 -5 0 0Q6 -9 18 -9Q5 -5 1 4L-1 4Q-6 -2 -18 -5"
            />
          ))}
        </g>
        <path
          fill="#97c6be"
          d="M281 214L389 201 449 209 500 199 540 201 596 183 614 184 652 176 710 190 731 190 785 204 815 200 876 204 917 190 946 191 996 181 1065 225 200 227Z"
        />
        <path
          fill="#539c9c"
          d="M242 210L461 196 529 182 576 194 599 191 677 209 723 212 769 217 863 204 905 210 998 195 1043 231H250Z"
        />
        <path fill="url(#ocean)" d="M-1200 218H1200V300H-1200Z" />
        {range(200).map((i) => {
          const x = 250 + random() * 805,
            y = 219 + random() * 82,
            len = random() * 48 + 2
          return (
            <path
              key={i}
              d={`M${x} ${y}l${len} -.6`}
              strokeWidth={0.3 + random() * 1.6}
              stroke={i % 4 ? "#f8f6dd" : "#057b91"}
              strokeLinecap="round"
              opacity={random() * 0.71 + 0.2}
            />
          )
        })}
        <Boat x={766} y={251} s={0.87} />
        <Boat x={580} y={230} s={0.47} />
        <Headland />
        <g fill="none" stroke="#f3fbe4" strokeWidth="2">
          <path d="M772 272q42 -1 96 3t59 8l-59 1q40 1 51 6 M801 264l57 -2 28 1 M837 291l62 4" />
        </g>
        <FlyingKite small />
        <FlyingKite />
      </svg>
      <div className="rain" />
      <div className="haze" />
    </div>
  )
})
