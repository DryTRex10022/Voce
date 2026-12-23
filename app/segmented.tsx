'use client'

import { useLayoutEffect, useRef, type ComponentPropsWithoutRef } from 'react'

/** Keep native button semantics and measure the actual track, including wrapped rows. */
export function Segmented({ className, ...props }: ComponentPropsWithoutRef<'div'>) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const track = ref.current!
    function sync() {
      const active = track.querySelector<HTMLButtonElement>(':scope > button[aria-pressed="true"]')
      if (!active?.offsetWidth) {
        track.removeAttribute('data-selected')
        return
      }
      const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = active
      track.style.setProperty('--segment-x', offsetLeft + 'px')
      track.style.setProperty('--segment-y', offsetTop + 'px')
      track.style.setProperty('--segment-width', offsetWidth + 'px')
      track.style.setProperty('--segment-height', offsetHeight + 'px')
      track.setAttribute('data-selected', '')
    }
    const observer = new ResizeObserver(sync)
    observer.observe(track)
    for (const child of track.children) observer.observe(child)
    sync()
    return () => observer.disconnect()
  }, [props.children])
  return <div {...props} className={'segmented ' + className} ref={ref} />
}
