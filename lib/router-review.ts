import type {Piece} from './studio'
import {route} from './standard'
export function nextReady(pieces:Piece[], now:number) {
  return pieces.find(({ai,language})=>ai && eligibleJob(ai) && (ai.after||0)<=now &&
    (!ai.todo.includes('ipa') || !!route(language)))
}
// Unrelated AI workflows remain on hold.
export const reviewHold: boolean = true
export const translationEnabled: boolean = true
export const ipaEnabled: boolean = true
export const automaticEnabled: boolean = false
export function manualTask(t:string){return (translationEnabled&&(t==='literal'||t==='literary'))||(ipaEnabled&&t==='ipa')}
export function eligibleJob(a?:{manualRelease?:number,auto?:boolean,todo:string[],state:string}){return !!a&&a.manualRelease===28&&!a.auto&&a.state==='Queued'&&a.todo.length>0&&a.todo.every(t=>manualTask(t)||t==='references'||t==='validate')}
