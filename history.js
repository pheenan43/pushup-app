// Saved sets, kept only in this browser. Each set: {id, at: start time in ms, reps}.
const HISTORY_KEY='pushup-app:sets:v1';

function createHistory(store){
  const read=()=>{
    try{const v=JSON.parse(store().getItem(HISTORY_KEY));return Array.isArray(v)?v:[];}catch(e){return [];}
  };
  const write=sets=>{
    try{store().setItem(HISTORY_KEY,JSON.stringify(sets));return true;}catch(e){return false;}
  };
  return {
    all:()=>read().sort((a,b)=>b.at-a.at),
    // Called after every rep, so closing the page mid-set loses nothing.
    save:set=>write([...read().filter(s=>s.id!==set.id),set]),
    remove:id=>write(read().filter(s=>s.id!==id)),
  };
}
