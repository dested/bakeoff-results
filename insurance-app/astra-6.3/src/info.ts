import type { Kind } from './store'
export const art = {
  home: require('../assets/house.jpg'),
  auto: require('../assets/car.jpg'),
  marine: require('../assets/boat.jpg'),
  mail: require('../assets/mail.jpg'),
  lake: require('../assets/lake.jpg'),
  lena: require('../assets/lena.jpg'),
}
export const samples = {
  home: require('../assets/home.jpg'),
  auto: require('../assets/auto.jpg'),
  marine: require('../assets/marine.jpg'),
}
export const titles = { auto: 'Car', home: 'Home', marine: 'Boat' }
export const items = { auto: '2022 Subaru Outback', home: '18 Birch Lane', marine: '2019 Lund 1600 Fury' }
export const ids = { auto: 'HP 482 319 A', home: 'HP 482 319 H', marine: 'HP 482 319 B' }
export const kinds: Kind[] = ['auto', 'home', 'marine']
export const money = (v: number) => '$' + v.toFixed(2)
export const day = (t: number | string, year = false) =>
  new Date(t).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: year ? 'numeric' : undefined,
  })
export const clock = (t: number | string) =>
  new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
export const dateTime = (t: number | string) =>
  isNaN(+new Date(t)) ? String(t) : day(t, true) + ' at ' + clock(t)
export const shift = (t: number, n: number) => {
  const date = new Date(t)
  date.setDate(date.getDate() + n)
  return +date
}
export const dueIn = (t: number) => {
  const now = new Date(),
    due = new Date(shift(t, 6))
  const days = Math.round((due.setHours(0, 0, 0, 0) - now.setHours(0, 0, 0, 0)) / 86400000)
  return days === 0
    ? 'Due today'
    : days === 1
      ? 'Due tomorrow'
      : days < 0
        ? 'Past due'
        : 'Due in ' + days + ' days'
}
export const insYear = new Date().getFullYear()
export const oldDate = +new Date(insYear - 1, 6, 9, 14, 20)
