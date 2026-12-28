/* Render from a specific public, settled position. Room metadata, chat and
 * identity are never part of this canvas. All bytes stay in this tab. */
window.HallPrints=(()=>{
  'use strict';
  const TAU=Math.PI*2;
  function block(c,x,y,w,h,r,fill,line){
    c.beginPath();c.roundRect(x,y,w,h,r);
    if(fill){c.fillStyle=fill;c.fill()}
    if(line){c.lineWidth=1;c.strokeStyle=line;c.stroke()}
  }
  function text(c,value,x,y,size,weight,fill,align='left',max=480){
    c.save();
    c.font=weight+' '+size+'px system-ui,"PingFang SC","Microsoft YaHei",sans-serif';
    c.fillStyle=fill;c.textAlign=align;c.textBaseline='middle';
    const raw=String(value??'');
    const language=window.ArcadeLang;
    const label=language&&c.canvas?.dataset?.i18nSkip===undefined&&!language.isName(raw)?language.t(raw):raw;
    const chars=Array.from(label.replace(/[\n\r\t]/g,' '));
    let truncated=false;
    while(chars.length>1&&c.measureText(chars.join('')+(truncated?'…':'')).width>max){chars.pop();truncated=true}
    c.fillText(chars.join('')+(truncated?'…':''),x,y);
    c.restore();
  }
  // User-supplied captions, clues and answers must be drawn literally, even
  // if someone has picked a word that also happens to be a button label.
  function verbatim(c,...args){
    const flags=c.canvas.dataset;
    const previous=flags.i18nSkip;
    flags.i18nSkip='';
    try { return text(c,...args); }
    finally {
      if (previous===undefined) delete flags.i18nSkip;
      else flags.i18nSkip=previous;
    }
  }
  function spark(c,x,y,r,fill){
    c.save();c.translate(x,y);
    c.beginPath();c.moveTo(0,-r);
    for(let k=0;k<4;k++){
      c.bezierCurveTo(0,-.25*r,.25*r,0,r,0);c.rotate(Math.PI/2);
    }
    c.fillStyle=fill;c.fill();c.restore();
  }
  function dot(c,x,y,r,ink){
    c.fillStyle=ink;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
  }
  function chart(key,draw,info,reveal,accent,now){
    const cv=document.createElement('canvas');
    cv.width=1080;cv.height=1350;
    const c=cv.getContext('2d');
    c.scale(2,2);
    const names=info(reveal);
    const grad=c.createLinearGradient(22,0,400,663);
    grad.addColorStop(0,'#243358');grad.addColorStop(.55,'#111f3b');grad.addColorStop(1,'#0b1427');
    c.fillStyle=grad;c.fillRect(0,0,540,675);
    const glow=c.createRadialGradient(485,30,12,485,30,267);
    glow.addColorStop(0,accent+'4a');glow.addColorStop(1,accent+'00');
    c.fillStyle=glow;c.fillRect(0,0,540,300);
    for(let i=1;i<130;i++){
      const x=(i*911.71)%540,y=(i*5137.266)%675;
      dot(c,x,y,.35+(i%4)/4,i%2?'#d2deff54':'#cffeff30');
    }
    c.save();c.translate(471,85);c.rotate(-.48);
    for(let i=1;i<4;i++){
      c.lineWidth=.7;c.strokeStyle=accent+'55';c.beginPath();c.ellipse(0,0,70+i*29,13+i*7,0,0,TAU);c.stroke();
    }
    c.restore();
    spark(c,459,72,18,accent);spark(c,490,45,7,'#ffe2a1');spark(c,428,44,4,'#fff');
    spark(c,41,37,12,accent);
    text(c,'星夜游戏厅',58,38,14,680,'#d3e3fa');
    text(c,Lounge.name(key),28,84,33,850,'#ffffff','left',408);
    text(c,names.frame,507,118,14,650,'#c9d7ec','right',230);
    text(c,names.label,31,118,14,560,accent,'left',240);
    block(c,28,141,484,416,19,'#061429ad','#b2c7ff38');
    c.save();c.translate(38,151);draw(c,464,396,reveal);c.restore();
    (names.verbatimResult?verbatim:text)(c,names.result,30,594,26,800,'#fff5d9','left',465);
    text(c,names.detail,30,636,15,600,'#b6cbe8','left',338);
    text(c,now,508,636,14,550,'#9cb5d1','right',124);
    return cv;
  }
  function open({key,draw,info,accent='#76edce',names=true}){
    const now=new Date(), pad=v=>String(v).padStart(2,'0');
    const date=[now.getFullYear(),pad(now.getMonth()+1),pad(now.getDate())].join('.');
    const panel=RoomUI.open('print-panel','保存战报',`
      <h3>保存战报</h3>
      <img alt="本地生成的战报" class="print-art">
      <div class="print-foot">
        ${names?'<label class="motion-choice"><input type="checkbox">显示玩家昵称</label>':''}
        <p class="sheet-note">图片在本机生成，不含房间号和聊天。手机也可以长按图片保存。</p>
        <a class="save-print" download>保存图片</a>
      </div>`);
    const render=()=>{
      const visible=!!panel.querySelector('input')?.checked;
      const cv=chart(key,draw,info,visible,accent,date);
      const data=cv.toDataURL('image/png');
      const link=panel.querySelector('a');
      panel.querySelector('img').src=link.href=data;
      link.download=window.ArcadeLang?.en?'Starry-'+key+'-'+date+'.png':'星夜-'+Lounge.name(key)+'-'+date+'.png';
    };
    panel.querySelector('input')?.addEventListener('change',render);
    render();
  }
  function fit(c,source,w,h){
    const s=Math.min(w/source.width,h/source.height);
    const a=source.width*s,b=source.height*s;
    c.imageSmoothingQuality='high';
    c.drawImage(source,(w-a)*.5,(h-b)*.5,a,b);
  }
  return {open,fit,text,verbatim,dot,block,spark};
})();
