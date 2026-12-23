export function objectValue(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string,unknown> : null
}
export function metadata(value: FormDataEntryValue | null){
  if(typeof value !== 'string'||value.length>500000)return null
  try {return objectValue(JSON.parse(value))} catch {return null}
}
export function coverType(bytes:Uint8Array){
  if(bytes.length>3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'image/jpeg'
  if([137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))return 'image/png'
}
export async function guarded(fn:()=>Promise<Response>){
  try{return await fn()}catch{
    return Response.json({message:'Unable to complete the request. Refresh before retrying.'},
      {status:500,headers:{'Cache-Control':'private, no-store'}})
  }
}
