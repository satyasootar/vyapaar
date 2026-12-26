import type {Kind,Sector} from './board.ts'
// 24 × 24 line icons, drawn on tiles and in the interface from the same paths.
export const icons={
  gate:'M3 21V9l3-3v15M21 21V9l-3-3v15M6 8h12M8 21v-6a4 4 0 0 1 8 0v6M12 8V4M10 4h4',
  market:'M3 17l6-6 4 4 8-9M15 6h6v6',
  opportunity:'M8.5 9a3.6 3.6 0 1 1 5.2 3.2c-1.1.6-1.7 1.2-1.7 2.8M12 19v.6',
  levy:'M7 4h10M7 8h10M9.5 4c5.5 0 5.5 8 0 8H7l8 8',
  grant:'M4 12v8h16v-8M3 8h18v4H3zM12 8v12M12 8c-6 0-5-5-2.500-4.500C11.500 4 12 8 12 8s.5-4 2.500-4.500C17 3 18 8 12 8',
  civic:'M3 20h18M5 20v-9M10 20v-9M14 20v-9M19 20v-9M3 11l9-7 9 7z',
  exchange:'M4 8h14l-4-4M20 16H6l4 4',
  transit:'M6 4h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM4 11h16M8 14h.1M16 14h.1M7 21l2-4M17 21l-2-4',
  forum:'M9 18h6M10 21h4M8 15a6 6 0 1 1 8 0c-.8.800-1 1.500-1 3H9c0-1.500-.2-2.200-1-3z',
  rest:'M5 20c0-9 5-14 14-15 0 9-4 14-11 14M5 20c2-5 5-8 9-10',
  Retail:'M4 9l1.500-5h13L20 9M4 9a2.700 2.700 0 0 0 5.300 0 2.700 2.700 0 0 0 5.400 0A2.700 2.700 0 0 0 20 9M5.500 12v8h13v-8M10 20v-5h4v5',
  Energy:'M13 2L5 14h6l-1 8 9-13h-7z',
  Technology:'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
  Hospitality:'M12 21c0-6 0-9 1-12M13 9c-4-4-8-2-9 1 3-1 6-1 9-1zM13 9c3-4 7-3 8 0-3-.5-5-.5-8 0zM13 9c-1-4 1-6 4-6-1 2-2 4-4 6zM6 21h12',
  Manufacturing:'M3 20V11l5 3v-3l5 3v-3l3 2V4h3v16zM7 17h.1M11 17h.1M15 17h.1',
  Agriculture:'M12 21V9M12 13c-5 0-6-3-6-6 4 0 6 2 6 6zM12 11c0-5 2-7 6-8 0 4-1 8-6 8zM5 21h14',
  Logistics:'M2 6h11v10H2zM13 9h5l3 4v3h-8zM6.500 16a2 2 0 1 0 .01 4 2 2 0 0 0 0-4zM17 16a2 2 0 1 0 .01 4 2 2 0 0 0 0-4z',
  Transport:'M5 16V7a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v9zM5 11h14M8.500 13.700h.1M15.500 13.700h.1M7 21l2-5M17 21l-2-5M8 19h8',
  sound:'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11',
  mute:'M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6',
  settings:'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
  home:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  top:'M4 4h16v16H4zM8 8h8v8H8z',
  follow:'M12 21s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12zM12 6.500a2.500 2.500 0 1 0 .01 5 2.500 2.500 0 0 0 0-5z',
  close:'M6 6l12 12M18 6L6 18',
  lock:'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  permit:'M3 7h18v4a2 2 0 0 0 0 3v4H3v-4a2 2 0 0 0 0-3zM14 7v11'
}
export type Icon=keyof typeof icons
export const iconFor=(t:{kind:Kind,sector?:Sector}):Icon=>t.sector??(t.kind as Icon)
export const sectorColor:Record<Sector,string>={
  Retail:'#d63f5c',Energy:'#e8930c',Technology:'#2a78c4',Hospitality:'#168a5b',
  Manufacturing:'#8a5a3b',Agriculture:'#7ba02b',Logistics:'#6b4fb3',Transport:'#3c4a55'
}
export const kindColor:Partial<Record<Kind,string>>={
  market:'#0e7c86',opportunity:'#f2b51d',levy:'#b3282d',grant:'#2f8f4e',civic:'#7a4fa3'
}
