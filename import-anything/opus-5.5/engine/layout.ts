// What each column is, which rows are customers, and how the file writes its dates and its money.
import type { Rec } from './split.ts'
import {
  tidy, isNothing, isSheetError, isScientific, looksLikePhone, digitsOf, numericDate, orderOf, valid, textDate,
  isSerial, moneyParts, flagOf, isEmail, type DateOrder, type MoneyStyle,
} from './read.ts'

export type Role =
  | 'name' | 'first' | 'last' | 'email' | 'phone' | 'street' | 'street2' | 'house' | 'city' | 'postcode'
  | 'address' | 'place' | 'since' | 'owes' | 'credit' | 'may' | 'extra'

export type Column = {
  index: number
  heading: string
  named: boolean // false when the file gave it no heading
  role: Role
  key: string // the heading it goes by in `extra`
  backup?: 'email' | 'phone' // a second one, used when the first is empty
  empty?: boolean
}

export type How = {
  order: DateOrder
  serials: boolean
  orders: Record<number, DateOrder>
  money: MoneyStyle
  pad: number
  lastFirst: boolean
  negated: boolean
  ten: boolean
}

export type DataRow = { line: number; cells: string[]; mended?: string }
export type Junk = { line: number; text: string; why: 'empty' | 'title' | 'heading' | 'page' | 'total' | 'rule' | 'note'; cells: string[] }
export type Layout = { columns: Column[]; headingLine: number | null; rows: DataRow[]; junk: Junk[]; how: How; width: number }

// ---------------------------------------------------------------- headings

export const norm = (h: string) =>
  h.replace(/([a-z])([A-Z])/g, '$1 $2').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/ł/g, 'l').replace(/[^a-z0-9#$]+/g, ' ').trim()

type Rule = [RegExp, number]
const HEAD: Record<Exclude<Role, 'extra'>, Rule[]> = {
  first: [
    [/^(first|1st|given|fore|christian)( ?names?)?$|^(fname|f name|firstname|vorname|vornamen|rufname|prenom|prenoms|voornaam|fornamn|fornavn|imie|etunimi|nome proprio|name f|n first|name first|first name.*|customer first( name)?|contact first( name)?|billing first( name)?)$/, 10],
    [/\b(first|given) ?name\b|\bvorname\b|\bprenom\b/, 8],
  ],
  last: [
    [/^(last|family|sur|second)( ?names?)?$|^(lname|l name|lastname|surname|nachname|familienname|zuname|nom( de famille)?|apellidos?( 1| paterno)?|primer apellido|achternaam|efternamn|efternavn|etternavn|cognome|nazwisko|sukunimi|sobrenome|name l|n last|name last|last name.*|customer last( name)?|contact last( name)?|billing last( name)?)$/, 10],
    [/\b(last|family) ?name\b|\bsurname\b|\bnachname\b/, 8],
  ],
  name: [
    [/^(full |customer |client |guest |member |account |contact |patient |student |reader |kunden|billing |display |whole |the )?names?$|^(name.*(surname|last|full|complete)|vor und nachname|name vorname|nachname vorname|nom (complet|et prenom|prenom)|nombre( completo| y apellidos)?|name [12]|naam|namn|navn|nome( completo)?|imie i nazwisko|nimi)$/, 10],
    [/^(customers?|clients?|guests?|members?|readers?|patrons?|persons?|people|who|whom|accounts?|contacts?|kunden?|kundin|gast|gaste|mitglied(er)?|klient|cliente?s?|klant(en)?|buyer|shopper|subscriber|pupil|student|owner|household|regulars?|friend|diner|tenant|payer|besteller|empfanger|addressee|bill to|sold to|eater|drinker|reader s name)$/, 7],
    [/\bname\b/, 4],
  ],
  email: [
    [/^(e ?mails?|mail|emailaddress|e ?mail ?(address|addr|adresse|adres|id)|mail ?(address|adresse)|courriel|correo( electronico)?|adresse (e ?mail|mail|electronique)|epost|e post|sahkoposti|elektronische post|write to|electronic mail)$/, 10],
    [/\be ?mail\b|\bcourriel\b|\bcorreo\b/, 7],
    [/\bmail\b|\bwrite\b|\bonline\b|\binternet\b|@/, 3],
  ],
  phone: [
    [/^(tele ?phones?|phones?|tel|telefon(nummer|nr)?|tel nr|mobiles?|cell ?(phone)?|handy( ?nr| ?nummer)?|mobil(telefon|nummer)?|ring|call|(tele)?phone ?(no|nr|number|num|#)|mobile ?(no|nr|number|phone)|contact (no|number)|rufnummer|telefono|movil|portable|gsm|telefoon|telefon 1|phone 1|tel 1|numero de telephone|telephone number|celular|daytime phone|main phone|primary phone|puhelin|ring on|call on|rings?)$/, 10],
    [/\b(phone|tel|telephone|telefon|mobile|cell|handy|ring|call|fon)\b/, 6],
  ],
  street: [
    [/^(streets?|street ?(address|name)?|address(es)?|addr|address ?(line)? ?1|addr ?1|line 1|strasse|str|strasse (und )?(hausnummer|nr|hausnr)|anschrift|adresse( 1)?|rue|calle|direccion|via|indirizzo|adres|straat|gatuadress|adress|ulica|domicilio|place|domicile|wohnhaft|lives at|deliver to|delivery address|delivers? to|ship to|billing address|home address|postal address|mailing address|shipping address|house|road|home|where( they live)?|lives|street and (no|number))$/, 10],
    [/\b(street|address|strasse|adresse|addr)\b/, 6],
  ],
  street2: [[/^(addr(ess)? ?(line)? ?2|line 2|street ?(line)? ?2|apt|apartment|unit|suite|flat|flat no|apt (no|unit|#)|apartment (no|number)|adresszusatz|zusatz|complement( d adresse)?|address ?(line)? ?3|addr ?3)$/, 10]],
  house: [[/^(haus ?(nr|nummer)|hnr|house ?(no|number|nr|#)|huisnummer|huisnr|street ?(no|number|nr)|door( no)?|no of house)$/, 10]],
  city: [[/^(cit(y|ies)|towns?|city town|town city|ort|stadt|wohnort|ortschaft|ville|ciudad|citta|comune|plaats|woonplaats|stad|by|poblacion|localite|localidad|village|place|suburb|municipality|post ?town|miasto|billing city|shipping city|city name|town village)$/, 10], [/^(where|from|comes from|lives in|area|locality)$/, 5], [/\b(city|town|village)\b/, 6]],
  postcode: [[/^(zip|zip ?codes?|zipcode|post ?codes?|postal ?codes?|postleitzahl|plz|code postal|cp|codigo postal|cap|postnummer|postnr|postcode zip|zip post ?code|postal|zip postal( code)?|billing zip|shipping zip|eircode|pin ?code|kod pocztowy)$/, 10], [/\b(zip|postcode|plz)\b/, 6]],
  since: [
    [/^((customer|client|member|reader|guest|regular|patron|kunde|kundin|mitglied|cust|with us|here|us|account|coming|on (the )?books?) (since|from|seit)|since|seit|joined|join(ed)? ?(date|on|us)?|date joined|start(ed)?( date)?|date (added|created|opened|registered|started|of joining)|created( at| on| date)?|registered( on| at| date)?|registration( date)?|signed up( on)?|sign ?up( date)?|signup date|added( on| at)?|first (visit|order|seen|purchase|dinner|sale|booking|class|lesson|contact|in|came|stay|rental|haircut|appointment|meal|date|day|time|bought|buy|lunch)|erst(er|e|es)? ?(besuch|bestellung|kauf|kontakt)|erstellt( am)?|angelegt( am)?|eintritt(sdatum)?|beitritt|cust since|client depuis|depuis|cliente desde|desde|klant sinds|sinds|kund sedan|opened|member since|enrol(l)?ed|enrol(l)?ment( date)?|aufnahme(datum)?|anmeldung|anmeldedatum|came first|started coming|began)$/, 10],
    [/\b(since|seit|joined|depuis|desde|sinds|registered|created|signed up|signup)\b/, 8],
    [/\bfirst\b/, 6],
    [/^(date|datum|dated|when|from)$/, 2],
  ],
  owes: [
    [/^(owes?( us)?|owed|owing|balance( due| owed| owing| outstanding)?|bal( due)?|outstanding( balance| amount)?|amount (due|owed|owing|outstanding)|due|on (the |their )?(tab|slate|account|books)|tab|slate|debts?|arrears|unpaid|to pay|still to pay|current balance|account balance|open (balance|amount)|offen(er)?( betrag| posten| rechnung)?|offene (betrage|posten|rechnungen|summe)|aussenstande?|schulden|saldo|kontostand|solde( du)?|reste a payer|deuda|pendiente|te betalen|openstaand( bedrag)?|skyldig|da pagare|receivable|a r|ar balance|what they owe|owes \$|debit|debet|debe|soll|doit|owed to us|they owe|account|credit( balance)?|store credit|in credit|guthaben|kredit)$/, 10],
    [/\b(owes?|owed|owing|balance|outstanding|unpaid|not paid|due|offen|saldo|arrears|tab|slate|debt)\b/, 7],
  ],
  credit: [[/^((store|shop|customer|account|their|in|on) )?(credit|credits)( (balance|note|amount|left|with us|held))?$|^(guthaben|haben|haber|avoir|tegoed|abono|prepaid|paid ahead|deposit held|we owe( them)?|you owe|owed to (them|customer))$/, 11]],
  may: [
    [/\b(news ?letters?|subscribed|subscriber|subscribe|opt ?in|opted ?in|opt ?out|opted ?out|unsubscribed?|mailing ?list|marketing|consent|einwilligung|werbung|rundbrief|infolettre|boletin|nieuwsbrief|nyhetsbrev|e ?mail ok|ok (to|for|by) (e ?mail|write|contact|mail)|(may|can|ok|okay|happy|allowed|permission|agree[sd]?|wants?|likes?)\b.*\b(e ?mails?|write|contact|mail|news|hear|letters?)|(no|not|never|stop|don t|do not|dont|kein|keine)\b.*\b(e ?mails?|mailings?|mail|contact|newsletter|write|werbung|news)|news|gets? (news|e ?mails?|letters?)|email (permission|allowed|consent|me|them)|gdpr|dsgvo|promotions?|promo e ?mails?|offers|mailings?|bulletin|updates|spam|permission|mail ?shots?|contactable|off the list|write|nyhedsbrev|nyhedsmail|rundmail|rundschreiben|infomail|infopost|publicidad|publicite|reklame|reclame|e ?news|subscribes|promos|mail ?outs?|(keep|stay|be) (in touch|posted|informed)|contact ok|ok contact|on the list|dne|leave (them )?(alone|in peace|be)|no (promos|enviar)|hears? from us)\b/, 10],
    [/\b(eml|e ?mails?|mails?|correos?|courriels?|courrier|letters?|lettres?|infolettre|informations?|boletines|notizie|write to)\b/, 9],
  ],
  address: [[/^(address(es)?|full address|anschrift|adresse|postal address|mailing address|home address|lives at|deliver to|delivery address|where( they live)?|direccion|indirizzo|adres)$/, 10]],
  place: [[/^(plz ort|ort|plz \/ ort|city zip|city state zip|town|city|place|zip city|code postal ville|postcode (and )?(town|city)|town (and )?postcode)$/, 10]],
}

const NOT: Partial<Record<Role, RegExp>> = {
  since: /\b(last|latest|recent|letzte[rs]?|derniere?|ultim[ao]|birth|birthday|dob|born|geburt\w*|geb|naissance|nacimiento|expir\w*|until|bis|end(s|ed)?|next|renew\w*|updated?|modified|changed|left|cancel\w*|due|paid|anniversary|wedding|service|delivered|delivery|invoice|reminder|review|checked|deposit|launched|warranty|appointment|booking|vaccin\w*)\b/,
  owes: /\b(rent|monthly|weekly|annual|yearly|gift|subscription|membership|plan|credit (limit|score|terms?|card|rating|check|hold|days|fee|line|status)|spen[dt]|lifetime|sales|revenue|umsatz|total|limit|discount|rabatt|points|visits?|orders?|price|paid|fee|rate|deposit|average|avg|value|ytd|loyalty|budget|tip|quantity|qty|weight|size|last)\b/,
  phone: /\b(fax|id|card|customer (no|nr|number)|account (no|nr|number)|kd nr|kunden ?(nr|nummer)|barcode|ean|vat|tax|iban|order|invoice|locker|member(ship)? (no|nr|number))\b/,
  email: /\b(sent|opened|bounced)\b/,
  may: /\b(sms|text|texts|phone|post|postal|catalogue|catalog|print|call|app|whatsapp)\b/,
  name: /\b(company|business|firma|shop|partner|spouse|child|children|pet|dog|cat|horse|boat|user ?name|login|street|city|product|emergency|referred|staff|teacher|nick ?name|contact person|title)\b/,
  postcode: /\b(serial|id)\b/,
  city: /\b(birth)\b/,
}
// Somebody else's: the vet's number is not how to reach the customer.
const OTHERS = /\b(emergency|ice|vet|partner|spouse|husband|wife|parents?|mother|father|mum|mom|dad|kin|doctor|neighbou?r|accountant|referr\w*|referred|introduced|old|former|previous|staff|rep|agent|school|guardian|carer|supplier|landlord|son|daughter|child|friend|assistant|notfall|ehemann|ehefrau|eltern|tierarzt|urgence|medecin|conjoint|emergencia|alt(e|es)?)\b/
const ALSO_EMAIL = /\be ?mail\b/
const NEGATED = /\b(no|not|never|stop|don t|dont|do not|doesn t|doesnt|does not|unsubscribe[sd]?|unwanted|opt ?out|opted ?out|kein|keine|keinen|nicht|ohne|without|refuse[sd]?|declined|block(ed)?|exclude[ds]?|hates?|pas|sans|sin|non|ingen|inga|ikke|inte|geen|niet|nessuna?|senza|leave (them )?(alone|in peace|be)|off the list|dne|dnc)\b/
// Facts about mail, not permission to send it.
const NOT_ASKED = /\b(bounced?|verified|sent|opened|valid|confirmed|last|date|received|delivered|count|clicks?|when|id)\b/
const CREDIT = /^((store|shop|customer|account|their|in|on) )?(credit|credits)( (balance|note|amount|left|with us|held))?$|^(guthaben|haben|haber|avoir|tegoed|abono|prepaid|paid ahead|deposit held|we owe( them)?|you owe|owed to (them|customer))$/

export function headScore(role: Exclude<Role, 'extra'>, heading: string): number {
  const h = norm(heading)
  if (!h) return 0
  if ((role === 'phone' || role === 'email' || role === 'name' || role === 'street' || role === 'city') && OTHERS.test(h) && !/\bold (customer|friend)\b/.test(h)) return -20
  if (role === 'may' && NOT_ASKED.test(h)) return -20
  const not = NOT[role]
  if (not && not.test(h) && !(role === 'may' && ALSO_EMAIL.test(h)) && !(role === 'since' && /\bfirst\b/.test(h)) && !(role === 'owes' && /\b(owe[sd]?|owing|balance|outstanding|unpaid|not paid)\b/.test(h) && !/\blast\b/.test(h))) return -20
  const second = (role === 'street' || role === 'city' || role === 'postcode' || role === 'address') && /\b(billing|shipping|delivery|invoice|mailing)\b/.test(h) ? 2 : 0
  for (const [re, s] of HEAD[role]) if (re.test(h)) return s - second
  return 0
}

const knownHeading = (c: string) => {
  let best = 0
  for (const r of Object.keys(HEAD) as Exclude<Role, 'extra'>[]) best = Math.max(best, headScore(r, c))
  if (best) return best
  return /^(id|no|nr|notes?|comments?|type|kind|category|group|tags?|title|status|state|country|county|region|company|kd nr|kunden ?(nr|nummer)|bemerkung(en)?|notiz(en)?|birthday|dob|dept|department|last \w+|usual|favou?rite \w+|remarks?|source|points|card|anrede|#)$/.test(norm(c)) ? 6 : 0
}

// ---------------------------------------------------------------- what a column holds

const FIRST_NAMES = new Set(
  'james mary robert patricia john jennifer michael linda david elizabeth william barbara richard susan joseph jessica thomas sarah charles karen christopher lisa daniel nancy matthew betty anthony margaret mark sandra donald ashley steven kimberly paul emily andrew donna joshua michelle kenneth carol kevin amanda brian dorothy george melissa timothy deborah ronald stephanie edward rebecca jason sharon jeffrey laura ryan cynthia jacob kathleen gary amy nicholas angela eric shirley jonathan anna stephen brenda larry pamela justin emma scott nicole brandon helen benjamin samantha samuel katherine gregory christine alexander debra frank rachel patrick carolyn raymond janet jack catherine dennis maria jerry heather tyler diane aaron ruth jose julie adam olivia nathan joyce henry virginia douglas victoria zachary kelly peter lauren kyle christina walter joan ethan evelyn jeremy judith harold megan keith andrea christian cheryl roger hannah noah jacqueline gerald martha carl gloria terry teresa sean ann austin sara arthur madison lawrence frances jesse kathryn dylan janice bryan jean joe abigail jordan alice billy judy bruce sophia albert grace willie denise gabriel amber logan doris alan marilyn juan danielle wayne beverly roy isabella ralph theresa randy diana eugene natalie vincent brittany russell charlotte elijah marie louis kayla bobby alexis philip lori greg ted steve tom ben sam dan jim bob bill mike dave joel neil ida rosa nina elena greta hugo otto hans klaus jurgen gunter sören soren wolfgang uwe ingo lutz holger bjorn jorg heike renate elke gesine frauke wiebke mareike hannelore anne kathe dorte sabine monika petra ursula helga stefan jens lars pierre jacques michel francois luc sophie camille claire zoe renee carlos luis miguel pedro javier pablo lucia carmen rosemary hazel edith ellen eileen irene mabel leonard floyd clifford marvin'.split(' '),
)
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ø/g, 'o').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/ł/g, 'l')
const letters = (s: string) => plain(s).replace(/[^a-z]/g, '')

const ZIP = /^(\d{3,5}(-\d{4})?|\d{2}-\d{3}|\d{3} \d{2}|\d{4} ?[A-Z]{2}|[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}|[A-Z]\d[A-Z] ?\d[A-Z]\d)$/i
export const ZIP_IN = String.raw`(?:\d{5}(?:-\d{4})?|\d{4}(?: ?[A-Z]{2})?|[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}|[A-Z]\d[A-Z] ?\d[A-Z]\d)`
const CITY_ZIP = new RegExp(String.raw`(^|[\n,]\s*|\s)\p{L}[\p{L}'’. -]+,?\s+(?:[A-Z]{2}\.?,?\s+)?${ZIP_IN}$`, 'u')
const ZIP_CITY = new RegExp(String.raw`(^|[\n,]\s*)(?:[A-Z]{1,2}-)?${ZIP_IN}\s+\p{L}[\p{L}'’./() -]+$`, 'u')
const FOUR = /(^|[\n,\s])\d{4}$|(^|[\n,]\s*)\d{4}\s/
const HOUSE = /^\d+\s?[a-z]?\b[ ,]+(\S+ )*\p{L}{2,}|\p{L}{3,}\.?,?\s+\d+\s?[a-z]?(\s*[-\/]\s*\d+)?\b/iu
const STREET_WORD = /\b(st|street|rd|road|ln|lane|ave?|avenue|dr|drive|ct|court|way|blvd|boulevard|pl|place|sq|square|ter|terrace|close|crescent|cres|hwy|highway|route|row|hill|green|gardens?|parkway|pkwy|trail|rue|chemin|quai|impasse|all[ée]e|calle|avda|avenida|plaza|paseo|carrer|via|viale|piazza|corso)\b|stra(ß|ss)e\b|str\.|weg\b|gasse\b|platz\b|ufer\b|damm\b|steig\b|straat\b|laan\b|gade\b|vej\b|gatan\b|v[äa]gen\b|gata\b/iu
const isName = (s: string) => /^[\p{Lu}][\p{L}'’.-]*([ ,]+(&|and|und|[\p{L}'’.-]+))+$/u.test(s) && s.split(/[ ,]+/).filter((w) => /^\p{Lu}[\p{L}'’.-]*\p{L}/u.test(w)).length >= 2
const isWords = (s: string) => /^[\p{L}'’.&, \/()-]+$/u.test(s) && /\p{L}/u.test(s)

const COUNTRY = /[,\n]\s*(usa?|u\.s\.a?\.?|united states|uk|united kingdom|england|scotland|wales|ireland|canada|deutschland|germany|france|austria|österreich|schweiz|switzerland|nederland|belgium|belgique)$/i
/** An address in one cell, with a comma or a line break between its parts whatever the file put there. */
export const addressText = (raw: string) =>
  raw.replace(/\r\n?/g, '\n').split('\n').map((l) => tidy(l)).filter(Boolean).join('\n').replace(/\s*;\s*|\s+[\/|–-]\s+/g, ', ').replace(COUNTRY, '')

type Profile = {
  n: number; rows: number; values: string[]; distinct: number
  at: number; phone: number; phonePlain: number; date: number; serial: number; money: number; moneyMark: number; flag: number; zip: number; zero: number
  words: number; name: number; one: number; comma: number; street: number; address: number; place: number; four: number; streety: number; proper: number; tail: string[]; mailMatch: number; ints: number
}

function profile(values: string[], mails: (string | null)[]): Profile {
  const p: Profile = { n: 0, rows: values.length, values: [], distinct: 0, at: 0, phone: 0, phonePlain: 0, date: 0, serial: 0, money: 0, moneyMark: 0, flag: 0, zip: 0, zero: 0, words: 0, name: 0, one: 0, comma: 0, street: 0, address: 0, place: 0, four: 0, streety: 0, proper: 0, tail: [], mailMatch: 0, ints: 0 }
  const seen = new Set<string>()
  let mailRows = 0
  let errors = 0
  values.forEach((raw, i) => {
    const s = tidy(raw)
    if (isNothing(s) && s !== '-' && s !== '–') return
    if (isSheetError(s)) { errors++; return }
    p.values.push(s)
    seen.add(s.toLowerCase())
    if (s.length > 400) return // a whole letter in one cell is a note, whatever else it contains
    if (s.includes('@') || /\s*(\sat\s|\(at\)|\[at\])\s*\S+\.\S+/i.test(s)) p.at++
    const nd = numericDate(s)
    const isDate = nd ? [orderOf(nd, 'dmy'), orderOf(nd, 'mdy'), orderOf(nd, 'ymd')].some((t) => valid(t.y, t.m, t.d)) || (nd.sep === '/' || nd.sep === '.') || (nd.sep === '-' && (nd.a.length === 4 || (nd.a.length <= 2 && nd.c.length === 4))) || (nd.sep === '' && nd.a.length === 4 && +nd.b >= 1 && +nd.b <= 12 && +nd.c >= 1 && +nd.c <= 31) : !!textDate(s)
    if (isDate) p.date++
    if (isSerial(s)) p.serial++
    if (isScientific(s)) p.phone++
    else if (looksLikePhone(s) && !(isDate && digitsOf(s).length <= 8)) { p.phone++; if (/^\d+$/.test(s)) p.phonePlain++ }
    const m = moneyParts(s)
    if (m) { p.money++; if (m.neg || m.zero || /[.,]\d{1,2}\b|[$£€]/.test(s)) p.moneyMark++ }
    if (/^\d+$/.test(s)) p.ints++
    if (flagOf(s) !== undefined && flagOf(s) !== null) p.flag++
    if (ZIP.test(s)) { p.zip++; if (s[0] === '0') p.zero++ }
    if (isWords(s)) {
      p.words++
      if (isName(s)) p.name++
      if (!/[ ,]/.test(s)) p.one++
      if (/^[^,]+, ?[^,]+$/.test(s)) p.comma++
    }
    const full = addressText(raw)
    const lastBit = full.split('\n').pop()!
    const composite = (CITY_ZIP.test(full) || ZIP_CITY.test(full) || ZIP_CITY.test(lastBit) || CITY_ZIP.test(lastBit))
    const multi = /[\n,]/.test(full)
    // "1828 Church St" is a house, "4188 Ahlsee" may be a town: four digits alone don't say which.
    const unsure = !multi && FOUR.test(full)
    const without = full.replace(new RegExp(`(^|\\s)${ZIP_IN}(?=\\s+\\p{L}[^\\d]*$)|\\s${ZIP_IN}$`, 'u'), ' ').trim()
    if (composite && !unsure && HOUSE.test(without)) p.address++
    else if (composite && !unsure) p.place++
    else if (composite && HOUSE.test(s)) { p.street++; p.four++ }
    else if (HOUSE.test(s)) p.street++
    if (HOUSE.test(s) && STREET_WORD.test(s)) p.streety++
    const ends = /^(.*\d.*)[,\n]\s*(\p{Lu}[\p{L}'’. -]+)$/u.exec(full)
    if (ends && HOUSE.test(ends[1])) p.tail.push(ends[2].toLowerCase())
    if (/^\p{Lu}[\p{L}'’.]+([ -]\p{Lu}[\p{L}'’.]+)+$/u.test(s)) p.proper++
    const mail = mails[i]
    if (mail && isWords(s)) {
      mailRows++
      const local = letters(mail.split('@')[0])
      if (s.split(/[ ,]+/).some((w) => letters(w).length >= 3 && local.includes(letters(w)))) p.mailMatch++
    }
  })
  p.n = p.values.length
  p.distinct = seen.size
  p.mailMatch = mailRows >= (values.length < 8 ? 1 : 3) ? p.mailMatch / mailRows : 0
  if (errors && !p.n) p.n = 0
  return p
}

const share = (x: number, p: Profile) => (p.n ? x / p.n : 0)

/** How surely one column tells another: the town goes with the postcode. */
function follows(a: string[], b: string[]): number {
  const m = new Map<string, Map<string, number>>()
  let n = 0
  a.forEach((x, i) => {
    const k = tidy(x).toLowerCase(), v = tidy(b[i]).toLowerCase()
    if (!k || !v) return
    n++
    if (!m.has(k)) m.set(k, new Map())
    m.get(k)!.set(v, (m.get(k)!.get(v) ?? 0) + 1)
  })
  if (n < 4 || m.size > n * 0.7 || m.size < 2) return 0
  let ok = 0
  const all = new Map<string, number>()
  for (const t of m.values()) { ok += Math.max(...t.values()); for (const [v, c] of t) all.set(v, (all.get(v) ?? 0) + c) }
  // A column that says one thing everywhere follows anything, and means nothing.
  const usual = Math.max(...all.values()) / n
  return all.size < 2 ? 0 : Math.max(0, (ok / n - usual) / (1 - usual))
}

function assign(rows: string[][], headings: string[], headed: boolean): Role[] {
  // A few thousand rows say as much about a column as fifty thousand do.
  if (rows.length > 3000) { const every = rows.length / 3000; rows = Array.from({ length: 3000 }, (_, i) => rows[Math.floor(i * every)]) }
  const w = headings.length
  const cols = headings.map((_, c) => rows.map((r) => r[c] ?? ''))
  const none = rows.map(() => null)
  let prof = cols.map((v) => profile(v, none))

  // Emails first: they say which columns hold names.
  const score = (c: number, role: Exclude<Role, 'extra'>): number => {
    const p = prof[c]
    const h = headed ? headScore(role, headings[c]) : 0
    if (h < 0) return -1
    if (!p.n) return h >= 8 ? h / 2 : -1
    const distinct = p.distinct / p.n
    switch (role) {
      case 'email': {
        const s = share(p.at, p)
        return s > 0.4 ? h + 12 * s : h >= 7 && s > 0.1 ? h : -1
      }
      case 'phone': {
        const s = share(p.phone, p)
        if (s < 0.5) return -1
        if (!h) {
          if (share(p.date, p) > 0.6 || share(p.zip, p) > 0.6) return -1
          const typical = p.values.filter((v) => { const n = digitsOf(v).length; return isScientific(v) || (n >= 9 && n <= 13) || (n >= 7 && /[ \/()+.-]/.test(v)) }).length
          if (typical < p.n * 0.7) return -1
          if (/\d{3}-\d{2}-\d{4}/.test(p.values[0])) return -1
          return 6 * s + (share(p.phonePlain, p) > 0.95 ? 0 : 2)
        }
        return h + 8 * s
      }
      case 'postcode': {
        const s = share(p.zip, p)
        if (s < 0.5) return -1
        if (h) return h + 5 * s
        let link = 0
        for (let k = 0; k < w; k++) if (k !== c && share(prof[k].words, prof[k]) > 0.9 && prof[k].distinct < prof[k].n * 0.7) link = Math.max(link, follows(cols[c], cols[k]))
        if (link > 0.9) return 5 + 3 * link
        return share(p.zero, p) > 0.2 ? 6 : -1
      }
      case 'since': {
        const s = share(p.date, p), x = share(p.serial, p)
        if (!h && headed && knownHeading(headings[c])) return -1
        if (s > 0.5 || (s === 0.5 && h >= 8)) return h + 7 * s
        if (x > 0.8) {
          if (h >= 6) return h + 6 * x
          const sane = p.values.filter((v) => +v >= 32874 && +v <= 47848).length / p.n
          return sane > 0.95 && distinct > 0.5 && !h && !share(p.zero, p) && (!headed || !knownHeading(headings[c])) ? 4.5 : -1
        }
        return -1
      }
      case 'owes': {
        const s = share(p.money, p), m = share(p.moneyMark, p)
        if (s < 0.6 || share(p.date, p) > 0.5) return -1
        if (h) return share(p.phone, p) > 0.5 && m < 0.3 ? -1 : h + 5 * s
        if (headed && knownHeading(headings[c])) return -1
        const zeros = p.values.filter((v) => /^0([.,]0+)?$/.test(v)).length / p.n
        return m > 0.5 || (s > 0.95 && zeros > 0.1 && m > 0.03) ? 4 + 2 * Math.max(m, 0.5) : -1
      }
      case 'may': {
        const s = share(p.flag, p)
        if (s < 0.7) return -1
        if (h) return h + 4 * s
        const wordy = p.values.filter((v) => /please|thank|opt|subscri/i.test(v)).length / p.n
        return wordy > 0.4 && !(headed && knownHeading(headings[c])) ? 4.2 : -1
      }
      case 'credit': return h > 0 && share(p.money, p) > 0.6 && share(p.date, p) < 0.5 ? h + 5 * share(p.money, p) : -1
      case 'address':
        if (share(p.address, p) > 0.5) return h / 2 + 10 * share(p.address, p) + 4
        // "100 Mill St, Birchmere": no postcode, but the same few towns at the end over and over.
        return p.n >= 5 && share(p.tail.length, p) > 0.6 && new Set(p.tail).size < p.tail.length * 0.4 ? h / 2 + 10 : -1
      case 'place': return share(p.place, p) > 0.5 ? h / 2 + 8 * share(p.place, p) + 3 : h >= 10 && share(p.place + p.four, p) > 0.8 && p.distinct < p.n * 0.6 ? h + 6 : -1
      case 'street': {
        const s = share(p.street, p)
        if (share(p.at, p) > 0.3 || share(p.phone, p) > 0.5 || share(p.address, p) > 0.5 || share(p.place, p) > 0.5) return -1
        if (h) return s > 0.15 || share(p.words, p) > 0.7 ? h + 4 * s : -1
        return s > 0.6 && share(p.streety, p) > 0.4 && distinct > 0.25 ? 7 * s : -1
      }
      case 'street2': return h ? h + 2 : -1
      case 'house': return h && p.values.filter((v) => /^\d+\s?[a-z]?([-\/]\d+)?$/i.test(v)).length > p.n * 0.7 ? h + 2 : -1
      case 'city': {
        const s = share(p.words, p)
        if (s < 0.7) return -1
        if (h) return h + 2 * s
        let link = 0
        for (let k = 0; k < w; k++) if (k !== c && share(prof[k].zip, prof[k]) > 0.8) link = Math.max(link, follows(cols[c], cols[k]), follows(cols[k], cols[c]))
        return link > 0.9 && distinct < 0.7 && p.mailMatch < 0.3 ? 4 + 2 * link : -1
      }
      case 'first':
      case 'last': {
        if (share(p.words, p) < 0.8) return -1
        return h ? h + 3 * p.mailMatch + (p.one / p.n) : -1
      }
      case 'name': {
        if (share(p.words, p) < 0.7) return -1
        const two = share(p.name, p)
        if (h) return h + 4 * two + 4 * p.mailMatch
        if (headed && knownHeading(headings[c])) return -1
        // The emails name their people. A column they never mention is something else, a town most likely.
        if (p.mailMatch < 0.1 && prof.some((q, k) => k !== c && q.mailMatch > 0.5 && share(q.words, q) > 0.8)) return -1
        return two > 0.6 && (distinct > 0.6 || p.mailMatch > 0.5) ? 3 * two + 2 * distinct + 6 * p.mailMatch : -1
      }
    }
  }

  const roles: Role[] = new Array(w).fill('extra')
  const bestFor = (role: Exclude<Role, 'extra'>, min: number) => {
    let b = -1, s = min
    for (let c = 0; c < w; c++) if (roles[c] === 'extra') { const x = score(c, role); if (x > s) { s = x; b = c } }
    return { c: b, s }
  }
  const mailCol = bestFor('email', 3).c
  if (mailCol >= 0) {
    roles[mailCol] = 'email'
    const mails = cols[mailCol].map((x) => { const s = tidy(x); return s.includes('@') ? s : null })
    prof = cols.map((v) => profile(v, mails))
  }

  // Everything else competes: the surest answer takes its column first.
  const taken = new Set<Role>(mailCol >= 0 ? ['email'] : [])
  const wanted: Exclude<Role, 'extra'>[] = ['first', 'last', 'name', 'phone', 'address', 'place', 'street', 'street2', 'house', 'city', 'postcode', 'since', 'owes', 'credit', 'may']
  const all: { c: number; role: Exclude<Role, 'extra'>; s: number }[] = []
  for (let c = 0; c < w; c++) if (roles[c] === 'extra') for (const role of wanted) { const s = score(c, role); if (s >= 4) all.push({ c, role, s }) }
  all.sort((a, b) => b.s - a.s || a.c - b.c)
  for (const { c, role } of all) {
    if (roles[c] !== 'extra' || taken.has(role)) continue
    if (role === 'address' && taken.has('city') && taken.has('postcode')) continue
    if (role === 'address' && share(prof[c].address, prof[c]) < 0.5 && all.some((x) => x.role === 'city' && x.c !== c)) continue
    if ((role === 'city' || role === 'place' || role === 'street') && taken.has('address')) continue
    if (role === 'postcode' && roles.some((r, k) => r === 'address' && share(prof[k].address, prof[k]) > 0.5)) continue
    if ((role === 'city' || role === 'postcode') && taken.has('place')) continue
    if (role === 'place' && (taken.has('city') || taken.has('postcode'))) continue
    // A credit column only means anything next to one for what is owed. By itself it is the balance, upside down.
    if (role === 'credit' && !roles.includes('owes') && !all.some((x) => x.role === 'owes' && x.c !== c && roles[x.c] === 'extra' && !CREDIT.test(norm(headings[x.c])))) continue
    if (role === 'owes' && CREDIT.test(norm(headings[c])) && all.some((x) => x.role === 'owes' && x.c !== c && roles[x.c] === 'extra' && !CREDIT.test(norm(headings[x.c])))) continue
    if (role === 'street2' && roles.every((r) => r !== 'street') && !all.some((x) => x.role === 'street' && roles[x.c] === 'extra')) continue
    roles[c] = role
    taken.add(role)
  }
  if (roles.includes('street2') && !roles.includes('street') && !roles.includes('address')) roles[roles.indexOf('street2')] = 'street'

  // "Street, No.": a short number right next to a street that has none of its own.
  const st = roles.indexOf('street')
  if (st >= 0 && !roles.includes('house') && share(prof[st].street, prof[st]) < 0.3) for (const c of [st + 1, st - 1]) {
    if (roles[c] !== 'extra' || !prof[c].n || !/^(no|nr|num|number|numero|n|nro|#|house|building|door|haus)$/.test(norm(headings[c]))) continue
    if (prof[c].values.filter((v) => /^\d{1,5}\s?[a-z]?([-\/]\d+)?$/i.test(v)).length > prof[c].n * 0.8) { roles[c] = 'house'; break }
  }

  // Names: one column, or two halves.
  const has = (r: Role) => roles.includes(r)
  const only = new Set<number>(roles.map((_, c) => c))
  if (has('first') && has('last') && has('name')) roles[roles.indexOf('name')] = 'extra'
  if (has('first') && !has('last')) {
    if (has('name') && prof[roles.indexOf('name')].one > prof[roles.indexOf('name')].n * 0.6) roles[roles.indexOf('name')] = 'last'
    else if (has('name')) roles[roles.indexOf('first')] = 'extra'
  }
  if (has('last') && !has('first') && has('name')) {
    const n = roles.indexOf('name')
    if (prof[n].one > prof[n].n * 0.6) roles[n] = 'first'
    else roles[roles.indexOf('last')] = 'extra'
  }
  // A "name" of one word, and another column of single words that turn up in the emails: two halves of one name.
  if (has('name') && !has('first') && !has('last')) {
    const n = roles.indexOf('name')
    const other = roles.map((r, c) => c).filter((c) => roles[c] === 'extra' && share(prof[c].one, prof[c]) > 0.7 && (prof[c].mailMatch > 0.5 || (headed && /\bname\b/.test(norm(headings[c])) && headScore('name', headings[c]) >= 0)))
    if (prof[n].one > prof[n].n * 0.7 && other.length) { roles[n] = 'extra'; roles.forEach((r, c) => { if (c !== n && c !== other[0]) only.delete(c) }) }
  }
  if (!has('name') && !(has('first') && has('last'))) {
    // Nothing is called a name. Two columns whose words turn up in the emails are the two halves of one.
    const free = roles.map((r, c) => ({ r, c })).filter((x) => x.r === 'extra' && only.has(x.c) && share(prof[x.c].words, prof[x.c]) > 0.8 && !(headed && knownHeading(headings[x.c]) >= 6 && headScore('name', headings[x.c]) <= 0)).map((x) => x.c)
    const firstish = (c: number) => prof[c].values.filter((v) => FIRST_NAMES.has(plain(v.split(' ')[0]))).length / Math.max(1, prof[c].n)
    const halves = free.filter((c) => prof[c].one > prof[c].n * 0.6 && (prof[c].mailMatch > 0.4 || firstish(c) > 0.4 || prof[c].distinct > prof[c].n * 0.6))
    if (has('first') || has('last')) {
      const missing: Role = has('first') ? 'last' : 'first'
      const c = halves.sort((a, b) => prof[b].mailMatch - prof[a].mailMatch)[0]
      if (c !== undefined) roles[c] = missing
    } else if (halves.length >= 2) {
      // The column of first names, and the one beside it.
      const worth = (c: number) => prof[c].mailMatch * 2 + firstish(c) + (prof[c].distinct / Math.max(1, prof[c].n)) * 0.3
      const best = halves.sort((x, y) => worth(y) - worth(x))[0]
      const mate = halves.filter((c) => c !== best).sort((x, y) => worth(y) - 0.4 * Math.abs(y - best) - worth(x) + 0.4 * Math.abs(x - best))[0]
      const [a, b] = [best, mate].sort((x, y) => x - y)
      let aFirst = 0
      if (mailCol >= 0) rows.forEach((r) => {
        const local = letters(tidy(r[mailCol]).split('@')[0])
        const i = local.indexOf(letters(tidy(r[a])) || '~'), j = local.indexOf(letters(tidy(r[b])) || '~')
        if (i >= 0 && j >= 0 && i !== j) aFirst += i < j ? 1 : -1
      })
      if (!aFirst) aFirst = firstish(a) - firstish(b) || 1
      roles[a] = aFirst > 0 ? 'first' : 'last'
      roles[b] = aFirst > 0 ? 'last' : 'first'
    } else {
      const c = free.sort((x, y) => share(prof[y].name, prof[y]) + prof[y].mailMatch + prof[y].distinct / Math.max(1, prof[y].n) - share(prof[x].name, prof[x]) - prof[x].mailMatch - prof[x].distinct / Math.max(1, prof[x].n))[0]
      if (c !== undefined && (share(prof[c].name, prof[c]) > 0.4 || prof[c].mailMatch > 0.4)) roles[c] = 'name'
    }
  }

  // A few rows without headings can't show that town and postcode go together, but they stand side by side.
  if (!has('city') && !has('address') && !has('place') && !headed) {
    const z = roles.indexOf('postcode')
    const town = (c: number) => roles[c] === 'extra' && share(prof[c].words, prof[c]) > 0.9 && prof[c].mailMatch < 0.3 && !prof[c].flag && (z >= 0 && Math.abs(c - z) === 1 ? share(prof[c].proper, prof[c]) > 0.2 || prof[c].n < 6 : share(prof[c].proper, prof[c]) > 0.4)
    const c = roles.map((_, i) => i).filter(town).sort((a, b) => Math.abs(a - z) - Math.abs(b - z))[0]
    if (c !== undefined) roles[c] = 'city'
  }

  if (!has('postcode') && !has('address') && !has('place') && !headed && has('city')) {
    const t = roles.indexOf('city')
    const c = [t + 1, t - 1].find((i) => roles[i] === 'extra' && prof[i].n > 0 && prof[i].values.every((v) => /^\d{4,5}$/.test(v)))
    if (c !== undefined) roles[c] = 'postcode'
  }

  // Two unnamed date columns: the one that is never later is when they first came.
  if (has('since') && !headed) {
    const dates = roles.map((r, c) => c).filter((c) => share(prof[c].date, prof[c]) > 0.5 && (roles[c] === 'since' || roles[c] === 'extra'))
    if (dates.length === 2) {
      const how = dateOrder(dates.map((c) => prof[c].values), null)
      // Birthdays go back further than any shop does.
      const old = dates.map((c) => prof[c].values.filter((v) => { const n = numericDate(v), t = n ? orderOf(n, how) : textDate(v); return t && t.y < 1995 }).length / Math.max(1, prof[c].n))
      let d = old[0] > 0.2 && old[1] < 0.1 ? -1e9 : old[1] > 0.2 && old[0] < 0.1 ? 1e9 : 0
      rows.forEach((r) => {
        const [x, y] = dates.map((c) => { const n = numericDate(tidy(r[c])); const t = n ? orderOf(n, how) : textDate(tidy(r[c])); return t ? t.y * 10000 + t.m * 100 + t.d : 0 })
        if (x && y) d += x <= y ? 1 : -1
      })
      roles[dates[0]] = d >= 0 ? 'since' : 'extra'
      roles[dates[1]] = d >= 0 ? 'extra' : 'since'
    }
  }
  return roles
}

// ---------------------------------------------------------------- how the file writes things

function dateOrder(groups: string[][], hint: DateOrder | null): DateOrder {
  let d = 0, m = 0, y = 0, dots = 0, n = 0, futureD = 0, futureM = 0
  const now = new Date()
  const today = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate()
  for (const g of groups) for (const v of g) {
    const t = numericDate(v)
    if (!t || t.a.length >= 3) continue
    n++
    if (t.sep === '.') dots++
    if (+t.a > 31) { y++; continue }
    if (+t.a > 12 && +t.b <= 12) d++
    else if (+t.b > 12 && +t.a <= 12) m++
    else {
      const a = orderOf(t, 'dmy'), b = orderOf(t, 'mdy')
      if (valid(a.y, a.m, a.d) && a.y * 10000 + a.m * 100 + a.d > today) futureD++
      if (valid(b.y, b.m, b.d) && b.y * 10000 + b.m * 100 + b.d > today) futureM++
    }
  }
  if (y > d && y > m) return 'ymd'
  if (d !== m) return d > m ? 'dmy' : 'mdy'
  if (dots > n / 2) return 'dmy'
  if (futureD !== futureM) return futureD > futureM ? 'mdy' : 'dmy'
  return hint ?? 'mdy'
}

function readHow(rows: DataRow[], columns: Column[], delim: string, aside: string[] = []): How {
  const col = (role: Role) => columns.filter((c) => c.role === role).map((c) => c.index)
  const vals = (c: number) => rows.map((r) => tidy(r.cells[c])).filter(Boolean)
  const heads = columns.map((c) => norm(c.heading)).join(' ')

  const phones = col('phone').flatMap(vals)
  const tens = phones.filter((v) => { const d = digitsOf(v); return d.length === 10 || (d.length === 11 && d[0] === '1') }).length
  const solid = phones.filter((v) => looksLikePhone(v)).length
  const ten = solid >= 8 && tens / solid > 0.85
  // American numbers never start with 0 or 1. Australian and Belgian ones do, and their postcodes have four digits.
  const us = solid >= 2 && phones.filter((v) => /^(1?[2-9]\d{9})$/.test(digitsOf(v))).length / solid > 0.85
  const american = us && /\bzip\b|\bcell\b|\bstate\b/.test(heads) || phones.some((v) => /^\+1\b/.test(v)) || (us && phones.some((v) => /^\(\d{3}\) \d{3}-\d{4}$/.test(v)))
  const european = /\b(plz|strasse|ort|seit|depuis|desde|postleitzahl)\b/.test(heads) || delim === ';' || phones.some((v) => /^\+(?!1\b)\d/.test(v)) || /\bpostcode\b/.test(heads) && !ten
  const hint: DateOrder | null = american ? 'mdy' : european ? 'dmy' : null

  // "Printed 23/11/2026" over the list says how the list is written too.
  const loose = aside.flatMap((t) => t.match(/\b\d{1,2}([\/.-])\d{1,2}\1\d{2,4}\b/g) ?? [])

  // Dates next to each other in one file are written the same way, unless their own column says otherwise.
  const dateCols = columns.map((c) => c.index).filter((c) => { const v = vals(c); return v.length && v.filter((x) => numericDate(x)).length > v.length * 0.5 })
  const together = dateOrder(dateCols.map(vals), loose.length ? dateOrder([loose], hint) : hint)
  const orders: Record<number, DateOrder> = {}
  for (const c of dateCols) orders[c] = dateOrder([vals(c)], together)
  const sinceCol = col('since')[0]
  const order = sinceCol === undefined ? together : orders[sinceCol] ?? together
  const sv = sinceCol === undefined ? [] : vals(sinceCol)

  let comma = 0, dot = 0
  for (const c of columns) for (const v of c.role === 'owes' || c.role === 'credit' ? vals(c.index) : []) {
    const m = moneyParts(v)
    if (!m) continue
    if (/,\d{1,2}$/.test(m.body)) comma++
    if (/\.\d{1,2}$/.test(m.body)) dot++
  }
  const owes = columns.find((c) => c.role === 'owes')
  const money: MoneyStyle = { decimal: comma > dot || (comma === dot && european && !american) ? ',' : '.', sure: comma + dot > 0, invert: !!owes && CREDIT.test(norm(owes.heading)) && !/\b(debit|owes|owed)\b/.test(norm(owes.heading)) }

  // Postcodes that have lost the nought they began with.
  let pad = 0
  const pc = columns.find((c) => c.role === 'postcode')
  if (pc) {
    const v = vals(pc.index).filter((x) => /^\d+([.,]0+)?$/.test(x)).map((x) => x.replace(/[.,]0+$/, ''))
    const len = (n: number) => v.filter((x) => x.length === n).length
    const zip = /\bzip\b/.test(norm(pc.heading))
    if (v.length && len(5) + len(4) + len(3) === v.length && len(4) + len(3) > 0 && (len(5) > v.length * 0.5 || zip || (us && !/\bplz\b/.test(norm(pc.heading))))) pad = 5
  }

  // "Blanchard Wanda" or "Wanda Blanchard": the emails know.
  let lastFirst = false
  const nc = columns.find((c) => c.role === 'name'), ec = columns.find((c) => c.role === 'email')
  if (nc) {
    let straight = 0, turned = 0
    for (const r of rows) {
      const name = tidy(r.cells[nc.index])
      const w = name.split(' ')
      if (w.length < 2 || name.includes(',')) continue
      const a = letters(w[0]), b = letters(w[w.length - 1])
      const local = ec ? letters(tidy(r.cells[ec.index]).split('@')[0]) : ''
      const i = a.length > 1 ? local.indexOf(a) : -1, j = b.length > 1 ? local.indexOf(b) : -1
      if (i >= 0 && j >= 0 && i !== j) i < j ? straight++ : turned++
    }
    if (straight + turned < 3) {
      straight = turned = 0
      for (const r of rows) {
        const w = tidy(r.cells[nc.index]).split(' ')
        if (w.length < 2 || r.cells[nc.index].includes(',')) continue
        const a = FIRST_NAMES.has(plain(w[0])), b = FIRST_NAMES.has(plain(w[w.length - 1]))
        if (a !== b) a ? straight++ : turned++
      }
    }
    lastFirst = turned > 2 && turned > straight * 2
  }
  const may = columns.find((c) => c.role === 'may')
  return { order, orders, serials: sv.length > 0 && sv.filter(isSerial).length > sv.length * 0.5, money, pad, lastFirst, negated: !!may && NEGATED.test(norm(may.heading)), ten }
}

// ---------------------------------------------------------------- rows that aren't customers

const TOTAL = /^(grand |sub ?-?)?totals?\b|^(gesamt|summe|zwischensumme|somme|suma|totale|totaal|sum|count|anzahl|number of (customers|clients|rows|records)|average|avg|durchschnitt|moyenne|promedio|mean|(carried|brought) (forward|over)|ubertrag|übertrag)\b|^\d+ (customers?|clients?|records?|rows?|members?|kunden|accounts?|entries|guests?)( in total)?\.?$/i
const CARRIED = /\b(carried|brought) (forward|over|down)\b/i
const PAGE = /^(page|seite|pagina|p\.|pg\.?|sheet|blatt)\s*\d+(\s*(of|von|\/|de)\s*\d+)?$|^\d+\s*(of|\/|von)\s*\d+$|^-\s*\d+\s*-$/i
const FOOT = /^(end of (report|list|file|page)|ende|fin|printed|exported|export|generated|created|report|as of|stand|gedruckt|date printed|run date|confidential|continued|contd|list of|kundenliste|customer list|client list|\*+)\b/i
const RULE = /^[-=_*.~#+| ]{2,}$/
const SECTION = /\b(customers?|clients?|members?|accounts?|list|regulars?|wholesale|retail|trade|section|report|page|total|kunden|inactive|active|new|old|former|others?|misc|department|dept|route|group|branch|shop|store|closed|archive|summer|winter|season|lapsed|vip|staff|friends|family|town|area|north|south|east|west|rounds?|run|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?|mornings?|evenings?|january|february|march|april|june|july|august|september|october|november|december)\b/i

const isAmount = (s: string) => /^[-(]?\d[\d ]*[.,]\d{1,2}[-)]?$/.test(s)
const contactIn = (cells: string[]) => cells.some((c) => { const s = tidy(c); return isEmail(s) || (s.includes('@') && /\S@/.test(s)) || (looksLikePhone(s) && digitsOf(s).length >= 7 && !numericDate(s) && !isAmount(s)) || isScientific(s) })

// ---------------------------------------------------------------- fitting a torn row back to its columns

const shape = (s: string) => tidy(s).replace(/\p{Lu}?\p{Ll}+/gu, 'a').replace(/\p{Lu}+/gu, 'A').replace(/\d+/g, (m) => (m.length > 4 ? '9' + m.length : '9'))

function makeFitter(good: string[][], roles: Role[]) {
  const w = roles.length
  const shapes = roles.map((_, c) => {
    const m = new Map<string, number>(), v = new Map<string, number>()
    let empty = 0
    for (const r of good) {
      const s = tidy(r[c])
      if (!s) { empty++; continue }
      m.set(shape(s), (m.get(shape(s)) ?? 0) + 1)
      v.set(s.toLowerCase(), (v.get(s.toLowerCase()) ?? 0) + 1)
    }
    return { m, v, empty: empty / Math.max(1, good.length) }
  })
  const fit = (cell: string, c: number): number => {
    const s = tidy(cell)
    const k = shapes[c]
    if (!s) return k.empty > 0.02 ? 0.4 : roles[c] === 'extra' ? 0 : -0.8
    let x = -1.5
    const seen = k.m.get(shape(s)) ?? 0
    if ((k.v.get(s.toLowerCase()) ?? 0) > 1) x = 2.2
    else if (seen) x = 1 + Math.min(1, (seen / Math.max(1, good.length)) * 4)
    const r = roles[c]
    if (r === 'email') x = isEmail(s) ? 3 : s.includes('@') ? 1 : -3
    if (r === 'phone') x = looksLikePhone(s) && digitsOf(s).length >= 7 ? 2.5 : isScientific(s) ? 2 : -2.5
    if (r === 'postcode') x = ZIP.test(s) ? Math.max(x, 1) : -2.5
    if (r === 'since') x = numericDate(s) || textDate(s) || isSerial(s) ? Math.max(x, 1.5) : -2.5
    if (r === 'owes') x = moneyParts(s) ? Math.max(x, 1) : -2.5
    if (r === 'street' || r === 'address') x = HOUSE.test(s) ? Math.max(x, 1.2) : Math.min(x, -0.5)
    if (r === 'name' || r === 'first' || r === 'last' || r === 'city') x = isWords(s) ? Math.max(x, r === 'city' ? 0 : 0.8) : -2.5
    return x
  }
  const asItStands = (cells: string[]) => roles.reduce((t, _, c) => t + fit(cells[c] ?? '', c), 0)
  const refit = (cells: string[], delim: string, join = true): { cells: string[]; score: number; merged: number } => {
    const n = cells.length
    const joinable = delim === ',' ? (a: string[]) => a.join(',') : (a: string[]) => a.join(delim === '\t' ? ' ' : delim)
    // best[c][i]: the best way to spread the first i cells over the first c columns
    const best: { s: number; from: number }[][] = Array.from({ length: w + 1 }, () => Array.from({ length: n + 1 }, () => ({ s: -Infinity, from: -1 })))
    best[0][0].s = 0
    for (let c = 0; c < w; c++) for (let i = 0; i <= n; i++) {
      const b = best[c][i].s
      if (b === -Infinity) continue
      for (let k = 0; k <= (join ? 4 : 1) && i + k <= n; k++) {
        const text = k ? joinable(cells.slice(i, i + k)) : ''
        const cost = k === 0 ? (i === n ? 0.1 : 1.2) : k > 1 ? 0.4 * (k - 1) - (cells.slice(i + 1, i + k).every((x) => /^ \S/.test(x)) ? 0.35 : 0) : 0
        const s = b + fit(text, c) - cost
        if (s > best[c + 1][i + k].s) best[c + 1][i + k] = { s, from: k }
      }
    }
    const out: string[] = []
    let i = n, merged = 0
    if (best[w][n].s === -Infinity) return { cells: cells.slice(0, w), score: -99, merged: 0 }
    for (let c = w; c > 0; c--) {
      const k = best[c][i].from
      out.unshift(k ? joinable(cells.slice(i - k, i)) : '')
      if (k > 1) merged += k - 1
      i -= k
    }
    return { cells: out, score: best[w][n].s, merged }
  }
  return { refit, asItStands }
}

// ---------------------------------------------------------------- the whole file

const filled = (cells: string[]) => cells.filter((c) => tidy(c) !== '').length
const textOf = (cells: string[]) => cells.map(tidy).filter(Boolean).join('  ')

function looksLikeHeading(cells: string[], below: string[][]): number {
  const f = cells.map((c) => tidy(c))
  const full = f.filter(Boolean)
  if (full.length < 2) return -1
  let s = 0
  let known = 0
  full.forEach((c) => {
    if (c.length > 60) s -= 2
    if (isEmail(c) || numericDate(c) || textDate(c) || (looksLikePhone(c) && digitsOf(c).length >= 7) || isScientific(c) || /^[$£€]?-?[\d.,]+$/.test(c) || /^#N\/A$/.test(c)) s -= 4
    else if (/^[A-Z]?\d{3,}$/.test(c)) s -= 3
    const k = knownHeading(c)
    if (k) { s += k >= 6 ? 2 : 1; known++ }
  })
  // The same words further down the column mean this is a value, not a heading.
  f.forEach((c, i) => {
    if (c && below.some((r) => tidy(r[i]).toLowerCase() === c.toLowerCase())) s -= 1.5
  })
  // A column of numbers with a word on top has a heading.
  f.forEach((c, i) => {
    if (!c || /\d/.test(c)) return
    const v = below.map((r) => tidy(r[i])).filter(Boolean)
    if (v.length >= 2 && v.filter((x) => /\d|@/.test(x)).length > v.length * 0.8) s += 1
  })
  if (new Set(full.map((c) => c.toLowerCase())).size < full.length * 0.7) s -= 2
  return s + (known ? 0 : -1)
}

export function layOut(recs: Rec[], delim: string, fileName: string, force?: { roles?: Record<number, Role> }): Layout {
  const junk: Junk[] = []
  // trailing empty records are just the end of the file
  while (recs.length && !filled(recs[recs.length - 1].cells)) recs = recs.slice(0, -1)

  // How wide the table is.
  const tally = new Map<number, number>()
  for (const r of recs) if (filled(r.cells) >= 2) tally.set(r.cells.length, (tally.get(r.cells.length) ?? 0) + 1)
  let width = [...tally].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? Math.max(1, ...recs.slice(0, 50).map((r) => r.cells.length))

  // The heading: the best candidate near the top, above the first row that is plainly a customer.
  let head = -1
  let bestHead = 0
  const early = recs.slice(0, 40)
  const wide = recs.filter((r) => filled(r.cells) >= 2)
  for (let i = 0; i < early.length; i++) {
    const r = early[i]
    if (filled(r.cells) < 2 || filled(r.cells) < Math.min(width, 12) * 0.34) continue
    const below = recs.slice(i + 1, i + 60).filter((x) => x.cells.length >= width - 1 && filled(x.cells) >= 2).map((x) => x.cells)
    const s = looksLikeHeading(r.cells, below)
    if (s > bestHead) { bestHead = s; head = i }
    // The shop's own line, phone number and all, can stand above the headings.
    if (head < 0 && i < 8 && contactIn(r.cells) && early.slice(i + 1, i + 6).some((x) => !contactIn(x.cells) && x.cells.filter((c) => tidy(c) && knownHeading(c) >= 6).length >= 3)) continue
    if (contactIn(r.cells) || (s < -3 && filled(r.cells) > width * 0.5)) break
  }
  const headed = head >= 0
  let headings: string[] = headed ? recs[head].cells.map((c) => tidy(c)) : []
  if (headed) {
    if (headings.length > width) while (headings.length > width && !headings[headings.length - 1]) headings.pop()
    if (headings.length > width || (tally.get(headings.length) ?? 0) > 2) width = Math.max(headings.length, headings.length >= width - 1 ? headings.length : width)
    // Every row is wider than its heading: the rows carry an empty cell, or a value with the separator in it.
    if (width > headings.length) {
      const over = wide.filter((r, i) => r.cells.length === width && r !== recs[head])
      const blankTail = over.every((r) => r.cells.slice(headings.length).every((c) => !tidy(c)))
      if (blankTail) width = headings.length
    }
    while (headings.length < width) headings.push('')
  } else headings = new Array(width).fill('')

  if (headed) for (let i = 0; i < head; i++) junk.push({ line: recs[i].line, text: textOf(recs[i].cells), cells: recs[i].cells, why: filled(recs[i].cells) ? 'title' : 'empty' })
  if (headed) junk.push({ line: recs[head].line, text: textOf(recs[head].cells), cells: recs[head].cells, why: 'heading' })

  // A row torn in two by a line break nobody put in quotes.
  let body = recs.slice(head + 1)
  const mend: Rec[] = []
  for (let i = 0; i < body.length; i++) {
    const r = body[i], next = body[i + 1]
    if (next && r.cells.length < width && next.cells.length < width && r.cells.length + next.cells.length - 1 === width && r.cells.length > 1 && next.cells.length > 1 && (contactIn(r.cells) || contactIn(next.cells)) && !(contactIn(r.cells) && contactIn(next.cells) && filled(r.cells) > 2 && filled(next.cells) > 2 && looksLikeStart(r, next))) {
      mend.push({ line: r.line, cells: [...r.cells.slice(0, -1), r.cells[r.cells.length - 1] + '\n' + next.cells[0], ...next.cells.slice(1)], quoted: [] })
      i++
    } else mend.push(r)
  }
  body = mend

  const key = (cells: string[]) => cells.map((c) => norm(tidy(c)))
  const headKey = key(headings)
  const headRaw = new Set(headings.map((h) => h.toLowerCase()).filter(Boolean))
  const exact = body.filter((r) => r.cells.length === width && filled(r.cells) >= Math.min(3, width))
  const isHead = (cells: string[]) => {
    if (!headed || !cells.some((c) => headRaw.has(tidy(c).toLowerCase()))) return false
    const k = key(cells)
    const f = k.filter(Boolean)
    return f.length >= 2 && f.filter((x) => headKey.includes(x)).length >= f.length * 0.8
  }
  const sample = exact.filter((r) => !isHead(r.cells) && !TOTAL.test(tidy(r.cells.find((c) => tidy(c)) ?? ''))).map((r) => r.cells)
  let roles = assign(sample.length ? sample : body.map((r) => r.cells), headings, headed)
  if (force?.roles) for (const [i, r] of Object.entries(force.roles)) if (+i < roles.length) roles[+i] = r

  let made: ReturnType<typeof makeFitter> | null = null
  const fitter = { refit: (...a: Parameters<ReturnType<typeof makeFitter>['refit']>) => (made ??= makeFitter(sample.slice(0, 4000), roles)).refit(...a), asItStands: (c: string[]) => (made ??= makeFitter(sample.slice(0, 4000), roles)).asItStands(c) }
  const nameCols = roles.map((r, i) => (r === 'name' || r === 'first' || r === 'last' ? i : -1)).filter((i) => i >= 0)
  const titles = new Set(junk.filter((j) => j.why === 'title').flatMap((j) => j.cells.map((c) => tidy(c).toLowerCase())).filter(Boolean))
  const fileWords = norm(fileName.replace(/\.[a-z0-9]+$/i, ''))
  const known = new Set<string>()
  sample.forEach((r) => r.forEach((c, i) => { if (roles[i] === 'city' || roles[i] === 'extra') known.add(tidy(c).toLowerCase()) }))
  // First names this file uses, to tell "Ben Lockhart" from "Boat Hire" when nothing else is on the line.
  const firsts = new Set<string>()
  for (const r of sample) { const t = nameCols.length > 1 ? tidy(r[roles.indexOf('first')]) : nameCols.length ? tidy(r[nameCols[0]]) : ''; for (const w of t.includes(',') ? [t.split(', ')[1] ?? ''] : [t.split(' ')[0]]) if (w) firsts.add(w.toLowerCase()) }
  const alone = new Map<string, number>()
  for (const r of body) if (filled(r.cells) === 1) { const t = textOf(r.cells).toLowerCase(); alone.set(t, (alone.get(t) ?? 0) + 1) }

  const rows: DataRow[] = []
  let order: number[] | null = null // when a second heading lists the columns differently
  for (const r of body) {
    const n = filled(r.cells)
    const out = (why: Junk['why']) => junk.push({ line: r.line, text: textOf(r.cells), cells: r.cells, why })
    if (n === 0) { out('empty'); continue }
    const some = r.cells.map(tidy).filter(Boolean)
    if (isHead(r.cells)) {
      out('heading')
      const k = key(r.cells)
      const perm = headKey.map((h) => k.indexOf(h))
      order = h2(perm, headKey) ? perm : null
      continue
    }
    if (some.every((c) => RULE.test(c)) && some.some((c) => c.length > 1 || some.length > 2)) { out('rule'); continue }
    // A lone sentence with an address in it is a note, not somebody.
    const contact = contactIn(r.cells) && !(n === 1 && !isEmail(some[0]) && some[0].split(' ').length > 2)
    if (!contact) {
      if (some.some((c) => PAGE.test(c)) && n <= 4) { out('page'); continue }
      if (some.slice(0, 2).some((c) => TOTAL.test(c) || CARRIED.test(c)) || (TOTAL.test(some[some.length - 1]) && n <= 3)) { out('total'); continue }
      if (FOOT.test(some[0]) && n <= 3) { out('note'); continue }
      if (some.every((c) => titles.has(c.toLowerCase()) || PAGE.test(c))) { out('title'); continue }
    }

    let cells = r.cells
    if (order) cells = order.map((i) => (i >= 0 ? r.cells[i] ?? '' : ''))
    let mended: string | undefined
    if (cells.length > width && cells.slice(width).every((c) => !tidy(c))) {
      // An empty cell at the end is nothing, unless the row only fits when an earlier value is put back together.
      const cut = cells.slice(0, width)
      const f = fitter.refit(cells, delim)
      if (f.score > fitter.asItStands(cut) + 3) { cells = f.cells; mended = 'joined' } else cells = cut
    }
    if (cells.length !== width) {
      const asIs = cells.length < width ? [...cells, ...new Array(width - cells.length).fill('')] : cells
      if (cells.length > width) { cells = fitter.refit(cells, delim).cells; mended = 'joined' }
      else {
        // Cells missing at the end are just empty. Only a row that plainly sits askew is moved over.
        const f = fitter.refit(cells, delim, false)
        cells = f.score > fitter.asItStands(asIs) + 4 ? f.cells : asIs
      }
    }

    if (!contact) {
      const nameText = nameCols.map((c) => tidy(cells[c])).filter(Boolean).join(' ')
      const lower = some[0].toLowerCase()
      // Before the first customer of a file without headings stands the name of the shop.
      if (!headed && !rows.length && n <= 2 && width > 3) { out('title'); continue }
      const called = nameText.split(' ')[0].replace(/,$/, '').toLowerCase()
      if (n === 1) {
        const person = nameText && isName(nameText) && (width < 4 || FIRST_NAMES.has(plain(called)) || firsts.has(called)) && !SECTION.test(nameText) && !known.has(lower) && !titles.has(lower) && (alone.get(lower) ?? 0) < 2 && !(fileWords && fileWords.includes(norm(nameText)))
        if (!person) { out(titles.has(lower) ? 'title' : 'note'); continue }
      } else if (!nameText && n <= 2) { out('note'); continue }
      else if (n <= 2 && (SECTION.test(nameText) || !isName(nameText))) { out('note'); continue }
    }
    rows.push({ line: r.line, cells, mended })
  }

  // Names for the columns, each used once.
  const used = new Set<string>()
  const columns: Column[] = headings.map((h, i) => {
    const named = !!h
    let k = h || `Column ${i + 1}`
    for (let n = 2; used.has(k.toLowerCase()); n++) k = `${h || `Column ${i + 1}`} ${n}`
    used.add(k.toLowerCase())
    const empty = rows.every((r) => !tidy(r.cells[i]))
    return { index: i, heading: k, named, role: roles[i], key: k, empty }
  }).filter((c) => c.named || !c.empty)

  for (const c of columns) if (c.role === 'extra' && !c.empty) {
    const v = rows.map((r) => tidy(r.cells[c.index])).filter(Boolean)
    if (v.filter((x) => isEmail(x)).length > v.length * 0.5 && headScore('email', c.heading) >= 0) c.backup = 'email'
    else if (v.filter((x) => looksLikePhone(x) && digitsOf(x).length >= 7 && !numericDate(x)).length > v.length * 0.6 && headScore('phone', c.heading.replace(/ \d+$/, '')) > 0) c.backup = 'phone'
  }
  return { columns, headingLine: headed ? recs[head].line : null, rows, junk: junk.sort((a, b) => a.line - b.line), how: readHow(rows, columns, delim, asideText(junk, fileName)), width }
}

const h2 = (perm: number[], head: string[]) => perm.some((p, i) => p !== i && head[i] !== '' ) && perm.filter((p) => p >= 0).length >= Math.min(2, head.filter(Boolean).length)
const looksLikeStart = (_a: Rec, b: Rec) => isName(tidy(b.cells[0])) && !ZIP_CITY.test(tidy(b.cells[0]))

export const asideText = (junk: Junk[], fileName: string) => [fileName, ...junk.filter((j) => j.why !== 'heading' && j.why !== 'empty').flatMap((j) => j.cells)]
export { readHow }
