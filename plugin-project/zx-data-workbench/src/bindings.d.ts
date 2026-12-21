declare module '*.css' { const text:string; export default text }
declare module 'knowflow-graph' {
  export const ModelGraph: import('react').ComponentType<{
    compact:boolean;pilot:boolean;query:string;revision:unknown;layout:unknown
    unconfirmedRelationIds:Set<string>
    onOpenModel:(id:string)=>void;onOpenRelation:(id:string)=>void
    onCreateRelation:(id:string)=>void;onSaveLayout:(positions:unknown,viewport:unknown)=>void
    onEdit:()=>void
  }>
}
declare module 'lucide-react' {
  type Icon=import('react').ComponentType<import('react').SVGProps<SVGSVGElement>>
  export const Database:Icon,Network:Icon,ChevronLeft:Icon,Sparkles:Icon,Check:Icon,Plus:Icon,
    Table2:Icon,Save:Icon,FolderOpen:Icon,GitMerge:Icon,ArrowUpRight:Icon,X:Icon
}
