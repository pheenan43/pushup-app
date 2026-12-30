// Golf rules, kept apart from the UI. Each set of pushups is one stroke.
const TEES={3:1,4:1.5,5:2};      // hole distance as a multiple of the player's best set
const SET_OVER_MS=6000;          // this long without a rep ends the stroke
const REST_MS=60000;             // start the next set in time or take a penalty stroke
const CHANGE_MS=8000;            // time for players to swap places; reps don't count

const holeDistance=(par,best)=>Math.ceil(par in TEES?TEES[par]*best:best);

function scoreName(p,par){
  if(p.pickedUp) return 'Picked up at '+p.strokes;
  if(p.strokes===1) return 'Hole in one!';
  const d=p.strokes-par;
  return {'-3':'Albatross','-2':'Eagle','-1':'Birdie','0':'Par','1':'Bogey','2':'Double bogey'}[d]||'+'+d;
}

// players: [{name,best}]. All times are in ms from the same clock.
function createHole(par,players){
  const st={par,turn:0,inSet:false,over:false,readyAt:0,
    players:players.map(p=>({name:p.name,left:holeDistance(par,p.best),distance:holeDistance(par,p.best),
      strokes:0,shots:[],penalties:0,done:false,pickedUp:false}))};
  let clock=0,lastRep=0,lastTick=null;
  const me=()=>st.players[st.turn];
  function endTurn(t){
    const p=me(),was=st.turn;
    st.inSet=false;
    if(!p.done&&p.strokes>=par*2) p.done=p.pickedUp=true;
    if(st.players.every(x=>x.done)){st.over=true;return;}
    do st.turn=(st.turn+1)%st.players.length; while(me().done);
    clock=st.readyAt=st.turn===was?t:t+CHANGE_MS;
  }
  // True if the rep counted for the current player.
  st.rep=t=>{
    if(st.over||t<st.readyAt) return false;
    const p=me();
    if(!st.inSet){st.inSet=true;p.strokes++;p.shots.push(0);}
    p.shots[p.shots.length-1]++;p.left--;lastRep=t;
    if(p.left===0){p.done=true;endTurn(t);}
    return true;
  };
  // Call every frame. Returns 'turn', 'penalty' or ''.
  st.tick=t=>{
    // Time without frames (flipping the camera, a locked phone) doesn't run the clock.
    if(lastTick!==null&&t-lastTick>2000){const gap=t-lastTick;clock+=gap;st.readyAt+=gap;lastRep+=gap;}
    lastTick=t;
    if(st.over) return '';
    if(st.inSet){if(t-lastRep>SET_OVER_MS){endTurn(t);return 'turn';}return '';}
    const p=me();
    if(p.strokes&&t-clock>REST_MS){
      p.strokes++;p.penalties++;clock=t;
      if(p.strokes>=par*2) endTurn(t);
      return 'penalty';
    }
    return '';
  };
  // Seconds left to start the next set, or null when no clock is running.
  st.restLeft=t=>st.over||st.inSet||!me().strokes?null:Math.max(0,Math.min(REST_MS/1000,Math.ceil((REST_MS-(t-clock))/1000)));
  return st;
}
if(typeof module!=='undefined') module.exports={createHole,holeDistance,scoreName};
