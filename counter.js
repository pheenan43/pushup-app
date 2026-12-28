// Pushup counting from pose landmarks. Kept apart from the UI so it can grow (squats, sit-ups).
const SIDES = [{s:11,e:13,w:15,h:23,k:25},{s:12,e:14,w:16,h:24,k:26}];
const UP = 150, DOWN = 100, MIN_REP_MS = 600, MIN_VIS = 0.5;

function angle(a,b,c){
  const x1=a.x-b.x,y1=a.y-b.y,x2=c.x-b.x,y2=c.y-b.y;
  const cos=(x1*x2+y1*y2)/(Math.hypot(x1,y1)*Math.hypot(x2,y2)||1);
  return Math.acos(Math.max(-1,Math.min(1,cos)))*180/Math.PI;
}

function createCounter(){
  const st={count:0,phase:'wait',elbow:null,lowest:180,lastRep:0,upFrames:0,downFrames:0};
  st.reset=()=>Object.assign(st,{count:0,phase:'wait',elbow:null,lowest:180,lastRep:0,upFrames:0,downFrames:0});
  // lm: 33 landmarks (0..1), w/h: frame size, t: ms
  st.update=(lm,w,h,t)=>{
    const lost=msg=>{st.phase='wait';st.elbow=null;st.upFrames=st.downFrames=0;return {msg,counted:false}};
    if(!lm) return lost('Step into view');
    const vis=i=>lm[i].visibility??0, px=i=>({x:lm[i].x*w,y:lm[i].y*h});
    const score=d=>Math.min(vis(d.s),vis(d.e),vis(d.w));
    const d=score(SIDES[0])>=score(SIDES[1])?SIDES[0]:SIDES[1];
    if(score(d)<MIN_VIS||vis(d.h)<MIN_VIS) return lost('Show your shoulder, arm and hip');
    const S=px(d.s),H=px(d.h),W=px(d.w);
    const tilt=Math.atan2(Math.abs(H.y-S.y),Math.abs(H.x-S.x))*180/Math.PI;
    // Standing arm curls must not count: torso near level, hands below shoulders.
    if(tilt>45||W.y<S.y) return lost('Get into pushup position, side on');
    const raw=angle(S,px(d.e),W);
    st.elbow=st.elbow===null?raw:st.elbow*0.5+raw*0.5;
    const a=st.elbow;
    st.upFrames=a>UP?st.upFrames+1:0;
    st.downFrames=a<DOWN?st.downFrames+1:0;
    let counted=false,msg='';
    if(st.phase==='wait'){
      if(st.upFrames>=2){st.phase='up';st.lowest=180;}
      msg=st.phase==='up'?'Ready. Go!':'Straighten your arms to start';
    }else if(st.phase==='up'){
      st.lowest=Math.min(st.lowest,a);
      if(st.downFrames>=2){st.phase='down';msg='Push up';}
      else if(st.lowest<130&&a>UP){msg='Go lower next time';st.lowest=180;st.note=t;}
      else msg=st.note&&t-st.note<1500?'Go lower next time':'Lower your chest';
    }else{
      msg='Push all the way up';
      if(st.upFrames>=2){
        st.phase='up';st.lowest=180;
        if(t-st.lastRep>MIN_REP_MS){st.count++;st.lastRep=t;counted=true;msg='Nice rep';}
      }
    }
    if(d.k!==undefined&&vis(d.k)>MIN_VIS&&angle(S,H,px(d.k))<145) msg='Keep your hips in line';
    return {msg,counted,side:d};
  };
  return st;
}
if(typeof module!=='undefined') module.exports={createCounter,angle};
