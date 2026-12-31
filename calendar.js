(function(){
'use strict';
const DAY=86400000, date=(y,m,d)=>Date.UTC(y,m-1,d), pad=n=>String(n).padStart(2,'0');
const regions=[
  ['中国','Asia/Shanghai'],['美东','America/New_York'],
  ['英国','Europe/London'],['中欧','Europe/Berlin']
].map(([name,timeZone])=>({name,fmt:new Intl.DateTimeFormat('en-GB',{
  timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
})}));
function local(now,region){
  const parts={};
  for(const {type,value} of region.fmt.formatToParts(now)) parts[type]=Number(value);
  const {year,month,day,hour,minute}=parts;
  return {day:date(year,month,day),time:pad(hour)+':'+pad(minute),minute:hour*60+minute};
}
// Dates are civil-day keys. Only convert a key to an instant for an actual countdown.
function midnight(key,region){
  let t=key;
  for(let i=0;i<3;i++){
    const wall=local(t,region);
    const diff=key-wall.day-wall.minute*60000;
    if(!diff) break;
    t+=diff;
  }
  return t;
}
function start(day){
  const d=new Date(day),y=d.getUTCFullYear(),m=d.getUTCMonth()+1;
  const month=m-3;
  return Math.min(date(y,month,d.getUTCDate()), date(y,month+1,0));
}
// Gregorian Easter, Meeus/Jones/Butcher.
function easter(y){
  const f=Math.floor,a=y%19,b=f(y/100),c=y%100,g=f((b-f((b+8)/25)+1)/3);
  const h=(19*a+b-f(b/4)-g+15)%30,l=(32+2*(b%4)+2*f(c/4)-h-c%4)%7;
  const n=h+l-7*f((a+11*h+22*l)/451)+114;
  return date(y,f(n/31),n%31+1);
}
// Actual holidays, not weekend observance dates. opm.gov/frequently-asked-questions/pay-and-leave-faq/pay-administration/what-are-federal-holidays/
function holidays(y){
  const fixed=(m,d)=>date(y,m,d);
  const nth=(m,w,n)=>fixed(m,1+(w-new Date(fixed(m,1)).getUTCDay()+7)%7+(n-1)*7);
  const thanksgiving=nth(11,4,4);
  const mayEnd=fixed(6,0);
  const federal='联邦假日',season='节日',sale='购物日';
  return [
    [fixed(1,1),'新年','New Year’s Day',federal],
    [nth(1,1,3),'马丁·路德·金纪念日','Martin Luther King Jr. Day',federal],
    [fixed(2,14),'情人节','Valentine’s Day',season],
    [nth(2,1,3),'总统日','Presidents’ Day',federal],
    [fixed(3,17),'圣帕特里克节','St. Patrick’s Day',season],
    [easter(y),'复活节','Easter Sunday',season],
    [nth(5,0,2),'母亲节','Mother’s Day',season],
    [mayEnd-(new Date(mayEnd).getUTCDay()+6)%7*DAY,'阵亡将士纪念日','Memorial Day',federal],
    [fixed(6,19),'六月节','Juneteenth',federal],
    [nth(6,0,3),'父亲节','Father’s Day',season],
    [fixed(7,4),'美国独立日','Independence Day',federal],
    [nth(9,1,1),'劳动节','Labor Day',federal],
    [nth(10,1,2),'哥伦布日','Columbus Day',federal],
    [fixed(10,31),'万圣夜','Halloween',season],
    [fixed(11,11),'退伍军人节','Veterans Day',federal],
    [thanksgiving,'感恩节','Thanksgiving',federal],
    [thanksgiving+DAY,'黑色星期五','Black Friday',sale],
    [thanksgiving+4*DAY,'网络星期一','Cyber Monday',sale],
    [fixed(12,24),'平安夜','Christmas Eve',season],
    [fixed(12,25),'圣诞节','Christmas Day',federal]
  ].map(([day,name,en,type])=>({day,name,en,type})).sort((a,b)=>a.day-b.day);
}
function upcoming(today){
  const y=new Date(today).getUTCFullYear();
  return [...holidays(y),...holidays(y+1)].filter(h=>start(h.day)<=today&&today<=h.day);
}
function remaining(now,day,region){
  const here=local(now,region);
  if(here.day>day) return '已结束';
  if(here.day===day) return '今天过节';
  const minutes=Math.ceil((midnight(day,region)-now)/60000);
  const days=Math.floor(minutes/1440),hours=Math.floor(minutes%1440/60);
  if(minutes===1) return '还剩 1 分钟';
  return (days?days+'天 ':'')+hours+'小时 '+(minutes%60)+'分';
}
if(typeof module!=='undefined'&&module.exports){
  module.exports={DAY,date,start,holidays,upcoming,midnight,remaining,regions,local};
  return;
}
const $=id=>document.getElementById(id);
const md=key=>{const d=new Date(key);return (d.getUTCMonth()+1)+'/'+d.getUTCDate()};
let selected=null,lastDay=null,events=[];
function update(){
  const now=Date.now(),today=local(now,regions[1]).day;
  if(lastDay!==today){
    lastDay=today;
    events=upcoming(today);
    $('us-list').replaceChildren();
    events.forEach(h=>{
      const button=document.createElement('button');
      button.type='button';
      const days=(h.day-today)/DAY;
      button.innerHTML='<time>'+md(h.day)+'</time><span>'+h.name+'<small>'+h.en+'</small></span><i>'+h.type+'</i><strong>'+(days?days===1?'明天':'还有 '+days+' 天':'今天')+'</strong>';
      button.title='从 '+md(start(h.day))+' 开始提醒 · 点击查看各地倒计时';
      button.setAttribute('aria-label',h.name+' '+md(h.day)+' · '+button.querySelector('strong').textContent);
      button.addEventListener('click',()=>{selected=h.day;update()});
      $('us-list').append(button);
    });
  }
  const active=events.find(h=>h.day===selected)||events[0];
  $('us-date').textContent='美东 '+md(today);
  $('us-list').hidden=!active;
  $('us-empty').hidden=!!active;
  $('fest-title').textContent=active?new Date(active.day).getUTCFullYear()+' · '+active.name:'各地时间';
  $('fest-sub').textContent=active?active.en+'   /   '+md(active.day):'LOCAL TIME';
  $('fest-note').textContent=active?'按各地当天零点倒计时':'按当地时区自动更新';
  [...$('us-list').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(events[i]===active)));
  $('fest-zones').innerHTML=regions.map(zone=>{
    const wall=local(now,zone);
    const value=active?remaining(now,active.day,zone):wall.time;
    return '<div><span>'+zone.name+'<small>'+md(wall.day)+(active?' · '+wall.time:'')+'</small></span><b>'+(value==='今天过节'&&active.name==='新年'?'新年快乐！':value)+'</b></div>';
  }).join('');
}
function refresh(){
  clearTimeout(refresh.timer);
  if(document.hidden)return;
  update();
  refresh.timer=setTimeout(refresh,60030-Date.now()%60000);
}
update();
refresh();
document.addEventListener('visibilitychange',refresh);
window.addEventListener('pageshow',refresh);
})();
