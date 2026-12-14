export function DenPhan({ muc }: { muc: [string,string][] }) {
  function chon(id:string){
    const h=document.getElementById(id)
    if (!h) return
    h.tabIndex=-1
    h.focus({preventScroll:true})
    h.scrollIntoView({block:'start'})
  }
  return <nav className="v-jump" aria-label="Đến phần">{muc.map(([id,label])=><button key={id} type="button" onClick={()=>chon(id)}>{label}</button>)}</nav>
}
