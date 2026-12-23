import type {Piece,Profile} from './studio'
import de from './standards/de.json'
import it from './standards/it.json'
import fr from './standards/fr.json'
export const standards={de,fr,it}
export type Lang=keyof typeof standards
export type Entry=NonNullable<Profile['dictionEntries']>[number]
export type Result=NonNullable<Piece['standard']>
export function route(language:string):Lang|undefined{
 const x=language.normalize().trim().toLowerCase().split(/[\s_(),/-]/)[0]
 if(['de','deu','ger','german','deutsch','немецкий','allemand','tedesco'].includes(x))return 'de'
 if(['it','ita','italian','italiano','итальянский','italien','italienisch'].includes(x))return 'it'
 if(['fr','fra','fre','french','français','francais','французский','französisch','francese'].includes(x))return 'fr'
}
export function display(lang:Lang,raw:string){
 let s=raw.trim().replace(/^\[([^\[\]]+)\]$/,'$1').normalize('NFD').replace(/g/g,'ɡ')
 if(lang==='de')s=s.replace(/[ˈ’‘]/g,"'").replace(/ː/g,':').replaceAll('.','').replace(/a:e/g,'aɪ̯').replace(/a:o/g,'aʊ̯').replace(/([̯̩]) +(?=[a-z])/g,'$1')
 if(lang==='fr')s=s.replace(/õ/g,'ɔ̃')
 return s.normalize()
}
export function valid(lang:Lang,ipa:string){
 const s=ipa.normalize('NFD')
 if(/\s|^[.ː:̯̩̃]|[.ˈ']$|[ˈ']{2}|[:ː]{2}|[^aeiouyɛɔɪʊʏɐœəøɑ][:ː]/u.test(s)||!/[aeiouyɛɔɪʊʏɐœəøɑ̩]/u.test(s))return false
 if(!s||/[\p{Co}\p{Cc}�]|\.\.|^[.:ː]|[.]$|[:ː]{2}/u.test(s))return false
 if(lang==='de')return /^[abdefhijklmnoprstuvxyzɡɐɛɪŋɔʃʊʏʒœəøç̩̯̈: ']+$/u.test(s.normalize())&&!/[ʔʁ]|ɔʏ|aɪ(?!̯)|aʊ(?!̯)/u.test(s)
 if(lang==='fr')return /^[abdefhijklmnoprstuvwyzɡɑɛŋɔʃʒœəøɾɲɥ̃. ]+$/u.test(s)&&!/[^\s]r|(?:^| )ɾ|(?<![ɑɛɔœ])̃/u.test(s)
 if(/ː(?:[bcdfɡklmnprstvzʎɲʃ]\.|\.)([bcdfɡklmnprstvzʎɲʃ])\1/u.test(s))return false
 return /^[abdefijklmnoprstuvwzɡɛŋɔʃʒɾɲʎˈː. ]+$/u.test(s)&&!/[aeiouɔɛ]r[aeiouɔɛ]|ː\.?([a-zɡʎɲʃ])\.\1|[:ː]\.(?=[bcdfɡklmnprstvz]{2}\.)/u.test(s)&&s.split(' ').every(w=>!w.includes('.')||w.includes('ˈ'))
}
export const current=(p:Piece)=>p.standard?.lang===route(p.language)&&p.standard?.input===p.lyrics?p.standard:undefined


/** Structural validation only; never certifies dictionary evidence or phonetic accuracy. */
export function reviewableIPADraft(lyrics:string,ipa:string){
 const lines=(s:string)=>s.split(/\r?\n/)
 const source=lines(lyrics), draft=lines(ipa)
 return !!lyrics.trim()&&!!ipa.trim()&&source.length===draft.length&&source.every((line,i)=>{
 const v=draft[i].trim()
 if(!line.trim())return !v
 if(!v||/[\p{Co}\p{Cc}�<>⟨⟩]/u.test(v)||v.includes('?')&&!line.includes('?'))return false
 // One IPA-shaped line, optionally enclosed in square brackets; no digits or markup.
 const body=(v.startsWith('[')&&v.endsWith(']')?v.slice(1,-1):v).replace(/[?;“”"«»,!]/gu,'')
 return /[\p{L}]/u.test(body)&&/^[a-zçæøœŋɐ-ʯʰ-˿\p{M}ɡ .,:;!ˈˌː'’‿|‖–-]+$/u.test(body)
 })
}
