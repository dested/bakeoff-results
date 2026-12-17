import {drummer, bassist} from './rhythm.mjs'
import {comp} from './comp.mjs'
import {melody} from './melody.mjs'
import {mix} from './mix.mjs'

console.time('Velvet Hotline')
drummer()
bassist()
comp()
melody()
mix()
console.timeEnd('Velvet Hotline')
