'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import type { webTools } from '@/lib/tools/webmcp'

type BrowserContext = {
  registerTool(tool: typeof webTools[number], options: { signal: AbortSignal }): void | Promise<void>
  waitForToolsUntil?(work: Promise<unknown>): void
  unregisterTool?(name: string): void
}

export default function BrowserTools() {
  const pathname = usePathname()
  const enabled = !/^\/(studio|pay)(\/|$)/.test(pathname)
  useEffect(() => {
    if (!enabled) return
    const context = (document as Document & { modelContext?: BrowserContext }).modelContext
      ?? (navigator as Navigator & { modelContext?: BrowserContext }).modelContext
    if (!context?.registerTool) return

    const controller = new AbortController()
    const { signal } = controller
    const registered: string[] = []
    const ready = import('@/lib/tools/webmcp').then(({ webTools }) =>
      Promise.allSettled(webTools.map(async tool => {
        if (signal.aborted) return
        await context.registerTool(tool, { signal })
        if (!signal.aborted) registered.push(tool.name)
      }))
    ).catch(() => {
      // An unsupported or restricted API must not interrupt normal navigation.
    })
    context.waitForToolsUntil?.(ready)
    return () => {
      controller.abort()
      for (const name of registered) context.unregisterTool?.(name)
    }
  }, [enabled])
  return null
}
