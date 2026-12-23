import Studio from './studio'
import { today } from '@/lib/studio'
export default function Home() {
  return <Studio initialDate={today()} />
}
export const dynamic = 'force-dynamic'
