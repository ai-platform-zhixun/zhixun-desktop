export function CodeMark({size=20}:{size?:number}) {
  return <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" fill="none" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" style={{display:'block'}}>
    <rect width="20" height="20" rx="4.5" fill="#5555D9"/>
    <path d="M6 6.8 2.8 10 6 13.2M14 6.8l3.2 3.2-3.2 3.2" stroke="#fff"/>
    <path d="M11.4 4.8 8.6 15.2" stroke="#82F5EB"/>
  </svg>
}

const strokes = {
  file:'M6 3h8l5 5v13H5V3zm8 0v6h5m-9 4-2 2 2 2m4-4 2 2-2 2',
  open:'M3 18V5h7l2 3h7v3M3 19l3-8h16l-3 8Z',
  pause:'M6 4h4v16H6zm8 0h4v16h-4z',
  zoomIn:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6M7 10h6m-3-3v6',
  zoomOut:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6M7 10h6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4 3v2m0 3h.1',
  gear:'m10 2 4 0 .7 2.6 2.2 1.2 2.5-.7 2 3.6-1.9 2v2.6l1.9 2-2 3.6-2.5-.7-2.2 1.2L14 22h-4l-.7-2.6-2.2-1.2-2.5.7-2-3.6 1.9-2v-2.6l-1.9-2 2-3.6 2.5.7 2.2-1.2ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20',
  bulb:'M9 17c0-5-4-4-4-9a7 7 0 1 1 14 0c0 5-4 4-4 9ZM10 21h4',
  network:'M10 2h4v5h-4zm-8 15h5v5H2zm15 0h5v5h-5zM12 7v5m-8 5v-5h16v5',
  back:'M19 12H5m6-6-6 6 6 6',
  branch:'M6 4v11m3 3c6 0 9-3 9-9M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM21 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  folder:'M3 6q0-2 2-2h5l2 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2ZM3 10h18',
  stack:'m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5',
  cluster:'M3 4h6v6H3zm12 10h6v6h-6zM6 10v5q0 2 2 2h7M18 14v-4q0-3-3-3H9',
  ripple:'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 8-8m-3-1v4h4',
  chord:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM4 6q13 2 9 16M21 8Q6 10 7 20',
  wiki:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1Zm0 0v14',
  code:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  refresh:'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
  left:'M4 4h16q1 0 1 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 1-2ZM10 4v16',
  right:'M4 4h16q1 0 1 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 1-2ZM14 4v16',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  ai:'M11 3Q10 12 2 13q8 1 9 9 1-8 9-9-8-1-9-10ZM19 2v6m-3-3h6',
  save:'M6 21V5q0-2 2-2h8q2 0 2 2v16l-6-4Z',
  up:'M5 19 19 5M6 5h13v13',
  expand:'M4 10V4h6m4 16h6v-6m0-4V4h-6M4 14v6h6',
  close:'m6 6 12 12M6 18 18 6',
  plus:'M12 5v14M5 12h14', minus:'M5 12h14',
  done:'m5 12 4 4L19 6',
  run:'M6 4v16l14-8Z',
  link:'M9 15 15 9m-4-2 2-2a4 4 0 1 1 6 6l-2 2m-4 4-2 2a4 4 0 1 1-6-6l2-2',
  next:'m9 6 6 6-6 6',
  panel:'M5 4h14q2 0 2 2v10q0 2-2 2H9l-5 3v-3q-1 0-1-2V6q0-2 2-2ZM8 9h8M8 13h4',
  terminal:'M4 6l6 6-6 6m9 0h7',
}
export function Icon({name,size=16}:{name:keyof typeof strokes;size?:number}) {
  return <svg className="ck-icon" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d={strokes[name]}/>
  </svg>
}
