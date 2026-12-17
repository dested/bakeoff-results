// Works out what each column holds, from its heading and, above all, from its values.

import { CURRENCY, POSTCODE, dayMonthParts, isNothing, isYesNo, looksLikeDate, SHEET_ERROR, type DateOrder, type Decimal } from './values.ts'

export type Field =
  | 'name' | 'firstName' | 'lastName' | 'email' | 'phone' | 'street' | 'address' | 'city' | 'postcode'
  | 'since' | 'owesCents' | 'mayEmail' | 'extra'

export const FIELDS: Field[] = ['name', 'firstName', 'lastName', 'email', 'phone', 'street', 'address', 'city', 'postcode', 'since', 'owesCents', 'mayEmail', 'extra']

export interface Column {
  index: number
  heading: string
  field: Field
  auto: Field
  samples: string[]
  filled: number
  order?: DateOrder
  ambiguousOrder?: boolean
  serial?: boolean
  decimal?: Decimal
  accounting?: boolean
  /** balance column where a positive number means the shop owes the customer */
  negate?: boolean
  inverted?: boolean
  pad?: boolean
  /** names written "DUPONT Jean" */
  surnameFirst?: boolean
  /** a "Dr/Cr" column that says which way round the balance beside it goes */
  drcr?: boolean
}

export const fold = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ß/g, 'ss').replace(/ø/g, 'o')

export const normHeading = (s: string) =>
  fold(s.replace(/\([^)]*\)/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2'))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\be mail\b/g, 'email')
    .trim()

const words = (list: string) => list.split('|').map(normHeading)

const HEADINGS: Record<Exclude<Field, 'extra'> | 'street2' | 'extraHint', string[]> = {
  name: words('imie i nazwisko|nome completo|nombre y apellidos|nom et prenom|navn|namn|nome|name|full name|customer|customer name|client|client name|contact|contact name|member|member name|reader|guest|patron|account name|account holder|cust name|nom complet|kunde|kundenname|nombre completo|cliente|naam|klant|who|person|pupil|student|parent|owner|subscriber|buyer|diner|shopper'),
  firstName: words('imie|fornavn|fornamn|first name|firstname|first|fname|given name|given|forename|vorname|prenom|nombre|voornaam|christian name|first names'),
  lastName: words('nazwisko|efternavn|etternavn|efternamn|sobrenome|last name|lastname|last|lname|surname|family name|nachname|familienname|nom|apellido|apellidos|achternaam|cognome'),
  email: words('epost|e post|posta elettronica|adres email|email|e mail|email address|e mail address|emailaddress|mail|e mail adresse|emailadresse|courriel|adresse e mail|correo|correo electronico|write to|electronic mail|email 1|primary email|contact email'),
  phone: words('telemovel|telefoon|numer telefonu|puhelin|phone|telephone|tel|tel no|mobile|cell|cellphone|cell phone|phone number|telephone number|mobile number|telefon|telefonnummer|handy|mobil|telefono|ring|call|contact number|portable|gsm|sms|text to|whatsapp|phone 1|primary phone|daytime phone|home phone|work phone|phone no|mobile no'),
  street: words('ulica|adres|indirizzo|endereco|gatuadress|adresse postale|street|address|address 1|address line 1|street address|addr|addr1|strasse|anschrift|adresse|rue|lives at|deliver to|delivery address|direccion|straat|street and number|home address|postal address|mailing address|billing address|address1'),
  street2: words('address 2|address line 2|addr2|address2|apt|unit|suite|apartment|flat'),
  address: words('full address'),
  city: words('hometown|home town|miasto|miejscowosc|cidade|poststed|postort|comune|localidad|stad|mesto|woonplaats|city|town|ort|stadt|ville|ciudad|village|suburb|locality|plaats|citta|wohnort|post town|town city|city town'),
  postcode: words('kod pocztowy|cep|postnummer|zip|zip code|zipcode|postcode|post code|postal code|plz|postleitzahl|code postal|cp|codigo postal|cap|postnr|zip postal|postal'),
  since: words('since|customer since|cust since|member since|reader since|client since|joined|joined on|join date|date joined|customer from|first visit|first order|first dinner|first seen|first purchase|first sale|registered|registered on|signed up|signup date|sign up date|created|created at|created on|date created|date added|added|added on|enrolled|start date|started|kunde seit|seit|mitglied seit|client depuis|cliente desde|klant sinds|opened|account opened|first booking|first class|first stay|first lesson|first came in|since date|date opened'),
  owesCents: words('balance|balance due|owes|owes us|owed|amount owed|outstanding|on the tab|tab|amount due|amount owing|owing|due|debt|offener betrag|offen|offene posten|saldo|solde|bal|account|account balance|current balance|arrears|to pay|credit|store credit|guthaben|amount outstanding|open balance|unpaid|openstaand|balance fwd|balance forward|debit|debit balance|we owe|we owe them|owed to customer|owed to them|refund due|prepaid|in credit|credit balance|customer credit|gutschrift'),
  mayEmail: words('newsletter|email opt in|opt in|ok to email|okay to email|may we write|may we email|may email|subscribed|subscribe|marketing|marketing consent|email consent|mailing list|consent|emails ok|email ok|ok to mail|can email|can we email|send news|send emails|receive emails|accepts marketing|boletin|boletín|boletin informativo|acepta correos|nieuwsbrief|infolettre|lettre d information|nyhetsbrev|nyhedsbrev|newsletter abonniert|email list|on email list|on mailing list|email subscriber|email updates|send email|enews|e news|send updates|marketing ok|opted out|opted out of email|unsubscribed from email|no emails|no email|do not email|opt out|email opt out|unsubscribed|einwilligung|werbung|mailing|news by email|marketing emails|wants newsletter|newsletter ok|infos per mail|ok to contact|okay to contact|can we contact|may we contact|contact ok|do not contact|no contact|no marketing|no newsletter|no mailings|no mail|no promotions|promotions|publicidad|mailings|exclude from mailing|exclude from mailings|suppress mailing|acepta publicidad|acepta correos|consentimiento|accepte les emails|accetta marketing|consenso|toestemming|autoriza emails|aceita marketing'),
  extraHint: words('account no|account nr|member no|member number|membership number|membership no|card number|card no|phone type|email type|balance date|notes|note|comments|comment|type|class|id|number|no|code|dept|department|last order|last in|last visit|last seen|last purchase|birthday|dob|date of birth|birth date|title|salutation|anrede|country|state|county|province|region|total spent|total|spend|credit limit|points|loyalty|customer number|account number|customer no|member id|customer id|kd nr|kundennummer|ref|reference|last dinner|next visit|expires|expiry|renewal|source|tags|group|gender|company|business'),
}

/** Words that can surround a heading word without changing what the column is. */
const NAME_FILLER = new Set('customer client member contact primary main the your our full of account holder person guest reader patron y n'.split(' '))
const FILLER = new Set(
  ('customer client member contact primary secondary main the your our full preferred current home work personal billing mailing delivery postal date on of in and or for account net fees fee fwd forward amt os o s ' +
    'number no nr address amount value total due owing owed balance outstanding open since joined y n yes gbp usd eur chf aud cad mm dd yyyy yy d m e email mail phone mobile tel cell ' +
    'town city zip code post line street name first last us they them we is at to ok may can').split(' '),
)

export function headingMatch(heading: string, field: keyof typeof HEADINGS): number {
  const h = normHeading(heading).replace(/^(customer|client|member|cust) (?=email|phone|mobile|address|city|zip|postcode|balance|street|town|name|since|first|last)/, '')
  if (!h) return 0
  const list = HEADINGS[field]
  if (list.includes(h)) return 100
  if (list.includes(normHeading(heading))) return 100
  // "EMAILADDRESS", "MailingList", "DATE_JOINED"
  const joined = normHeading(heading).replace(/ /g, '')
  if (field !== 'extraHint' && joined.length > 3 && list.some((w) => w.replace(/ /g, '') === joined)) return 100
  if (field !== 'extraHint' && HEADINGS.extraHint.includes(h)) return 0
  let best = 0
  const padded = ` ${h} `
  const filler = field === 'name' || field === 'firstName' || field === 'lastName' ? NAME_FILLER : FILLER
  for (const w of list) {
    if (w.length <= 2 || !padded.includes(` ${w} `)) continue
    // "Last bought" is not a surname and "Pet name" is not the customer's: every other word must be filler
    const rest = padded.replace(` ${w} `, ' ').trim()
    if (!rest || rest.split(' ').every((x) => filler.has(x) || /^\d+$/.test(x))) best = Math.max(best, 30 + Math.min(20, w.length))
  }
  return best
}

export const isKnownHeading = (s: string) => (Object.keys(HEADINGS) as (keyof typeof HEADINGS)[]).some((f) => headingMatch(s, f) === 100)

// ---------------------------------------------------------------- what a value looks like

// Nothing that is an email, a phone number or a name runs to hundreds of characters, and checking
// only short values keeps any one odd cell from holding up the whole file.
export const emailish = (v: string) => v.length <= 254 && /[^\s@]@|@[^\s@]+\.|^\S+ (at|\(at\)) \S+\.\S+$/i.test(v)

export function phoneish(v: string): boolean {
  if (v.length > 60) return false
  if (/^\d+([.,]\d+)?e\+\d+$/i.test(v)) return true
  if (!/^\+?[\d\s().\/\-]{6,26}(\s*(ext|x)\.?\s*\d+)?$/i.test(v)) return false
  const d = v.replace(/\D/g, '').length
  return d >= 7 && d <= 16 && !looksLikeDate(v) && !/^\d+\.\d{1,2}$/.test(v)
}

export function moneyish(v: string): boolean {
  if (v.length > 40) return false
  // "paid" in a balance column is a value that can't be read, not a sign the column is something else
  if (/^(paid|nil|clear|settled|zero)$/i.test(v.trim())) return true
  const s = v.replace(CURRENCY, '').trim().replace(/(\d)[.,](-{1,2}|—)$/, '$1')
  if (/^[-–]$/.test(s)) return true
  if (!/^[-+−(]?\s*\d{1,3}([,. '’\u00a0]?\d{3})*([.,]\d{1,2})?\s*[-−)]?\s*(cr|dr|h|s)?$/i.test(s)) return false
  return true
}

const moneyMarked = (v: string) =>
  /[$€£]|(?<![a-z])(cr|dr|eur|chf)(?![a-z])|^\(|\d[.,]\d{2}\)?-?\s*(cr|dr)?$|^[-–]$/i.test(v.trim())

const STREET_END = /\S\s+(st|str|street|rd|road|ave|av|avenue|ln|lane|dr|drive|ct|court|way|pl|place|sq|square|close|crescent|cres|hill|terrace|ter|mews|row|green|blvd|boulevard|hwy|highway|cir|circle|trail|walk|parade|quay|wharf|gardens|grove|pike|loop|run)\b\.?\s*(\d+[a-z]?)?$/i
export const streetish = (v: string) =>
  v.length <= 250 &&
  (/^\d+\s?[a-z]?[\s,]+\p{L}/iu.test(v) ||
  STREET_END.test(v) ||
  /(straße|strasse|str\.|weg|gasse|platz|allee|damm|ufer|straat|gatan|gata)\b.*\d|^(am|im|zum|zur|an der|auf der)\s.*\d|^(rue|avenue|chemin|impasse|calle|avenida|via|c\/)\s/i.test(v))

const NAME_WORD = "[\\p{L}][\\p{L}'’.\\-]*"
const PERSON = new RegExp(`^\\s*${NAME_WORD}(\\s+(&|and|und|${NAME_WORD})){1,4}\\s*$|^\\s*${NAME_WORD}( ${NAME_WORD}){0,2}\\s*,\\s*${NAME_WORD}( ${NAME_WORD}){0,3}\\s*$`, 'u')
export const personish = (v: string) => v.length < 60 && PERSON.test(v) && /\p{Lu}/u.test(v)

const singleWord = (v: string) => v.length < 60 && /^\s*\p{L}[\p{L}'’\-]+\s*$/u.test(v) && /\p{Lu}/u.test(v)
// the hyphen belongs to the gap only: in both places it makes the match blow up on "A-A-A-A-…"
const titleWords = (v: string) => v.length < 60 && /^\p{Lu}[\p{L}'’.]*([\s\-]+(\p{Lu}[\p{L}'’.]*|am|an|der|on|upon|de|la|le|bei|sur))*$/u.test(v.trim())

export interface Profile {
  n: number
  distinct: number
  ratio: number
  f: (p: (v: string) => boolean) => number
  values: string[]
}

export function profile(values: string[]): Profile {
  const filled = values.map((v) => v.trim()).filter((v) => !isNothing(v) && !SHEET_ERROR.test(v))
  const sample = filled.length > 600 ? filled.filter((_, i) => i % Math.ceil(filled.length / 600) === 0) : filled
  const distinct = new Set(sample.map((v) => v.toLowerCase())).size
  return {
    n: filled.length,
    distinct,
    ratio: sample.length ? distinct / sample.length : 0,
    values: sample,
    f: (p) => (sample.length ? sample.filter(p).length / sample.length : 0),
  }
}

// ---------------------------------------------------------------- common first names (to tell first from last)

/** "DUPONT Jean", "O'BRIEN Lars", "ST. PIERRE Joan" */
export const SURNAME_FIRST = /^(\p{Lu}[\p{Lu}'’.\-]*\p{Lu}\.?(?: \p{Lu}[\p{Lu}'’.\-]*)*)\s+(\p{Lu}\p{Ll}[\p{L}'’ -]*)$/u

export const FIRST_NAMES = new Set(
  fold(
    'james mary john patricia robert jennifer michael linda william elizabeth david barbara richard susan joseph jessica thomas sarah charles karen christopher nancy daniel lisa matthew betty anthony margaret mark sandra donald ashley steven kimberly paul emily andrew donna joshua michelle kenneth dorothy kevin carol brian amanda george melissa edward deborah ronald stephanie timothy rebecca jason sharon jeffrey laura ryan cynthia jacob kathleen gary amy nicholas shirley eric angela jonathan helen stephen anna larry brenda justin pamela scott nicole brandon emma benjamin samantha samuel katherine gregory christine frank debra alexander rachel raymond catherine patrick carolyn jack janet dennis ruth jerry maria tyler heather aaron diane jose virginia adam julie henry joyce nathan victoria douglas olivia zachary kelly peter christina kyle lauren walter joan ethan evelyn jeremy judith harold megan keith cheryl christian andrea roger hannah noah martha gerald jacqueline carl frances terry gloria sean ann austin teresa arthur kathryn lawrence sara jesse janice dylan jean bryan alice joe madison jordan doris billy abigail bruce julia albert judy willie grace gabriel denise logan amber alan marilyn juan beverly wayne danielle roy theresa ralph sophia randy marie eugene diana vincent brittany russell natalie elmer isabella louis charlotte philip rose bobby alexis johnny kayla noreen elaine viola isabel lois earl dolores rosemary ernest hazel josephine adele stanley wanda nina amir ted julia duane phil tammy kwame dale tina lucille sheila heidi hugh chris eddie ralph renee vijay monica fatima ' +
      'edith ethel agnes ada alma amy ann clara cora edna ella elsie esther eva flora grace hattie ida irene iris jane june leah lena lillian lola lucy mabel mae maud minnie myrtle nellie nora opal pearl ruby stella vera violet wilma claire felix oscar leo max hugo ivy rita sonia dana wade wesley wendell vernon troy seth sean steve grant greg neil nick omar zach yvonne yolanda vince tina trevor tracy toby tom ted sue sam ruby rob rick ray pete pat norman ned mike marcus marvin mitch lee lars kim ken jill jeff jan jim joel jenna jack ian hank gwen gail fred floyd faye erin eric elias ellen duane don doug diane dean dale dan cody clint cliff chad carl cal bud brett brad bill ben beth barry bart audrey angela andre alvin allen alex al abe aaron adam adrian cathy cheryl connie curtis cedric camille carla carmen ' +
    'hans peter wolfgang klaus jurgen thomas andreas uwe stefan michael frank bernd heinz werner gunter horst dieter manfred helmut gerhard volker holger ingo jorg soren lutz bjorn gotz henning ursula monika petra sabine renate helga karin brigitte ingrid erika christa gisela susanne claudia birgit heike andrea wiebke gesine silke ute elke frauke dorte anne barbel kathe hannelore mareike ' +
      'jean pierre marie michel claude francois philippe nathalie isabelle sylvie camille chloe lea manon lucas hugo louise sofia lucia carmen pablo diego javier mateo mei li wei yuki hiro priya raj amit anil sunita arjun aisha omar ali ahmed mohammed yusuf ibrahim ivan olga dmitri sven lars erik anna luca marco giulia',
  ).split(' '),
)

// ---------------------------------------------------------------- the decision

export interface Cues {
  /** day-first unless something says otherwise */
  order: DateOrder
  orderCertain: boolean
}

export function detectColumns(headings: string[] | null, width: number, rows: string[][]): Column[] {
  const cols: Column[] = []
  const profs: Profile[] = []
  const used = new Map<string, number>()
  for (let i = 0; i < width; i++) {
    const values = rows.map((r) => r[i] ?? '')
    const p = profile(values)
    profs.push(p)
    let heading = headings?.[i]?.replace(/\s+/g, ' ').trim() || `Column ${i + 1}`
    const n = (used.get(heading) ?? 0) + 1
    used.set(heading, n)
    if (n > 1) heading = `${heading} (${n})`
    const samples: string[] = []
    for (const v of p.values) {
      if (samples.length >= 4) break
      if (!samples.includes(v)) samples.push(v)
    }
    cols.push({ index: i, heading, field: 'extra', auto: 'extra', samples, filled: p.n })
  }

  type Cand = { col: number; field: Field | 'street2'; score: number }
  const cands: Cand[] = []
  const hasHeading = (f: keyof typeof HEADINGS) => !!headings && headings.some((h) => headingMatch(h ?? '', f) === 100)

  cols.forEach((col, i) => {
    const p = profs[i]
    const h = headings?.[i] ?? ''
    const few = p.n < 5
    const email = p.f(emailish)
    const phone = p.f(phoneish)
    const date = p.f(looksLikeDate)
    const serial = p.f((v) => /^\d{5}(\.\d+)?$/.test(v) && +v > 25000 && +v < 60000)
    const money = p.f(moneyish)
    const marked = p.f(moneyMarked)
    const yesno = p.f(isYesNo)
    const person = p.f(personish)
    const street = p.f(streetish)
    const postal = p.f((v) => POSTCODE.test(v) || /^\d{3,4}$/.test(v))
    // streets are written "12 High St" in some places and "Kade 2" in others
    const address = p.f((v) => (v.includes('\n') || v.includes(',')) && !looksLikeDate(v) && (streetish(v) || /^\p{L}[^,\n\d]{0,60}\s\d{1,5}\s?[a-z]?\s*[,\n]/u.test(v)) && /\b\d{4,5}\b|[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}|\n/.test(v.slice(3)))
    const typed = email > 0.5 || phone > 0.5 || date > 0.6

    const head = (f: Exclude<Field, 'extra'> | 'street2', fits: boolean) => {
      let s = h ? headingMatch(h, f) : 0
      // German "Name" next to "Vorname" is the surname
      if (s && f === 'name' && normHeading(h) === 'name' && hasHeading('firstName') && !hasHeading('lastName')) s = 0
      if (f === 'lastName' && normHeading(h) === 'name' && hasHeading('firstName') && !hasHeading('lastName')) s = 100
      return fits || few || p.n === 0 ? s : s * 0.15
    }
    const spare = !!h && headingMatch(h, 'extraHint') === 100
    const numbered = !!h && /\b(id|no|nr|num|number|account|acct|member|membership|customer|ref|reference|kd|card)\b/.test(normHeading(h))
    // somebody else's details, or a fax machine's, are never the way to reach this customer
    const someoneElse = !!h && /\b(fax|emergency|next of kin|kin|guardian|spouse|partner|doctor|vet|referrer|referred by)\b/.test(normHeading(h))
    const add = (field: Exclude<Field, 'extra'> | 'street2', score: number) => {
      // consent to be photographed, texted or posted to is not consent to be emailed
      if (field === 'mayEmail' && h && /\b(photo|photos|sms|text|phone|post|medical|data|image|call|calls)\b/.test(normHeading(h)) && !/\b(email|mail)\b/.test(normHeading(h))) return
      if (score < 25 || (someoneElse && ['name', 'firstName', 'lastName', 'email', 'phone'].includes(field))) return
      // content alone never claims a column whose heading says it is something else
      if (!headingMatch(h, field)) {
        if ((field === 'city' || field === 'name') && h && (['mayEmail', 'since', 'owesCents', 'email', 'phone', 'postcode', 'street'] as const).some((f) => headingMatch(h, f) === 100)) return
        if (spare && (field === 'since' || field === 'owesCents' || field === 'phone')) return
        if (numbered && (field === 'phone' || field === 'postcode')) return
      }
      cands.push({ col: i, field, score })
    }

    add('email', head('email', email > 0.25) + (email > 0.5 ? 90 * email : 0))
    add('phone', head('phone', phone > 0.3) + (phone > 0.6 && date < 0.3 ? 60 * phone : 0))
    const dateScore = Math.max(date, headingMatch(h, 'since') || headingMatch(h, 'extraHint') ? serial : 0)
    const isExtraDate = headingMatch(h, 'extraHint') === 100 || /\b(last|next|birth|dob|expir|renew|paid|due)\b/i.test(normHeading(h))
    const partial = p.n > 3 && p.f((v) => /^(19|20)\d\d$|^\p{L}{3,}\.?\s+(19|20)\d\d$|^\d{1,2}[\/.](19|20)\d\d$/u.test(v)) > 0.8
    if (!partial) add('since', head('since', Math.max(date, serial) > 0.3) + (dateScore > 0.6 && !isExtraDate ? 30 * dateScore : 0))
    add('owesCents', (h && owedByShop(h) ? -10 : 0) + head('owesCents', money > 0.4) + (money > 0.8 && marked > 0.6 && date < 0.2 && !headingMatch(h, 'extraHint') ? 30 : 0))
    add('mayEmail', head('mayEmail', yesno > 0.5))
    // one cell that holds street, town and postcode together is split up
    const whole = address > 0.5 && !(headings ?? []).some((x) => headingMatch(x ?? '', 'city') === 100 || headingMatch(x ?? '', 'postcode') === 100)
    add('address', head('address', !typed) + (whole ? head('street', true) + 130 * address : 0))
    if (!whole) add('street', head('street', !typed) + (street > 0.6 && !typed ? 70 * street : 0))
    add('street2', head('street2', !typed))
    add('postcode', head('postcode', postal > 0.3 || p.f((v) => /\d/.test(v)) > 0.5) + (p.f((v) => /^(\d{5}(-\d{4})?|[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2})$/i.test(v)) > 0.8 && serial * (p.ratio > 0.5 ? 1 : 0) < 0.5 ? 40 : 0))
    add('city', head('city', !typed && street < 0.5))
    add('name', head('name', !typed) + (!typed && street < 0.3 && person > 0.7 && (p.ratio > 0.5 || p.n < 10) ? 55 * person : 0))
    add('firstName', head('firstName', !typed))
    add('lastName', head('lastName', !typed))
  })

  // tie-break between equal columns: fuller column first, then leftmost
  cands.sort((a, b) => b.score - a.score || profs[b.col].n - profs[a.col].n || a.col - b.col)
  const assigned = new Set<string>()
  const second: number[] = []
  for (const c of cands) {
    if (cols[c.col].field !== 'extra' || second.includes(c.col)) continue
    const field: Field = c.field === 'street2' ? 'street' : c.field
    if (assigned.has(c.field)) {
      // further phone and street columns still feed the same field
      // (and a second email column stands in when the first is empty)
      if ((c.field === 'phone' || c.field === 'email') && headings && headingMatch(headings[c.col] ?? '', c.field) > 0 && profs[c.col].f(c.field === 'phone' ? phoneish : emailish) > 0.5) {
        second.push(c.col)
        cols[c.col].field = c.field
      }
      continue
    }
    cols[c.col].field = field
    assigned.add(c.field)
  }

  // --- a ledger with two sides: what they were charged and what they have paid ahead
  {
    const side = (re: RegExp) => cols.find((c) => re.test(normHeading(headings?.[c.index] ?? '')))
    const debit = side(/^(debit|debits|debit amount|dr)$/)
    const credit = side(/^(credit|credits|credit amount|cr)$/)
    const balance = cols.some((c) => c.field === 'owesCents' && c !== debit && c !== credit)
    if (debit && credit && !balance) debit.field = credit.field = 'owesCents'
  }

  // --- names
  const has = (f: Field) => cols.some((c) => c.field === f)
  if (!has('name') && !has('firstName') && !has('lastName')) {
    const singles = cols.filter((c) => c.field === 'extra' && profs[c.index].f(singleWord) > 0.85 && (profs[c.index].ratio > 0.25 || profs[c.index].distinct > 25))
    if (singles.length >= 2) {
      const [a, b] = singles
      if (secondIsFirstName(rows, a.index, b.index, cols.find((c) => c.field === 'email')?.index)) [a.field, b.field] = ['lastName', 'firstName']
      else [a.field, b.field] = ['firstName', 'lastName']
    } else {
      // the best remaining candidate, even if weak
      let best: Column | null = null
      let score = 0.3
      for (const c of cols) {
        if (c.field !== 'extra') continue
        const s = profs[c.index].f(personish) * (0.4 + profs[c.index].ratio)
        if (s > score) [best, score] = [c, s]
      }
      if (best) best.field = 'name'
      else if (singles.length === 1) singles[0].field = 'name'
    }
  } else {
    const nameCol = cols.find((c) => c.field === 'name')
    if (nameCol && profs[nameCol.index].f(singleWord) > 0.8) {
      if (has('lastName') && !has('firstName')) nameCol.field = 'firstName'
      else if (has('firstName') && !has('lastName')) nameCol.field = 'lastName'
    }
  }

  // --- street, city and date columns with no telling heading
  if (!has('city')) {
    const post = cols.find((c) => c.field === 'postcode')
    const street = cols.find((c) => c.field === 'street')
    const near = cols
      .filter((c) => c.field === 'extra' && (!headings || !headingMatch(headings[c.index] ?? '', 'extraHint')))
      .filter((c) => {
        const p = profs[c.index]
        if (!p.n || p.f(titleWords) <= 0.9 || p.f(isYesNo) >= 0.3 || p.ratio >= 0.5) return false
        const after = !!street && c.index === street.index + 1
        const before = !!post && c.index === post.index - 1
        // under headings, "Wood" or "Class" beside an address is not a town: it has to sit between street and postcode
        if (headings) return after && before
        return after || before || (!!post && c.index === post.index + 1)
      })
    if (near.length) near[0].field = 'city'
  }
  if (!headings) headerless(cols, profs, rows)

  // headerless spreadsheet day numbers: five digits, nearly all different
  if (!headings && !has('since')) {
    const days = cols.find((c) => c.field === 'extra' && profs[c.index].n >= 8 && profs[c.index].ratio > 0.6 && profs[c.index].f((v) => /^\d{5}$/.test(v) && +v > 30000 && +v < 47500) > 0.95)
    if (days) days.field = 'since'
  }
  // a yes-or-no column asking about mail ("Email?", "Happy to get news")
  if (!has('mayEmail') && headings) {
    const asks = cols.find((c) => c.field === 'extra' && /mail|news|write|marketing|consent/.test(normHeading(headings[c.index] ?? '')) && profs[c.index].n > 2 && profs[c.index].f((v) => isYesNo(v) || /^no e-?mails?$/i.test(v)) > 0.9)
    if (asks) asks.field = 'mayEmail'
  }
  // words like these can only be about a mailing list
  if (!has('mayEmail')) {
    const list = cols.find((c) => c.field === 'extra' && profs[c.index].n > 2 && profs[c.index].f((v) => /^(un)?subscribed$|^opt(ed)?[ -]?(in|out)$/i.test(v)) > 0.9)
    if (list) list.field = 'mayEmail'
  }
  if (!has('since')) {
    const dates = cols.filter((c) => c.field === 'extra' && profs[c.index].f(looksLikeDate) > 0.7 && !/\b(last|next|birth|dob|expir|renew|paid|due)\b/i.test(normHeading(c.heading)))
    if (dates.length === 1) dates[0].field = 'since'
  }

  for (const c of cols) {
    c.auto = c.field
    settleFormat(c, rows.map((r) => r[c.index] ?? ''), headings?.[c.index] ?? '')
  }
  return cols
}

/** Towns in a shop's list: a handful of names, repeated, that sound like places. */
const PLACE = /^\p{Lu}[\p{L}'’.\-]*( (\p{Lu}[\p{L}'’.\-]*|am|an|upon|on|sur|de|la))+$|(ville|ton|town|burg|berg|field|ford|mouth|port|bury|wick|ham|dale|mere|land|by|stadt|dorf|born|brück|see|ahl|chester|minster|worth|stead|side|gate|cester)$/u

/** With no headings at all, the values and their places have to say everything. */
function headerless(cols: Column[], profs: Profile[], rows: string[][]) {
  const spare = () => cols.filter((c) => c.field === 'extra')
  const has = (f: Field) => cols.some((c) => c.field === f)

  // of two date columns, "customer since" is the one that happened first
  const dates = cols.filter((c) => (c.field === 'since' || c.field === 'extra') && profs[c.index].f(looksLikeDate) > 0.8)
  if (dates.length > 1) {
    // compare year and month as written: enough to tell years-ago from last-week
    const when = (v: string) => {
      const y = /\b(19|20)\d\d\b/.exec(v)?.[0] ?? /[./-](\d\d)$/.exec(v.trim())?.[1]
      return y ? (y.length === 2 ? (Number(y) > 50 ? 1900 : 2000) + Number(y) : Number(y)) : null
    }
    const mean = (c: Column) => {
      const years = profs[c.index].values.map(when).filter((y): y is number => y !== null)
      return years.length ? years.reduce((a, b) => a + b, 0) / years.length : Infinity
    }
    const first = [...dates].sort((a, b) => mean(a) - mean(b))[0]
    for (const c of dates) c.field = c === first ? 'since' : 'extra'
  }

  if (!has('owesCents')) {
    const money = spare().find((c) => {
      const p = profs[c.index]
      return p.n > 3 && p.f(moneyish) > 0.95 && p.f((v) => /[.,]\d\d\)?-?$|^-|-$|[$€£]|\b(cr|dr)\b/i.test(v.trim())) > 0.15 && p.f(looksLikeDate) < 0.1 && p.f(phoneish) < 0.3
    })
    if (money) money.field = 'owesCents'
  }

  if (!has('postcode')) {
    const street = cols.find((c) => c.field === 'street')
    const code = spare().find((c) => {
      const p = profs[c.index]
      const beside = !!street && Math.abs(c.index - street.index) <= 2
      return p.n > 3 && p.f((v) => /^\d{4,5}$/.test(v)) > 0.95 && beside && p.f((v) => /^(19|20)\d\d$/.test(v)) < 0.5
    })
    if (code) code.field = 'postcode'
  }

  if (!has('city')) {
    const town = spare().find((c) => {
      const p = profs[c.index]
      return p.n > 8 && p.ratio < 0.3 && p.f(titleWords) > 0.95 && p.f(isYesNo) < 0.1 && p.f((v) => PLACE.test(v.trim())) > 0.4 && new Set(rows.map((r) => r[c.index])).size > 1
    })
    if (town) town.field = 'city'
  }
}

function secondIsFirstName(rows: string[][], a: number, b: number, email?: number): boolean {
  let ab = 0
  let ba = 0
  if (email !== undefined) {
    for (const r of rows.slice(0, 400)) {
      const local = fold((r[email] ?? '').split('@')[0]).replace(/[^a-z]/g, '')
      const x = fold(r[a] ?? '').replace(/[^a-z]/g, '')
      const y = fold(r[b] ?? '').replace(/[^a-z]/g, '')
      if (!local || !x || !y) continue
      if (local.startsWith(x + y)) ab++
      if (local.startsWith(y + x)) ba++
    }
  }
  if (ab === ba) {
    for (const r of rows.slice(0, 400)) {
      if (FIRST_NAMES.has(fold(r[a] ?? '').trim())) ab++
      if (FIRST_NAMES.has(fold(r[b] ?? '').trim())) ba++
    }
  }
  return ba > ab
}

/** A heading under which a positive figure is money the shop owes. */
export const owedByShop = (heading: string) => {
  const h = normHeading(heading)
  return /\b(credit|guthaben|gutschrift|avoir|we owe|owed to (customer|them|client)|refunds? due|prepaid|pre paid)\b/.test(h) && !/\b(limit|card|note|debit)\b/.test(h)
}

/** Settle how a column's values are written: date order, decimal mark, polarity. */
export function settleFormat(c: Column, values: string[], heading: string) {
  delete c.order
  delete c.ambiguousOrder
  delete c.serial
  delete c.decimal
  delete c.accounting
  delete c.negate
  delete c.inverted
  delete c.surnameFirst
  delete c.drcr
  const filled = values.map((v) => v.trim()).filter((v) => v && !isNothing(v))
  if (c.field === 'extra' && filled.length && filled.every((v) => /^(cr|dr|credit|debit)\.?$/i.test(v))) c.drcr = true
  if (c.field === 'since') {
    c.serial = filled.length > 0 && filled.filter((v) => /^\d{5}(\.\d+)?$/.test(v)).length / filled.length > 0.6
    let dmy = 0
    let mdy = 0
    let numeric = 0
    for (const v of filled) {
      const p = dayMonthParts(v)
      if (!p) continue
      numeric++
      if (p[0] > 12 && p[1] <= 12) dmy++
      if (p[1] > 12 && p[0] <= 12) mdy++
    }
    if (dmy || mdy) c.order = dmy >= mdy ? 'dmy' : 'mdy'
    else if (numeric) c.ambiguousOrder = true
  }
  if (c.field === 'owesCents') {
    let dot = 0
    let comma = 0
    for (const v of filled) {
      const s = v.replace(CURRENCY, '').replace(/[^\d.,]/g, '')
      if (/,\d{1,2}$/.test(s)) comma++
      else if (/\.\d{1,2}$/.test(s)) dot++
      else if (/\.\d{3}$/.test(s)) comma += 0.1
      else if (/,\d{3}$/.test(s)) dot += 0.1
    }
    c.decimal = comma > dot ? ',' : '.'
    c.accounting = filled.some((v) => /^\(.*\)$|\d\s*(cr|dr)$/i.test(v)) || values.some((v) => /^\s+[-–]\s+$|^\s[-–]$|^[-–]\s$/.test(v)) || values.some((v) => /^ .*\d\.\d\d $/.test(v))
    c.negate = owedByShop(heading)
  }
  if (c.field === 'name') {
    const shout = filled.filter((v) => v.length < 60 && SURNAME_FIRST.test(v)).length
    c.surnameFirst = filled.length > 4 && shout / filled.length > 0.8
  }
  if (c.field === 'mayEmail') {
    c.inverted = /^no\b|\bno (e ?mails?|mails?|marketing|news ?letters?|mailings?|promotions?|contact|publicity)\b|\bdo not\b|\bdon t\b|\bopt(ed)? ?out\b|unsubscri|\bexclude|\bsuppress|\bkeine?\b|\bnicht\b|\bstop\b|\bgeen\b|\bpas de\b/.test(normHeading(heading))
  }
}
