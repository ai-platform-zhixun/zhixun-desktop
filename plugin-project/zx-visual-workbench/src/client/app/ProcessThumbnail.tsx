import type { ReactElement } from 'react'
import { THEME, colorAt, tint } from '../registry/toolkit'

// Thumbnail geometry uses one shared view box so nodes and links stay legible at any card width.
type Box = [x: number, y: number, width: number, height: number, series?: number]
type Dot = [x: number, y: number, series?: number]
interface Diagram {
  links: string
  boxes?: Box[]
  dots?: Dot[]
  decision?: string
}

const diagrams = new Map<string, Diagram>([
  ['process.timeline', {
    links: 'M58 15V93 M58 19H90 M58 54H90 M58 89H90',
    dots: [[58, 19], [58, 54, 1], [58, 89, 2]],
    boxes: [[90, 12, 108, 14], [90, 47, 83, 14, 1], [90, 82, 96, 14, 2]],
  }],
  ['process.event-timeline', {
    links: 'M16 54H224 M36 54V25 M92 54V83 M149 54V25 M204 54V83',
    dots: [[36, 54], [92, 54, 1], [149, 54, 2], [204, 54, 3]],
    boxes: [[15, 12, 42, 13], [71, 83, 42, 13, 1], [128, 12, 42, 13, 2], [183, 83, 42, 13, 3]],
  }],
  ['process.org-tree', {
    links: 'M120 30V48H38V69 M120 48V69 M120 48H202V69',
    boxes: [[89, 10, 62, 20], [11, 69, 54, 20, 1], [93, 69, 54, 20, 1], [175, 69, 54, 20, 1]],
  }],
  ['process.relation-network', {
    links: 'M35 56L80 19L125 54L196 20 M125 54L194 87L76 90L35 56 M80 19L196 20 M76 90L125 54',
    dots: [[35, 56, 1], [80, 19], [125, 54], [196, 20, 1], [194, 87, 2], [76, 90, 2]],
  }],
  ['process.collaboration-graph', {
    links: 'M84 31C116 31 128 17 155 17 M84 31C116 31 128 43 155 43 M84 77C116 77 128 43 155 43 M84 77C116 77 128 69 155 69 M84 77C116 77 128 95 155 95',
    boxes: [[25, 21, 59, 20], [25, 67, 59, 20], [155, 10, 60, 14, 1], [155, 36, 60, 14, 1], [155, 62, 60, 14, 1], [155, 88, 60, 14, 1]],
  }],
  ['process.flow-chart', {
    links: 'M63 54H98 M138 54H158V26H181 M158 54V82H181',
    decision: 'M118 33L138 54L118 75L98 54Z',
    boxes: [[12, 44, 51, 20], [181, 16, 47, 20, 1], [181, 72, 47, 20, 3]],
  }],
  ['process.swimlane', {
    links: 'M10 17H230 M10 43H230 M10 69H230 M10 95H230 M12 17V95 M47 17V95 M228 17V95 M97 30H109V56H121 M173 56H183V82H194',
    boxes: [[56, 23, 41, 14], [121, 49, 52, 14, 1], [194, 75, 30, 14, 2]],
  }],
  ['process.gantt', {
    links: 'M21 14V94H224 M72 14V94 M122 14V94 M172 14V94 M222 14V94',
    boxes: [[23, 20, 75, 13], [63, 40, 89, 13, 1], [121, 60, 71, 13], [160, 80, 61, 13, 2]],
  }],
  ['process.dependency-graph', {
    links: 'M56 54H79V25H96 M79 54V83H96 M144 25H162V54H182 M144 83H162V54',
    boxes: [[11, 44, 45, 20], [96, 15, 48, 20, 1], [96, 73, 48, 20, 3], [182, 44, 47, 20, 2]],
  }],
  ['process.data-lineage', {
    links: 'M64 25C78 25 83 35 96 35 M64 54C80 54 83 35 96 35 M64 83C80 83 83 73 96 73 M144 35C163 35 166 54 184 54 M144 73C163 73 166 54 184 54',
    boxes: [[12, 18, 52, 14], [12, 47, 52, 14], [12, 76, 52, 14], [96, 27, 48, 16, 1], [96, 65, 48, 16, 1], [184, 44, 44, 20, 2]],
  }],
  ['dsh-context.timeline', {
    links: 'M14 54H226 M46 54V28 M119 54V81 M193 54V28',
    dots: [[46, 54], [119, 54, 1], [193, 54, 2]],
    boxes: [[24, 15, 44, 13], [97, 81, 44, 13, 1], [171, 15, 44, 13, 2]],
  }],
  ['dsh-context.agent-graph', {
    links: 'M78 54H102V22H157 M102 54H157 M102 54V86H157',
    boxes: [[14, 44, 64, 20], [157, 13, 64, 18, 1], [157, 45, 64, 18, 1], [157, 77, 64, 18, 1]],
  }],
])

export function ProcessThumbnail({ id }: { id: string }): ReactElement | null {
  const diagram = diagrams.get(id)
  if (diagram === undefined) return null
  return (
    <svg className="vw-gallery-process-thumbnail" viewBox="0 0 240 108" width="100%" height="100%">
      <path d={diagram.links} fill="none" stroke={THEME.textDim} strokeOpacity={0.68} strokeWidth={1.6} />
      {diagram.boxes?.map(([x, y, width, height, series = 0]) => {
        const color = colorAt(series)
        return <rect key={`${x},${y}`} x={x} y={y} width={width} height={height} rx={4}
          fill={tint(color, 32)} stroke={color} strokeWidth={1.6} />
      })}
      {diagram.dots?.map(([x, y, series = 0]) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r={5.5} fill={colorAt(series)} stroke={THEME.card} strokeWidth={1.6} />
      ))}
      {diagram.decision && <path d={diagram.decision} fill={tint(colorAt(3), 28)} stroke={colorAt(3)} strokeWidth={1.6} />}
    </svg>
  )
}
