import { artPath } from '@/lib/opera'
export function Art({ index }: { index: number }) {
  const tile = index >= 0 && index < 16
  return (
    <span aria-hidden className="opera-art">
      <span
        style={{
          backgroundImage: 'url(' + artPath(index) + ')',
          backgroundSize: tile ? '404% 404%' : 'cover',
          backgroundPosition: tile
            ? [index % 4, Math.floor(index / 4)].map((n) => (101 * n + 0.5) / 3.04 + '%').join(' ')
            : 'center',
        }}
      />
    </span>
  )
}
