// Pushup counting from pose landmarks. Kept apart from the UI so it can grow (squats, sit-ups).
const SIDES = [{s:11,e:13,w:15,h:23,k:25},{s:12,e:14,w:16,h:24,k:26}];
// Elbow angles in degrees: below DOWN is the bottom of a rep, above UP is the top.
const UP = 138, DOWN = 115, MIN_REP_MS = 350, MIN_VIS = 0.35;
// A deep rep finishes on a clear push up, even without full lockout on camera.
const finishAt = low => Math.min(UP, Math.max(125, low+45));
const GRACE_MS = 1500; // keep the current rep through brief tracking dropouts
const SMOOTH_MS = 40, SWING = 25;

function angle(a,b,c){
  const x1=a.x-b.x,y1=a.y-b.y,x2=c.x-b.x,y2=c.y-b.y;
  const cos=(x1*x2+y1*y2)/(Math.hypot(x1,y1)*Math.hypot(x2,y2)||1);
  return Math.acos(Math.max(-1,Math.min(1,cos)))*180/Math.PI;
}

function createCounter(){
  const fresh=()=>({count:0,phase:'wait',elbow:null,lowest:180,top:0,lastRep:-1e9,downFrames:0,side:null,msg:'',note:-1e9,
    lastT:null,goodT:null,lost:false,frames:0,ms:0,drops:0,falling:true,ext:180,swings:[]});
  const st=fresh();
  st.reset=()=>Object.assign(st,fresh());
  // Numbers for tuning: every arm bend seen, whether or not it counted.
  st.report=()=>`${st.count} counted. Arm bends seen: ${st.swings.filter(x=>x[0]==='b').length}. `+
    `Angles (b = bottom, t = top): ${st.swings.slice(-80).join(' ')||'none'}. `+
    `Tracking lost ${st.drops}x, ${st.ms?Math.round(st.frames*1000/st.ms):0} fps.`;
  const track=a=>{
    if(st.falling){
      st.ext=Math.min(st.ext,a);
      if(a>st.ext+SWING){st.swings.push('b'+Math.round(st.ext));st.falling=false;st.ext=a;}
    }else{
      st.ext=Math.max(st.ext,a);
      if(a<st.ext-SWING){st.swings.push('t'+Math.round(st.ext));st.falling=true;st.ext=a;}
    }
  };
  // lm: 33 landmarks (0..1), w/h: frame size, t: ms
  st.update=(lm,w,h,t)=>{
    const dt=st.lastT===null?0:Math.max(0,t-st.lastT);st.lastT=t;
    if(dt<1000){st.frames++;st.ms+=dt;}
    const lost=msg=>{
      if(st.phase!=='wait'){
        if(!st.lost){st.lost=true;st.drops++;}
        if(t-st.goodT<GRACE_MS) return {msg:st.msg,counted:false};
      }
      st.phase='wait';st.elbow=null;st.downFrames=0;st.side=null;
      return {msg,counted:false};
    };
    if(!lm) return lost('Step into view');
    const vis=i=>lm[i].visibility??0, px=i=>({x:lm[i].x*w,y:lm[i].y*h});
    const score=d=>Math.min(vis(d.s),vis(d.e),vis(d.w));
    // Stay on one arm unless the other is clearly easier to see.
    const bonus=d=>score(d)+(d===st.side?0.2:0);
    const d=bonus(SIDES[0])>=bonus(SIDES[1])?SIDES[0]:SIDES[1];
    if(score(d)<MIN_VIS||vis(d.h)<MIN_VIS) return lost('Show your shoulder, arm and hip');
    const S=px(d.s),H=px(d.h),W=px(d.w);
    const tilt=Math.atan2(Math.abs(H.y-S.y),Math.abs(H.x-S.x))*180/Math.PI;
    // Standing arm curls must not count: torso near level, hands below shoulders.
    if(tilt>45||W.y<S.y) return lost('Get into pushup position, side on');
    const gap=st.goodT===null?0:Math.max(0,t-st.goodT);
    st.side=d;st.goodT=t;st.lost=false;
    const raw=angle(S,px(d.e),W);
    st.elbow=st.elbow===null?raw:st.elbow+(raw-st.elbow)*(1-Math.exp(-gap/SMOOTH_MS));
    const a=st.elbow;
    track(a);
    st.downFrames=a<DOWN?st.downFrames+1:0;
    let counted=false,msg='';
    if(st.phase==='wait'){
      if(a>UP){st.phase='up';st.lowest=st.top=a;}
      msg=st.phase==='up'?'Ready. Go!':'Straighten your arms to start';
    }else if(st.phase==='up'){
      if(a>st.top) st.lowest=st.top=a; // still rising
      st.lowest=Math.min(st.lowest,a);
      if(st.downFrames>=2){st.phase='down';msg='Push up';}
      else{
        if(st.lowest<UP-10&&a>UP){st.lowest=st.top=a;st.note=t;}
        msg=t-st.note<1500?'Go lower next time':'Lower your chest';
      }
    }else{
      msg='Push all the way up';
      st.lowest=Math.min(st.lowest,a);
      if(a>finishAt(st.lowest)){
        st.phase='up';st.lowest=st.top=a;
        if(t-st.lastRep>MIN_REP_MS){st.count++;st.lastRep=t;counted=true;msg='Nice rep';}
      }
    }
    if(d.k!==undefined&&vis(d.k)>MIN_VIS&&angle(S,H,px(d.k))<145) msg='Keep your hips in line';
    st.msg=msg;
    return {msg,counted,side:d};
  };
  return st;
}
if(typeof module!=='undefined') module.exports={createCounter,angle};
