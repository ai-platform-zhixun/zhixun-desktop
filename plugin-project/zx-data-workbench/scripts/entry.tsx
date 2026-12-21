import {createRoot} from 'react-dom/client'
import {apply} from '../src/client.tsx'
const root=createRoot(document.getElementById('root')!)
apply({effect:(fn:Function)=>fn(),get:()=>undefined,on:()=>()=>{},
 layout:{selectPanel:()=>location.reload()},slots:{inject:(k:string,fn:Function)=>k==='main'&&fn(),
 register:(_:unknown,Panel:React.ComponentType)=>root.render(<Panel/>)}})
