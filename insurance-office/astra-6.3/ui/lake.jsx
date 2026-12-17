import React from 'react'

// A small, deterministic landscape in the two brand palettes.
export function Lake({ bright = false }) {
  let v = 33
  const random = () => (v = (v * 16807) % 2147483647) / 2147483647
  const color = bright
    ? [
        '#578fa0',
        '#b0c8c8',
        '#ffdfaf',
        '#f5be88',
        '#91adad',
        '#658d95',
        '#366771',
        '#234c56',
        '#123542',
        '#072733',
        '#659399',
        '#ffdea2',
      ]
    : [
        '#12303e',
        '#153a48',
        '#23515b',
        '#376067',
        '#34616a',
        '#2a545e',
        '#204956',
        '#183f4b',
        '#0e2b39',
        '#0a2433',
        '#244e59',
        '#9cbdb6',
      ]
  const pine = (x, y, h, i) => {
    let path = 'M0 0'
    for (const side of [1, -1]) {
      for (let j = 1; j <= 30; j++) {
        const n = j / 30,
          w = side * (0.02 + 0.18 * n)
        path +=
          'L' +
          w * (0.55 + random() * 0.56) +
          ' ' +
          n * 0.93 +
          'L' +
          w * (0.12 + random() * 0.36) +
          ' ' +
          (n * 0.93 - 0.049)
      }
      path += 'L' + side * 0.014 + ' .9L' + side * 0.014 + ' 1L0 1L0 0'
    }
    return (
      <path
        key={[x, y]}
        d={path}
        fill={color[i]}
        transform={'translate(' + x + ' ' + (y - h) + ') scale(' + h + ')'}
      />
    )
  }
  const ridge = (y, amplitude, i, tree, phase = 0) => {
    const points = [],
      trees = []
    for (let x = -3; x < 604; x += 2.2) {
      const n =
        y +
        amplitude *
          (Math.sin(x * 0.011 + phase) + Math.sin(x * 0.026 + phase) * 0.4 + Math.sin(x * 0.06) * 0.1) +
        random() * 2
      points.push(x + ',' + n)
      if (tree) trees.push(pine(x, n + 1, tree * (random() + 0.25), i))
    }
    return (
      <>
        <polygon points={points.join(' ') + ' 610,395 -5,395'} fill={color[i]} />
        {trees}
      </>
    )
  }
  const id = bright ? 'dawn' : 'dusk'
  return (
    <svg className="lake" viewBox="0 0 600 540" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={color[0]} />
          <stop offset=".42" stopColor={color[1]} />
          <stop offset=".65" stopColor={color[2]} />
          <stop offset="1" stopColor={color[3]} />
        </linearGradient>
        <linearGradient id={id + 'lake'} x2="0" y2="1">
          <stop stopColor={color[10]} />
          <stop offset="1" stopColor={color[8]} />
        </linearGradient>
      </defs>
      <rect width="600" height="540" fill={'url(#' + id + ')'} />
      <circle cx="362" cy="224" r="52" fill={bright ? '#fff3c7' : '#8faeaa'} />
      {Array.from({ length: 20 }, (_, i) => (
        <ellipse
          key={i}
          cx={random() * 648}
          cy={130 + random() * 152}
          rx={random() * 88}
          ry={random() * 2.1}
          fill={color[11]}
          opacity=".18"
        />
      ))}
      {[
        [226, 172, 1],
        [195, 158, 0.64],
        [234, 146, 0.53],
        [466, 193, 0.48],
        [479, 186, 0.36],
      ].map(([x, y, s]) => (
        <path
          key={x}
          d="M-13 -6 Q-3 -6 0 0 Q5 -7 14 -5 Q5 -4 0 4 Q-6 -4 -13 -6"
          fill={color[7]}
          transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'}
        />
      ))}
      {ridge(276, 31, 4, 0, 3)}
      {ridge(300, 24, 5, 0, 4)}
      {ridge(328, 26, 6, 9, 5)}
      {ridge(365, 20, 7, 16, 4)}
      <rect y="379" width="600" height="161" fill={'url(#' + id + 'lake)'} />
      {Array.from({ length: 210 }, (_, i) => {
        const b = random(),
          shine = i % 3 === 0
        return (
          <rect
            key={i}
            x={shine ? 355 + (random() - 0.5) * (b * 150 + 58) : random() * 599}
            y={379 + b * 160}
            width={random() * (shine ? 28 : 70)}
            height={random() * 2 + 0.4}
            rx="1"
            fill={shine ? color[11] : random() < 0.6 ? color[8] : color[1]}
            opacity={random() * (shine ? 0.86 : 0.38)}
          />
        )
      })}
      <path fill={color[8]} d="M0 344l78 29 78 22 42 15 48 3 12 5H0M600 315l-70 55-42 11-22 10-38 6h172" />
      {Array.from({ length: 100 }, (_, i) =>
        i % 2
          ? pine(i * 2, 366 + i * 0.48, random() * (101 - i) + 25, 8)
          : pine(606 - i * 1.6, 356 + i * 0.39, random() * (119 - i) + 18, 8),
      )}
      <g transform="translate(303 414)">
        <path d="M-19 0h39l-6 6h-26Z" fill={color[9]} />
        <path d="M1 -4V-46L-17 -4ZM4 -38V-5H17Z" fill={bright ? '#f8edd6' : '#b3cbc2'} />
        <path d="M-14 10h28l-9 2H-8M-8 16h18l-10 2" fill={color[8]} />
      </g>
      <path fill={color[9]} d="M0 420l130 40 60 28 88 16 54 36H0M600 407l-62 57-92 49-91 27h245" />
      {[
        [-10, 457, 322],
        [44, 469, 280],
        [87, 483, 195],
        [124, 516, 277],
        [162, 507, 148],
        [189, 525, 96],
        [223, 540, 130],
        [269, 549, 73],
        [450, 540, 64],
        [518, 520, 184],
        [545, 516, 122],
        [595, 484, 278],
        [475, 536, 116],
      ].map((t) => pine(...t, 9))}
    </svg>
  )
}
