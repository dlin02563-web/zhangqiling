import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { DeskPetState } from '../../shared/deskPet'

/**
 * 桌宠渲染页：全屏透明，只居中显示一张按状态切换的图片。
 * 图片来自主进程下发的 data URL（window.deskPet.getState），不直接读文件。
 * 整图区域可拖拽移动窗口；点按（位移 < 5px 且 < 300ms）聚焦主窗口。
 */

const STATE_TITLES: Record<DeskPetState, string> = {
  idle: '待机',
  working: '工作中',
  completed: '完成',
  failed: '出错',
  waiting_human: '等确认'
}

const CLICK_MAX_DISTANCE_PX = 5
const CLICK_MAX_DURATION_MS = 300

const DeskPet: React.FC = () => {
  const [state, setState] = useState<DeskPetState>('idle')
  const [images, setImages] = useState<Record<DeskPetState, string> | null>(null)
  const [enabled, setEnabled] = useState(true)
  const pressRef = useRef<{ x: number; y: number; time: number } | null>(null)

  useEffect(() => {
    let cancelled = false
    void window.deskPet
      .getState()
      .then((snapshot) => {
        if (cancelled) return
        setState(snapshot.state)
        setImages(snapshot.images)
        setEnabled(snapshot.enabled)
      })
      .catch((error) => {
        console.error('Failed to load desk pet state', error)
      })
    const unsubscribe = window.deskPet.onState((nextState) => {
      if (!cancelled) setState(nextState)
    })
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [])

  if (!enabled || !images || !images[state]) return null

  const title = STATE_TITLES[state]

  return (
    <div
      role="img"
      aria-label={`桌宠：${title}`}
      style={
        {
          width: '100vw',
          height: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'transparent',
          overflow: 'hidden',
          // 整图区域拖拽移动窗口；点按事件仍可正常触发。
          WebkitAppRegion: 'drag',
          cursor: 'pointer',
          userSelect: 'none'
        } as React.CSSProperties
      }
      onPointerDown={(event) => {
        pressRef.current = { x: event.clientX, y: event.clientY, time: Date.now() }
      }}
      onPointerUp={(event) => {
        const press = pressRef.current
        pressRef.current = null
        if (!press) return
        const distance = Math.hypot(event.clientX - press.x, event.clientY - press.y)
        if (distance < CLICK_MAX_DISTANCE_PX && Date.now() - press.time < CLICK_MAX_DURATION_MS) {
          window.deskPet.focusMain()
        }
      }}
      onContextMenu={(event) => {
        // 最小版：右键不做菜单。
        event.preventDefault()
      }}
    >
      <img
        className="desk-pet-img"
        key={state}
        src={images[state]}
        alt={`桌宠：${title}`}
        title={title}
        draggable={false}
        style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }}
      />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DeskPet />
  </StrictMode>
)
